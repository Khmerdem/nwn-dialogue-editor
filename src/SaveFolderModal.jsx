import React, { useState, useEffect } from 'react';
import { Folder, FolderPlus, X, Check } from 'lucide-react';
import { DIALOGUE_ROOT_FOLDERS } from './constants';

export function SaveFolderModal({
  isOpen,
  isLoading,
  folders,
  defaultFolderPath,
  dialogueTitle,
  onClose,
  onCreateFolder,
  onConfirmSave,
}) {
  const [selectedFolder, setSelectedFolder] = useState(
    defaultFolderPath || DIALOGUE_ROOT_FOLDERS[0].path
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedFolder(defaultFolderPath || DIALOGUE_ROOT_FOLDERS[0].path);
    }
  }, [isOpen, defaultFolderPath]);

  if (!isOpen) return null;

  const canCreateSubfolder =
    selectedFolder === 'dialogues/writer_zone' ||
    selectedFolder.startsWith('dialogues/writer_zone/');

  const handleNewFolderClick = async () => {
    const name = window.prompt('Введите название новой папки внутри «Рабочей зоны сценариста»:');
    if (!name || !name.trim()) return;
    const createdPath = await onCreateFolder(selectedFolder, name.trim());
    if (createdPath) {
      setSelectedFolder(createdPath);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 12, 16, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 300,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '440px',
          maxWidth: '92vw',
          backgroundColor: '#1a1d24',
          border: '1px solid #3e4c59',
          borderRadius: '10px',
          padding: '20px',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.8)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '16px', color: '#f5f7fa' }}>
            Сохранить диалог в папку
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Закрыть">
            <X size={16} />
          </button>
        </div>

        <div style={{ fontSize: '12px', color: '#9aa5b1' }}>
          Файл: <strong style={{ color: '#fbbf24', fontFamily: 'monospace' }}>{dialogueTitle}.json</strong>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            maxHeight: '260px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {folders.map((folder) => {
            const isSelected = selectedFolder === folder.path;
            return (
              <button
                key={folder.path}
                type="button"
                onClick={() => setSelectedFolder(folder.path)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: '7px',
                  border: isSelected ? '1px solid #fbbf24' : '1px solid #2d323e',
                  backgroundColor: isSelected ? 'rgba(251, 191, 36, 0.12)' : '#14171d',
                  color: isSelected ? '#fbbf24' : '#e4e7eb',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: '13px',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Folder size={15} color={isSelected ? '#fbbf24' : '#38bdf8'} />
                  <span>{folder.label}</span>
                </span>
                {isSelected && <Check size={15} color="#fbbf24" />}
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
            marginTop: '4px',
            paddingTop: '12px',
            borderTop: '1px solid #2d323e',
          }}
        >
          {canCreateSubfolder ? (
            <button
              type="button"
              className="btn"
              style={{ fontSize: '12px' }}
              disabled={isLoading}
              onClick={handleNewFolderClick}
            >
              <FolderPlus size={14} color="#38bdf8" /> Новая папка
            </button>
          ) : (
            <span />
          )}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn" onClick={onClose} disabled={isLoading}>
              Отмена
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isLoading}
              onClick={() => onConfirmSave(selectedFolder)}
            >
              {isLoading ? 'Сохранение...' : 'Сохранить сюда'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
