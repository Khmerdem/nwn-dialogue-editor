import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Panel, useReactFlow } from '@xyflow/react';
import { Search, X, ChevronUp, ChevronDown, FileText } from 'lucide-react';
import { NODE_TYPES } from './constants';

const SEARCH_ZOOM_LEVEL = 1.1;
const FOCUS_DURATION_MS = 350;

export function NodeSearchBar({ nodes, onHighlightChange }) {
  const [query, setQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const { setCenter, setNodes } = useReactFlow();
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

  // Собираем все реплики НПС с назначенным номером ветки (1, 2, 3...) и сортируем по возрастанию
  const branchNodes = useMemo(
    () =>
      nodes
        .filter(
          (node) =>
            node.type === NODE_TYPES.NPC &&
            node.data?.branchValue &&
            !Number.isNaN(Number(node.data.branchValue))
        )
        .sort((a, b) => Number(a.data.branchValue) - Number(b.data.branchValue)),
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

  const focusCameraOnNode = (targetNode, selectIt = false) => {
    if (!targetNode) return;
    const width = targetNode.measured?.width || 300;
    const height = targetNode.measured?.height || 140;

    setCenter(
      targetNode.position.x + width / 2,
      targetNode.position.y + height / 2,
      { zoom: SEARCH_ZOOM_LEVEL, duration: FOCUS_DURATION_MS }
    );

    if (selectIt) {
      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          selected: n.id === targetNode.id,
        }))
      );
    }
  };

  useEffect(() => {
    if (matchedIds.length === 0) return;
    const targetId = matchedIds[currentIndex] || matchedIds[0];
    const targetNode = nodesRef.current.find((n) => n.id === targetId);
    focusCameraOnNode(targetNode, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, matchedKey, setCenter]);

  const handleStep = (direction) => {
    if (matchedIds.length === 0) return;
    setCurrentIndex((prev) => (prev + direction + matchedIds.length) % matchedIds.length);
  };

  return (
    <Panel
      position="top-right"
      style={{
        margin: '16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
      }}
    >
      {/* Верхний ряд: счётчик символов и строка поиска */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
      </div>

      {/* Нижний блок: быстрые кнопки перехода к стартовым веткам (1, 2, 3...) в два ряда */}
      {branchNodes.length > 0 && (
        <div
          className="node-search-panel"
          style={{
            padding: '6px 8px',
            display: 'grid',
            gridAutoFlow: 'column',
            gridTemplateRows: branchNodes.length > 1 ? 'repeat(2, auto)' : 'auto',
            gap: '5px',
            maxWidth: '380px',
            overflowX: 'auto',
          }}
          title="Быстрый переход к стартовым репликам веток"
        >
          {branchNodes.map((bNode) => (
            <button
              key={bNode.id}
              type="button"
              onClick={() => focusCameraOnNode(bNode, true)}
              title={`Перейти к ветке ${bNode.data.branchValue}${
                bNode.data.charName ? ` (${bNode.data.charName})` : ''
              }`}
              style={{
                minWidth: '28px',
                height: '24px',
                padding: '0 7px',
                borderRadius: '5px',
                border: '1px solid #d97706',
                backgroundColor: '#292218',
                color: '#fbbf24',
                fontSize: '12px',
                fontWeight: 600,
                fontFamily: 'monospace',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {bNode.data.branchValue}
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}
