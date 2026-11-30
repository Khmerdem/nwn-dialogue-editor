import { NODE_TYPES } from '../constants';
import { FIELD_TYPES } from './gffWriter';

const ROOT_STRUCT_ID = 0xffffffff;
const DEFAULT_ANIMATION = 0; // По умолчанию (Default)

function buildEntryStruct({ structType = 0, text = '', speaker = '', replies = [] }) {
  return {
    type: structType,
    fields: [
      { label: 'Speaker', type: FIELD_TYPES.CEXOSTRING, value: speaker },
      { label: 'Animation', type: FIELD_TYPES.DWORD, value: DEFAULT_ANIMATION },
      { label: 'AnimLoop', type: FIELD_TYPES.BYTE, value: 0 },
      { label: 'Text', type: FIELD_TYPES.CEXOLOCSTRING, value: text },
      { label: 'Script', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'ActionParams', type: FIELD_TYPES.LIST, value: [] },
      { label: 'Delay', type: FIELD_TYPES.DWORD, value: 0xffffffff },
      { label: 'Comment', type: FIELD_TYPES.CEXOSTRING, value: '' },
      { label: 'Sound', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'Quest', type: FIELD_TYPES.CEXOSTRING, value: '' },
      { label: 'RepliesList', type: FIELD_TYPES.LIST, value: replies },
    ],
  };
}

function buildReplyStruct({ structType = 0, text = '', entries = [] }) {
  return {
    type: structType,
    fields: [
      { label: 'Animation', type: FIELD_TYPES.DWORD, value: DEFAULT_ANIMATION },
      { label: 'AnimLoop', type: FIELD_TYPES.BYTE, value: 0 },
      { label: 'Text', type: FIELD_TYPES.CEXOLOCSTRING, value: text },
      { label: 'Script', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'ActionParams', type: FIELD_TYPES.LIST, value: [] },
      { label: 'EntriesList', type: FIELD_TYPES.LIST, value: entries },
      { label: 'Comment', type: FIELD_TYPES.CEXOSTRING, value: '' },
      { label: 'Quest', type: FIELD_TYPES.CEXOSTRING, value: '' },
    ],
  };
}

function buildChildRefStruct(index, isChild, structType = 0) {
  const fields = [
    { label: 'Index', type: FIELD_TYPES.DWORD, value: index },
    { label: 'IsChild', type: FIELD_TYPES.BYTE, value: isChild ? 1 : 0 },
    { label: 'Active', type: FIELD_TYPES.RESREF, value: '' },
    { label: 'ConditionParams', type: FIELD_TYPES.LIST, value: [] },
  ];
  if (isChild) {
    fields.push({ label: 'LinkComment', type: FIELD_TYPES.CEXOSTRING, value: '' });
  }
  return { type: structType, fields };
}

function buildStartRefStruct(index, structType = 0) {
  return {
    type: structType,
    fields: [
      { label: 'Index', type: FIELD_TYPES.DWORD, value: index },
      { label: 'Active', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'ConditionParams', type: FIELD_TYPES.LIST, value: [] },
    ],
  };
}

function extractTargetIdsFromLinkNode(linkNode) {
  const rawLinks = Array.isArray(linkNode?.data?.links) ? linkNode.data.links : [];
  return rawLinks
    .map((item) => (item || '').trim())
    .filter(Boolean)
    .map((item) => (item.includes('#') ? item.split('#').pop() : item));
}

