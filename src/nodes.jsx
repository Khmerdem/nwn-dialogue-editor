import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { User, MessageSquare, Crown, Link2, Plus, X, ClipboardPaste } from 'lucide-react';
import { NODE_TYPES, NPC_COLORS, MAX_LINKS_PER_NODE } from './constants';

export function NpcNode({ id, data }) {
  const colorPreset = NPC_COLORS.find((c) => c.id === data.color) || null;
  const branchValue = data.branchValue || null;

  const customCardStyle = colorPreset
    ? {
        borderColor: colorPreset.border,
        backgroundColor: colorPreset.bg,
      }
    : undefined;

  const customHeaderStyle = colorPreset
    ? {
        backgroundColor: colorPreset.headerBg,
        borderBottomColor: colorPreset.border,
      }
    : undefined;

  return (
    <div
      className={`custom-node ${data.isSearchMatch ? 'search-match' : ''}`}
      style={customCardStyle}
    >
      <Handle type="target" position={Position.Top} />
      <div className="node-header" style={customHeaderStyle}>
        <span>РЕПЛИКА НПС</span>
        {branchValue === 'start' && (
          <span className="node-badge" title="Старт диалога">
            <Crown size={12} />
          </span>
        )}
        {branchValue && branchValue !== 'start' && (
          <span className="node-badge" title={`Старт ветки ${branchValue}`}>
            {branchValue}
          </span>
        )}
      </div>
      <div className="node-body">
        <div className="node-row">
          <input
            className="node-input nodrag"
            placeholder="Имя персонажа"
            value={data.charName || ''}
            onChange={(e) => data.onChange(id, 'charName', e.target.value)}
          />
          <input
            className="node-input nodrag"
            style={{ fontFamily: 'monospace' }}
            placeholder="Tag (напр. npc_guard)"
            value={data.charTag || ''}
            onChange={(e) => data.onChange(id, 'charTag', e.target.value)}
          />
        </div>
        <textarea
          className="node-textarea nodrag"
          placeholder="Текст реплики персонажа..."
          value={data.text || ''}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

export function PlayerNode({ id, data }) {
  return (
    <div className={`custom-node player-node ${data.isSearchMatch ? 'search-match' : ''}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>ОТВЕТ ИГРОКА</span>
        <User size={14} />
      </div>
      <div className="node-body">
        <input
          className="node-input nodrag"
          style={{ fontFamily: 'monospace', color: '#5eead4' }}
          placeholder="Проверка / Условие (напр. [Persuade DC 15])"
          value={data.condition || ''}
          onChange={(e) => data.onChange(id, 'condition', e.target.value)}
        />
        <textarea
          className="node-textarea nodrag"
          placeholder="Вариант ответа игрока..."
          value={data.text || ''}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

export function CommentNode({ id, data }) {
  return (
    <div className={`custom-node comment-node ${data.isSearchMatch ? 'search-match' : ''}`}>
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Left} id="left" />
      <div className="node-header">
        <span>КОММЕНТАРИЙ</span>
        <MessageSquare size={13} />
      </div>
      <div className="node-body">
        <textarea
          className="node-textarea nodrag"
          placeholder="Заметка сценариста, пометка по квесту..."
          value={data.text || ''}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
}

export function LinkNode({ id, data }) {
  const links = Array.isArray(data.links) && data.links.length > 0 ? data.links : [''];

  const updateLinkAt = (index, value) => {
    const next = [...links];
    next[index] = value;
    data.onChange(id, 'links', next);
  };

  const removeLinkAt = (index) => {
    if (links.length === 1) {
      data.onChange(id, 'links', ['']);
      return;
    }
    const next = links.filter((_, i) => i !== index);
    data.onChange(id, 'links', next);
  };

  const addLinkSlot = () => {
    if (links.length >= MAX_LINKS_PER_NODE) return;
    data.onChange(id, 'links', [...links, '']);
  };

  const pasteFromClipboard = async (index) => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) updateLinkAt(index, text.trim());
    } catch {
      // Если браузер заблокировал чтение буфера, пользователь может нажать Ctrl+V прямо в поле
    }
  };

  return (
    <div className={`custom-node link-node ${data.isSearchMatch ? 'search-match' : ''}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>
          ССЫЛКА ({links.length}/{MAX_LINKS_PER_NODE})
        </span>
        <Link2 size={13} />
      </div>
      <div className="node-body">
        <div className="links-scroll-list nodrag">
          {links.map((linkVal, idx) => (
            <div key={idx} className="link-slot-row">
              <input
                className="node-input nodrag"
                style={{ fontFamily: 'monospace', fontSize: '12px' }}
                placeholder={`Ссылка #${idx + 1}...`}
                value={linkVal}
                onChange={(e) => updateLinkAt(idx, e.target.value)}
              />
              <button
                type="button"
                className="icon-btn"
                title="Вставить из буфера обмена"
                onClick={() => pasteFromClipboard(idx)}
              >
                <ClipboardPaste size={13} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Очистить или удалить слот"
                onClick={() => removeLinkAt(idx)}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>

        {links.length < MAX_LINKS_PER_NODE && (
          <button
            type="button"
            className="btn nodrag"
            style={{ width: '100%', justifyContent: 'center', padding: '5px', fontSize: '11px' }}
            onClick={addLinkSlot}
          >
            <Plus size={12} /> Добавить слот ({links.length}/{MAX_LINKS_PER_NODE})
          </button>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

export const NODE_COMPONENTS = {
  [NODE_TYPES.NPC]: NpcNode,
  [NODE_TYPES.PLAYER]: PlayerNode,
  [NODE_TYPES.COMMENT]: CommentNode,
  [NODE_TYPES.LINK]: LinkNode,
};
