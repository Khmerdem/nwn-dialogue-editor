import React, { useState, useRef } from 'react';
import {
  Plus,
  Upload,
  RefreshCw,
  Key,
  FileText,
  Trash2,
  Edit3,
  Copy,
  Search,
  X,
} from 'lucide-react';
import {
  moveDialogueToTrash,
  renameDialogueInCloud,
  duplicateDialogueInCloud,
  stripExtension,
} from './githubApi';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredFiles = cloudFiles.filter((file) =>
    file.title.toLowerCase().includes(normalizedQuery)
  );

  const ensureToken = () => githubToken || onConfigureToken();

  const handleRename = async (e, fileItem) => {
    e.stopPropagation();
    const token = ensureToken();
    if (!token) return;

    const nextTitle = window.prompt('Введите новое название диалога:', fileItem.title);
    if (!nextTitle || stripExtension(nextTitle) === fileItem.title) return;

    setIsProcessing(true);
    try {
      await renameDialogueInCloud(fileItem, nextTitle, token);
      await onRefresh();
    } catch (err) {
      alert(`Ошибка переименования: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDuplicate = async (e, fileItem) => {
    e.stopPropagation();
    const token = ensureToken();
    if (!token) return;

    const copyTitle = window.prompt(
      'Введите название для копии диалога:',
      `${fileItem.title}_copy`
    );
    if (!copyTitle) return;

    setIsProcessing(true);
    try {
      await duplicateDialogueInCloud(fileItem, copyTitle, token);
      await onRefresh();
    } catch (err) {
      alert(`Ошибка дублирования: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async (e, fileItem) => {
    e.stopPropagation();
    const token = ensureToken();
    if (!token) return;

    const confirmed = window.confirm(
      `Переместить диалог «${fileItem.title}» в корзину (trash/)?`
    );
    if (!confirmed) return;

    setIsProcessing(true);
    try {
      await moveDialogueToTrash(fileItem, token);
      await onRefresh();
    } catch (err) {
      alert(`Не удалось удалить: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const busy = isLoading || isProcessing;
  return (
    <div className="menu-container">
      <div className="menu-card">
        <div className="menu-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <img
              src="./logo.png"
              alt="DNE Logo"
              style={{
                width: '56px',
                height: '56px',
                objectFit: 'contain',
                borderRadius: '10px',
                flexShrink: 0,
              }}
            />
            <div>
              <h1>NWN Dialogue Editor</h1>
              <p>Редактор диалогов Neverwinter Nights</p>
            </div>
          </div>

          <div className="btn-row" style={{ width: 'auto' }}>
            <button
              className="btn"
              onClick={onRefresh}
              disabled={busy}
              title="Обновить список диалогов"
            >
              <RefreshCw size={15} className={busy ? 'spin' : ''} /> Обновить
            </button>
            <button
              className="btn"
              onClick={onConfigureToken}
              title="Настроить GitHub Personal Access Token"
            >
              <Key size={15} color={githubToken ? '#34d399' : '#9aa5b1'} /> Токен
            </button>
          </div>
        </div>

        <div className="menu-actions">
          <button className="btn btn-primary" onClick={onCreateNew} disabled={busy}>
            <Plus size={16} /> Создать диалог
          </button>
          <button
            className="btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            <Upload size={16} /> Загрузить диалог
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={onImportPc}
          />
        </div>

        <div className="cloud-section">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '12px',
            }}
          >
            <h2 style={{ margin: 0 }}>
              Диалоги в репозитории ({filteredFiles.length})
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

          {busy && cloudFiles.length === 0 ? (
            <div className="empty-state">Синхронизация с репозиторием...</div>
          ) : cloudFiles.length === 0 ? (
            <div className="empty-state">
              В папке dialogues/ пока нет сохраненных диалогов.
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="empty-state">
              По запросу «{searchQuery}» диалоги не найдены.
            </div>
          ) : (
            <div className="cloud-list">
              {filteredFiles.map((fileItem) => (
                <div
                  key={fileItem.sha}
                  className="cloud-item"
                  onClick={() => !busy && onSelectCloudFile(fileItem)}
                >
                  <div className="cloud-item-info">
                    <FileText size={16} color="#fbbf24" />
                    <span className="cloud-item-name">{fileItem.title}</span>
                  </div>

                  <div className="cloud-item-actions">
                    <button
                      className="icon-btn"
                      title="Переименовать файл"
                      disabled={busy}
                      onClick={(e) => handleRename(e, fileItem)}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      className="icon-btn"
                      title="Создать копию файла"
                      disabled={busy}
                      onClick={(e) => handleDuplicate(e, fileItem)}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      className="icon-btn danger"
                      title="Переместить в корзину"
                      disabled={busy}
                      onClick={(e) => handleDelete(e, fileItem)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