export function convertGraphToDlgStruct(nodes, edges) {
  const activeNodes = nodes.filter((n) => n.type !== NODE_TYPES.COMMENT);
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));

  const outgoingMap = new Map();
  const incomingCount = new Map();
  for (const n of activeNodes) {
    outgoingMap.set(n.id, []);
    incomingCount.set(n.id, 0);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    outgoingMap.get(edge.source).push(edge.target);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
  }

  for (const [, targets] of outgoingMap.entries()) {
    targets.sort((idA, idB) => {
      const a = nodeMap.get(idA);
      const b = nodeMap.get(idB);
      if (!a || !b) return 0;
      if (Math.abs(a.position.y - b.position.y) > 25) return a.position.y - b.position.y;
      return a.position.x - b.position.x;
    });
  }

  const entryList = [];
  const replyList = [];
  const createdEntryIndex = new Map();
  const createdReplyIndex = new Map();

  function createEmptyReplyIndex(entriesRefs = []) {
    const idx = replyList.length;
    replyList.push(buildReplyStruct({ structType: 0, text: '', entries: entriesRefs }));
    return idx;
  }

  function createEmptyEntryIndex(repliesRefs = []) {
    const idx = entryList.length;
    entryList.push(buildEntryStruct({ structType: 0, text: '', speaker: '', replies: repliesRefs }));
    return idx;
  }

  function resolveChildren(nodeId) {
    const rawTargets = outgoingMap.get(nodeId) || [];
    const resolved = [];

    for (const targetId of rawTargets) {
      const targetNode = nodeMap.get(targetId);
      if (!targetNode) continue;

      if (targetNode.type === NODE_TYPES.LINK) {
        const linkedIds = extractTargetIdsFromLinkNode(targetNode);
        for (const lId of linkedIds) {
          if (nodeMap.has(lId)) {
            resolved.push({ targetId: lId, viaLinkNode: true });
          }
        }
      } else {
        resolved.push({ targetId, viaLinkNode: false });
      }
    }
    return resolved;
  }

  function processNpcNode(nodeId) {
    if (createdEntryIndex.has(nodeId)) {
      return createdEntryIndex.get(nodeId);
    }

    const node = nodeMap.get(nodeId);
    const entryIdx = entryList.length;
    createdEntryIndex.set(nodeId, entryIdx);
    entryList.push(null);

    const children = resolveChildren(nodeId);
    const repliesRefs = [];

    if (children.length === 0) {
      // Если реплика NPC завершает ветку, добавляем пустой ответ -> [Конец диалога]
      const endReplyIdx = createEmptyReplyIndex([]);
      repliesRefs.push(buildChildRefStruct(endReplyIdx, false, 0));
    } else {
      for (const { targetId, viaLinkNode } of children) {
        const childNode = nodeMap.get(targetId);
        if (!childNode) continue;
        const refStructType = repliesRefs.length;

        if (childNode.type === NODE_TYPES.PLAYER) {
          const alreadyExists = createdReplyIndex.has(targetId);
          const replyIdx = processPlayerNode(targetId);
          repliesRefs.push(buildChildRefStruct(replyIdx, viaLinkNode || alreadyExists, refStructType));
        } else if (childNode.type === NODE_TYPES.NPC) {
          // Если за репликой NPC идёт сразу другая реплика NPC, вставляем пустой ответ -> [Продолжить]
          const alreadyExists = createdEntryIndex.has(targetId);
          const nextEntryIdx = processNpcNode(targetId);
          const bridgeReplyIdx = createEmptyReplyIndex([
            buildChildRefStruct(nextEntryIdx, viaLinkNode || alreadyExists, 0),
          ]);
          repliesRefs.push(buildChildRefStruct(bridgeReplyIdx, false, refStructType));
        }
      }
    }

    entryList[entryIdx] = buildEntryStruct({
      structType: 0,
      text: node.data?.text || '',
      speaker: (node.data?.charTag || '').trim(),
      replies: repliesRefs,
    });

    return entryIdx;
  }

  function processPlayerNode(nodeId) {
    if (createdReplyIndex.has(nodeId)) {
      return createdReplyIndex.get(nodeId);
    }

    const node = nodeMap.get(nodeId);
    const replyIdx = replyList.length;
    createdReplyIndex.set(nodeId, replyIdx);
    replyList.push(null);

    const children = resolveChildren(nodeId);
    const entriesRefs = [];

    for (const { targetId, viaLinkNode } of children) {
      const childNode = nodeMap.get(targetId);
      if (!childNode) continue;
      const refStructType = entriesRefs.length;

      if (childNode.type === NODE_TYPES.NPC) {
        const alreadyExists = createdEntryIndex.has(targetId);
        const entryIdx = processNpcNode(targetId);
        entriesRefs.push(buildChildRefStruct(entryIdx, viaLinkNode || alreadyExists, refStructType));
      } else if (childNode.type === NODE_TYPES.PLAYER) {
        const alreadyExists = createdReplyIndex.has(targetId);
        const nextReplyIdx = processPlayerNode(targetId);
        const bridgeEntryIdx = createEmptyEntryIndex([
          buildChildRefStruct(nextReplyIdx, viaLinkNode || alreadyExists, 0),
        ]);
        entriesRefs.push(buildChildRefStruct(bridgeEntryIdx, false, refStructType));
      }
    }

    replyList[replyIdx] = buildReplyStruct({
      structType: 0,
      text: node.data?.text || '',
      entries: entriesRefs,
    });

    return replyIdx;
  }

  // Сортируем стартовые ветки (30 -> 1), чтобы ветка 1 была в самом низу Авроры
  const npcNodes = activeNodes.filter((n) => n.type === NODE_TYPES.NPC);
  const numberedStarts = npcNodes
    .filter((n) => n.data?.branchValue && !Number.isNaN(Number(n.data.branchValue)))
    .sort((a, b) => Number(b.data.branchValue) - Number(a.data.branchValue));

  const rootNpcNodes = npcNodes
    .filter((n) => (incomingCount.get(n.id) || 0) === 0)
    .sort((a, b) => a.position.y - b.position.y);

  const topByPosition = [...npcNodes].sort((a, b) => a.position.y - b.position.y);

  const startNodes =
    numberedStarts.length > 0
      ? numberedStarts
      : rootNpcNodes.length > 0
      ? rootNpcNodes
      : topByPosition.slice(0, 1);

  const startingList = startNodes.map((startNode, idx) => {
    const entryIdx = processNpcNode(startNode.id);
    return buildStartRefStruct(entryIdx, idx);
  });

  for (const npc of npcNodes) {
    if (!createdEntryIndex.has(npc.id)) {
      processNpcNode(npc.id);
    }
  }

  return {
    type: ROOT_STRUCT_ID,
    fields: [
      { label: 'DelayEntry', type: FIELD_TYPES.DWORD, value: 0 },
      { label: 'DelayReply', type: FIELD_TYPES.DWORD, value: 0 },
      { label: 'NumWords', type: FIELD_TYPES.DWORD, value: 0 },
      { label: 'EndConversation', type: FIELD_TYPES.RESREF, value: 'nw_walk_wp' },
      { label: 'EndConverAbort', type: FIELD_TYPES.RESREF, value: 'nw_walk_wp' },
      { label: 'PreventZoomIn', type: FIELD_TYPES.BYTE, value: 0 },
      { label: 'EntryList', type: FIELD_TYPES.LIST, value: entryList },
      { label: 'ReplyList', type: FIELD_TYPES.LIST, value: replyList },
      { label: 'StartingList', type: FIELD_TYPES.LIST, value: startingList },
    ],
  };
}
