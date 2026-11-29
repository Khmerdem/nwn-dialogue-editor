import { GITHUB_CONFIG } from './constants';

const buildRepoContentsUrl = (folder, fileName = '') => {
  const parts = [
    GITHUB_CONFIG.PROTOCOL,
    GITHUB_CONFIG.HOST,
    'repos',
    GITHUB_CONFIG.OWNER,
    GITHUB_CONFIG.REPO,
    'contents',
    folder,
  ];
  if (fileName) {
    parts.push(encodeURIComponent(fileName));
  }
  return parts.join('/');
};

const buildHeaders = (token = '', hasBody = false) => {
  const headers = {
    Accept: GITHUB_CONFIG.ACCEPT_HEADER,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

const encodeUtf8ToBase64 = (text) =>
  btoa(
    encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode('0x' + p1)
    )
  );

const decodeBase64ToUtf8 = (base64) => {
  const binary = atob(base64.replace(/\s/g, ''));
  return decodeURIComponent(
    Array.from(binary)
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
};

export const stripExtension = (fileName) => fileName.replace(/\.json$/i, '');

export const normalizeFileName = (rawTitle) => {
  const clean = stripExtension((rawTitle || GITHUB_CONFIG.DEFAULT_FILENAME).trim());
  return `${clean || GITHUB_CONFIG.DEFAULT_FILENAME}${GITHUB_CONFIG.FILE_EXTENSION}`;
};

export async function fetchDialogueList(token) {
  const urlWithNoCache = `${buildRepoContentsUrl(GITHUB_CONFIG.FOLDER)}?t=${Date.now()}`;
  const res = await fetch(urlWithNoCache, {
    method: 'GET',
    cache: 'no-store',
    headers: buildHeaders(token),
  });

  if (res.status === 404) return [];
  if (!res.ok) throw new Error('Не удалось загрузить список диалогов из репозитория');

  const items = await res.json();
  return Array.isArray(items)
    ? items.filter((item) => item.type === 'file' && item.name.endsWith(GITHUB_CONFIG.FILE_EXTENSION))
    : [];
}


export async function fetchDialogueContent(fileUrl, token) {
  const res = await fetch(fileUrl, {
    method: 'GET',
    headers: buildHeaders(token),
  });

  if (!res.ok) throw new Error('Ошибка скачивания файла из облака');

  const data = await res.json();
  const decodedText = decodeBase64ToUtf8(data.content);
  return JSON.parse(decodedText);
}

async function putFileToFolder(folder, fileName, contentObj, token, commitMessage) {
  const url = buildRepoContentsUrl(folder, fileName);

  let existingSha = null;
  const checkRes = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(token),
  });
  if (checkRes.ok) {
    const existingData = await checkRes.json();
    existingSha = existingData.sha;
  }

  const putRes = await fetch(url, {
    method: 'PUT',
    headers: buildHeaders(token, true),
    body: JSON.stringify({
      message: commitMessage,
      content: encodeUtf8ToBase64(JSON.stringify(contentObj, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errData = await putRes.json().catch(() => ({}));
    throw new Error(errData.message || 'Ошибка записи файла на GitHub');
  }
}

async function deleteFileFromFolder(folder, fileName, sha, token, commitMessage) {
  const url = buildRepoContentsUrl(folder, fileName);
  const delRes = await fetch(url, {
    method: 'DELETE',
    headers: buildHeaders(token, true),
    body: JSON.stringify({
      message: commitMessage,
      sha,
    }),
  });

  if (!delRes.ok) {
    const errData = await delRes.json().catch(() => ({}));
    throw new Error(errData.message || 'Ошибка удаления файла на GitHub');
  }
}

export async function saveDialogueToCloud(title, payload, token) {
  const fileName = normalizeFileName(title);
  await putFileToFolder(
    GITHUB_CONFIG.FOLDER,
    fileName,
    payload,
    token,
    `Update dialogue ${fileName}`
  );
  return fileName;
}

export async function renameDialogueInCloud(fileItem, newRawTitle, existingFiles, token) {
  const newFileName = normalizeFileName(newRawTitle);
  if (newFileName === fileItem.name) return;

  const alreadyExists = existingFiles.some(
    (f) => f.name.toLowerCase() === newFileName.toLowerCase()
  );
  if (alreadyExists) {
    throw new Error(`Файл с именем "${stripExtension(newFileName)}" уже существует!`);
  }

  const content = await fetchDialogueContent(fileItem.url, token);
  content.title = stripExtension(newFileName);

  await putFileToFolder(
    GITHUB_CONFIG.FOLDER,
    newFileName,
    content,
    token,
    `Rename ${fileItem.name} to ${newFileName}`
  );
  await deleteFileFromFolder(
    GITHUB_CONFIG.FOLDER,
    fileItem.name,
    fileItem.sha,
    token,
    `Remove old file ${fileItem.name} after rename`
  );
}

export async function duplicateDialogueInCloud(fileItem, existingFiles, token) {
  const baseName = stripExtension(fileItem.name).replace(/\s*\(\d+\)$/, '');
  const existingLower = new Set(existingFiles.map((f) => f.name.toLowerCase()));

  let counter = 1;
  let candidateFileName = `${baseName} (${counter})${GITHUB_CONFIG.FILE_EXTENSION}`;
  while (existingLower.has(candidateFileName.toLowerCase())) {
    counter += 1;
    candidateFileName = `${baseName} (${counter})${GITHUB_CONFIG.FILE_EXTENSION}`;
  }

  const content = await fetchDialogueContent(fileItem.url, token);
  content.title = stripExtension(candidateFileName);

  await putFileToFolder(
    GITHUB_CONFIG.FOLDER,
    candidateFileName,
    content,
    token,
    `Duplicate ${fileItem.name} as ${candidateFileName}`
  );
}

export async function moveDialogueToTrash(fileItem, token) {
  const content = await fetchDialogueContent(fileItem.url, token);
  const baseName = stripExtension(fileItem.name);
  const trashFileName = `${baseName}_${Date.now()}${GITHUB_CONFIG.FILE_EXTENSION}`;

  await putFileToFolder(
    GITHUB_CONFIG.TRASH_FOLDER,
    trashFileName,
    content,
    token,
    `Move ${fileItem.name} to trash`
  );
  await deleteFileFromFolder(
    GITHUB_CONFIG.FOLDER,
    fileItem.name,
    fileItem.sha,
    token,
    `Delete ${fileItem.name} (moved to trash)`
  );
}

export async function fetchPatternsHub(token) {
  const url = `${buildRepoContentsUrl(GITHUB_CONFIG.CONFIG_FOLDER, GITHUB_CONFIG.PATTERNS_HUB_FILE)}?t=${Date.now()}`;
  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: buildHeaders(token),
  });

  if (res.status === 404) return [];
  if (!res.ok) throw new Error('Не удалось загрузить хаб паттернов');

  const data = await res.json();
  const decodedText = decodeBase64ToUtf8(data.content);
  const parsed = JSON.parse(decodedText);
  return Array.isArray(parsed.patterns) ? parsed.patterns : [];
}

export async function savePatternToHub(newPattern, token) {
  const currentHub = await fetchPatternsHub(token);
  const exists = currentHub.some(
    (p) =>
      (p.charName || '').trim().toLowerCase() === (newPattern.charName || '').trim().toLowerCase() &&
      (p.charTag || '').trim().toLowerCase() === (newPattern.charTag || '').trim().toLowerCase()
  );

  if (exists) return currentHub;

  const updatedHub = [...currentHub, newPattern];
  await putFileToFolder(
    GITHUB_CONFIG.CONFIG_FOLDER,
    GITHUB_CONFIG.PATTERNS_HUB_FILE,
    { updatedAt: new Date().toISOString(), patterns: updatedHub },
    token,
    `Add pattern ${newPattern.charName || newPattern.charTag} to hub`
  );
  return updatedHub;
}
