import React, { useRef, useState, useEffect } from 'react';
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
  renameDialogueInCloud,
  duplicateDialogueInCloud,
  moveDialogueToTrash,
} from './githubApi';

const SYNC_POLL_INTERVAL_MS = 600;
const SYNC_MAX_ATTEMPTS = 10;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuSha(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const ensureToken = () => githubToken || onConfigureToken();

  // Ждем, пока GitHub API реально обновит список файлов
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
      await renameDialogueInCloud(file, nextName, cloudFiles, token);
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

    const prevCount = cloudFiles.length;
    setIsActionRunning(true);
    try {
      await duplicateDialogueInCloud(file, cloudFiles, token);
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
  const filteredFiles = cloudFiles.filter((file) =>
    stripExtension(file.name).toLowerCase().includes(normalizedQuery)
  );

  const busy = isLoading || isActionRunning;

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
          <button className="menu-action-btn" onClick={() => fileInputRef.current.click()} disabled={busy}>
            <Upload size={18} /> Загрузить диалог
          </button>
          <input
            type="file"
            accept={GITHUB_CONFIG.FILE_EXTENSION}
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={onImportPc}
          />
        </div>

        <div>
          <div className="menu-section-header">
            <h2 className="menu-section-title">
              Диалоги в репозитории ({filteredFiles.length}
              {normalizedQuery ? ` из ${cloudFiles.length}` : ''})
            </h2>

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
          ) : filteredFiles.length === 0 ? (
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
            <div className="dialogues-grid">
              {filteredFiles.map((file) => {
                const isMenuOpen = openMenuSha === file.sha;
                return (
                  <div
                    key={file.sha}
                    className="dialogue-card"
                    onClick={() => onSelectCloudFile(file)}
                  >
                    <button
                      className={`card-menu-trigger ${isMenuOpen ? 'active' : ''}`}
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
                          <Edit2 size={13} /> Переименовать
                        </button>
                        <button
                          className="card-dropdown-item"
                          onClick={(e) => handleDuplicate(e, file)}
                        >
                          <Copy size={13} /> Дублировать
                        </button>
                        <button
                          className="card-dropdown-item danger"
                          onClick={(e) => handleDelete(e, file)}
                        >
                          <Trash2 size={13} /> Удалить
                        </button>
                      </div>
                    )}

                    <div className="dialogue-card-icon">
                      <FileText size={24} />
                    </div>
                    <div className="dialogue-card-name">
                      {stripExtension(file.name)}
                    </div>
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
