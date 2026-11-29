import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Bookmark, User } from 'lucide-react';
import { NODE_TYPES } from './constants';

export function NpcNode({ id, data }) {
  return (
    <div className="custom-node">
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>РЕПЛИКА НПС</span>
        <button
          className="save-pattern-btn"
          title="Сохранить Имя и Тег как шаблон"
          onClick={() => data.onSavePattern(data.charName, data.charTag)}
        >
          <Bookmark size={12} /> В паттерн
        </button>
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
    <div className="custom-node player-node">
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

export const NODE_COMPONENTS = {
  [NODE_TYPES.NPC]: NpcNode,
  [NODE_TYPES.PLAYER]: PlayerNode,
};
