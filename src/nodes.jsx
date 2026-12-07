import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';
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

function placeCaretAtPoint(el, clientX, clientY) {
  if (!el) return;
  el.focus();

  try {
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(clientX, clientY);
      if (pos && typeof pos.offset === 'number') {
        el.setSelectionRange(pos.offset, pos.offset);
        return;
      }
    }
    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(clientX, clientY);
      if (range && typeof range.startOffset === 'number') {
        el.setSelectionRange(range.startOffset, range.startOffset);
      }
    }
  } catch {
    // fallback: курсор остаётся в позиции по умолчанию
  }
}

function DoubleClickInput({ value, onChange, placeholder, style }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(value || '');
  const inputRef = useRef(null);
  const clickCoordsRef = useRef(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftValue(value || '');
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      const coords = clickCoordsRef.current;
      if (coords) {
        placeCaretAtPoint(inputRef.current, coords.x, coords.y);
        clickCoordsRef.current = null;
      } else {
        inputRef.current.focus();
      }
    }
  }, [isEditing]);

  const commitValue = (nextVal) => {
    if (nextVal !== (value || '')) {
      onChange({ target: { value: nextVal } });
    }
  };

  return (
    <div
      style={{ flex: 1, minWidth: 0, cursor: isEditing ? 'text' : 'grab' }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        clickCoordsRef.current = { x: e.clientX, y: e.clientY };
        setDraftValue(value || '');
        setIsEditing(true);
      }}
    >
      <input
        ref={inputRef}
        className={`node-input ${isEditing ? 'nodrag' : ''}`}
        style={{
          ...style,
          width: '100%',
          pointerEvents: isEditing ? 'auto' : 'none',
          userSelect: isEditing ? 'text' : 'none',
          outline: isEditing ? undefined : 'none',
          borderColor: isEditing ? undefined : '#2d323e',
          boxShadow: isEditing ? undefined : 'none',
        }}
        tabIndex={isEditing ? 0 : -1}
        readOnly={!isEditing}
        placeholder={placeholder}
        value={isEditing ? draftValue : value || ''}
        onChange={(e) => {
          setDraftValue(e.target.value);
        }}
        onBlur={() => {
          commitValue(draftValue);
          setIsEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Enter') {
            commitValue(draftValue);
            setIsEditing(false);
          }
        }}
      />
    </div>
  );
}

function AutoGrowTextarea({ value, onChange, placeholder }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState(value || '');
  const textareaRef = useRef(null);
  const clickCoordsRef = useRef(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftValue(value || '');
    }
  }, [value, isEditing]);

  const displayedValue = isEditing ? draftValue : value || '';

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const prevStart = el.selectionStart;
    const prevEnd = el.selectionEnd;
    el.style.height = 'auto';
    el.style.height = `${Math.max(64, el.scrollHeight)}px`;
    if (isEditing && document.activeElement === el && typeof prevStart === 'number') {
      el.setSelectionRange(prevStart, prevEnd);
    }
  }, [displayedValue, isEditing]);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const coords = clickCoordsRef.current;
      if (coords) {
        placeCaretAtPoint(textareaRef.current, coords.x, coords.y);
        clickCoordsRef.current = null;
      } else {
        textareaRef.current.focus();
      }
    }
  }, [isEditing]);

  const commitValue = (nextVal) => {
    if (nextVal !== (value || '')) {
      onChange({ target: { value: nextVal } });
    }
  };

  return (
    <div
      style={{ width: '100%', cursor: isEditing ? 'text' : 'grab' }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        clickCoordsRef.current = { x: e.clientX, y: e.clientY };
        setDraftValue(value || '');
        setIsEditing(true);
      }}
    >
      <textarea
        ref={textareaRef}
        className={`node-textarea ${isEditing ? 'nodrag' : ''}`}
        style={{
          width: '100%',
          overflow: 'hidden',
          resize: 'none',
          minHeight: '64px',
          pointerEvents: isEditing ? 'auto' : 'none',
          userSelect: isEditing ? 'text' : 'none',
          outline: isEditing ? undefined : 'none',
          borderColor: isEditing ? undefined : '#2d323e',
          boxShadow: isEditing ? undefined : 'none',
        }}
        tabIndex={isEditing ? 0 : -1}
        readOnly={!isEditing}
        placeholder={placeholder}
        value={displayedValue}
        onChange={(e) => {
          setDraftValue(e.target.value);
        }}
        onBlur={() => {
          commitValue(draftValue);
          setIsEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            commitValue(draftValue);
            setIsEditing(false);
          }
        }}
      />
    </div>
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
          <DoubleClickInput
            placeholder="Имя персонажа"
            value={data.charName || ''}
            onChange={(e) => data.onChange(id, 'charName', e.target.value)}
          />
          <DoubleClickInput
            style={{ fontFamily: 'monospace' }}
            placeholder="Tag (напр. npc_guard)"
            value={data.charTag || ''}
            onChange={(e) => data.onChange(id, 'charTag', e.target.value)}
          />
        </div>
        <AutoGrowTextarea
          placeholder="Дважды кликните для ввода текста..."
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
        <DoubleClickInput
          style={{ fontFamily: 'monospace', color: '#5eead4' }}
          placeholder="Проверка / Условие (напр. [Persuade DC 15])"
          value={data.condition || ''}
          onChange={(e) => data.onChange(id, 'condition', e.target.value)}
        />
        <AutoGrowTextarea
          placeholder="Дважды кликните для ввода ответа..."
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
          placeholder="Дважды кликните для ввода заметки..."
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
