import { useEffect, useRef, useCallback } from 'react';
import { MarkerType } from '@xyflow/react';
import { CANVAS_CONFIG } from './constants';

const PASTE_OFFSET = 40;

const cloneNodeData = (data) => ({
  charName: data.charName,
  charTag: data.charTag,
  condition: data.condition,
  text: data.text,
  color: data.color,
  branchValue: data.branchValue,
  links: Array.isArray(data.links) ? [...data.links] : undefined,
});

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

  const copyOrCutSelection = useCallback(
    (isCut, explicitNodeId = null) => {
      const targetNodes = explicitNodeId
        ? nodes.filter((n) => n.id === explicitNodeId || n.selected)
        : nodes.filter((n) => n.selected);

      if (targetNodes.length === 0) return;

      const selectedIds = new Set(targetNodes.map((n) => n.id));
      const selectedEdges = edges.filter(
        (edge) => selectedIds.has(edge.source) && selectedIds.has(edge.target)
      );

      clipboardRef.current = {
        nodes: targetNodes.map((n) => ({
          ...n,
          data: cloneNodeData(n.data),
        })),
        edges: selectedEdges.map((edge) => ({ ...edge })),
      };

      if (isCut) {
        setNodes((nds) => nds.filter((n) => !selectedIds.has(n.id)));
        setEdges((eds) =>
          eds.filter((edge) => !selectedIds.has(edge.source) && !selectedIds.has(edge.target))
        );
        setHasUnsavedChanges(true);
      }
    },
    [nodes, edges, setNodes, setEdges, setHasUnsavedChanges]
  );

  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();

      if (key === 'c' || key === 'x') {
        const selectedNodes = nodes.filter((n) => n.selected);
        if (selectedNodes.length === 0) return;
        e.preventDefault();
        copyOrCutSelection(key === 'x');
      }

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
  }, [isActive, nodes, copyOrCutSelection, setNodes, setEdges, attachNodeCallbacks, setHasUnsavedChanges]);

  return {
    copyNodeById: (nodeId) => copyOrCutSelection(false, nodeId),
    cutNodeById: (nodeId) => copyOrCutSelection(true, nodeId),
  };
}
