import React, { useState, useCallback, useEffect } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Plus,
  User,
  Trash2,
  Download,
  Check,
  CloudUpload,
  Key,
  ArrowLeft,
  LayoutGrid,
  BookOpen,
  MessageSquare,
} from 'lucide-react';
import {
  GITHUB_CONFIG,
  STORAGE_KEYS,
  NODE_TYPES,
  CANVAS_CONFIG,
  DEFAULT_PATTERNS,
  DEFAULT_TOKENS,
  AUTOSAVE_CONFIG,
} from './constants';
import {
  fetchDialogueList,
  fetchDialogueContent,
  saveDialogueToCloud,
  normalizeFileName,
  fetchPatternsHub,
  savePatternToHub,
} from './githubApi';
import { NODE_COMPONENTS } from './nodes';
import { MainMenu } from './MainMenu';
import { computeAutoLayout } from './autoLayout';
import { PatternsHubModal } from './PatternsHubModal';

const SCREENS = {
  MENU: 'menu',
  EDITOR: 'editor',
};

const getStoredJson = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const formatTime = (date) =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function App() {
  const [screen, setScreen] = useState(SCREENS.MENU);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const [patterns, setPatterns] = useState(DEFAULT_PATTERNS);
  const [tokens, setTokens] = useState(() =>
    getStoredJson(STORAGE_KEYS.TOKENS, DEFAULT_TOKENS)
  );
  const [githubToken, setGithubToken] = useState(
    () => localStorage.getItem(STORAGE_KEYS.GITHUB_TOKEN) || ''
  );

  const [newToken, setNewToken] = useState('');
  const [copiedToken, setCopiedToken] = useState(null);
  const [dialogueTitle, setDialogueTitle] = useState(GITHUB_CONFIG.DEFAULT_FILENAME);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isExitingToMenu, setIsExitingToMenu] = useState(false);
  const [cloudFiles, setCloudFiles] = useState([]);
  const [lastLocalSave, setLastLocalSave] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [isHubOpen, setIsHubOpen] = useState(false);
  const [isHubLoading, setIsHubLoading] = useState(false);
  const [hubPatterns, setHubPatterns] = useState([]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TOKENS, JSON.stringify(tokens));
  }, [tokens]);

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
          onSavePattern: handleSavePattern,
        },
      })),
    [handleNodeDataChange, handleSavePattern]
  );

  const handleNodesChangeWrapped = useCallback(
    (changes) => {
      if (changes.some((c) => c.type !== 'select')) {
        setHasUnsavedChanges(true);
      }
      onNodesChange(changes);
    },
    [onNodesChange]
  );

  const handleEdgesChangeWrapped = useCallback(
    (changes) => {
      if (changes.some((c) => c.type !== 'select')) {
        setHasUnsavedChanges(true);
      }
      onEdgesChange(changes);
    },
    [onEdgesChange]
  );

  const addNpcNode = (charName = '', charTag = '') => {
    setHasUnsavedChanges(true);
    const newNode = {
      id: `node_${Date.now()}`,
      type: NODE_TYPES.NPC,
      position: {
        x: CANVAS_CONFIG.NPC_START_X + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
        y: CANVAS_CONFIG.NPC_START_Y + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
      },
      data: {
        charName,
        charTag,
        text: '',
        onChange: handleNodeDataChange,
        onSavePattern: handleSavePattern,
      },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const addPlayerNode = () => {
    setHasUnsavedChanges(true);
    const newNode = {
      id: `node_${Date.now()}`,
      type: NODE_TYPES.PLAYER,
      position: {
        x: CANVAS_CONFIG.PLAYER_START_X + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
        y: CANVAS_CONFIG.PLAYER_START_Y + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
      },
      data: {
        condition: '',
        text: '',
        onChange: handleNodeDataChange,
      },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const addCommentNode = () => {
    setHasUnsavedChanges(true);
    const newNode = {
      id: `node_${Date.now()}`,
      type: NODE_TYPES.COMMENT,
      position: {
        x: CANVAS_CONFIG.COMMENT_START_X + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
        y: CANVAS_CONFIG.COMMENT_START_Y + Math.random() * CANVAS_CONFIG.RANDOM_OFFSET,
      },
      data: {
        text: '',
        onChange: handleNodeDataChange,
      },
    };
    setNodes((nds) => [...nds, newNode]);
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

  const handleAutoLayout = () => {
    if (nodes.length === 0) return;
    setNodes((nds) => computeAutoLayout(nds, edges));
    setHasUnsavedChanges(true);
  };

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

  const copyToken = (token) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), CANVAS_CONFIG.COPY_FEEDBACK_MS);
  };

  const handleAddToken = (e) => {
    e.preventDefault();
    const formatted = newToken.trim();
    if (formatted && !tokens.includes(formatted)) {
      setTokens([...tokens, formatted]);
    }
    setNewToken('');
  };

  const buildPayload = useCallback(
    () => ({
      title: dialogueTitle,
      updatedAt: new Date().toISOString(),
      patterns,
      tokens,
      nodes: nodes.map(({ id, type, position, data }) => ({
        id,
        type,
        position,
        data: {
          charName: data.charName,
          charTag: data.charTag,
          condition: data.condition,
          text: data.text,
        },
      })),
      edges,
    }),
    [dialogueTitle, patterns, tokens, nodes, edges]
  );

  const applyDialogueData = useCallback(
    (parsed) => {
      if (parsed.title) setDialogueTitle(parsed.title);
      setPatterns(Array.isArray(parsed.patterns) ? parsed.patterns : DEFAULT_PATTERNS);
      if (parsed.tokens) setTokens(parsed.tokens);
      setNodes(parsed.nodes ? attachNodeCallbacks(parsed.nodes) : []);
      setEdges(parsed.edges || []);
      setHasUnsavedChanges(false);
    },
    [attachNodeCallbacks, setNodes, setEdges]
  );

  useEffect(() => {
    const draft = getStoredJson(STORAGE_KEYS.AUTOSAVE_DRAFT, null);
    if (draft && (draft.nodes?.length > 0 || draft.edges?.length > 0)) {
      const shouldRestore = window.confirm(
        `Найден несохраненный локальный черновик «${draft.title || GITHUB_CONFIG.DEFAULT_FILENAME}». Восстановить его?`
      );
      if (shouldRestore) {
        applyDialogueData(draft);
        setHasUnsavedChanges(true);
        setScreen(SCREENS.EDITOR);
      } else {
        localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
      }
    }
  }, [applyDialogueData]);

  useEffect(() => {
    if (screen !== SCREENS.EDITOR || !hasUnsavedChanges) return undefined;

    const timer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEYS.AUTOSAVE_DRAFT, JSON.stringify(buildPayload()));
      setLastLocalSave(formatTime(new Date()));
    }, AUTOSAVE_CONFIG.LOCAL_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [screen, hasUnsavedChanges, buildPayload]);

  const handleCreateNew = () => {
    const name = window.prompt(
      'Введите название нового файла диалога:',
      GITHUB_CONFIG.DEFAULT_FILENAME
    );
    if (name === null) return;
    setDialogueTitle(name.trim().replace(/\.json$/i, '') || GITHUB_CONFIG.DEFAULT_FILENAME);
    setPatterns(DEFAULT_PATTERNS);
    setNodes([]);
    setEdges([]);
    setHasUnsavedChanges(false);
    setLastLocalSave(null);
    localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
    setScreen(SCREENS.EDITOR);
  };

  const handleImportPc = (e) => {
    const file = e.target.files && e.target.files.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.title) {
          parsed.title = file.name.replace(/\.json$/i, '');
        }
        applyDialogueData(parsed);
        setLastLocalSave(null);
        localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
        setScreen(SCREENS.EDITOR);
      } catch {
        alert('Ошибка чтения JSON файла!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSelectCloudFile = async (fileItem) => {
    setIsLoadingCloud(true);
    try {
      const data = await fetchDialogueContent(fileItem.url, githubToken);
      applyDialogueData(data);
      setLastLocalSave(null);
      localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
      setScreen(SCREENS.EDITOR);
    } catch (err) {
      alert(`Ошибка открытия файла: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleDownloadPc = () => {
    const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = normalizeFileName(dialogueTitle);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveCloud = async (silent = false) => {
    let token = githubToken || configureGithubToken();
    if (!token) return false;

    setIsLoadingCloud(true);
    try {
      const savedName = await saveDialogueToCloud(dialogueTitle, buildPayload(), token);
      localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
      setHasUnsavedChanges(false);
      if (!silent) {
        alert(`Файл "${savedName}" успешно сохранен в репозиторий!`);
      }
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
    if (saved) {
      setScreen(SCREENS.MENU);
    }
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

  const busy = isLoadingCloud || isExitingToMenu;

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div>
          <button
            className="btn"
            style={{ width: '100%', marginBottom: '16px', justifyContent: 'center' }}
            onClick={handleBackToMenu}
            disabled={busy}
            title="Сохранить диалог и вернуться в Главное меню"
          >
            <ArrowLeft size={15} /> {isExitingToMenu ? 'Сохранение и выход...' : 'В меню'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h2 style={{ marginBottom: 0 }}>Файл персонажа (JSON)</h2>
            <button
              className="icon-btn"
              title="Настроить GitHub Token для сохранения"
              onClick={configureGithubToken}
            >
              <Key size={13} color={githubToken ? '#34d399' : '#9aa5b1'} />
            </button>
          </div>
          <input
            className="node-input"
            style={{ marginBottom: '8px', fontFamily: 'monospace' }}
            value={dialogueTitle}
            onChange={(e) => {
              setDialogueTitle(e.target.value);
              setHasUnsavedChanges(true);
            }}
            placeholder="Название файла..."
          />

          <div className="btn-row">
            <button
              className="btn btn-primary"
              onClick={() => handleSaveCloud(false)}
              disabled={busy}
              title="Сохранить в облако на GitHub"
            >
              <CloudUpload size={14} /> Сохранить
            </button>
            <button
              className="btn"
              onClick={handleDownloadPc}
              disabled={busy}
              title="Скачать JSON на компьютер"
            >
              <Download size={14} /> Скачать
            </button>
          </div>

          <div style={{ fontSize: '11px', color: '#9aa5b1', marginTop: '8px', minHeight: '16px' }}>
            {lastLocalSave
              ? `Черновик в браузере: ${lastLocalSave}`
              : hasUnsavedChanges
              ? 'Сохранение черновика...'
              : 'Все изменения сохранены'}
          </div>
        </div>

        <div>
          <h2>Создать элемент</h2>
          <div className="btn-group">
            <button className="btn" onClick={() => addNpcNode()}>
              <Plus size={15} color={CANVAS_CONFIG.NPC_MINIMAP_COLOR} /> Пустая реплика НПС
            </button>
            <button className="btn btn-player" onClick={addPlayerNode}>
              <User size={15} /> Вариант Игрока
            </button>
            <button
              className="btn"
              style={{ borderColor: '#9333ea', color: '#d8b4fe' }}
              onClick={addCommentNode}
            >
              <MessageSquare size={15} color={CANVAS_CONFIG.COMMENT_MINIMAP_COLOR} /> Комментарий
            </button>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h2 style={{ marginBottom: 0 }}>Паттерны ({patterns.length})</h2>
            <button
              className="btn"
              style={{ padding: '4px 8px', fontSize: '11px' }}
              onClick={handleOpenHub}
              title="Открыть общий хаб паттернов"
            >
              <BookOpen size={12} color="#fbbf24" /> Из хаба
            </button>
          </div>

          {patterns.length === 0 ? (
            <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '4px' }}>
              В этом диалоге пока нет паттернов. Нажмите «Из хаба» или сохраните с карточки.
            </div>
          ) : (
            <>
              <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '8px' }}>
                Кликните по паттерну, чтобы создать ноду:
              </div>
              {patterns.map((pat) => (
                <div
                  key={pat.id}
                  className="pattern-item"
                  onClick={() => addNpcNode(pat.charName, pat.charTag)}
                >
                  <div className="pattern-info">
                    <span className="pattern-name">{pat.charName || 'Без имени'}</span>
                    <span className="pattern-tag">{pat.charTag || 'no_tag'}</span>
                  </div>
                  <button
                    className="icon-btn"
                    title="Убрать паттерн из этого диалога"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPatterns(patterns.filter((p) => p.id !== pat.id));
                      setHasUnsavedChanges(true);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>

        <div>
          <h2>Токены NWN (клик = копировать)</h2>
          <div className="tokens-grid">
            {tokens.map((tok) => (
              <button
                key={tok}
                className="token-chip"
                onClick={() => copyToken(tok)}
                title="Скопировать токен"
              >
                {copiedToken === tok ? <Check size={10} style={{ display: 'inline' }} /> : tok}
              </button>
            ))}
          </div>
          <form className="token-input-row" onSubmit={handleAddToken}>
            <input
              placeholder="<CustomToken>"
              value={newToken}
              onChange={(e) => setNewToken(e.target.value)}
            />
            <button type="submit" className="btn" style={{ padding: '4px 10px' }}>
              +
            </button>
          </form>
        </div>

        <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid #2d323e' }}>
          <button
            className="btn"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleAutoLayout}
            disabled={nodes.length === 0}
            title="Автоматически выстроить все карточки в ровное дерево"
          >
            <LayoutGrid size={15} color="#fbbf24" /> Автоматическое выравнивание
          </button>
        </div>
      </aside>

      <main className="canvas-wrapper">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChangeWrapped}
          onEdgesChange={handleEdgesChangeWrapped}
          onConnect={onConnect}
          nodeTypes={NODE_COMPONENTS}
          fitView
          deleteKeyCode={['Backspace', 'Delete']}
        >
          <Background color={CANVAS_CONFIG.GRID_COLOR} gap={CANVAS_CONFIG.GRID_GAP} />
          <Controls />
          <MiniMap
            nodeColor={(n) => {
              if (n.type === NODE_TYPES.PLAYER) return CANVAS_CONFIG.PLAYER_MINIMAP_COLOR;
              if (n.type === NODE_TYPES.COMMENT) return CANVAS_CONFIG.COMMENT_MINIMAP_COLOR;
              return CANVAS_CONFIG.NPC_MINIMAP_COLOR;
            }}
            style={{ backgroundColor: CANVAS_CONFIG.MINIMAP_BG }}
          />
        </ReactFlow>
      </main>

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
