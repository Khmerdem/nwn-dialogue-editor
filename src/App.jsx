import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Plus,
  User,
  Bookmark,
  Trash2,
  Download,
  Upload,
  Check,
  CloudUpload,
  FileText,
  Key,
  RefreshCw,
} from 'lucide-react';

const GITHUB_OWNER = 'khmerdem';
const GITHUB_REPO = 'nwn-dialogue-editor';
const DIALOGUES_FOLDER = 'dialogues';

function NpcNode({ id, data }) {
  return (
    <div className="custom-node">
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>РЕПЛИКА НПС</span>
        <button
          className="save-pattern-btn"
          title="Сохранить Имя и Тег как шаблон"
          onClick={() => data.onSavePattern(data.charName, data.charTag)}
        >
          <Bookmark size={12} /> В паттерн
        </button>
      </div>
      <div className="node-body">
        <div className="node-row">
          <input
            className="node-input nodrag"
            placeholder="Имя персонажа"
            value={data.charName || ''}
            onChange={(e) => data.onChange(id, 'charName', e.target.value)}
          />
          <input
            className="node-input nodrag"
            style={{ fontFamily: 'monospace' }}
            placeholder="Tag (напр. npc_guard)"
            value={data.charTag || ''}
            onChange={(e) => data.onChange(id, 'charTag', e.target.value)}
          />
        </div>
        <textarea
          className="node-textarea nodrag"
          placeholder="Текст реплики персонажа..."
          value={data.text || ''}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function PlayerNode({ id, data }) {
  return (
    <div className="custom-node player-node">
      <Handle type="target" position={Position.Top} />
      <div className="node-header">
        <span>ОТВЕТ ИГРОКА</span>
        <User size={14} />
      </div>
      <div className="node-body">
        <input
          className="node-input nodrag"
          style={{ fontFamily: 'monospace', color: '#5eead4' }}
          placeholder="Проверка / Условие (напр. [Persuade DC 15])"
          value={data.condition || ''}
          onChange={(e) => data.onChange(id, 'condition', e.target.value)}
        />
        <textarea
          className="node-textarea nodrag"
          placeholder="Вариант ответа игрока..."
          value={data.text || ''}
          onChange={(e) => data.onChange(id, 'text', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { npc: NpcNode, player: PlayerNode };

const DEFAULT_TOKENS = [
  '<FirstName>', '<LastName>', '<FullName>', '<Sir/Madam>',
  '<boy/girl>', '<man/woman>', '<he/she>', '<him/her>', '<Race>', '<Class>',
];
export default function App() {
  const [screen, setScreen] = useState('menu');
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const [patterns, setPatterns] = useState(() => {
    const saved = localStorage.getItem('nwn_patterns');
    return saved
      ? JSON.parse(saved)
      : [{ id: 'p1', charName: 'Капитан Стражи', charTag: 'guard_captain' }];
  });

  const [tokens, setTokens] = useState(() => {
    const saved = localStorage.getItem('nwn_tokens');
    return saved ? JSON.parse(saved) : DEFAULT_TOKENS;
  });

  const [newToken, setNewToken] = useState('');
  const [copiedToken, setCopiedToken] = useState(null);
  const [dialogueTitle, setDialogueTitle] = useState('npc_dialogue_01');
  const fileInputRef = useRef(null);

  const [githubToken, setGithubToken] = useState(() => localStorage.getItem('nwn_gh_token') || '');
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [cloudFiles, setCloudFiles] = useState([]);

  useEffect(() => {
    localStorage.setItem('nwn_patterns', JSON.stringify(patterns));
  }, [patterns]);

  useEffect(() => {
    localStorage.setItem('nwn_tokens', JSON.stringify(tokens));
  }, [tokens]);

  const getGithubHeaders = (token = '') => {
    const headers = {
      Accept: 'application/vnd.github+json',
    };
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    return headers;
  };

  const fetchCloudDialogues = useCallback(async () => {
    setIsLoadingCloud(true);
    const apiUrl = ['https:/', 'api.github.com', 'repos', GITHUB_OWNER, GITHUB_REPO, 'contents', DIALOGUES_FOLDER].join('/');

    try {
      const res = await fetch(apiUrl, {
        method: 'GET',
        headers: getGithubHeaders(githubToken),
      });
      if (res.status === 404) {
        setCloudFiles([]);
        return;
      }
      if (!res.ok) {
        throw new Error('Не удалось загрузить список');
      }
      const items = await res.json();
      const jsonList = Array.isArray(items)
        ? items.filter((item) => item.type === 'file' && item.name.endsWith('.json'))
        : [];
      setCloudFiles(jsonList);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingCloud(false);
    }
  }, [githubToken]);

  useEffect(() => {
    if (screen === 'menu') {
      fetchCloudDialogues();
    }
  }, [screen, fetchCloudDialogues]);

  const handleNodeDataChange = useCallback(
    (nodeId, field, value) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            return {
              ...node,
              data: { ...node.data, [field]: value },
            };
          }
          return node;
        })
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
      if (exists) return prev;
      return [...prev, { id: 'pat_' + Date.now(), charName, charTag }];
    });
  }, []);

  const attachCallbacks = useCallback(
    (rawNodes) => {
      return rawNodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          onChange: handleNodeDataChange,
          onSavePattern: handleSavePattern,
        },
      }));
    },
    [handleNodeDataChange, handleSavePattern]
  );

  const addNpcNode = (charName = '', charTag = '') => {
    const id = 'node_' + Date.now();
    const newNode = {
      id,
      type: 'npc',
      position: { x: 250 + Math.random() * 100, y: 150 + Math.random() * 100 },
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
    const id = 'node_' + Date.now();
    const newNode = {
      id,
      type: 'player',
      position: { x: 250 + Math.random() * 100, y: 300 + Math.random() * 100 },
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
            style: { stroke: '#94a3b8', strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
          },
          eds
        )
      ),
    [setEdges]
  );
  const copyToken = (token) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 1200);
  };

  const handleAddToken = (e) => {
    e.preventDefault();
    if (!newToken.trim()) return;
    const formatted = newToken.trim();
    if (!tokens.includes(formatted)) {
      setTokens([...tokens, formatted]);
    }
    setNewToken('');
  };

  const buildPayload = () => {
    const cleanNodes = nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      position,
      data: {
        charName: data.charName,
        charTag: data.charTag,
        condition: data.condition,
        text: data.text,
      },
    }));

    return {
      title: dialogueTitle,
      updatedAt: new Date().toISOString(),
      patterns,
      tokens,
      nodes: cleanNodes,
      edges,
    };
  };

  const applyLoadedData = (parsed) => {
    if (parsed.title) setDialogueTitle(parsed.title);
    if (parsed.patterns) setPatterns(parsed.patterns);
    if (parsed.tokens) setTokens(parsed.tokens);
    setNodes(parsed.nodes ? attachCallbacks(parsed.nodes) : []);
    setEdges(parsed.edges || []);
  };

  const handleCreateNewDialogue = () => {
    const name = window.prompt('Введите название нового файла диалога (например, hilltop_smith):', 'npc_dialogue_01');
    if (name === null) return;
    const cleanName = name.trim().replace(/\.json$/i, '') || 'npc_dialogue_01';
    setDialogueTitle(cleanName);
    setNodes([]);
    setEdges([]);
    setScreen('editor');
  };

  const handleImportFromPc = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.title) {
          parsed.title = file.name.replace(/\.json$/i, '');
        }
        applyLoadedData(parsed);
        setScreen('editor');
      } catch (err) {
        alert('Ошибка чтения JSON файла!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadFileFromGithub = async (fileItem) => {
    setIsLoadingCloud(true);
    try {
      const res = await fetch(fileItem.url, {
        method: 'GET',
        headers: getGithubHeaders(githubToken),
      });
      if (!res.ok) throw new Error('Ошибка скачивания файла');
      const data = await res.json();

      const binary = atob(data.content.replace(/\s/g, ''));
      const decodedText = decodeURIComponent(
        Array.from(binary)
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      applyLoadedData(JSON.parse(decodedText));
      setScreen('editor');
    } catch (err) {
      alert('Ошибка открытия файла: ' + err.message);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const downloadToPc = () => {
    const payload = buildPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (dialogueTitle || 'nwn_dialogue') + '.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const askForToken = () => {
    const entered = window.prompt(
      'Введите GitHub Personal Access Token (с правами Contents: Read & Write для репозитория nwn-dialogue-editor):',
      githubToken
    );
    if (entered !== null) {
      const trimmed = entered.trim();
      setGithubToken(trimmed);
      localStorage.setItem('nwn_gh_token', trimmed);
      return trimmed;
    }
    return null;
  };

  const saveToGithub = async () => {
    let token = githubToken;
    if (!token) {
      token = askForToken();
      if (!token) return;
    }

    const fileName = (dialogueTitle || 'nwn_dialogue').replace(/\.json$/i, '') + '.json';
    const apiUrl = ['https:/', 'api.github.com', 'repos', GITHUB_OWNER, GITHUB_REPO, 'contents', DIALOGUES_FOLDER, encodeURIComponent(fileName)].join('/');

    setIsLoadingCloud(true);
    try {
      let existingSha = null;
      const checkRes = await fetch(apiUrl, {
        method: 'GET',
        headers: getGithubHeaders(token),
      });
      if (checkRes.ok) {
        const existingData = await checkRes.json();
        existingSha = existingData.sha;
      }

      const jsonText = JSON.stringify(buildPayload(), null, 2);
      const base64Content = btoa(
        encodeURIComponent(jsonText).replace(/%([0-9A-F]{2})/g, (_, p1) =>
          String.fromCharCode('0x' + p1)
        )
      );

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          ...getGithubHeaders(token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'Update dialogue ' + fileName,
          content: base64Content,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });

      if (!putRes.ok) {
        const errData = await putRes.json();
        throw new Error(errData.message || 'Ошибка сохранения на GitHub');
      }

      alert('Файл "' + fileName + '" успешно сохранен в репозиторий!');
    } catch (err) {
      alert('Не удалось сохранить в облако: ' + err.message);
    } finally {
      setIsLoadingCloud(false);
    }
  };
  if (screen === 'menu') {
    return (
      <div className="menu-screen">
        <div className="menu-container">
          <header className="menu-header">
            <div>
              <h1 className="menu-title">NWN Dialogue Node Editor</h1>
              <div className="menu-subtitle">
                Редактор диалогов Neverwinter Nights • Репозиторий: {GITHUB_OWNER}/{GITHUB_REPO}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="btn"
                onClick={fetchCloudDialogues}
                disabled={isLoadingCloud}
                title="Обновить список файлов"
              >
                <RefreshCw size={15} /> Обновить
              </button>
              <button
                className="btn"
                onClick={askForToken}
                title="Настроить GitHub Token"
              >
                <Key size={15} color={githubToken ? '#34d399' : '#9aa5b1'} /> Токен
              </button>
            </div>
          </header>

          <div className="menu-actions">
            <button className="menu-action-btn primary" onClick={handleCreateNewDialogue}>
              <Plus size={18} /> Создать диалог
            </button>
            <button className="menu-action-btn" onClick={() => fileInputRef.current.click()}>
              <Upload size={18} /> Загрузить диалог
            </button>
            <input
              type="file"
              accept=".json"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={handleImportFromPc}
            />
          </div>

          <div>
            <h2 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#9aa5b1', marginBottom: '16px' }}>
              Диалоги в репозитории ({cloudFiles.length})
            </h2>

            {isLoadingCloud ? (
              <div style={{ color: '#9aa5b1', fontSize: '14px' }}>Загрузка списка диалогов...</div>
            ) : cloudFiles.length === 0 ? (
              <div style={{ color: '#9aa5b1', fontSize: '14px', backgroundColor: '#1a1d24', padding: '24px', borderRadius: '8px', border: '1px solid #2d323e' }}>
                В папке dialogues/ пока нет сохраненных диалогов. Нажмите «Создать диалог», чтобы начать первый!
              </div>
            ) : (
              <div className="dialogues-grid">
                {cloudFiles.map((file) => (
                  <div
                    key={file.sha}
                    className="dialogue-card"
                    onClick={() => loadFileFromGithub(file)}
                  >
                    <div className="dialogue-card-icon">
                      <FileText size={24} />
                    </div>
                    <div className="dialogue-card-name">
                      {file.name.replace(/\.json$/i, '')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h2 style={{ marginBottom: 0 }}>Файл персонажа (JSON)</h2>
            <button
              className="icon-btn"
              title="Настроить GitHub Token для сохранения"
              onClick={askForToken}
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
              onClick={saveToGithub}
              disabled={isLoadingCloud}
              title="Сохранить в папку dialogues/ на GitHub"
            >
              <CloudUpload size={14} /> Сохранить
            </button>
            <button
              className="btn"
              onClick={downloadToPc}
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
              <Plus size={15} color="#fbbf24" /> Пустая реплика НПС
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
          nodeTypes={nodeTypes}
          fitView
          deleteKeyCode={['Backspace', 'Delete']}
        >
          <Background color="#2d323e" gap={20} />
          <Controls />
          <MiniMap
            nodeColor={(n) => (n.type === 'player' ? '#14b8a6' : '#d97706')}
            style={{ backgroundColor: '#1a1d24' }}
          />
        </ReactFlow>
      </main>
    </div>
  );
}
