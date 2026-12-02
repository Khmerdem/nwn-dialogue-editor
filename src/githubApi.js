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

// Создание новой подпапки (через служебный файл .gitkeep)
export async function createFolderInCloud(parentFolderPath, newFolderName, token) {
  if (!token) throw new Error('Не указан GitHub Personal Access Token!');
  const cleanFolderName = (newFolderName || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/^\/+|\/+$/g, '');
  if (!cleanFolderName) throw new Error('Некорректное имя папки');

  const targetPath = `${parentFolderPath}/${cleanFolderName}`;
  await putFileToFolder(
    targetPath,
    '.gitkeep',
    '',
    token,
    `Create folder ${targetPath}`
  );
  return targetPath;
}

// Перенос файла диалога из одной папки в другую
export async function moveDialogueBetweenFolders(fileObj, targetFolderPath, token) {
  if (!token) throw new Error('Не указан GitHub Personal Access Token!');
  const fileName = extractFileName(fileObj);
  const sourceFolder = fileObj.folderPath || GITHUB_CONFIG.FOLDER;
  if (sourceFolder === targetFolderPath) return fileName;

  const sourceUrl = buildRepoContentsUrl(sourceFolder, fileName);
  const headers = { ...buildHeaders(token), 'Content-Type': 'application/json' };

  const getRes = await fetch(`${sourceUrl}?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (!getRes.ok) throw new Error('Исходный файл не найден');

  const sourceData = await getRes.json();
  const contentObj = JSON.parse(decodeBase64ToUtf8(sourceData.content));

  await putFileToFolder(
    targetFolderPath,
    fileName,
    contentObj,
    token,
    `Move ${fileName} from ${sourceFolder} to ${targetFolderPath}`
  );

  const delRes = await fetch(sourceUrl, {
    method: 'DELETE',
    headers,
    body: JSON.stringify({
      message: `Delete ${fileName} from ${sourceFolder} after move`,
      sha: sourceData.sha,
    }),
  });

  if (!delRes.ok) {
    const errInfo = await delRes.json().catch(() => ({}));
    throw new Error(errInfo.message || 'Не удалось удалить файл из исходной папки');
  }

  return fileName;
}

export async function saveDialogueToCloud(
  rawTitle,
  payloadObj,
  token,
  folderPath = GITHUB_CONFIG.FOLDER
) {
  if (!token) {
    throw new Error('Не указан GitHub Personal Access Token!');
  }

  const fileName = normalizeFileName(rawTitle);
  await putFileToFolder(
    folderPath,
    fileName,
    payloadObj,
    token,
    `Update dialogue ${folderPath}/${fileName}`
  );

  return fileName;
}

export async function renameDialogueInCloud(oldFileOrName, newRawTitle, token) {
  if (!token) throw new Error('Не указан GitHub Personal Access Token!');
  const oldFileName = extractFileName(oldFileOrName);
  const folderPath = oldFileOrName?.folderPath || GITHUB_CONFIG.FOLDER;
  const newFileName = normalizeFileName(newRawTitle);
  if (oldFileName === newFileName) return newFileName;

  const sourceUrl = buildRepoContentsUrl(folderPath, oldFileName);
  const headers = { ...buildHeaders(token), 'Content-Type': 'application/json' };

  const getRes = await fetch(`${sourceUrl}?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (!getRes.ok) throw new Error('Исходный файл не найден');

  const sourceData = await getRes.json();
  const contentObj = JSON.parse(decodeBase64ToUtf8(sourceData.content));
  contentObj.title = stripExtension(newFileName);

  await putFileToFolder(
    folderPath,
    newFileName,
    contentObj,
    token,
    `Rename ${oldFileName} to ${newFileName}`
  );

  await fetch(sourceUrl, {
    method: 'DELETE',
    headers,
    body: JSON.stringify({ message: `Delete ${oldFileName} after rename`, sha: sourceData.sha }),
  });

  return newFileName;
}

export async function duplicateDialogueInCloud(sourceFileOrName, newRawTitle, token) {
  if (!token) throw new Error('Не указан GitHub Personal Access Token!');
  const sourceFileName = extractFileName(sourceFileOrName);
  const folderPath = sourceFileOrName?.folderPath || GITHUB_CONFIG.FOLDER;
  const newFileName = normalizeFileName(newRawTitle);

  const sourceUrl = buildRepoContentsUrl(folderPath, sourceFileName);
  const getRes = await fetch(`${sourceUrl}?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: buildHeaders(token),
  });
  if (!getRes.ok) throw new Error('Исходный файл не найден');

  const sourceData = await getRes.json();
  const contentObj = JSON.parse(decodeBase64ToUtf8(sourceData.content));
  contentObj.title = stripExtension(newFileName);
  contentObj.updatedAt = new Date().toISOString();

  await putFileToFolder(
    folderPath,
    newFileName,
    contentObj,
    token,
    `Duplicate ${sourceFileName} as ${newFileName}`
  );

  return newFileName;
}

export async function moveDialogueToTrash(fileOrName, token) {
  if (!token) {
    throw new Error('Не указан GitHub Personal Access Token!');
  }

  const fileName = extractFileName(fileOrName);
  const folderPath = fileOrName?.folderPath || GITHUB_CONFIG.FOLDER;
  const sourceUrl = buildRepoContentsUrl(folderPath, fileName);
  const headers = {
    ...buildHeaders(token),
    'Content-Type': 'application/json',
  };

  const getRes = await fetch(`${sourceUrl}?t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (!getRes.ok) {
    throw new Error('Файл не найден в репозитории');
  }
  const sourceData = await getRes.json();
  const decodedContent = JSON.parse(decodeBase64ToUtf8(sourceData.content));

  const trashFileName = `${Date.now()}_${fileName}`;
  await putFileToFolder(
    GITHUB_CONFIG.TRASH_FOLDER,
    trashFileName,
    decodedContent,
    token,
    `Move ${fileName} to trash`
  );

  const delRes = await fetch(sourceUrl, {
    method: 'DELETE',
    headers,
    body: JSON.stringify({
      message: `Delete ${fileName} (moved to trash)`,
      sha: sourceData.sha,
    }),
  });

  if (!delRes.ok) {
    const errInfo = await delRes.json().catch(() => ({}));
    throw new Error(errInfo.message || 'Не удалось удалить исходный файл');
  }
}

export async function fetchFileCommitDates(fileOrName, token) {
  const cleanName = extractFileName(fileOrName);
  const folderPath = fileOrName?.folderPath || GITHUB_CONFIG.FOLDER;
  const filePath = `${folderPath}/${cleanName}`;
  const url = `${GITHUB_CONFIG.PROTOCOL}/${GITHUB_CONFIG.HOST}/repos/${GITHUB_CONFIG.OWNER}/${GITHUB_CONFIG.REPO}/commits?path=${encodeURIComponent(filePath)}&per_page=100`;

  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(token),
  });

  if (!res.ok) {
    return { createdAt: null, updatedAt: null };
  }

  const commits = await res.json();
  if (!Array.isArray(commits) || commits.length === 0) {
    return { createdAt: null, updatedAt: null };
  }

  const latestDate = commits[0]?.commit?.committer?.date || commits[0]?.commit?.author?.date || null;
  const oldestCommit = commits[commits.length - 1];
  const createdDate =
    oldestCommit?.commit?.committer?.date || oldestCommit?.commit?.author?.date || latestDate;

  return {
    createdAt: createdDate,
    updatedAt: latestDate,
  };
}

export { fetchPatternsHub, savePatternToHub } from './patternsHubApi';
