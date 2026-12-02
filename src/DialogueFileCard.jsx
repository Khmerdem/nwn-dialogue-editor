import React from 'react';
import {
  FileText,
  MoreHorizontal,
  Edit2,
  Copy,
  Trash2,
  FolderInput,
} from 'lucide-react';
import { stripExtension } from './githubApi';

export function DialogueFileCard({
  file,
  isListView,
  isMenuOpen,
  formattedUpdated,
  onSelectFile,
  onToggleMenu,
  onRename,
  onDuplicate,
  onMoveClick,
  onDelete,
  onDragStartFile,
}) {
  return (
    <div
      className="dialogue-card"
      draggable
      onDragStart={(e) => onDragStartFile(e, file)}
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
      onClick={() => onSelectFile(file)}
    >
      <button
        type="button"
        className={`card-menu-trigger ${isMenuOpen ? 'active' : ''}`}
        style={
          isListView
            ? { top: '50%', transform: 'translateY(-50%)', right: '10px' }
            : undefined
        }
        title="Действия с диалогом"
        onClick={(e) => {
          e.stopPropagation();
          onToggleMenu();
        }}
      >
        <MoreHorizontal size={16} />
      </button>

      {isMenuOpen && (
        <div className="card-dropdown" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="card-dropdown-item"
            onClick={(e) => onMoveClick(e, file)}
          >
            <FolderInput size={14} color="#38bdf8" /> Переместить в...
          </button>
          <button
            type="button"
            className="card-dropdown-item"
            onClick={(e) => onRename(e, file)}
          >
            <Edit2 size={14} /> Переименовать
          </button>
          <button
            type="button"
            className="card-dropdown-item"
            onClick={(e) => onDuplicate(e, file)}
          >
            <Copy size={14} /> Дублировать
          </button>
          <button
            type="button"
            className="card-dropdown-item danger"
            onClick={(e) => onDelete(e, file)}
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
}
