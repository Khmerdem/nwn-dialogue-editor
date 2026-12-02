import { GITHUB_CONFIG, DIALOGUE_ROOT_FOLDERS } from './constants';

export const stripExtension = (fileName) =>
  (fileName || '').trim().replace(/\.json$/i, '');

const extractFileName = (fileOrName) =>
  typeof fileOrName === 'string' ? fileOrName : fileOrName?.name || '';

export const normalizeFileName = (rawTitle) => {
  const clean = stripExtension(rawTitle || GITHUB_CONFIG.DEFAULT_FILENAME);
  return `${clean || GITHUB_CONFIG.DEFAULT_FILENAME}${GITHUB_CONFIG.FILE_EXTENSION}`;
};

export const buildRepoContentsUrl = (folderPath, fileName = '') => {
  const cleanFolder = (folderPath || GITHUB_CONFIG.FOLDER).replace(/^\/+|\/+$/g, '');
  const encodedFolder = cleanFolder
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const suffix = fileName ? `/${encodeURIComponent(fileName)}` : '';
  return `${GITHUB_CONFIG.PROTOCOL}/${GITHUB_CONFIG.HOST}/repos/${GITHUB_CONFIG.OWNER}/${GITHUB_CONFIG.REPO}/contents/${encodedFolder}${suffix}`;
};

export const buildHeaders = (token) => {
  const headers = { Accept: GITHUB_CONFIG.ACCEPT_HEADER };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const encodeUtf8ToBase64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

export const decodeBase64ToUtf8 = (base64Str) => {
  const binary = window.atob(base64Str.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
};

// Загрузка содержимого конкретной папки (подпапки + .json файлы)
export async function fetchFolderContents(folderPath, token) {
  const targetFolder = folderPath || GITHUB_CONFIG.FOLDER;
  const url = `${buildRepoContentsUrl(targetFolder)}?t=${Date.now()}`;
  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: buildHeaders(token),
  });

  if (res.status === 404) {
    return { folders: [], files: [] };
  }
  if (!res.ok) {
    throw new Error('Не удалось загрузить содержимое папки из репозитория');
  }

  const items = await res.json();
  if (!Array.isArray(items)) {
    return { folders: [], files: [] };
  }

  const folders = items
    .filter((item) => item.type === 'dir')
    .map((item) => ({
      name: item.name,
      path: item.path,
      sha: item.sha,
    }));

  const files = items
    .filter((item) => item.type === 'file' && item.name.endsWith(GITHUB_CONFIG.FILE_EXTENSION))
    .map((item) => ({
      name: item.name,
      title: stripExtension(item.name),
      path: item.path,
      folderPath: targetFolder,
      sha: item.sha,
      url: item.url,
    }));

  return { folders, files };
}

// Совместимость со старым вызовом
export async function fetchDialogueList(token, folderPath = GITHUB_CONFIG.FOLDER) {
  const { files } = await fetchFolderContents(folderPath, token);
  return files;
}

// Получение плоского списка всех папок и подпапок в репозитории (для выбора при сохранении и переносе)
export async function fetchAllDialogueFolders(token) {
  const baseFolders = DIALOGUE_ROOT_FOLDERS.map((f) => ({
    path: f.path,
    label: f.label,
  }));

  try {
    const url = `${GITHUB_CONFIG.PROTOCOL}/${GITHUB_CONFIG.HOST}/repos/${GITHUB_CONFIG.OWNER}/${GITHUB_CONFIG.REPO}/git/trees/main?recursive=1&t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: buildHeaders(token),
    });
    if (!res.ok) return baseFolders;

    const data = await res.json();
    const tree = Array.isArray(data.tree) ? data.tree : [];
    const seen = new Set(baseFolders.map((f) => f.path));

    for (const item of tree) {
      if (item.type !== 'tree') continue;
      if (!item.path.startsWith(`${GITHUB_CONFIG.FOLDER}/`)) continue;
      if (seen.has(item.path)) continue;
      seen.add(item.path);

      const rel = item.path.replace(/^dialogues\/writer_zone\/?/, '');
      const label = item.path.startsWith('dialogues/writer_zone/')
        ? `Рабочая зона сценариста / ${rel}`
        : item.path;
      baseFolders.push({ path: item.path, label });
    }
  } catch {
    return baseFolders;
  }

  return baseFolders;
}

export async function fetchDialogueContent(fileUrl, token) {
  const separator = fileUrl.includes('?') ? '&' : '?';
  const res = await fetch(`${fileUrl}${separator}t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildHeaders(token),
  });
  if (!res.ok) throw new Error('Ошибка загрузки содержимого диалога');

  const data = await res.json();
  const decodedText = decodeBase64ToUtf8(data.content);
  return JSON.parse(decodedText);
}

export async function putFileToFolder(folderPath, fileName, payloadObj, token, commitMessage) {
  const url = buildRepoContentsUrl(folderPath, fileName);
  const headers = {
    ...buildHeaders(token),
    'Content-Type': 'application/json',
  };

  let existingSha = null;
  const checkRes = await fetch(`${url}?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (checkRes.ok) {
    const existingData = await checkRes.json();
    existingSha = existingData.sha;
  }

  const contentString =
    typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj, null, 2);

  const body = {
    message: commitMessage,
    content: encodeUtf8ToBase64(contentString),
  };
  if (existingSha) {
    body.sha = existingSha;
  }

  const putRes = await fetch(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!putRes.ok) {
    const errInfo = await putRes.json().catch(() => ({}));
    throw new Error(errInfo.message || `Ошибка записи файла (${putRes.status})`);
  }
}
