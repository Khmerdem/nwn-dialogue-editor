import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  Crown,
  Copy,
  Scissors,
  Palette,
  Link2,
  Trash2,
  ChevronRight,
  Check,
} from 'lucide-react';
import { NODE_TYPES, NPC_COLORS, BRANCH_VALUES } from './constants';

const SUBMENUS = {
  NONE: null,
  VALUE: 'value',
  COLOR: 'color',
};

export function NodeContextMenu({
  menuState,
  node,
  onClose,
  onSavePattern,
  onToggleBranchValue,
  onChangeColor,
  onCopyNode,
  onCutNode,
  onCopyLink,
  onDeleteNode,
}) {
  const [openSubmenu, setOpenSubmenu] = useState(SUBMENUS.NONE);

  useEffect(() => {
    setOpenSubmenu(SUBMENUS.NONE);
  }, [menuState]);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleGlobalClick = () => onClose();
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [menuState, onClose]);

  if (!menuState || !node) return null;

  const isNpc = node.type === NODE_TYPES.NPC;
  const isPlayer = node.type === NODE_TYPES.PLAYER;
  const currentBranch = node.data?.branchValue || null;
  const currentColor = node.data?.color || null;

  // Защита, чтобы меню не уходило за правый/нижний край экрана
  const safeLeft = Math.min(menuState.x, window.innerWidth - 210);
  const safeTop = Math.min(menuState.y, window.innerHeight - 260);

  return (
    <div
      className="node-context-menu"
      style={{ left: safeLeft, top: safeTop }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {isNpc && (
        <>
          <button
            type="button"
            className="context-menu-item"
            onClick={() => {
              onSavePattern(node.data?.charName, node.data?.charTag);
              onClose();
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bookmark size={14} color="#fbbf24" /> В паттерн
            </span>
          </button>

          <div
            className={`context-menu-item ${openSubmenu === SUBMENUS.VALUE ? 'active' : ''}`}
            onMouseEnter={() => setOpenSubmenu(SUBMENUS.VALUE)}
            onClick={() =>
              setOpenSubmenu((prev) => (prev === SUBMENUS.VALUE ? SUBMENUS.NONE : SUBMENUS.VALUE))
            }
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Crown size={14} color="#fbbf24" /> Значение
            </span>
            <ChevronRight size={14} />

            {openSubmenu === SUBMENUS.VALUE && (
              <div className="context-submenu" onClick={(e) => e.stopPropagation()}>
                {BRANCH_VALUES.map((item) => {
                  const isSelected = currentBranch === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onToggleBranchValue(node.id, item.id);
                        onClose();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {item.isCrown && <Crown size={12} color="#fbbf24" />}
                        {item.label}
                      </span>
                      {isSelected && <Check size={13} color="#34d399" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      <button
        type="button"
        className="context-menu-item"
        onMouseEnter={() => setOpenSubmenu(SUBMENUS.NONE)}
        onClick={() => {
          onCopyNode(node.id);
          onClose();
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Copy size={14} /> Копировать
        </span>
      </button>

      <button
        type="button"
        className="context-menu-item"
        onMouseEnter={() => setOpenSubmenu(SUBMENUS.NONE)}
        onClick={() => {
          onCutNode(node.id);
          onClose();
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Scissors size={14} /> Вырезать
        </span>
      </button>

      {isNpc && (
        <div
          className={`context-menu-item ${openSubmenu === SUBMENUS.COLOR ? 'active' : ''}`}
          onMouseEnter={() => setOpenSubmenu(SUBMENUS.COLOR)}
          onClick={() =>
            setOpenSubmenu((prev) => (prev === SUBMENUS.COLOR ? SUBMENUS.NONE : SUBMENUS.COLOR))
          }
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Palette size={14} /> Цвет
          </span>
          <ChevronRight size={14} />

          {openSubmenu === SUBMENUS.COLOR && (
            <div className="context-submenu" onClick={(e) => e.stopPropagation()}>
              {NPC_COLORS.map((col) => {
                const isSelected = currentColor === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onChangeColor(node.id, isSelected ? null : col.id);
                      onClose();
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="color-dot" style={{ backgroundColor: col.border }} />
                      {col.label}
                    </span>
                    {isSelected && <Check size={13} color="#34d399" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(isNpc || isPlayer) && (
        <button
          type="button"
          className="context-menu-item"
          onMouseEnter={() => setOpenSubmenu(SUBMENUS.NONE)}
          onClick={() => {
            onCopyLink(node);
            onClose();
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link2 size={14} color="#38bdf8" /> Скопировать ссылку
          </span>
        </button>
      )}

      <button
        type="button"
        className="context-menu-item danger"
        onMouseEnter={() => setOpenSubmenu(SUBMENUS.NONE)}
        onClick={() => {
          onDeleteNode(node.id);
          onClose();
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Trash2 size={14} /> Удалить
        </span>
      </button>
    </div>
  );
}
