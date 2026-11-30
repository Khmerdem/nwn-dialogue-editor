import { NODE_TYPES } from '../constants';
import { FIELD_TYPES } from './gffWriter';

const ROOT_STRUCT_ID = 0xffffffff;
const DEFAULT_ANIMATION = 28; // ANIMATION_LOOPING_TALK_NORMAL

function buildEntryStruct({ text = '', speaker = '', replies = [] }) {
  return {
    type: 0,
    fields: [
      { label: 'Speaker', type: FIELD_TYPES.CEXOSTRING, value: speaker },
      { label: 'Animation', type: FIELD_TYPES.DWORD, value: DEFAULT_ANIMATION },
      { label: 'AnimLoop', type: FIELD_TYPES.BYTE, value: 1 },
      { label: 'Text', type: FIELD_TYPES.CEXOLOCSTRING, value: text },
      { label: 'RepliesList', type: FIELD_TYPES.LIST, value: replies },
      { label: 'Script', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'Delay', type: FIELD_TYPES.DWORD, value: 0xffffffff },
      { label: 'Comment', type: FIELD_TYPES.CEXOSTRING, value: '' },
      { label: 'Sound', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'Quest', type: FIELD_TYPES.CEXOSTRING, value: '' },
    ],
  };
}

function buildReplyStruct({ text = '', entries = [] }) {
  return {
    type: 0,
    fields: [
      { label: 'Animation', type: FIELD_TYPES.DWORD, value: DEFAULT_ANIMATION },
      { label: 'AnimLoop', type: FIELD_TYPES.BYTE, value: 1 },
      { label: 'Text', type: FIELD_TYPES.CEXOLOCSTRING, value: text },
      { label: 'EntriesList', type: FIELD_TYPES.LIST, value: entries },
      { label: 'Script', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'Comment', type: FIELD_TYPES.CEXOSTRING, value: '' },
      { label: 'Quest', type: FIELD_TYPES.CEXOSTRING, value: '' },
    ],
  };
}

function buildLinkRefStruct(index, isLink, structType = 0) {
  const fields = [
    { label: 'Index', type: FIELD_TYPES.DWORD, value: index },
    { label: 'IsLink', type: FIELD_TYPES.BYTE, value: isLink ? 1 : 0 },
    { label: 'Active', type: FIELD_TYPES.RESREF, value: '' },
  ];
  if (isLink) {
    fields.push({ label: 'LinkComment', type: FIELD_TYPES.CEXOSTRING, value: '' });
  }
  return { type: structType, fields };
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

  // Сортируем дочерние переходы сверху вниз (по координате Y, затем X) для естественного порядка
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
    replyList.push(buildReplyStruct({ text: '', entries: entriesRefs }));
    return idx;
  }

  function createEmptyEntryIndex(repliesRefs = []) {
    const idx = entryList.length;
    entryList.push(buildEntryStruct({ text: '', speaker: '', replies: repliesRefs }));
    return idx;
  }

  // Разворачиваем исходящие стрелки с учётом нод «Ссылка»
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
    entryList.push(null); // Резервируем место, чтобы избежать бесконечной рекурсии

    const children = resolveChildren(nodeId);
    const repliesRefs = [];

    if (children.length === 0) {
      // Тупиковая реплика НПС — добавляем пустой Reply ([Конец диалога])
      const endReplyIdx = createEmptyReplyIndex([]);
      repliesRefs.push(buildLinkRefStruct(endReplyIdx, false, 0));
    } else {
      for (const { targetId, viaLinkNode } of children) {
        const childNode = nodeMap.get(targetId);
        if (!childNode) continue;

        if (childNode.type === NODE_TYPES.PLAYER) {
          const alreadyExists = createdReplyIndex.has(targetId);
          const replyIdx = processPlayerNode(targetId);
          repliesRefs.push(buildLinkRefStruct(replyIdx, viaLinkNode || alreadyExists, 0));
        } else if (childNode.type === NODE_TYPES.NPC) {
          // НПС -> НПС напрямую: вставляем пустой Reply ([Продолжить])
          const alreadyExists = createdEntryIndex.has(targetId);
          const nextEntryIdx = processNpcNode(targetId);
          const bridgeReplyIdx = createEmptyReplyIndex([
            buildLinkRefStruct(nextEntryIdx, viaLinkNode || alreadyExists, 0),
          ]);
          repliesRefs.push(buildLinkRefStruct(bridgeReplyIdx, false, 0));
        }
      }
    }

    entryList[entryIdx] = buildEntryStruct({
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

      if (childNode.type === NODE_TYPES.NPC) {
        const alreadyExists = createdEntryIndex.has(targetId);
        const entryIdx = processNpcNode(targetId);
        entriesRefs.push(buildLinkRefStruct(entryIdx, viaLinkNode || alreadyExists, 0));
      } else if (childNode.type === NODE_TYPES.PLAYER) {
        // Игрок -> Игрок напрямую: вставляем пустой Entry-мостик
        const alreadyExists = createdReplyIndex.has(targetId);
        const nextReplyIdx = processPlayerNode(targetId);
        const bridgeEntryIdx = createEmptyEntryIndex([
          buildLinkRefStruct(nextReplyIdx, viaLinkNode || alreadyExists, 0),
        ]);
        entriesRefs.push(buildLinkRefStruct(bridgeEntryIdx, false, 0));
      }
    }

    replyList[replyIdx] = buildReplyStruct({
      text: node.data?.text || '',
      entries: entriesRefs,
    });

    return replyIdx;
  }

   // Определяем стартовые ветки (StartingList): сортируем 30 -> 1, чтобы ветка 1 была в самом низу Авроры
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
    return buildLinkRefStruct(entryIdx, false, idx);
  });

  // Дособираем остальные изолированные ветки, чтобы ссылки на них тоже работали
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
      { label: 'EndConverAbort', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'EndConversation', type: FIELD_TYPES.RESREF, value: '' },
      { label: 'PreventZoomIn', type: FIELD_TYPES.BYTE, value: 0 },
      { label: 'EntryList', type: FIELD_TYPES.LIST, value: entryList },
      { label: 'ReplyList', type: FIELD_TYPES.LIST, value: replyList },
      { label: 'StartingList', type: FIELD_TYPES.LIST, value: startingList },
    ],
  };
}
