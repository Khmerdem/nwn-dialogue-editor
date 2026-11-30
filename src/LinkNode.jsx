import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Link2, Plus, X, ExternalLink } from 'lucide-react';
import { MAX_LINKS_PER_NODE } from './constants';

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
                title="Перейти к указанной ноде"
                disabled={!linkVal.trim()}
                onClick={() => data.onNavigateToLink && data.onNavigateToLink(linkVal)}
              >
                <ExternalLink size={13} color={linkVal.trim() ? '#38bdf8' : '#64748b'} />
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
