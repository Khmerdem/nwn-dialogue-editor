import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Panel, useReactFlow } from '@xyflow/react';
import { Search, X, ChevronUp, ChevronDown, FileText } from 'lucide-react';
import { NODE_TYPES } from './constants';

const SEARCH_ZOOM_LEVEL = 1.1;
const FOCUS_DURATION_MS = 350;

export function NodeSearchBar({ nodes, onHighlightChange }) {
  const [query, setQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const { setCenter } = useReactFlow();
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const totalDialogueChars = useMemo(
    () =>
      nodes.reduce((sum, node) => {
        if (node.type !== NODE_TYPES.NPC && node.type !== NODE_TYPES.PLAYER) {
          return sum;
        }
        return sum + (node.data?.text || '').length;
      }, 0),
    [nodes]
  );

  const normalized = query.trim().toLowerCase();

  const matchedIds = useMemo(() => {
    if (!normalized) return [];
    return nodes
      .filter((node) => {
        const { text, charName, charTag, condition } = node.data || {};
        return [text, charName, charTag, condition].some(
          (field) => typeof field === 'string' && field.toLowerCase().includes(normalized)
        );
      })
      .map((n) => n.id);
  }, [nodes, normalized]);

  const matchedKey = matchedIds.join(',');

  useEffect(() => {
    onHighlightChange(new Set(matchedIds));
    setCurrentIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedKey, onHighlightChange]);

  useEffect(() => {
    if (matchedIds.length === 0) return;
    const targetId = matchedIds[currentIndex] || matchedIds[0];
    const targetNode = nodesRef.current.find((n) => n.id === targetId);
    if (!targetNode) return;

    const width = targetNode.measured?.width || 300;
    const height = targetNode.measured?.height || 140;

    setCenter(
      targetNode.position.x + width / 2,
      targetNode.position.y + height / 2,
      { zoom: SEARCH_ZOOM_LEVEL, duration: FOCUS_DURATION_MS }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, matchedKey, setCenter]);

  const handleStep = (direction) => {
    if (matchedIds.length === 0) return;
    setCurrentIndex((prev) => (prev + direction + matchedIds.length) % matchedIds.length);
  };

  return (
    <Panel
      position="top-right"
      style={{ margin: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}
    >
      <div
        className="node-search-panel"
        style={{ padding: '7px 11px', fontSize: '12px', color: '#cbd2d9' }}
        title="Общее количество символов во всех репликах НПС и Игрока (комментарии и ссылки не учитываются)"
      >
        <FileText size={14} color="#fbbf24" />
        <span>Символов: {totalDialogueChars.toLocaleString('ru-RU')}</span>
      </div>

      <div className="node-search-panel">
        <Search size={15} color="#9aa5b1" />
        <input
          className="node-search-input"
          type="text"
          placeholder="Поиск по тексту нод..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleStep(e.shiftKey ? -1 : 1);
            }
          }}
        />

        {normalized && (
          <>
            <span className="node-search-count">
              {matchedIds.length > 0 ? `${currentIndex + 1} из ${matchedIds.length}` : '0'}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => handleStep(-1)}
              disabled={matchedIds.length === 0}
              title="Предыдущее совпадение"
            >
              <ChevronUp size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => handleStep(1)}
              disabled={matchedIds.length === 0}
              title="Следующее совпадение"
            >
              <ChevronDown size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setQuery('')}
              title="Очистить поиск"
            >
              <X size={14} />
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}
