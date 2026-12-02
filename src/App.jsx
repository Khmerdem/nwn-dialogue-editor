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
  DIALOGUE_ROOT_FOLDERS,
  STORAGE_KEYS,
  NODE_TYPES,
  CANVAS_CONFIG,
  DEFAULT_PATTERNS,
  DEFAULT_TOKENS_BY_CATEGORY,
} from './constants';
import { NODE_COMPONENTS } from './nodes';
import { MainMenu } from './MainMenu';
import { Sidebar } from './Sidebar';
import { PatternsHubModal } from './PatternsHubModal';
import { SaveFolderModal } from './SaveFolderModal';
import { CanvasToolbar, TOOL_MODES } from './CanvasToolbar';
import { NodeSearchBar } from './NodeSearchBar';
import { NodeContextMenu } from './NodeContextMenu';
import { computeAutoLayout } from './autoLayout';
import { useDialogueStorage, getStoredJson } from './useDialogueStorage';
import { useCanvasClipboard } from './useCanvasClipboard';
import { useCanvasHistory } from './useCanvasHistory';
import { useCloudSync } from './useCloudSync';
import { exportDialogueToDlg } from './dlgExporter';

const SCREENS = {
  MENU: 'menu',
  EDITOR: 'editor',
};

const NODE_HALF_WIDTH = 150;
const NODE_HALF_HEIGHT = 70;

const normalizeTokenCategories = (rawTokens) => {
  if (rawTokens && typeof rawTokens === 'object' && !Array.isArray(rawTokens)) {
    return { ...DEFAULT_TOKENS_BY_CATEGORY, ...rawTokens };
  }
  if (Array.isArray(rawTokens)) {
    return { ...DEFAULT_TOKENS_BY_CATEGORY, general: rawTokens };
  }
  return DEFAULT_TOKENS_BY_CATEGORY;
};

