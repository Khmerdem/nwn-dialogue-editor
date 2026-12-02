import React, { useState, useRef, useEffect } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Link2, Plus, Trash2, Navigation } from 'lucide-react';
import { MAX_LINKS_PER_NODE } from './constants';

function LinkSlotInput({ value, onChange, placeholder }) {
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  return (
    <div
      style={{ flex: 1, minWidth: 0, cursor: isEditing ? 'text' : 'grab' }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
    >
      <input
        ref={inputRef}
        className={`node-input ${isEditing ? 'nodrag' : ''}`}
        style={{
          width: '100%',
          fontFamily: 'monospace',
          fontSize: '11px',
          padding: '5px 8px',
          pointerEvents: isEditing ? 'auto' : 'none',
          userSelect: isEditing ? 'text' : 'none',
          outline: isEditing ? undefined : 'none',
          borderColor: isEditing ? undefined : '#2d323e',
          boxShadow: isEditing ? undefined : 'none',
        }}
        tabIndex={isEditing ? 0 : -1}
        readOnly={!isEditing}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onBlur={() => setIsEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setIsEditing(false);
          }
        }}
      />
    </div>
  );
}

export function LinkNode({ id, data }) {
  const links = Array.isArray(data.links) && data.links.length > 0 ? data.links : [''];

  const updateLinks = (nextLinks) => {
    data.onChange(id, 'links', nextLinks);
  };

  const handleLinkChange = (index, val) => {
    const next = [...links];
    next[index] = val;
    updateLinks(next);
  };

  const handleAddSlot = () => {
    if (links.length >= MAX_LINKS_PER_NODE) return;
    updateLinks([...links, '']);
  };

  const handleRemoveSlot = (index) => {
    if (links.length <= 1) {
      updateLinks(['']);
      return;
    }
    updateLinks(links.filter((_, i) => i !== index));
  };

  return (
    <div className={`custom-node link-node ${data.isSearchMatch ? 'search-match' : ''}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>
          ССЫЛКА ({links.length}/{MAX_LINKS_PER_NODE})
        </span>
        <Link2 size={14} />
      </div>
      <div className="node-body">
        {links.map((linkVal, idx) => (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <LinkSlotInput
              placeholder="имя_файла#node_..."
              value={linkVal}
              onChange={(e) => handleLinkChange(idx, e.target.value)}
            />
            <button
              type="button"
              className="icon-btn nodrag"
              title="Перейти к указанной ноде"
              disabled={!linkVal.trim()}
              style={{ opacity: linkVal.trim() ? 1 : 0.35 }}
              onClick={() => data.onNavigateToLink && data.onNavigateToLink(linkVal)}
            >
              <Navigation size={13} color="#38bdf8" />
            </button>
            <button
              type="button"
              className="icon-btn nodrag"
              title="Удалить слот ссылки"
              onClick={() => handleRemoveSlot(idx)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}

        {links.length < MAX_LINKS_PER_NODE && (
          <button
            type="button"
            className="btn nodrag"
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '4px 8px',
              fontSize: '11px',
              marginTop: '2px',
            }}
            onClick={handleAddSlot}
          >
            <Plus size={12} /> Добавить ссылку
          </button>
        )}
      </div>
    </div>
  );
}
