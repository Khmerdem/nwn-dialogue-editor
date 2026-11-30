import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  MiniMap,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  MarkerType,
  SelectionMode,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  GITHUB_CONFIG,
  STORAGE_KEYS,
  NODE_TYPES,
  CANVAS_CONFIG,
  DEFAULT_PATTERNS,
  DEFAULT_TOKENS_BY_CATEGORY,
} from './constants';
import {
  fetchDialogueList,
  fetchDialogueContent,
  saveDialogueToCloud,
  fetchPatternsHub,
  savePatternToHub,
} from './githubApi';
import { NODE_COMPONENTS } from './nodes';
import { MainMenu } from './MainMenu';
import { Sidebar } from './Sidebar';
import { PatternsHubModal } from './PatternsHubModal';
import { CanvasToolbar, TOOL_MODES } from './CanvasToolbar';
import { NodeSearchBar } from './NodeSearchBar';
import { NodeContextMenu } from './NodeContextMenu';
import { computeAutoLayout } from './autoLayout';
import { useDialogueStorage, getStoredJson } from './useDialogueStorage';
import { useCanvasClipboard } from './useCanvasClipboard';

const SCREENS = {
  MENU: 'menu',
  EDITOR: 'editor',
};

const normalizeTokenCategories = (rawTokens) => {
  if (rawTokens && typeof rawTokens === 'object' && !Array.isArray(rawTokens)) {
    return { ...DEFAULT_TOKENS_BY_CATEGORY, ...rawTokens };
  }
  if (Array.isArray(rawTokens)) {
    return { ...DEFAULT_TOKENS_BY_CATEGORY, general: rawTokens };
  }
  return DEFAULT_TOKENS_BY_CATEGORY;
};

function CanvasNavigationBridge({ navRef }) {
  const { setCenter } = useReactFlow();
  useEffect(() => {
    navRef.current = (targetNode) => {
      const width = targetNode.measured?.width || 300;
      const height = targetNode.measured?.height || 140;
      setCenter(
        targetNode.position.x + width / 2,
        targetNode.position.y + height / 2,
        { zoom: 1.1, duration: 350 }
      );
    };
  }, [setCenter, navRef]);
  return null;
}