function CanvasNavigationBridge({ navRef, centerGetterRef }) {
  const { setCenter, screenToFlowPosition } = useReactFlow();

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

    centerGetterRef.current = () => {
      const wrapper = document.querySelector('.canvas-wrapper');
      if (!wrapper) return null;
      const rect = wrapper.getBoundingClientRect();
      const flowCenter = screenToFlowPosition({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      return {
        x: Math.round(flowCenter.x - NODE_HALF_WIDTH),
        y: Math.round(flowCenter.y - NODE_HALF_HEIGHT),
      };
    };
  }, [setCenter, screenToFlowPosition, navRef, centerGetterRef]);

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
  const getViewportCenterRef = useRef(null);

  const [patterns, setPatterns] = useState(DEFAULT_PATTERNS);
  const [tokensByCategory, setTokensByCategory] = useState(() =>
    normalizeTokenCategories(getStoredJson(STORAGE_KEYS.TOKENS, null))
  );
  const [dialogueTitle, setDialogueTitle] = useState(GITHUB_CONFIG.DEFAULT_FILENAME);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(tokensByCategory));
  }, [tokensByCategory]);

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

  const attachNodeCallbacks = useCallback(
    (rawNodes) =>
      rawNodes.map((node) => ({
        ...node,
        data: { ...node.data, onChange: handleNodeDataChange },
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

  const enterEditor = useCallback(() => setScreen(SCREENS.EDITOR), []);
  const exitToMenu = useCallback(() => setScreen(SCREENS.MENU), []);

  const { lastLocalSave, clearDraft, downloadToPc, importFromPc } = useDialogueStorage({
    isEditorScreen: screen === SCREENS.EDITOR,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    buildPayload,
    applyDialogueData,
    onRestoreSuccess: enterEditor,
  });

  const {
    githubToken,
    configureGithubToken,
    isLoadingCloud,
    isExitingToMenu,
    currentMenuFolder,
    setCurrentMenuFolder,
    cloudFolders,
    cloudFiles,
    allFoldersList,
    activeDialogueFolder,
    setActiveDialogueFolder,
    refreshCloudList,
    selectCloudFile,
    isSaveModalOpen,
    setIsSaveModalOpen,
    openSaveDialog,
    handleCreateSubfolder,
    saveCloudToFolder,
    saveAndBackToMenu,
    isHubOpen,
    setIsHubOpen,
    isHubLoading,
    hubPatterns,
    openPatternsHub,
    pushPatternToHub,
  } = useCloudSync({
    isMenuScreen: screen === SCREENS.MENU,
    dialogueTitle,
    buildPayload,
    applyDialogueData,
    clearDraft,
    onEnterEditor: enterEditor,
    onExitToMenu: exitToMenu,
  });

  const {
    requestDeleteNodes,
    saveHistorySnapshot,
    undo,
    canUndo,
    warningToast,
    dismissToast,
  } = useCanvasHistory({
    isActive: screen === SCREENS.EDITOR && !isCanvasLocked,
    nodes,
    edges,
    setNodes,
    setEdges,
    attachNodeCallbacks,
    setHasUnsavedChanges,
    onHighlightLinks: setSearchMatchIds,
  });

  const { copyNodeById, cutNodeById } = useCanvasClipboard({
    isActive: screen === SCREENS.EDITOR && !isCanvasLocked,
    nodes,
    edges,
    setNodes,
    setEdges,
    attachNodeCallbacks,
    setHasUnsavedChanges,
    saveHistorySnapshot,
  });

  const createNode = (type, fallbackX, fallbackY, extraData = {}) => {
    saveHistorySnapshot();
    setHasUnsavedChanges(true);
    const viewportCenter = getViewportCenterRef.current ? getViewportCenterRef.current() : null;
    const baseX = viewportCenter ? viewportCenter.x : fallbackX;
    const baseY = viewportCenter ? viewportCenter.y : fallbackY;
    const jitter = (Math.random() - 0.5) * CANVAS_CONFIG.RANDOM_OFFSET;

    setNodes((nds) => [
      ...nds,
      {
        id: `node_${Date.now()}`,
        type,
        position: {
          x: Math.round(baseX + jitter),
          y: Math.round(baseY + jitter),
        },
        data: { text: '', onChange: handleNodeDataChange, ...extraData },
      },
    ]);
  };

  const onConnect = useCallback(
    (params) => {
      saveHistorySnapshot();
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
    [setEdges, saveHistorySnapshot]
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
      await pushPatternToHub(newPattern);
    },
    [pushPatternToHub]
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
      setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === targetId })));
      if (focusNodeCameraRef.current) focusNodeCameraRef.current(targetNode);
    },
    [nodes, setNodes]
  );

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

  const handleCreateNew = (targetFolderFromMenu = null) => {
    const name = window.prompt('Введите название нового файла диалога:', GITHUB_CONFIG.DEFAULT_FILENAME);
    if (name === null) return;
    setDialogueTitle(name.trim().replace(/\.json$/i, '') || GITHUB_CONFIG.DEFAULT_FILENAME);
    setActiveDialogueFolder(targetFolderFromMenu || DIALOGUE_ROOT_FOLDERS[0].path);
    setPatterns(DEFAULT_PATTERNS);
    setNodes([]);
    setEdges([]);
    setHasUnsavedChanges(false);
    clearDraft();
    enterEditor();
  };

  const handleImportPc = (e) => {
    const file = e.target.files && e.target.files.item(0);
    setActiveDialogueFolder(currentMenuFolder || DIALOGUE_ROOT_FOLDERS[0].path);
    importFromPc(file, enterEditor);
    e.target.value = '';
  };

  if (screen === SCREENS.MENU) {
    return (
      <MainMenu
        currentMenuFolder={currentMenuFolder}
        onSelectMenuFolder={setCurrentMenuFolder}
        cloudFolders={cloudFolders}
        cloudFiles={cloudFiles}
        allFoldersList={allFoldersList}
        isLoading={isLoadingCloud}
        githubToken={githubToken}
        onRefresh={refreshCloudList}
        onConfigureToken={configureGithubToken}
        onCreateNew={handleCreateNew}
        onImportPc={handleImportPc}
        onSelectCloudFile={selectCloudFile}
        onCreateSubfolder={handleCreateSubfolder}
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
        onBackToMenu={saveAndBackToMenu}
        onSaveCloud={openSaveDialog}
        onDownloadPc={() => downloadToPc(dialogueTitle)}
        onExportDlg={() => exportDialogueToDlg(dialogueTitle, nodes, edges)}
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
        onOpenHub={openPatternsHub}
        onRemovePattern={(id) => {
          setPatterns(patterns.filter((p) => p.id !== id));
          setHasUnsavedChanges(true);
        }}
        tokensByCategory={tokensByCategory}
        nodesCount={nodes.length}
        onAutoLayout={() => {
          if (nodes.length === 0) return;
          saveHistorySnapshot();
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
          connectionRadius={35}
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
          deleteKeyCode={[]}
        >
          <Background color={CANVAS_CONFIG.GRID_COLOR} gap={CANVAS_CONFIG.GRID_GAP} />
          <CanvasNavigationBridge navRef={focusNodeCameraRef} centerGetterRef={getViewportCenterRef} />
          <NodeSearchBar nodes={nodes} onHighlightChange={setSearchMatchIds} />
          <CanvasToolbar
            toolMode={toolMode}
            onChangeToolMode={setToolMode}
            isLocked={isCanvasLocked}
            onToggleLock={() => setIsCanvasLocked((prev) => !prev)}
          />
          <MiniMap
            pannable
            zoomable
            offsetScale={1.5}
            nodeStrokeWidth={3}
            nodeStrokeColor="#14171d"
            nodeColor={(n) => {
              if (n.type === NODE_TYPES.PLAYER) return CANVAS_CONFIG.PLAYER_MINIMAP_COLOR;
              if (n.type === NODE_TYPES.COMMENT) return CANVAS_CONFIG.COMMENT_MINIMAP_COLOR;
              if (n.type === NODE_TYPES.LINK) return CANVAS_CONFIG.LINK_MINIMAP_COLOR;
              return CANVAS_CONFIG.NPC_MINIMAP_COLOR;
            }}
            style={{
              backgroundColor: CANVAS_CONFIG.MINIMAP_BG,
              width: 240,
              height: 180,
            }}
          />

        </ReactFlow>
      </main>
      <NodeContextMenu
        menuState={contextMenu}
        node={activeContextNode}
        onClose={() => setContextMenu(null)}
        onSavePattern={handleSavePattern}
        onToggleBranchValue={(nodeId, valueId) => {
          setHasUnsavedChanges(true);
          setNodes((nds) =>
            nds.map((n) =>
              n.id === nodeId
                ? { ...n, data: { ...n.data, branchValue: n.data.branchValue === valueId ? null : valueId } }
                : n
            )
          );
        }}
        onChangeColor={(nodeId, colorId) => handleNodeDataChange(nodeId, 'color', colorId)}
        onCopyNode={copyNodeById}
        onCutNode={cutNodeById}
        onCopyLink={(node) => {
          const cleanTitle = (dialogueTitle || GITHUB_CONFIG.DEFAULT_FILENAME).trim();
          navigator.clipboard.writeText(`${cleanTitle}#${node.id}`).catch(() => {});
        }}
        onDeleteNode={(nodeId) => {
          requestDeleteNodes([nodeId]);
        }}
      />

      <PatternsHubModal
        isOpen={isHubOpen}
        isLoading={isHubLoading}
        hubPatterns={hubPatterns}
        activePatterns={patterns}
        onClose={() => setIsHubOpen(false)}
        onAddPatternToDialogue={(hubPat) => {
          setHasUnsavedChanges(true);
          setPatterns((prev) => {
            const exists = prev.some(
              (p) => p.id === hubPat.id || (p.charName === hubPat.charName && p.charTag === hubPat.charTag)
            );
            return exists ? prev : [...prev, hubPat];
          });
        }}
      />

      <SaveFolderModal
        isOpen={isSaveModalOpen}
        isLoading={isLoadingCloud}
        folders={allFoldersList}
        defaultFolderPath={activeDialogueFolder}
        dialogueTitle={dialogueTitle}
        onClose={() => setIsSaveModalOpen(false)}
        onCreateFolder={handleCreateSubfolder}
        onConfirmSave={async (targetFolder) => {
          if (await saveCloudToFolder(targetFolder, false)) {
            setHasUnsavedChanges(false);
          }
        }}
      />

      {warningToast && (
        <div
          style={{
            position: 'fixed',
            bottom: '74px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#1e222b',
            border: '1px solid #d97706',
            color: '#f5f7fa',
            padding: '10px 16px',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '13px',
            zIndex: 200,
          }}
        >
          <span>{warningToast}</span>
          {canUndo && (
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 10px', borderColor: '#fbbf24', color: '#fbbf24' }}
              onClick={undo}
            >
              Вернуть (Ctrl+Z)
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={dismissToast}
            title="Закрыть"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
