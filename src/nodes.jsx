import React, { useRef, useLayoutEffect } from 'react';
import { Handle, Position } from '@xyflow/react';
import { User, MessageSquare, Crown } from 'lucide-react';
import { NODE_TYPES, NPC_COLORS } from './constants';
import { LinkNode } from './LinkNode';

const charCountStyle = {
  fontSize: '10px',
  color: '#7b8794',
  textAlign: 'right',
  marginTop: '2px',
  fontFamily: 'monospace',
};

function AutoGrowTextarea({ value, onChange, placeholder }) {
  const textareaRef = useRef(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(64, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      className="node-textarea nodrag"
      style={{ overflow: 'hidden', resize: 'none', minHeight: '64px' }}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
    />
  );
}

export function NpcNode({ id, data }) {
  const colorPreset = NPC_COLORS.find((c) => c.id === data.color) || null;
  const branchValue = data.branchValue || null;
  const textValue = data.text || '';

  const customCardStyle = colorPreset
    ? { borderColor: colorPreset.border, backgroundColor: colorPreset.bg }
    : undefined;

  const customHeaderStyle = colorPreset
    ? { backgroundColor: colorPreset.headerBg, borderBottomColor: colorPreset.border }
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
        <AutoGrowTextarea
          placeholder="Текст реплики персонажа..."
          value={textValue}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
        <div style={charCountStyle}>{textValue.length} симв.</div>
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

export function PlayerNode({ id, data }) {
  const textValue = data.text || '';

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
        <AutoGrowTextarea
          placeholder="Вариант ответа игрока..."
          value={textValue}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
        <div style={charCountStyle}>{textValue.length} симв.</div>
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
        <AutoGrowTextarea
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

export const NODE_COMPONENTS = {
  [NODE_TYPES.NPC]: NpcNode,
  [NODE_TYPES.PLAYER]: PlayerNode,
  [NODE_TYPES.COMMENT]: CommentNode,
  [NODE_TYPES.LINK]: LinkNode,
};
