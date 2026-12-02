import { useState, useCallback, useEffect, useRef } from 'react';
import { NODE_TYPES } from './constants';

const MAX_HISTORY_STEPS = 30;

export function useCanvasHistory({
  isActive,
  nodes,
  edges,
  setNodes,
  setEdges,
  attachNodeCallbacks,
  setHasUnsavedChanges,
  onHighlightLinks,
}) {
  const [undoStack, setUndoStack] = useState([]);
  const [warningToast, setWarningToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message) => {
    setWarningToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setWarningToast(null);
    }, 4500);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Сохранение снимка графа в историю
  const pushSnapshot = useCallback(
    (snapshotNodes, snapshotEdges) => {
      const cleanNodes = snapshotNodes.map(({ id, type, position, data }) => ({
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
      const cleanEdges = snapshotEdges.map((e) => ({ ...e }));

      setUndoStack((prev) => [
        ...prev.slice(-(MAX_HISTORY_STEPS - 1)),
        { nodes: cleanNodes, edges: cleanEdges },
      ]);
    },
    []
  );

  // Поиск карточек «Ссылка», которые указывают на удаляемые ноды
  const findReferencingLinkNodes = useCallback(
    (targetIdsSet) => {
      const referencingIds = [];
      for (const n of nodes) {
        if (n.type !== NODE_TYPES.LINK || targetIdsSet.has(n.id)) continue;
        const links = Array.isArray(n.data?.links) ? n.data.links : [];
        const pointsToTarget = links.some((raw) => {
          const clean = (raw || '').trim();
          if (!clean) return false;
          const refId = clean.includes('#') ? clean.split('#').pop() : clean;
          return targetIdsSet.has(refId);
        });
        if (pointsToTarget) {
          referencingIds.push(n.id);
        }
      }
      return referencingIds;
    },
    [nodes]
  );

  // Единая функция безопасного удаления набора нод
  const requestDeleteNodes = useCallback(
    (nodeIdsToDelete) => {
      const idsSet = new Set(nodeIdsToDelete);
      if (idsSet.size === 0) return false;

      // 1. Проверяем, ведут ли на эти ноды ссылки из других веток
      const referencingLinkIds = findReferencingLinkNodes(idsSet);
      if (referencingLinkIds.length > 0) {
        const confirmed = window.confirm(
          'Удаление этого элемента приведет к изменениям в других ветках диалога, вы уверены что хотите удалить данный элемент?'
        );
        if (!confirmed) {
          if (onHighlightLinks) {
            onHighlightLinks(new Set(referencingLinkIds));
          }
          return false;
        }
      }

      // 2. Проверяем, связаны ли удаляемые ноды стрелками с остальными карточками
      const hasExternalEdges = edges.some(
        (e) =>
          (idsSet.has(e.source) && !idsSet.has(e.target)) ||
          (idsSet.has(e.target) && !idsSet.has(e.source))
      );

      // 3. Сохраняем состояние для Ctrl+Z и удаляем
      pushSnapshot(nodes, edges);
      setHasUnsavedChanges(true);
      setNodes((nds) => nds.filter((n) => !idsSet.has(n.id)));
      setEdges((eds) => eds.filter((e) => !idsSet.has(e.source) && !idsSet.has(e.target)));

      if (hasExternalEdges && referencingLinkIds.length === 0) {
        showToast('Удалён элемент, связанный стрелками с другими нодами. Нажмите Ctrl+Z, чтобы вернуть.');
      }
      return true;
    },
    [
      nodes,
      edges,
      findReferencingLinkNodes,
      onHighlightLinks,
      pushSnapshot,
      setHasUnsavedChanges,
      setNodes,
      setEdges,
      showToast,
    ]
  );

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;
    const lastSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setNodes(attachNodeCallbacks(lastSnapshot.nodes));
    setEdges(lastSnapshot.edges);
    setHasUnsavedChanges(true);
    setWarningToast(null);
  }, [undoStack, attachNodeCallbacks, setNodes, setEdges, setHasUnsavedChanges]);

  // Перехват Delete/Backspace и Ctrl+Z на полотне
  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) {
        return;
      }

      // Ctrl+Z / Cmd+Z (на любой раскладке)
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) {
        if (undoStack.length > 0) {
          e.preventDefault();
          undo();
        }
        return;
      }

      // Delete / Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const selectedNodes = nodes.filter((n) => n.selected);
        const selectedEdges = edges.filter((edge) => edge.selected);

        if (selectedNodes.length > 0) {
          e.preventDefault();
          requestDeleteNodes(selectedNodes.map((n) => n.id));
        } else if (selectedEdges.length > 0) {
          e.preventDefault();
          pushSnapshot(nodes, edges);
          const selectedEdgeIds = new Set(selectedEdges.map((edge) => edge.id));
          setEdges((eds) => eds.filter((edge) => !selectedEdgeIds.has(edge.id)));
          setHasUnsavedChanges(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isActive,
    nodes,
    edges,
    undoStack.length,
    undo,
    requestDeleteNodes,
    pushSnapshot,
    setEdges,
    setHasUnsavedChanges,
  ]);

  return {
    requestDeleteNodes,
    saveHistorySnapshot: () => pushSnapshot(nodes, edges),
    undo,
    canUndo: undoStack.length > 0,
    warningToast,
    dismissToast: () => setWarningToast(null),
  };
}
