import { LAYOUT_CONFIG } from './constants';

export function computeAutoLayout(nodes, edges) {
  if (!nodes || nodes.length === 0) return nodes;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map(nodes.map((n) => [n.id, []]));
  const inDegree = new Map(nodes.map((n) => [n.id, 0]));

  edges.forEach((edge) => {
    if (nodeMap.has(edge.source) && nodeMap.has(edge.target) && edge.source !== edge.target) {
      childrenMap.get(edge.source).push(edge.target);
      inDegree.set(edge.target, inDegree.get(edge.target) + 1);
    }
  });

  // Сортируем детей слева направо по их текущей X-координате, чтобы сохранить логический порядок веток
  childrenMap.forEach((childIds) => {
    childIds.sort((a, b) => (nodeMap.get(a)?.position.x || 0) - (nodeMap.get(b)?.position.x || 0));
  });

  // Находим корневые узлы (в которые не ведут стрелки)
  let roots = nodes.filter((n) => inDegree.get(n.id) === 0).map((n) => n.id);
  if (roots.length === 0) {
    roots = [nodes[0].id];
  }
  roots.sort((a, b) => (nodeMap.get(a)?.position.x || 0) - (nodeMap.get(b)?.position.x || 0));

  // Распределяем узлы по уровням глубины (BFS с защитой от циклов)
  const visited = new Set();
  const levels = [];
  let queue = roots.map((id) => ({ id, depth: 0 }));

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);

    if (!levels[depth]) levels[depth] = [];
    levels[depth].push(id);

    const children = childrenMap.get(id) || [];
    children.forEach((childId) => {
      if (!visited.has(childId)) {
        queue.push({ id: childId, depth: depth + 1 });
      }
    });
  }

  // Добавляем непривязанные («висящие») карточки в самый нижний ряд
  const unvisited = nodes.filter((n) => !visited.has(n.id)).map((n) => n.id);
  if (unvisited.length > 0) {
    levels.push(unvisited);
  }

  // Вычисляем новые координаты: центрируем каждый уровень относительно самого широкого ряда
  const stepX = LAYOUT_CONFIG.NODE_WIDTH + LAYOUT_CONFIG.HORIZONTAL_GAP;
  const maxRowCount = Math.max(...levels.map((row) => row.length));
  const totalCanvasWidth = maxRowCount * stepX;

  const newPositions = new Map();
  levels.forEach((rowIds, depth) => {
    const rowWidth = rowIds.length * stepX;
    const offsetX = LAYOUT_CONFIG.START_X + (totalCanvasWidth - rowWidth) / 2;
    const posY = LAYOUT_CONFIG.START_Y + depth * LAYOUT_CONFIG.VERTICAL_GAP;

    rowIds.forEach((id, index) => {
      newPositions.set(id, {
        x: Math.round(offsetX + index * stepX),
        y: Math.round(posY),
      });
    });
  });

  return nodes.map((node) => ({
    ...node,
    position: newPositions.get(node.id) || node.position,
  }));
}
