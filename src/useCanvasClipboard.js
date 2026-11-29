import { useEffect, useRef } from 'react';
import { MarkerType } from '@xyflow/react';
import { CANVAS_CONFIG } from './constants';

const PASTE_OFFSET = 40;

export function useCanvasClipboard({
  isActive,
  nodes,
  edges,
  setNodes,
  setEdges,
  attachNodeCallbacks,
  setHasUnsavedChanges,
}) {
  const clipboardRef = useRef({ nodes: [], edges: [] });

  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (e) => {
      // Не перехватываем Ctrl+C/V/X, если пользователь печатает текст внутри карточки или поля ввода
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();

      // Копирование (Ctrl + C) или Вырезание (Ctrl + X)
      if (key === 'c' || key === 'x') {
        const selectedNodes = nodes.filter((n) => n.selected);
        if (selectedNodes.length === 0) return;

        e.preventDefault();
        const selectedIds = new Set(selectedNodes.map((n) => n.id));
        const selectedEdges = edges.filter(
          (edge) => selectedIds.has(edge.source) && selectedIds.has(edge.target)
        );

        clipboardRef.current = {
          nodes: selectedNodes.map((n) => ({
            ...n,
            data: {
              charName: n.data.charName,
              charTag: n.data.charTag,
              condition: n.data.condition,
              text: n.data.text,
            },
          })),
          edges: selectedEdges.map((edge) => ({ ...edge })),
        };

        if (key === 'x') {
          setNodes((nds) => nds.filter((n) => !selectedIds.has(n.id)));
          setEdges((eds) =>
            eds.filter((edge) => !selectedIds.has(edge.source) && !selectedIds.has(edge.target))
          );
          setHasUnsavedChanges(true);
        }
      }

      // Вставка (Ctrl + V)
      if (key === 'v') {
        const { nodes: copiedNodes, edges: copiedEdges } = clipboardRef.current;
        if (copiedNodes.length === 0) return;

        e.preventDefault();
        const idMap = new Map();
        const timestamp = Date.now();

        const rawNewNodes = copiedNodes.map((node, index) => {
          const newId = `node_${timestamp}_${index}`;
          idMap.set(node.id, newId);
          return {
            ...node,
            id: newId,
            selected: true,
            position: {
              x: node.position.x + PASTE_OFFSET,
              y: node.position.y + PASTE_OFFSET,
            },
          };
        });

        const preparedNodes = attachNodeCallbacks(rawNewNodes);

        const newEdges = copiedEdges.map((edge, index) => ({
          ...edge,
          id: `edge_${timestamp}_${index}`,
          source: idMap.get(edge.source),
          target: idMap.get(edge.target),
          selected: true,
          type: 'smoothstep',
          style: { stroke: CANVAS_CONFIG.EDGE_COLOR, strokeWidth: CANVAS_CONFIG.EDGE_WIDTH },
          markerEnd: { type: MarkerType.ArrowClosed, color: CANVAS_CONFIG.EDGE_COLOR },
        }));

        // Сдвигаем буфер еще чуть дальше, чтобы повторный Ctrl+V не накладывался ровно поверх
        clipboardRef.current = {
          nodes: rawNewNodes,
          edges: newEdges,
        };

        setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...preparedNodes]);
        setEdges((eds) => [...eds.map((ed) => ({ ...ed, selected: false })), ...newEdges]);
        setHasUnsavedChanges(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, nodes, edges, setNodes, setEdges, attachNodeCallbacks, setHasUnsavedChanges]);
}
