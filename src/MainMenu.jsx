import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Upload,
  FileText,
  Key,
  RefreshCw,
  Search,
  X,
  MoreHorizontal,
  Edit2,
  Copy,
  Trash2,
} from 'lucide-react';
import { GITHUB_CONFIG } from './constants';
import {
  stripExtension,
  fetchDialogueList,
  fetchFileCommitDates,
  renameDialogueInCloud,
  duplicateDialogueInCloud,
  moveDialogueToTrash,
} from './githubApi';
import { DialogueViewControls, SORT_FIELDS, VIEW_MODES } from './DialogueViewControls';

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

export function MainMenu({
  cloudFiles,
  isLoading,
  githubToken,
  onRefresh,
  onConfigureToken,
  onCreateNew,
  onImportPc,
  onSelectCloudFile,
}) {
  const fileInputRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuSha, setOpenMenuSha] = useState(null);
  const [isActionRunning, setIsActionRunning] = useState(false);

  const [sortField, setSortField] = useState(SORT_FIELDS.NAME);
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [viewMode, setViewMode] = useState(VIEW_MODES.ICONS);
  const [fileDatesMap, setFileDatesMap] = useState({}); // { [sha]: { createdAt, updatedAt } }

  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuSha(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  // Фоновая загрузка дат создания и обновления для каждого файла с кэшированием по sha
  useEffect(() => {
    if (!cloudFiles || cloudFiles.length === 0) return undefined;
    let isCancelled = false;

    const missingFiles = cloudFiles.filter((f) => !fileDatesMap[f.sha]);
    if (missingFiles.length === 0) return undefined;

    (async () => {
      for (const file of missingFiles) {
        if (isCancelled) break;
        const dates = await fetchFileCommitDates(file.name, githubToken);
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

  const waitForRepoSync = async (token, predicate) => {
    for (let attempt = 0; attempt < SYNC_MAX_ATTEMPTS; attempt += 1) {
      await delay(SYNC_POLL_INTERVAL_MS);
      const freshList = await fetchDialogueList(token);
      if (predicate(freshList)) {
        break;
      }
    }
    await onRefresh();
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
      await waitForRepoSync(token, (list) => !list.some((f) => f.sha === file.sha));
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
      await waitForRepoSync(token, (list) => list.length > prevCount);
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
      await waitForRepoSync(token, (list) => !list.some((f) => f.sha === file.sha));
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

  return (
    <div className="menu-screen">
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
              className="btn"
              onClick={onRefresh}
              disabled={busy}
              title="Обновить список файлов"
            >
              <RefreshCw size={15} /> Обновить
            </button>
            <button
              className="btn"
              onClick={onConfigureToken}
              title="Настроить GitHub Token"
            >
              <Key size={15} color={githubToken ? '#34d399' : '#9aa5b1'} /> Токен
            </button>
          </div>
        </header>
        <div className="menu-actions">
          <button className="menu-action-btn primary" onClick={onCreateNew} disabled={busy}>
            <Plus size={18} /> Создать диалог
          </button>
          <button
            className="btn menu-action-btn"
            onClick={() => fileInputRef.current.click()}
            disabled={busy}
          >
            <Upload size={18} /> Загрузить диалог
          </button>
          <input
            type="file"
            accept=".json,.dlg"
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={onImportPc}
          />
        </div>

        <div>
          <div
            className="menu-section-header"
            style={{ flexWrap: 'wrap', gap: '10px' }}
          >
            <h2 className="menu-section-title" style={{ margin: 0 }}>
              Диалоги в репозитории ({sortedAndFilteredFiles.length}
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
          ) : cloudFiles.length === 0 ? (
            <div
              style={{
                color: '#9aa5b1',
                fontSize: '14px',
                backgroundColor: '#1a1d24',
                padding: '24px',
                borderRadius: '8px',
                border: '1px solid #2d323e',
              }}
            >
              В папке {GITHUB_CONFIG.FOLDER}/ пока нет сохраненных диалогов. Нажмите «Создать диалог», чтобы начать первый!
            </div>
          ) : sortedAndFilteredFiles.length === 0 ? (
            <div
              style={{
                color: '#9aa5b1',
                fontSize: '14px',
                backgroundColor: '#1a1d24',
                padding: '24px',
                borderRadius: '8px',
                border: '1px solid #2d323e',
              }}
            >
              По запросу «{searchQuery}» ничего не найдено.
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
                 <div
                      key={file.sha}
                      className="dialogue-card"
                      style={
                        isListView
                          ? {
                              display: 'flex',
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '10px 44px 10px 14px',
                              minHeight: 'unset',
                              position: 'relative',
                              zIndex: isMenuOpen ? 50 : 1,
                            }
                          : {
                              position: 'relative',
                              zIndex: isMenuOpen ? 50 : 1,
                            }
                      }
                      onClick={() => onSelectCloudFile(file)}
                    >
                    <button
                      className={`card-menu-trigger ${isMenuOpen ? 'active' : ''}`}
                      style={
                        isListView
                          ? { top: '50%', transform: 'translateY(-50%)', right: '10px' }
                          : undefined
                      }
                      title="Действия с диалогом"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuSha(isMenuOpen ? null : file.sha);
                      }}
                    >
                      <MoreHorizontal size={16} />
                    </button>

                    {isMenuOpen && (
                      <div className="card-dropdown" onClick={(e) => e.stopPropagation()}>
                        <button
                          className="card-dropdown-item"
                          onClick={(e) => handleRename(e, file)}
                        >
                          <Edit2 size={14} /> Переименовать
                        </button>
                        <button
                          className="card-dropdown-item"
                          onClick={(e) => handleDuplicate(e, file)}
                        >
                          <Copy size={14} /> Дублировать
                        </button>
                        <button
                          className="card-dropdown-item danger"
                          onClick={(e) => handleDelete(e, file)}
                        >
                          <Trash2 size={14} /> Удалить
                        </button>
                      </div>
                    )}

                    {isListView ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <FileText size={16} color="#fbbf24" style={{ flexShrink: 0 }} />
                          <span
                            style={{
                              fontWeight: 500,
                              color: '#f5f7fa',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {stripExtension(file.name)}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '12px',
                            color: '#9aa5b1',
                            fontFamily: 'monospace',
                            flexShrink: 0,
                          }}
                          title="Дата и время последнего обновления"
                        >
                          {formattedUpdated}
                        </span>
                      </>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <FileText size={18} color="#fbbf24" style={{ flexShrink: 0 }} />
                          <span
                            style={{
                              fontWeight: 600,
                              color: '#f5f7fa',
                              wordBreak: 'break-word',
                            }}
                          >
                            {stripExtension(file.name)}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            color: '#9aa5b1',
                            marginTop: '8px',
                            fontFamily: 'monospace',
                          }}
                          title="Дата и время последнего обновления"
                        >
                          Обновлён: {formattedUpdated}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
