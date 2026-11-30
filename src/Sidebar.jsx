import React, { useState } from 'react';
import {
  Plus,
  User,
  Trash2,
  Download,
  CloudUpload,
  Key,
  ArrowLeft,
  LayoutGrid,
  BookOpen,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Link2,
  FileOutput,
} from 'lucide-react';
import { CANVAS_CONFIG } from './constants';
import { TokensPanel } from './TokensPanel';

export function Sidebar({
  dialogueTitle,
  onTitleChange,
  githubToken,
  onConfigureToken,
  busy,
  isExitingToMenu,
  onBackToMenu,
  onSaveCloud,
  onDownloadPc,
  onExportDlg,
  lastLocalSave,
  hasUnsavedChanges,
  onAddNpc,
  onAddPlayer,
  onAddComment,
  onAddLink,
  patterns,
  onOpenHub,
  onRemovePattern,
  tokensByCategory,
  nodesCount,
  onAutoLayout,
}) {
  const [isCreateCollapsed, setIsCreateCollapsed] = useState(false);
  const [isPatternsCollapsed, setIsPatternsCollapsed] = useState(false);

  return (
    <aside className="sidebar">
      <div>
        <button
          className="btn"
          style={{ width: '100%', marginBottom: '16px', justifyContent: 'center' }}
          onClick={onBackToMenu}
          disabled={busy}
          title="Сохранить диалог и вернуться в Главное меню"
        >
          <ArrowLeft size={15} /> {isExitingToMenu ? 'Сохранение и выход...' : 'В меню'}
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h2 style={{ marginBottom: 0 }}>Файл персонажа (JSON)</h2>
          <button
            className="icon-btn"
            title="Настроить GitHub Token для сохранения"
            onClick={onConfigureToken}
          >
            <Key size={13} color={githubToken ? '#34d399' : '#9aa5b1'} />
          </button>
        </div>
        <input
          className="node-input"
          style={{ marginBottom: '8px', fontFamily: 'monospace' }}
          value={dialogueTitle}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Название файла..."
        />

        <div className="btn-row" style={{ marginBottom: '6px' }}>
          <button
            className="btn btn-primary"
            onClick={onSaveCloud}
            disabled={busy}
            title="Сохранить в облако на GitHub"
          >
            <CloudUpload size={14} /> Сохранить
          </button>
          <button
            className="btn"
            onClick={onDownloadPc}
            disabled={busy}
            title="Скачать JSON на компьютер"
          >
            <Download size={14} /> JSON
          </button>
        </div>

        <button
          className="btn"
          style={{
            width: '100%',
            justifyContent: 'center',
            borderColor: '#fbbf24',
            color: '#fbbf24',
          }}
          onClick={onExportDlg}
          disabled={busy || nodesCount === 0}
          title="Скомпилировать диалог в формат Neverwinter Nights (.dlg)"
        >
          <FileOutput size={14} /> Экспорт .dlg (NWN)
        </button>

        <div style={{ fontSize: '11px', color: '#9aa5b1', marginTop: '8px', minHeight: '16px' }}>
          {lastLocalSave
            ? `Черновик в браузере: ${lastLocalSave}`
            : hasUnsavedChanges
            ? 'Сохранение черновика...'
            : 'Все изменения сохранены'}
        </div>
      </div>

      <div>
        <button
          type="button"
          className="sidebar-section-toggle"
          onClick={() => setIsCreateCollapsed((prev) => !prev)}
          title={isCreateCollapsed ? 'Развернуть раздел' : 'Свернуть раздел'}
        >
          <span>Создать элемент</span>
          {isCreateCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
        </button>

        {!isCreateCollapsed && (
          <div className="btn-group">
            <button className="btn" onClick={() => onAddNpc()}>
              <Plus size={15} color={CANVAS_CONFIG.NPC_MINIMAP_COLOR} /> Пустая реплика НПС
            </button>
            <button className="btn btn-player" onClick={onAddPlayer}>
              <User size={15} /> Вариант Игрока
            </button>
            <button
              className="btn"
              style={{ borderColor: '#9333ea', color: '#d8b4fe' }}
              onClick={onAddComment}
            >
              <MessageSquare size={15} color={CANVAS_CONFIG.COMMENT_MINIMAP_COLOR} /> Комментарий
            </button>
            <button
              className="btn"
              style={{ borderColor: '#0284c7', color: '#7dd3fc' }}
              onClick={onAddLink}
            >
              <Link2 size={15} color={CANVAS_CONFIG.LINK_MINIMAP_COLOR} /> Ссылка
            </button>
          </div>
        )}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '6px' }}>
          <button
            type="button"
            className="sidebar-section-toggle"
            style={{ marginBottom: 0, width: 'auto', flex: 1 }}
            onClick={() => setIsPatternsCollapsed((prev) => !prev)}
            title={isPatternsCollapsed ? 'Развернуть раздел' : 'Свернуть раздел'}
          >
            <span>Паттерны ({patterns.length})</span>
            {isPatternsCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          </button>
          <button
            className="btn"
            style={{ padding: '4px 8px', fontSize: '11px' }}
            onClick={onOpenHub}
            title="Открыть общий хаб паттернов"
          >
            <BookOpen size={12} color="#fbbf24" /> Из хаба
          </button>
        </div>

        {!isPatternsCollapsed && (
          <>
            {patterns.length === 0 ? (
              <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '4px' }}>
                В этом диалоге пока нет паттернов. Нажмите «Из хаба» или сохраните с карточки.
              </div>
            ) : (
              <>
                <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '8px' }}>
                  Кликните по паттерну, чтобы создать ноду:
                </div>
                {patterns.map((pat) => (
                  <div
                    key={pat.id}
                    className="pattern-item"
                    onClick={() => onAddNpc(pat.charName, pat.charTag)}
                  >
                    <div className="pattern-info">
                      <span className="pattern-name">{pat.charName || 'Без имени'}</span>
                      <span className="pattern-tag">{pat.charTag || 'no_tag'}</span>
                    </div>
                    <button
                      className="icon-btn"
                      title="Убрать паттерн из этого диалога"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemovePattern(pat.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>

      <TokensPanel tokensByCategory={tokensByCategory} />

      <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #2d323e' }}>
        <button
          className="btn"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={onAutoLayout}
          disabled={nodesCount === 0}
          title="Автоматически выстроить все карточки в ровное дерево"
        >
          <LayoutGrid size={15} color="#fbbf24" /> Автоматическое выравнивание
        </button>
      </div>
    </aside>
  );
}
