import React, { useRef } from 'react';
import { Plus, Upload, FileText, Key, RefreshCw } from 'lucide-react';
import { GITHUB_CONFIG } from './constants';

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

  return (
    <div className="menu-screen">
      <div className="menu-container">
        <header className="menu-header">
          <div>
            <h1 className="menu-title">NWN Dialogue Node Editor</h1>
            <div className="menu-subtitle">
              Редактор диалогов Neverwinter Nights • Репозиторий: {GITHUB_CONFIG.OWNER}/{GITHUB_CONFIG.REPO}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn"
              onClick={onRefresh}
              disabled={isLoading}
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
          <button className="menu-action-btn primary" onClick={onCreateNew}>
            <Plus size={18} /> Создать диалог
          </button>
          <button className="menu-action-btn" onClick={() => fileInputRef.current.click()}>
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
          <h2
            style={{
              fontSize: '14px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: '#9aa5b1',
              marginBottom: '16px',
            }}
          >
            Диалоги в репозитории ({cloudFiles.length})
          </h2>

          {isLoading ? (
            <div style={{ color: '#9aa5b1', fontSize: '14px' }}>Загрузка списка диалогов...</div>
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
          ) : (
            <div className="dialogues-grid">
              {cloudFiles.map((file) => (
                <div
                  key={file.sha}
                  className="dialogue-card"
                  onClick={() => onSelectCloudFile(file)}
                >
                  <div className="dialogue-card-icon">
                    <FileText size={24} />
                  </div>
                  <div className="dialogue-card-name">
                    {file.name.replace(/\.json$/i, '')}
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
