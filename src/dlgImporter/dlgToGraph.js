import { MarkerType } from '@xyflow/react';
import { NODE_TYPES, CANVAS_CONFIG, MAX_LINKS_PER_NODE } from '../constants';
import { computeAutoLayout } from '../autoLayout';

function makeEdge(source, target, counter) {
  return {
    id: `edge_imp_${counter}_${source}_${target}`,
    source,
    target,
    type: 'smoothstep',
    animated: false,
    style: { stroke: CANVAS_CONFIG.EDGE_COLOR, strokeWidth: CANVAS_CONFIG.EDGE_WIDTH },
    markerEnd: { type: MarkerType.ArrowClosed, color: CANVAS_CONFIG.EDGE_COLOR },
  };
}

export function convertDlgRootToGraph(rootObj, dialogueTitle) {
  const entryList = Array.isArray(rootObj.EntryList) ? rootObj.EntryList : [];
  const replyList = Array.isArray(rootObj.ReplyList) ? rootObj.ReplyList : [];
  const startingList = Array.isArray(rootObj.StartingList) ? rootObj.StartingList : [];

  const nodes = [];
  const edges = [];
  let edgeCounter = 0;

  const entryNodeIdMap = new Map();
  const replyNodeIdMap = new Map();

  // Вычисляем стартовые приоритеты (самый нижний в StartingList получает 1, выше — 2, 3...)
  const startBranchByEntryIdx = new Map();
  const totalStarts = startingList.length;
  startingList.forEach((item, pos) => {
    const entryIdx = item.Index;
    if (typeof entryIdx === 'number' && !startBranchByEntryIdx.has(entryIdx)) {
      const branchNum = totalStarts - pos;
      if (branchNum >= 1 && branchNum <= 30) {
        startBranchByEntryIdx.set(entryIdx, String(branchNum));
      }
    }
  });

  function getOrCreateEntryNode(entryIdx) {
    if (entryNodeIdMap.has(entryIdx)) return entryNodeIdMap.get(entryIdx);
    const entry = entryList[entryIdx];
    if (!entry) return null;

    const nodeId = `node_e_${entryIdx}`;
    entryNodeIdMap.set(entryIdx, nodeId);

    nodes.push({
      id: nodeId,
      type: NODE_TYPES.NPC,
      position: { x: 0, y: 0 },
      data: {
        charName: '',
        charTag: (entry.Speaker || '').trim(),
        text: entry.Text || '',
        branchValue: startBranchByEntryIdx.get(entryIdx) || null,
      },
    });

    const repliesRefs = Array.isArray(entry.RepliesList) ? entry.RepliesList : [];
    const childLinks = [];

    for (const ref of repliesRefs) {
      const replyIdx = ref.Index;
      const reply = replyList[replyIdx];
      if (!reply) continue;

      const replyText = (reply.Text || '').trim();
      const replyEntries = Array.isArray(reply.EntriesList) ? reply.EntriesList : [];

      // Пропускаем технический пустой Reply в самом конце ветки ([Конец диалога])
      if (!replyText && replyEntries.length === 0) {
        continue;
      }

      // Если пустой Reply служит мостиком [Продолжить] ровно к одной реплике НПС — соединяем НПС -> НПС напрямую
      if (!replyText && replyEntries.length === 1) {
        const nextRef = replyEntries[0];
        const nextEntryId = getOrCreateEntryNode(nextRef.Index);
        if (nextEntryId) {
          if (ref.IsChild === 1 || nextRef.IsChild === 1) {
            childLinks.push(`${dialogueTitle}#${nextEntryId}`);
          } else {
            edgeCounter += 1;
            edges.push(makeEdge(nodeId, nextEntryId, edgeCounter));
          }
        }
        continue;
      }

      const replyNodeId = getOrCreateReplyNode(replyIdx);
      if (!replyNodeId) continue;

      if (ref.IsChild === 1) {
        childLinks.push(`${dialogueTitle}#${replyNodeId}`);
      } else {
        edgeCounter += 1;
        edges.push(makeEdge(nodeId, replyNodeId, edgeCounter));
      }
    }

    attachLinkNodes(nodeId, childLinks, 'e', entryIdx);
    return nodeId;
  }

  function getOrCreateReplyNode(replyIdx) {
    if (replyNodeIdMap.has(replyIdx)) return replyNodeIdMap.get(replyIdx);
    const reply = replyList[replyIdx];
    if (!reply) return null;

    const nodeId = `node_r_${replyIdx}`;
    replyNodeIdMap.set(replyIdx, nodeId);

    nodes.push({
      id: nodeId,
      type: NODE_TYPES.PLAYER,
      position: { x: 0, y: 0 },
      data: {
        condition: '',
        text: reply.Text || '',
      },
    });

    const entriesRefs = Array.isArray(reply.EntriesList) ? reply.EntriesList : [];
    const childLinks = [];

    for (const ref of entriesRefs) {
      const entryIdx = ref.Index;
      const targetEntryId = getOrCreateEntryNode(entryIdx);
      if (!targetEntryId) continue;

      if (ref.IsChild === 1) {
        childLinks.push(`${dialogueTitle}#${targetEntryId}`);
      } else {
        edgeCounter += 1;
        edges.push(makeEdge(nodeId, targetEntryId, edgeCounter));
      }
    }

    attachLinkNodes(nodeId, childLinks, 'r', replyIdx);
    return nodeId;
  }

  function attachLinkNodes(parentNodeId, linksArray, prefix, ownerIdx) {
    if (linksArray.length === 0) return;

    for (let i = 0; i < linksArray.length; i += MAX_LINKS_PER_NODE) {
      const chunk = linksArray.slice(i, i + MAX_LINKS_PER_NODE);
      const linkNodeId = `node_link_${prefix}_${ownerIdx}_${i}`;
      nodes.push({
        id: linkNodeId,
        type: NODE_TYPES.LINK,
        position: { x: 0, y: 0 },
        data: { links: chunk },
      });
      edgeCounter += 1;
      edges.push(makeEdge(parentNodeId, linkNodeId, edgeCounter));
    }
  }

  // Запускаем обход со всех стартовых веток
  for (const startItem of startingList) {
    if (typeof startItem.Index === 'number') {
      getOrCreateEntryNode(startItem.Index);
    }
  }

  // Дособираем неиспользуемые/изолированные ветки, если такие есть в файле
  for (let i = 0; i < entryList.length; i += 1) {
    if (!entryNodeIdMap.has(i)) {
      getOrCreateEntryNode(i);
    }
  }

  const layoutedNodes = nodes.length > 0 ? computeAutoLayout(nodes, edges) : [];
  return { nodes: layoutedNodes, edges };
}
