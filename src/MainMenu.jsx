import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Upload,
  Key,
  RefreshCw,
  Search,
  X,
  Folder,
  FolderPlus,
  ChevronRight,
  Home,
} from 'lucide-react';
import { GITHUB_CONFIG, DIALOGUE_ROOT_FOLDERS } from './constants';
import {
  stripExtension,
  fetchFolderContents,
  fetchFileCommitDates,
  renameDialogueInCloud,
  duplicateDialogueInCloud,
  moveDialogueToTrash,
  moveDialogueBetweenFolders,
} from './githubApi';
import { DialogueViewControls, SORT_FIELDS, VIEW_MODES } from './DialogueViewControls';
import { DialogueFileCard } from './DialogueFileCard';
import { SaveFolderModal } from './SaveFolderModal';

const SYNC_POLL_INTERVAL_MS = 600;
const SYNC_MAX_ATTEMPTS = 10;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDateTime(isoString) {
  if (!isoString) return 'Загрузка даты...';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildBreadcrumbs(folderPath) {
  if (!folderPath) return [];
  const rootMatch = DIALOGUE_ROOT_FOLDERS.find(
    (r) => folderPath === r.path || folderPath.startsWith(`${r.path}/`)
  );
  if (!rootMatch) return [{ path: folderPath, label: folderPath }];

  const crumbs = [{ path: rootMatch.path, label: rootMatch.label }];
  if (folderPath === rootMatch.path) return crumbs;

  const rest = folderPath.slice(rootMatch.path.length + 1).split('/');
  let accPath = rootMatch.path;
  for (const segment of rest) {
    accPath = `${accPath}/${segment}`;
    crumbs.push({ path: accPath, label: segment });
  }
  return crumbs;
}

export function MainMenu({
  currentMenuFolder,
  onSelectMenuFolder,
  cloudFolders,
  cloudFiles,
  allFoldersList,
  isLoading,
  githubToken,
  onRefresh,
  onConfigureToken,
  onCreateNew,
  onImportPc,
  onSelectCloudFile,
  onCreateSubfolder,
}) {
  const fileInputRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuSha, setOpenMenuSha] = useState(null);
  const [isActionRunning, setIsActionRunning] = useState(false);

  // По умолчанию: Вид — Список, Сортировка — по Дате обновления (по убыванию)
  const [sortField, setSortField] = useState(SORT_FIELDS.UPDATED);
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState(VIEW_MODES.LIST);
  const [fileDatesMap, setFileDatesMap] = useState({});

  // Контекстное меню по ПКМ внутри «Рабочей зоны сценариста»
  const [folderContextMenu, setFolderContextMenu] = useState(null);
  // Окно переноса файла «Переместить в...»
  const [movingFile, setMovingFile] = useState(null);
  // Подсветка папки при наведении перетаскиваемого файла (Drag & Drop)
  const [dragOverFolderPath, setDragOverFolderPath] = useState(null);

  useEffect(() => {
    const handleOutsideClick = () => {
      setOpenMenuSha(null);
      setFolderContextMenu(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!cloudFiles || cloudFiles.length === 0) return undefined;
    let isCancelled = false;

    const missingFiles = cloudFiles.filter((f) => !fileDatesMap[f.sha]);
    if (missingFiles.length === 0) return undefined;

    (async () => {
      for (const file of missingFiles) {
        if (isCancelled) break;
        const dates = await fetchFileCommitDates(file, githubToken);
        if (!isCancelled) {
          setFileDatesMap((prev) => ({ ...prev, [file.sha]: dates }));
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [cloudFiles, githubToken, fileDatesMap]);

  const handleSelectSort = (field) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === SORT_FIELDS.NAME ? 'asc' : 'desc');
    }
  };

  const ensureToken = () => githubToken || onConfigureToken();

  const waitForFolderSync = async (token, folderPath, predicate) => {
    const target = folderPath || GITHUB_CONFIG.FOLDER;
    for (let attempt = 0; attempt < SYNC_MAX_ATTEMPTS; attempt += 1) {
      await delay(SYNC_POLL_INTERVAL_MS);
      const { files } = await fetchFolderContents(target, token);
      if (predicate(files)) break;
    }
    await onRefresh();
  };

  const isWriterZone =
    currentMenuFolder === 'dialogues/writer_zone' ||
    (currentMenuFolder && currentMenuFolder.startsWith('dialogues/writer_zone/'));

  const handleCreateNewFolder = async () => {
    setFolderContextMenu(null);
    if (!isWriterZone) return;
    const name = window.prompt('Введите название новой папки:');
    if (!name || !name.trim()) return;
    setIsActionRunning(true);
    try {
      await onCreateSubfolder(currentMenuFolder, name.trim());
      await onRefresh();
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleMoveFileToTarget = async (fileObj, targetFolderPath) => {
    setMovingFile(null);
    if (!fileObj || !targetFolderPath) return;
    const sourceFolder = fileObj.folderPath || GITHUB_CONFIG.FOLDER;
    if (sourceFolder === targetFolderPath) return;

    const token = ensureToken();
    if (!token) return;

    setIsActionRunning(true);
    try {
      await moveDialogueBetweenFolders(fileObj, targetFolderPath, token);
      await waitForFolderSync(
        token,
        sourceFolder,
        (files) => !files.some((f) => f.sha === fileObj.sha)
      );
    } catch (err) {
      alert(`Не удалось переместить файл: ${err.message}`);
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleRename = async (e, file) => {
    e.stopPropagation();
    setOpenMenuSha(null);
    const token = ensureToken();
    if (!token) return;

    const currentName = stripExtension(file.name);
    const nextName = window.prompt('Введите новое название диалога:', currentName);
    if (!nextName || nextName.trim() === currentName) return;

    setIsActionRunning(true);
    try {
      await renameDialogueInCloud(file, nextName, token);
      await waitForFolderSync(
        token,
        file.folderPath,
        (files) => !files.some((f) => f.sha === file.sha)
      );
    } catch (err) {
      alert(`Не удалось переименовать: ${err.message}`);
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleDuplicate = async (e, file) => {
    e.stopPropagation();
    setOpenMenuSha(null);
    const token = ensureToken();
    if (!token) return;

    const copyName = window.prompt(
      'Введите название для копии диалога:',
      `${stripExtension(file.name)}_copy`
    );
    if (!copyName) return;

    const prevCount = cloudFiles.length;
    setIsActionRunning(true);
    try {
      await duplicateDialogueInCloud(file, copyName, token);
      await waitForFolderSync(token, file.folderPath, (files) => files.length > prevCount);
    } catch (err) {
      alert(`Не удалось дублировать: ${err.message}`);
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleDelete = async (e, file) => {
    e.stopPropagation();
    setOpenMenuSha(null);
    const token = ensureToken();
    if (!token) return;

    const confirmed = window.confirm(
      `Переместить диалог «${stripExtension(file.name)}» в корзину?`
    );
    if (!confirmed) return;

    setIsActionRunning(true);
    try {
      await moveDialogueToTrash(file, token);
      await waitForFolderSync(
        token,
        file.folderPath,
        (files) => !files.some((f) => f.sha === file.sha)
      );
    } catch (err) {
      alert(`Не удалось удалить: ${err.message}`);
    } finally {
      setIsActionRunning(false);
    }
  };
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const sortedAndFilteredFiles = useMemo(() => {
    const filtered = cloudFiles.filter((file) =>
      stripExtension(file.name).toLowerCase().includes(normalizedQuery)
    );

    const direction = sortOrder === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortField === SORT_FIELDS.NAME) {
        return (
          stripExtension(a.name).localeCompare(stripExtension(b.name), 'ru', {
            sensitivity: 'base',
          }) * direction
        );
      }

      const datesA = fileDatesMap[a.sha] || {};
      const datesB = fileDatesMap[b.sha] || {};
      const rawA = sortField === SORT_FIELDS.CREATED ? datesA.createdAt : datesA.updatedAt;
      const rawB = sortField === SORT_FIELDS.CREATED ? datesB.createdAt : datesB.updatedAt;

      const timeA = rawA ? new Date(rawA).getTime() : 0;
      const timeB = rawB ? new Date(rawB).getTime() : 0;

      if (timeA === timeB) {
        return stripExtension(a.name).localeCompare(stripExtension(b.name), 'ru');
      }
      return (timeA - timeB) * direction;
    });
  }, [cloudFiles, normalizedQuery, sortField, sortOrder, fileDatesMap]);

  const busy = isLoading || isActionRunning;
  const isListView = viewMode === VIEW_MODES.LIST;
  const breadcrumbs = buildBreadcrumbs(currentMenuFolder);

  const visibleFolders = !currentMenuFolder
    ? DIALOGUE_ROOT_FOLDERS.map((r) => ({
        name: r.label,
        path: r.path,
        description: r.description,
        isRoot: true,
      }))
    : cloudFolders.map((f) => ({
        name: f.name,
        path: f.path,
        description: 'Папка с диалогами',
        isRoot: false,
      }));

  const handleDragStartFile = (e, file) => {
    e.dataTransfer.setData('application/json', JSON.stringify(file));
  };

  const handleDropOnFolder = (e, targetFolderPath) => {
    e.preventDefault();
    setDragOverFolderPath(null);
    const raw = e.dataTransfer.getData('application/json');
    if (!raw) return;
    try {
      const droppedFile = JSON.parse(raw);
      handleMoveFileToTarget(droppedFile, targetFolderPath);
    } catch {
      // ignore invalid drag payload
    }
  };
  return (
    <div
      className="menu-screen"
      onContextMenu={(e) => {
        if (!isWriterZone) return;
        e.preventDefault();
        setFolderContextMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <div className="menu-container">
        <header className="menu-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <img
              src="./logo.png"
              alt="DNE Logo"
              style={{
                width: '62px',
                height: '62px',
                objectFit: 'contain',
                borderRadius: '10px',
                flexShrink: 0,
              }}
            />
            <div>
              <h1 className="menu-title">NWN Dialogue Node Editor</h1>
              <div className="menu-subtitle">
                Редактор диалогов Neverwinter Nights • Репозиторий: {GITHUB_CONFIG.OWNER}/{GITHUB_CONFIG.REPO}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn"
              onClick={onRefresh}
              disabled={busy}
              title="Обновить список файлов и папок"
            >
              <RefreshCw size={15} /> Обновить
            </button>
            <button
              type="button"
              className="btn"
              onClick={onConfigureToken}
              title="Настроить GitHub Token"
            >
              <Key size={15} color={githubToken ? '#34d399' : '#9aa5b1'} /> Токен
            </button>
          </div>
        </header>

        <div className="menu-actions">
          <button
            type="button"
            className="menu-action-btn primary"
            onClick={() => onCreateNew(currentMenuFolder)}
            disabled={busy}
          >
            <Plus size={18} /> Создать диалог
          </button>
          <button
            type="button"
            className="btn menu-action-btn"
            onClick={() => fileInputRef.current.click()}
            disabled={busy}
          >
            <Upload size={18} /> Загрузить диалог
          </button>
          {isWriterZone && (
            <button
              type="button"
              className="btn menu-action-btn"
              onClick={handleCreateNewFolder}
              disabled={busy}
              title="Создать новую подпапку в текущей директории"
            >
              <FolderPlus size={18} color="#38bdf8" /> Создать папку
            </button>
          )}
          <input
            type="file"
            accept=".json,.dlg"
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={onImportPc}
          />
        </div>

        {/* Навигация по папкам (Хлебные крошки) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '6px',
            marginBottom: '16px',
            padding: '8px 12px',
            backgroundColor: '#1a1d24',
            borderRadius: '8px',
            border: '1px solid #2d323e',
            fontSize: '13px',
          }}
        >
          <button
            type="button"
            onClick={() => onSelectMenuFolder(null)}
            onDragOver={(e) => e.preventDefault()}
            style={{
              background: 'none',
              border: 'none',
              color: !currentMenuFolder ? '#fbbf24' : '#38bdf8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontWeight: !currentMenuFolder ? 600 : 400,
              padding: 0,
            }}
          >
            <Home size={14} /> Главные разделы
          </button>

          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const isDragOver = dragOverFolderPath === crumb.path;
            return (
              <React.Fragment key={crumb.path}>
                <ChevronRight size={14} color="#52606d" />
                <button
                  type="button"
                  onClick={() => onSelectMenuFolder(crumb.path)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverFolderPath(crumb.path);
                  }}
                  onDragLeave={() => setDragOverFolderPath(null)}
                  onDrop={(e) => handleDropOnFolder(e, crumb.path)}
                  style={{
                    background: isDragOver ? 'rgba(56, 189, 248, 0.2)' : 'none',
                    border: isDragOver ? '1px dashed #38bdf8' : 'none',
                    borderRadius: '4px',
                    color: isLast ? '#fbbf24' : '#38bdf8',
                    cursor: 'pointer',
                    fontWeight: isLast ? 600 : 400,
                    padding: '2px 4px',
                  }}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Отображение папок (3 корневые папки или вложенные подпапки) */}
        {visibleFolders.length > 0 && (
          <div style={{ marginBottom: '22px' }}>
            <div
              className="dialogues-grid"
              style={{
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              }}
            >
              {visibleFolders.map((folder) => {
                const isDragOver = dragOverFolderPath === folder.path;
                return (
                  <div
                    key={folder.path}
                    className="dialogue-card"
                    onClick={() => onSelectMenuFolder(folder.path)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverFolderPath(folder.path);
                    }}
                    onDragLeave={() => setDragOverFolderPath(null)}
                    onDrop={(e) => handleDropOnFolder(e, folder.path)}
                    style={{
                      borderColor: isDragOver
                        ? '#38bdf8'
                        : folder.isRoot
                        ? '#3e4c59'
                        : '#2d323e',
                      backgroundColor: isDragOver ? 'rgba(56, 189, 248, 0.14)' : '#1a1d24',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Folder
                        size={20}
                        color={folder.isRoot ? '#38bdf8' : '#fbbf24'}
                        style={{ flexShrink: 0 }}
                      />
                      <span style={{ fontWeight: 600, color: '#f5f7fa', fontSize: '15px' }}>
                        {folder.name}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#9aa5b1' }}>
                      {folder.description}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {/* Список диалогов в текущей папке */}
        <div>
          <div
            className="menu-section-header"
            style={{ flexWrap: 'wrap', gap: '10px' }}
          >
            <h2 className="menu-section-title" style={{ margin: 0 }}>
              {currentMenuFolder ? 'Диалоги в папке' : 'Нераспределённые диалоги в корне'} (
              {sortedAndFilteredFiles.length}
              {normalizedQuery ? ` из ${cloudFiles.length}` : ''})
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <DialogueViewControls
                sortField={sortField}
                sortOrder={sortOrder}
                onSelectSort={handleSelectSort}
                viewMode={viewMode}
                onSelectViewMode={setViewMode}
              />

              <div className="search-box">
                <Search size={15} className="search-icon" />
                <input
                  className="search-input"
                  type="text"
                  placeholder="Поиск по названию диалога..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setSearchQuery('')}
                    title="Очистить поиск"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {busy ? (
            <div style={{ color: '#9aa5b1', fontSize: '14px' }}>Синхронизация с репозиторием...</div>
          ) : sortedAndFilteredFiles.length === 0 ? (
            <div
              style={{
                color: '#9aa5b1',
                fontSize: '14px',
                backgroundColor: '#1a1d24',
                padding: '20px',
                borderRadius: '8px',
                border: '1px solid #2d323e',
              }}
            >
              {normalizedQuery
                ? `По запросу «${searchQuery}» ничего не найдено.`
                : isWriterZone
                ? 'В этой папке пока нет диалогов. Нажмите правой кнопкой мыши по пустому месту, чтобы создать подпапку, или перетащите сюда диалог.'
                : 'В этой папке пока нет диалогов.'}
            </div>
          ) : (
            <div
              className="dialogues-grid"
              style={
                isListView
                  ? { display: 'flex', flexDirection: 'column', gap: '6px' }
                  : undefined
              }
            >
              {sortedAndFilteredFiles.map((file) => {
                const isMenuOpen = openMenuSha === file.sha;
                const dates = fileDatesMap[file.sha] || {};
                const formattedUpdated = formatDateTime(dates.updatedAt);

                return (
                  <DialogueFileCard
                    key={file.sha}
                    file={file}
                    isListView={isListView}
                    isMenuOpen={isMenuOpen}
                    formattedUpdated={formattedUpdated}
                    onSelectFile={onSelectCloudFile}
                    onToggleMenu={() => setOpenMenuSha(isMenuOpen ? null : file.sha)}
                    onRename={handleRename}
                    onDuplicate={handleDuplicate}
                    onMoveClick={(e, targetFile) => {
                      e.stopPropagation();
                      setOpenMenuSha(null);
                      setMovingFile(targetFile);
                    }}
                    onDelete={handleDelete}
                    onDragStartFile={handleDragStartFile}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Контекстное меню по ПКМ внутри «Рабочей зоны сценариста» */}
      {folderContextMenu && isWriterZone && (
        <div
          style={{
            position: 'fixed',
            top: folderContextMenu.y,
            left: folderContextMenu.x,
            backgroundColor: '#1e222b',
            border: '1px solid #3e4c59',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.75)',
            padding: '4px',
            zIndex: 250,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="context-menu-item"
            onClick={handleCreateNewFolder}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FolderPlus size={14} color="#38bdf8" /> Создать новую папку
            </span>
          </button>
        </div>
      )}

      {/* Окно выбора папки при нажатии «Переместить в...» */}
      <SaveFolderModal
        isOpen={Boolean(movingFile)}
        isLoading={busy}
        folders={allFoldersList}
        defaultFolderPath={movingFile?.folderPath}
        dialogueTitle={movingFile ? stripExtension(movingFile.name) : ''}
        onClose={() => setMovingFile(null)}
        onCreateFolder={onCreateSubfolder}
        onConfirmSave={(targetFolder) => handleMoveFileToTarget(movingFile, targetFolder)}
      />
    </div>
  );
}
