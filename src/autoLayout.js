import { NODE_TYPES } from './constants';

const NODE_WIDTH = 320;
const HORIZONTAL_GAP = 70;
const VERTICAL_GAP = 95;
const BRANCH_BLOCK_GAP = 160;
const START_X = 80;
const START_Y = 80;

function estimateNodeHeight(node) {
  if (node.measured?.height && node.measured.height > 40) {
    return node.measured.height;
  }

  if (node.type === NODE_TYPES.LINK) {
    const slots = Array.isArray(node.data?.links) ? node.data.links.length : 1;
    return 95 + slots * 34;
  }

  const text = node.data?.text || '';
  const explicitLines = text.split('\n');
  let wrappedLines = 0;
  for (const line of explicitLines) {
    wrappedLines += Math.max(1, Math.ceil(line.length / 34));
  }
  const textareaHeight = Math.max(64, wrappedLines * 19 + 16);
  const headerAndInputs = node.type === NODE_TYPES.COMMENT ? 52 : 98;
  return headerAndInputs + textareaHeight;
}

export function computeAutoLayout(nodes, edges) {
  if (!nodes || nodes.length === 0) return nodes;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map();
  const incomingCount = new Map();

  for (const n of nodes) {
    childrenMap.set(n.id, []);
    incomingCount.set(n.id, 0);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    childrenMap.get(edge.source).push(edge.target);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
  }

  // Сортируем детей слева направо для стабильного порядка
  for (const [, targets] of childrenMap.entries()) {
    targets.sort((idA, idB) => {
      const a = nodeMap.get(idA);
      const b = nodeMap.get(idB);
      if (!a || !b) return 0;
      return a.position.x - b.position.x;
    });
  }

  // Собираем корни веток: сначала с метками 1 -> 2 -> 3..., затем остальные корневые ноды
  const numberedRoots = nodes
    .filter(
      (n) =>
        n.type === NODE_TYPES.NPC &&
        n.data?.branchValue &&
        !Number.isNaN(Number(n.data.branchValue))
    )
    .sort((a, b) => Number(a.data.branchValue) - Number(b.data.branchValue));

  const numberedRootIds = new Set(numberedRoots.map((n) => n.id));

  const otherRoots = nodes
    .filter((n) => !numberedRootIds.has(n.id) && (incomingCount.get(n.id) || 0) === 0)
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);

  const orderedRoots = [...numberedRoots, ...otherRoots];
  if (orderedRoots.length === 0 && nodes.length > 0) {
    orderedRoots.push(nodes);
  }

  const visitedGlobal = new Set();
  const positionedMap = new Map();
  let currentBlockTopY = START_Y;

  function layoutComponentFromRoot(rootNode) {
    if (visitedGlobal.has(rootNode.id)) return;

    // 1. Распределяем узлы этой ветки по уровням (глубине) через BFS
    const levels = [];
    const nodeLevel = new Map();
    const queue = [{ id: rootNode.id, level: 0 }];
    visitedGlobal.add(rootNode.id);
    nodeLevel.set(rootNode.id, 0);

    while (queue.length > 0) {
      const { id, level } = queue.shift();
      if (!levels[level]) levels[level] = [];
      levels[level].push(id);

      const children = childrenMap.get(id) || [];
      for (const childId of children) {
        if (!visitedGlobal.has(childId)) {
          visitedGlobal.add(childId);
          nodeLevel.set(childId, level + 1);
          queue.push({ id: childId, level: level + 1 });
        }
      }
    }

    // 2. Считаем максимальную высоту карточек на каждом уровне, чтобы ряды не наезжали друг на друга
    const levelHeights = levels.map((idsOnLevel) => {
      let maxH = 120;
      for (const id of idsOnLevel) {
        const h = estimateNodeHeight(nodeMap.get(id));
        if (h > maxH) maxH = h;
      }
      return maxH;
    });

    // 3. Расставляем координаты внутри текущего блока ветки
    let levelY = currentBlockTopY;
    levels.forEach((idsOnLevel, lvlIdx) => {
      idsOnLevel.forEach((id, colIdx) => {
        const x = START_X + colIdx * (NODE_WIDTH + HORIZONTAL_GAP);
        positionedMap.set(id, { x: Math.round(x), y: Math.round(levelY) });
      });
      levelY += levelHeights[lvlIdx] + VERTICAL_GAP;
    });

    // Сдвигаем стартовую координату Y для следующей ветки строго ниже текущей
    currentBlockTopY = levelY + (BRANCH_BLOCK_GAP - VERTICAL_GAP);
  }

  for (const root of orderedRoots) {
    layoutComponentFromRoot(root);
  }

  // Доразмещаем оставшиеся изолированные/циклические узлы, если такие остались
  for (const node of nodes) {
    if (!visitedGlobal.has(node.id)) {
      layoutComponentFromRoot(node);
    }
  }

  return nodes.map((node) => {
    const nextPos = positionedMap.get(node.id);
    return nextPos ? { ...node, position: nextPos } : node;
  });
}
