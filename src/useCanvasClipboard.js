import { useState, useCallback, useEffect } from 'react';
import { MarkerType } from '@xyflow/react';
import { CANVAS_CONFIG } from './constants';

const PASTE_OFFSET_PX = 40;

export function useCanvasClipboard({
  isActive,
  nodes,
  edges,
  setNodes,
  setEdges,
  attachNodeCallbacks,
  setHasUnsavedChanges,
  saveHistorySnapshot,
}) {
  const [clipboard, setClipboard] = useState(null); // { nodes: [], edges: [] }

  const copySelection = useCallback(
    (explicitNodeIds = null, shouldCut = false) => {
      const targetIds = explicitNodeIds
        ? new Set(explicitNodeIds)
        : new Set(nodes.filter((n) => n.selected).map((n) => n.id));

      if (targetIds.size === 0) return;

      const copiedNodes = nodes
        .filter((n) => targetIds.has(n.id))
        .map(({ id, type, position, data }) => ({
          id,
          type,
          position: { ...position },
          data: {
            charName: data.charName,
            charTag: data.charTag,
            condition: data.condition,
            text: data.text,
            color: data.color,
            branchValue: data.branchValue,
            links: Array.isArray(data.links) ? [...data.links] : data.links,
          },
        }));

      const copiedEdges = edges
        .filter((e) => targetIds.has(e.source) && targetIds.has(e.target))
        .map((e) => ({
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
        }));

      setClipboard({ nodes: copiedNodes, edges: copiedEdges });

      if (shouldCut) {
        if (saveHistorySnapshot) saveHistorySnapshot();
        setNodes((nds) => nds.filter((n) => !targetIds.has(n.id)));
        setEdges((eds) => eds.filter((e) => !targetIds.has(e.source) && !targetIds.has(e.target)));
        setHasUnsavedChanges(true);
      }
    },
    [nodes, edges, setNodes, setEdges, setHasUnsavedChanges, saveHistorySnapshot]
  );

  const pasteClipboard = useCallback(() => {
    if (!clipboard || clipboard.nodes.length === 0) return;

    if (saveHistorySnapshot) saveHistorySnapshot();

    const timestamp = Date.now();
    const idMap = new Map();

    const newRawNodes = clipboard.nodes.map((item, idx) => {
      const newId = `node_${timestamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      idMap.set(item.id, newId);
      return {
        id: newId,
        type: item.type,
        position: {
          x: item.position.x + PASTE_OFFSET_PX,
          y: item.position.y + PASTE_OFFSET_PX,
        },
        selected: true,
        data: {
          ...item.data,
          links: Array.isArray(item.data.links) ? [...item.data.links] : item.data.links,
        },
      };
    });

    const newEdges = clipboard.edges
      .map((e, idx) => {
        const mappedSource = idMap.get(e.source);
        const mappedTarget = idMap.get(e.target);
        if (!mappedSource || !mappedTarget) return null;
        return {
          id: `edge_${timestamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          source: mappedSource,
          target: mappedTarget,
          sourceHandle: e.sourceHandle,
          targetHandle: e.targetHandle,
          type: 'smoothstep',
          animated: false,
          style: { stroke: CANVAS_CONFIG.EDGE_COLOR, strokeWidth: CANVAS_CONFIG.EDGE_WIDTH },
          markerEnd: { type: MarkerType.ArrowClosed, color: CANVAS_CONFIG.EDGE_COLOR },
        };
      })
      .filter(Boolean);

    const hydratedNodes = attachNodeCallbacks(newRawNodes);

    setNodes((nds) => [
      ...nds.map((n) => (n.selected ? { ...n, selected: false } : n)),
      ...hydratedNodes,
    ]);
    if (newEdges.length > 0) {
      setEdges((eds) => [...eds, ...newEdges]);
    }

    setClipboard((prev) =>
      prev
        ? {
            ...prev,
            nodes: prev.nodes.map((n) => ({
              ...n,
              position: {
                x: n.position.x + PASTE_OFFSET_PX,
                y: n.position.y + PASTE_OFFSET_PX,
              },
            })),
          }
        : null
    );

    setHasUnsavedChanges(true);
  }, [clipboard, attachNodeCallbacks, setNodes, setEdges, setHasUnsavedChanges, saveHistorySnapshot]);

  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) {
        return;
      }

      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

      if (e.code === 'KeyC') {
        e.preventDefault();
        copySelection(null, false);
      } else if (e.code === 'KeyX') {
        e.preventDefault();
        copySelection(null, true);
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        pasteClipboard();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, copySelection, pasteClipboard]);

  return {
    copyNodeById: (nodeId) => copySelection([nodeId], false),
    cutNodeById: (nodeId) => copySelection([nodeId], true),
  };
}
