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
  FolderOpen,
  X,
  Key,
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

  // Состояния для работы с GitHub
  const [githubToken, setGithubToken] = useState(() => localStorage.getItem('nwn_gh_token') || '');
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [cloudFiles, setCloudFiles] = useState([]);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('nwn_patterns', JSON.stringify(patterns));
  }, [patterns]);

  useEffect(() => {
    localStorage.setItem('nwn_tokens', JSON.stringify(tokens));
  }, [tokens]);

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
      return [...prev, { id: `pat_${Date.now()}`, charName, charTag }];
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
    const id = `node_${Date.now()}`;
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
    const id = `node_${Date.now()}`;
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
    if (parsed.nodes) setNodes(attachCallbacks(parsed.nodes));
    if (parsed.edges) setEdges(parsed.edges);
  };

  // --- ЛОКАЛЬНЫЕ ФАЙЛЫ (ПК) ---
  const downloadToPc = () => {
    const payload = buildPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dialogueTitle || 'nwn_dialogue'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadFromPc = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        applyLoadedData(parsed);
      } catch (err) {
        alert('Ошибка чтения JSON файла!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // --- ОБЛАКО GITHUB ---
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

  const getGithubHeaders = (token = '') => {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const saveToGithub = async () => {
    let token = githubToken;
    if (!token) {
      token = askForToken();
      if (!token) return;
    }

    const fileName = `${(dialogueTitle || 'nwn_dialogue').replace(/\.json$/i, '')}.json`;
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

      alert(`Файл "${fileName}" успешно сохранен в репозиторий!`);
    } catch (err) {
      alert(`Не удалось сохранить в облако: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const openCloudList = async () => {
    setIsLoadingCloud(true);
    const apiUrl = ['https:/', 'api.github.com', 'repos', GITHUB_OWNER, GITHUB_REPO, 'contents', DIALOGUES_FOLDER].join('/');
    try {
      const res = await fetch(apiUrl, {
        method: 'GET',
        headers: getGithubHeaders(githubToken),
      });

      if (res.status === 404) {
        setCloudFiles([]);
        setIsCloudModalOpen(true);
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Не удалось получить список файлов');
      }

      const items = await res.json();
      const jsonList = Array.isArray(items)
        ? items.filter((item) => item.type === 'file' && item.name.endsWith('.json'))
        : [];
      setCloudFiles(jsonList);
      setIsCloudModalOpen(true);
    } catch (err) {
      alert(`Ошибка доступа к GitHub: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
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
      setIsCloudModalOpen(false);
    } catch (err) {
      alert(`Ошибка открытия файла: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };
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

          {/* ВЕРХНИЙ РЯД: ОБЛАКО GITHUB */}
          <div className="btn-row" style={{ marginBottom: '8px' }}>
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
              onClick={openCloudList}
              disabled={isLoadingCloud}
              title="Открыть список файлов из GitHub"
            >
              <FolderOpen size={14} /> Открыть
            </button>
          </div>

          {/* НИЖНИЙ РЯД: КОМПЬЮТЕР (ПК) */}
          <div className="btn-row">
            <button className="btn" onClick={downloadToPc} title="Скачать JSON на компьютер">
              <Download size={14} /> Скачать
            </button>
            <button
              className="btn"
              onClick={() => fileInputRef.current.click()}
              title="Загрузить JSON с компьютера"
            >
              <Upload size={14} /> Загрузить
            </button>
            <input
              type="file"
              accept=".json"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={uploadFromPc}
            />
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

      {/* МОДАЛЬНОЕ ОКНО СПИСКА ФАЙЛОВ В ОБЛАКЕ */}
      {isCloudModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
          }}
          onClick={() => setIsCloudModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: '#1a1d24',
              border: '1px solid #323f4b',
              borderRadius: '8px',
              width: '400px',
              maxWidth: '90vw',
              padding: '16px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ fontSize: '15px', color: '#f5f7fa' }}>Файлы в репозитории (dialogues/)</h3>
              <button className="icon-btn" onClick={() => setIsCloudModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            {cloudFiles.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#9aa5b1', padding: '12px 0' }}>
                В папке dialogues/ пока нет ни одного файла. Нажмите «Сохранить», чтобы создать первый!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '300px', overflowY: 'auto' }}>
                {cloudFiles.map((file) => (
                  <button
                    key={file.sha}
                    className="btn"
                    style={{ justifyContent: 'flex-start', fontFamily: 'monospace' }}
                    onClick={() => loadFileFromGithub(file)}
                  >
                    {file.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
