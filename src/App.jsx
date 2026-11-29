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
} from 'lucide-react';
import {
  GITHUB_CONFIG,
  STORAGE_KEYS,
  NODE_TYPES,
  CANVAS_CONFIG,
  DEFAULT_PATTERNS,
  DEFAULT_TOKENS,
} from './constants';
import {
  fetchDialogueList,
  fetchDialogueContent,
  saveDialogueToCloud,
  normalizeFileName,
} from './githubApi';
import { NODE_COMPONENTS } from './nodes';
import { MainMenu } from './MainMenu';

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

export default function App() {
  const [screen, setScreen] = useState(SCREENS.MENU);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const [patterns, setPatterns] = useState(() =>
    getStoredJson(STORAGE_KEYS.PATTERNS, DEFAULT_PATTERNS)
  );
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

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PATTERNS, JSON.stringify(patterns));
  }, [patterns]);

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

  const handleNodeDataChange = useCallback(
    (nodeId, field, value) => {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === nodeId ? { ...node, data: { ...node.data, [field]: value } } : node
        )
      );
    },
    [setNodes]
  );

  const handleSavePattern = useCallback((charName, charTag) => {
    if (!charName && !charTag) {
      alert('Сначала заполните Имя или Тег персонажа!');
      return;
    }
    setPatterns((prev) => {
      const exists = prev.some((p) => p.charName === charName && p.charTag === charTag);
      return exists ? prev : [...prev, { id: `pat_${Date.now()}`, charName, charTag }];
    });
  }, []);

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

  const addNpcNode = (charName = '', charTag = '') => {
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

  const onConnect = useCallback(
    (params) =>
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
      ),
    [setEdges]
  );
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

  const buildPayload = () => ({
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
  });

  const applyDialogueData = (parsed) => {
    if (parsed.title) setDialogueTitle(parsed.title);
    if (parsed.patterns) setPatterns(parsed.patterns);
    if (parsed.tokens) setTokens(parsed.tokens);
    setNodes(parsed.nodes ? attachNodeCallbacks(parsed.nodes) : []);
    setEdges(parsed.edges || []);
  };

  const handleCreateNew = () => {
    const name = window.prompt(
      'Введите название нового файла диалога:',
      GITHUB_CONFIG.DEFAULT_FILENAME
    );
    if (name === null) return;
    setDialogueTitle(name.trim().replace(/\.json$/i, '') || GITHUB_CONFIG.DEFAULT_FILENAME);
    setNodes([]);
    setEdges([]);
    setScreen(SCREENS.EDITOR);
  };

  const handleImportPc = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.title) {
          parsed.title = file.name.replace(/\.json$/i, '');
        }
        applyDialogueData(parsed);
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

  const configureGithubToken = () => {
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
  };

  const handleSaveCloud = async (silent = false) => {
    let token = githubToken || configureGithubToken();
    if (!token) return false;

    setIsLoadingCloud(true);
    try {
      const savedName = await saveDialogueToCloud(dialogueTitle, buildPayload(), token);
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
            onChange={(e) => setDialogueTitle(e.target.value)}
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
          </div>
        </div>

        <div>
          <h2>Паттерны персонажей ({patterns.length})</h2>
          <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '8px' }}>
            Кликните по паттерну, чтобы создать готовую ноду:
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
                title="Удалить паттерн"
                onClick={(e) => {
                  e.stopPropagation();
                  setPatterns(patterns.filter((p) => p.id !== pat.id));
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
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
      </aside>

      <main className="canvas-wrapper">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={NODE_COMPONENTS}
          fitView
          deleteKeyCode={['Backspace', 'Delete']}
        >
          <Background color={CANVAS_CONFIG.GRID_COLOR} gap={CANVAS_CONFIG.GRID_GAP} />
          <Controls />
          <MiniMap
            nodeColor={(n) =>
              n.type === NODE_TYPES.PLAYER
                ? CANVAS_CONFIG.PLAYER_MINIMAP_COLOR
                : CANVAS_CONFIG.NPC_MINIMAP_COLOR
            }
            style={{ backgroundColor: CANVAS_CONFIG.MINIMAP_BG }}
          />
        </ReactFlow>
      </main>
    </div>
  );
}