export default function App() {
  const [screen, setScreen] = useState(SCREENS.MENU);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const [toolMode, setToolMode] = useState(TOOL_MODES.SELECT);
  const [isCanvasLocked, setIsCanvasLocked] = useState(false);
  const [searchMatchIds, setSearchMatchIds] = useState(() => new Set());
  const [contextMenu, setContextMenu] = useState(null);
  const focusNodeCameraRef = useRef(null);

  const [patterns, setPatterns] = useState(DEFAULT_PATTERNS);
  const [tokensByCategory, setTokensByCategory] = useState(() =>
    normalizeTokenCategories(getStoredJson(STORAGE_KEYS.TOKENS, null))
  );
  const [githubToken, setGithubToken] = useState(
    () => localStorage.getItem(STORAGE_KEYS.GITHUB_TOKEN) || ''
  );

  const [dialogueTitle, setDialogueTitle] = useState(GITHUB_CONFIG.DEFAULT_FILENAME);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isExitingToMenu, setIsExitingToMenu] = useState(false);
  const [cloudFiles, setCloudFiles] = useState([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [isHubOpen, setIsHubOpen] = useState(false);
  const [isHubLoading, setIsHubLoading] = useState(false);
  const [hubPatterns, setHubPatterns] = useState([]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(tokensByCategory));
  }, [tokensByCategory]);

  const refreshCloudList = useCallback(async () => {
    setIsLoadingCloud(true);
    try {
      const files = await fetchDialogueList(githubToken);
      setCloudFiles(files);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingCloud(false);
    }
  }, [githubToken]);

  useEffect(() => {
    if (screen === SCREENS.MENU) {
      refreshCloudList();
    }
  }, [screen, refreshCloudList]);

  const configureGithubToken = useCallback(() => {
    const entered = window.prompt(
      `Введите GitHub Personal Access Token для репозитория ${GITHUB_CONFIG.REPO}:`,
      githubToken
    );
    if (entered !== null) {
      const trimmed = entered.trim();
      setGithubToken(trimmed);
      localStorage.setItem(STORAGE_KEYS.GITHUB_TOKEN, trimmed);
      return trimmed;
    }
    return null;
  }, [githubToken]);

  const handleNodeDataChange = useCallback(
    (nodeId, field, value) => {
      setHasUnsavedChanges(true);
      setNodes((nds) =>
        nds.map((node) =>
          node.id === nodeId ? { ...node, data: { ...node.data, [field]: value } } : node
        )
      );
    },
    [setNodes]
  );

  const handleNavigateToLink = useCallback(
    (rawLink) => {
      const clean = (rawLink || '').trim();
      if (!clean) return;
      const targetId = clean.includes('#') ? clean.split('#').pop() : clean;
      const targetNode = nodes.find((n) => n.id === targetId);

      if (!targetNode) {
        alert(`Нода по ссылке «${clean}» не найдена в текущем диалоге.`);
        return;
      }

      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          selected: n.id === targetId,
        }))
      );

      if (focusNodeCameraRef.current) {
        focusNodeCameraRef.current(targetNode);
      }
    },
    [nodes, setNodes]
  );

  const handleSavePattern = useCallback(
    async (charName, charTag) => {
      if (!charName && !charTag) {
        alert('Сначала заполните Имя или Тег персонажа!');
        return;
      }
      const newPattern = {
        id: `pat_${Date.now()}`,
        charName: (charName || '').trim(),
        charTag: (charTag || '').trim(),
      };
      setHasUnsavedChanges(true);
      setPatterns((prev) => {
        const exists = prev.some(
          (p) => p.charName === newPattern.charName && p.charTag === newPattern.charTag
        );
        return exists ? prev : [...prev, newPattern];
      });

      const token = githubToken || configureGithubToken();
      if (!token) return;
      try {
        const updatedHub = await savePatternToHub(newPattern, token);
        setHubPatterns(updatedHub);
      } catch (err) {
        alert(`Паттерн добавлен в диалог, но не сохранился в общий хаб: ${err.message}`);
      }
    },
    [githubToken, configureGithubToken]
  );

  const attachNodeCallbacks = useCallback(
    (rawNodes) =>
      rawNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          onChange: handleNodeDataChange,
        },
      })),
    [handleNodeDataChange]
  );

  const handleNodesChangeWrapped = useCallback(
    (changes) => {
      if (changes.some((c) => c.type !== 'select')) setHasUnsavedChanges(true);
      onNodesChange(changes);
    },
    [onNodesChange]
  );

  const handleEdgesChangeWrapped = useCallback(
    (changes) => {
      if (changes.some((c) => c.type !== 'select')) setHasUnsavedChanges(true);
      onEdgesChange(changes);
    },
    [onEdgesChange]
  );

  const createNode = (type, startX, startY, extraData = {}) => {
    setHasUnsavedChanges(true);
    setNodes((nds) => [
      ...nds,
      {
        id: `node_${Date.now()}`,
        type,
        position: {
          x: startX + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
          y: startY + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
        },
        data: { text: '', onChange: handleNodeDataChange, ...extraData },
      },
    ]);
  };

  const onConnect = useCallback(
    (params) => {
      setHasUnsavedChanges(true);
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            type: 'smoothstep',
            animated: false,
            style: { stroke: CANVAS_CONFIG.EDGE_COLOR, strokeWidth: CANVAS_CONFIG.EDGE_WIDTH },
            markerEnd: { type: MarkerType.ArrowClosed, color: CANVAS_CONFIG.EDGE_COLOR },
          },
          eds
        )
      );
    },
    [setEdges]
  );

  const buildPayload = useCallback(
    () => ({
      title: dialogueTitle,
      updatedAt: new Date().toISOString(),
      patterns,
      tokens: tokensByCategory,
      nodes: nodes.map(({ id, type, position, data }) => ({
        id,
        type,
        position,
        data: {
          charName: data.charName,
          charTag: data.charTag,
          condition: data.condition,
          text: data.text,
          color: data.color,
          branchValue: data.branchValue,
          links: data.links,
        },
      })),
      edges,
    }),
    [dialogueTitle, patterns, tokensByCategory, nodes, edges]
  );

  const applyDialogueData = useCallback(
    (parsed) => {
      if (parsed.title) setDialogueTitle(parsed.title);
      setPatterns(Array.isArray(parsed.patterns) ? parsed.patterns : DEFAULT_PATTERNS);
      if (parsed.tokens) setTokensByCategory(normalizeTokenCategories(parsed.tokens));
      setNodes(parsed.nodes ? attachNodeCallbacks(parsed.nodes) : []);
      setEdges(parsed.edges || []);
      setHasUnsavedChanges(false);
    },
    [attachNodeCallbacks, setNodes, setEdges]
  );
  const handleRestoreSuccess = useCallback(() => setScreen(SCREENS.EDITOR), []);

  const { lastLocalSave, clearDraft, downloadToPc, importFromPc } = useDialogueStorage({
    isEditorScreen: screen === SCREENS.EDITOR,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    buildPayload,
    applyDialogueData,
    onRestoreSuccess: handleRestoreSuccess,
  });

  const { copyNodeById, cutNodeById } = useCanvasClipboard({
    isActive: screen === SCREENS.EDITOR && !isCanvasLocked,
    nodes,
    edges,
    setNodes,
    setEdges,
    attachNodeCallbacks,
    setHasUnsavedChanges,
  });

  const handleToggleBranchValue = (nodeId, valueId) => {
    setHasUnsavedChanges(true);
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id !== nodeId) return node;
        const nextVal = node.data.branchValue === valueId ? null : valueId;
        return { ...node, data: { ...node.data, branchValue: nextVal } };
      })
    );
  };

  const handleCopyNodeLink = (node) => {
    const cleanTitle = (dialogueTitle || GITHUB_CONFIG.DEFAULT_FILENAME).trim();
    const linkString = `${cleanTitle}#${node.id}`;
    navigator.clipboard.writeText(linkString).catch(() => {});
  };

  const handleDeleteNodeById = (nodeId) => {
    setHasUnsavedChanges(true);
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
  };

  const decoratedNodes = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          isSearchMatch: searchMatchIds.has(n.id),
          onNavigateToLink: handleNavigateToLink,
        },
      })),
    [nodes, searchMatchIds, handleNavigateToLink]
  );

  const handleOpenHub = async () => {
    setIsHubOpen(true);
    setIsHubLoading(true);
    try {
      const list = await fetchPatternsHub(githubToken);
      setHubPatterns(list);
    } catch (err) {
      alert(`Ошибка загрузки хаба паттернов: ${err.message}`);
    } finally {
      setIsHubLoading(false);
    }
  };

  const handleAddPatternFromHub = (hubPat) => {
    setHasUnsavedChanges(true);
    setPatterns((prev) => {
      const exists = prev.some(
        (p) => p.id === hubPat.id || (p.charName === hubPat.charName && p.charTag === hubPat.charTag)
      );
      return exists ? prev : [...prev, hubPat];
    });
  };

  const handleCreateNew = () => {
    const name = window.prompt('Введите название нового файла диалога:', GITHUB_CONFIG.DEFAULT_FILENAME);
    if (name === null) return;
    setDialogueTitle(name.trim().replace(/\.json$/i, '') || GITHUB_CONFIG.DEFAULT_FILENAME);
    setPatterns(DEFAULT_PATTERNS);
    setNodes([]);
    setEdges([]);
    setHasUnsavedChanges(false);
    clearDraft();
    setScreen(SCREENS.EDITOR);
  };

  const handleImportPc = (e) => {
    const file = e.target.files && e.target.files.item(0);
    importFromPc(file, () => setScreen(SCREENS.EDITOR));
    e.target.value = '';
  };

  const handleSelectCloudFile = async (fileItem) => {
    setIsLoadingCloud(true);
    try {
      const data = await fetchDialogueContent(fileItem.url, githubToken);
      applyDialogueData(data);
      clearDraft();
      setScreen(SCREENS.EDITOR);
    } catch (err) {
      alert(`Ошибка открытия файла: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleSaveCloud = async (silent = false) => {
    const token = githubToken || configureGithubToken();
    if (!token) return false;

    setIsLoadingCloud(true);
    try {
      const savedName = await saveDialogueToCloud(dialogueTitle, buildPayload(), token);
      clearDraft();
      setHasUnsavedChanges(false);
      if (!silent) alert(`Файл "${savedName}" успешно сохранен в репозиторий!`);
      return true;
    } catch (err) {
      alert(`Не удалось сохранить в облако: ${err.message}`);
      return false;
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleBackToMenu = async () => {
    setIsExitingToMenu(true);
    const saved = await handleSaveCloud(true);
    setIsExitingToMenu(false);
    if (saved) setScreen(SCREENS.MENU);
  };

  if (screen === SCREENS.MENU) {
    return (
      <MainMenu
        cloudFiles={cloudFiles}
        isLoading={isLoadingCloud}
        githubToken={githubToken}
        onRefresh={refreshCloudList}
        onConfigureToken={configureGithubToken}
        onCreateNew={handleCreateNew}
        onImportPc={handleImportPc}
        onSelectCloudFile={handleSelectCloudFile}
      />
    );
  }

  const isSelectMode = toolMode === TOOL_MODES.SELECT;
  const activeContextNode = contextMenu
    ? nodes.find((n) => n.id === contextMenu.nodeId) || null
    : null;

  return (
    <div className="app-layout">
      <Sidebar
        dialogueTitle={dialogueTitle}
        onTitleChange={(val) => {
          setDialogueTitle(val);
          setHasUnsavedChanges(true);
        }}
        githubToken={githubToken}
        onConfigureToken={configureGithubToken}
        busy={isLoadingCloud || isExitingToMenu}
        isExitingToMenu={isExitingToMenu}
        onBackToMenu={handleBackToMenu}
        onSaveCloud={() => handleSaveCloud(false)}
        onDownloadPc={() => downloadToPc(dialogueTitle)}
        lastLocalSave={lastLocalSave}
        hasUnsavedChanges={hasUnsavedChanges}
        onAddNpc={(charName = '', charTag = '') =>
          createNode(NODE_TYPES.NPC, CANVAS_CONFIG.NPC_START_X, CANVAS_CONFIG.NPC_START_Y, {
            charName,
            charTag,
          })
        }
        onAddPlayer={() =>
          createNode(NODE_TYPES.PLAYER, CANVAS_CONFIG.PLAYER_START_X, CANVAS_CONFIG.PLAYER_START_Y, {
            condition: '',
          })
        }
        onAddComment={() =>
          createNode(NODE_TYPES.COMMENT, CANVAS_CONFIG.COMMENT_START_X, CANVAS_CONFIG.COMMENT_START_Y)
        }
        onAddLink={() =>
          createNode(NODE_TYPES.LINK, CANVAS_CONFIG.LINK_START_X, CANVAS_CONFIG.LINK_START_Y, {
            links: [''],
          })
        }
        patterns={patterns}
        onOpenHub={handleOpenHub}
        onRemovePattern={(id) => {
          setPatterns(patterns.filter((p) => p.id !== id));
          setHasUnsavedChanges(true);
        }}
        tokensByCategory={tokensByCategory}
        nodesCount={nodes.length}
        onAutoLayout={() => {
          if (nodes.length === 0) return;
          setNodes((nds) => computeAutoLayout(nds, edges));
          setHasUnsavedChanges(true);
        }}
      />

      <main className="canvas-wrapper">
        <ReactFlow
          nodes={decoratedNodes}
          edges={edges}
          onNodesChange={handleNodesChangeWrapped}
          onEdgesChange={handleEdgesChangeWrapped}
          onConnect={onConnect}
          onNodeContextMenu={(e, node) => {
            const targetTag = e.target?.tagName;
            if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
              setContextMenu(null);
              return;
            }
            e.preventDefault();
            if (isCanvasLocked) return;
            setContextMenu({ nodeId: node.id, x: e.clientX, y: e.clientY });
          }}
          onPaneClick={() => setContextMenu(null)}
          onPaneContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
          nodeTypes={NODE_COMPONENTS}
          selectionOnDrag={isSelectMode}
          selectionMode={SelectionMode.Partial}
          panOnDrag={isSelectMode ? [1] : true}
          nodesDraggable={!isCanvasLocked}
          nodesConnectable={!isCanvasLocked}
          elementsSelectable={!isCanvasLocked}
          fitView
          deleteKeyCode={isCanvasLocked ? [] : ['Backspace', 'Delete']}
        >
          <Background color={CANVAS_CONFIG.GRID_COLOR} gap={CANVAS_CONFIG.GRID_GAP} />
          <CanvasNavigationBridge navRef={focusNodeCameraRef} />
          <NodeSearchBar nodes={nodes} onHighlightChange={setSearchMatchIds} />
          <CanvasToolbar
            toolMode={toolMode}
            onChangeToolMode={setToolMode}
            isLocked={isCanvasLocked}
            onToggleLock={() => setIsCanvasLocked((prev) => !prev)}
          />
          <MiniMap
            nodeColor={(n) => {
              if (n.type === NODE_TYPES.PLAYER) return CANVAS_CONFIG.PLAYER_MINIMAP_COLOR;
              if (n.type === NODE_TYPES.COMMENT) return CANVAS_CONFIG.COMMENT_MINIMAP_COLOR;
              if (n.type === NODE_TYPES.LINK) return CANVAS_CONFIG.LINK_MINIMAP_COLOR;
              return CANVAS_CONFIG.NPC_MINIMAP_COLOR;
            }}
            style={{ backgroundColor: CANVAS_CONFIG.MINIMAP_BG }}
          />
        </ReactFlow>
      </main>

      <NodeContextMenu
        menuState={contextMenu}
        node={activeContextNode}
        onClose={() => setContextMenu(null)}
        onSavePattern={handleSavePattern}
        onToggleBranchValue={handleToggleBranchValue}
        onChangeColor={(nodeId, colorId) => handleNodeDataChange(nodeId, 'color', colorId)}
        onCopyNode={copyNodeById}
        onCutNode={cutNodeById}
        onCopyLink={handleCopyNodeLink}
        onDeleteNode={handleDeleteNodeById}
      />

      <PatternsHubModal
        isOpen={isHubOpen}
        isLoading={isHubLoading}
        hubPatterns={hubPatterns}
        activePatterns={patterns}
        onClose={() => setIsHubOpen(false)}
        onAddPatternToDialogue={handleAddPatternFromHub}
      />
    </div>
  );
}
