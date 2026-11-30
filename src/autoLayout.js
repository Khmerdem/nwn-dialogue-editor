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
  const componentBlocks = [];
  let currentBlockTopY = START_Y;

  function buildComponentBlock(rootNode) {
    if (visitedGlobal.has(rootNode.id)) return;

    const treeChildren = new Map();
    const depthMap = new Map();
    const levelMaxHeight = [];
    const componentNodeIds = [];

    function buildSpanningTree(nodeId, depth) {
      visitedGlobal.add(nodeId);
      componentNodeIds.push(nodeId);
      depthMap.set(nodeId, depth);

      const h = estimateNodeHeight(nodeMap.get(nodeId));
      if (!levelMaxHeight[depth] || h > levelMaxHeight[depth]) {
        levelMaxHeight[depth] = h;
      }

      const rawChildren = childrenMap.get(nodeId) || [];
      const ownedChildren = [];

      for (const childId of rawChildren) {
        if (!visitedGlobal.has(childId)) {
          visitedGlobal.add(childId);
          ownedChildren.push(childId);
        }
      }

      treeChildren.set(nodeId, ownedChildren);
      for (const childId of ownedChildren) {
        buildSpanningTree(childId, depth + 1);
      }
    }

    buildSpanningTree(rootNode.id, 0);

    const subtreeWidthMap = new Map();

    function measureSubtreeWidth(nodeId) {
      const kids = treeChildren.get(nodeId) || [];
      if (kids.length === 0) {
        subtreeWidthMap.set(nodeId, NODE_WIDTH);
        return NODE_WIDTH;
      }

      let totalKidsWidth = 0;
      kids.forEach((kidId, idx) => {
        totalKidsWidth += measureSubtreeWidth(kidId);
        if (idx > 0) totalKidsWidth += HORIZONTAL_GAP;
      });

      const width = Math.max(NODE_WIDTH, totalKidsWidth);
      subtreeWidthMap.set(nodeId, width);
      return width;
    }

    measureSubtreeWidth(rootNode.id);

    const levelTopY = [];
    let accY = currentBlockTopY;
    for (let d = 0; d < levelMaxHeight.length; d += 1) {
      levelTopY[d] = accY;
      accY += (levelMaxHeight[d] || 120) + VERTICAL_GAP;
    }

    const localPositions = new Map();

    function assignCoordinates(nodeId, slotLeftX) {
      const mySubtreeWidth = subtreeWidthMap.get(nodeId) || NODE_WIDTH;
      const depth = depthMap.get(nodeId) || 0;
      const myX = slotLeftX + (mySubtreeWidth - NODE_WIDTH) / 2;

      localPositions.set(nodeId, {
        x: myX,
        y: levelTopY[depth],
      });

      const kids = treeChildren.get(nodeId) || [];
      let cursorX = slotLeftX;
      for (const kidId of kids) {
        const kidWidth = subtreeWidthMap.get(kidId) || NODE_WIDTH;
        assignCoordinates(kidId, cursorX);
        cursorX += kidWidth + HORIZONTAL_GAP;
      }
    }

    assignCoordinates(rootNode.id, START_X);

    componentBlocks.push({
      rootId: rootNode.id,
      rootX: localPositions.get(rootNode.id).x,
      localPositions,
    });

    currentBlockTopY = accY + (BRANCH_BLOCK_GAP - VERTICAL_GAP);
  }

  for (const root of orderedRoots) {
    buildComponentBlock(root);
  }

  for (const node of nodes) {
    if (!visitedGlobal.has(node.id)) {
      buildComponentBlock(node);
    }
  }

  // Находим самую правую позицию корня среди всех веток, чтобы выстроить все корни (1, 2, 3...) строго по одной вертикальной линии без уезда в отрицательные X
  const alignedRootX = componentBlocks.reduce(
    (maxX, block) => Math.max(maxX, block.rootX),
    START_X
  );

  const positionedMap = new Map();
  for (const block of componentBlocks) {
    const shiftX = alignedRootX - block.rootX;
    for (const [nodeId, pos] of block.localPositions.entries()) {
      positionedMap.set(nodeId, {
        x: Math.round(pos.x + shiftX),
        y: Math.round(pos.y),
      });
    }
  }

  return nodes.map((node) => {
    const nextPos = positionedMap.get(node.id);
    return nextPos ? { ...node, position: nextPos } : node;
  });
}
