import { GITHUB_CONFIG } from './constants';

const getFolderUrl = () =>
  [
    GITHUB_CONFIG.PROTOCOL,
    GITHUB_CONFIG.HOST,
    'repos',
    GITHUB_CONFIG.OWNER,
    GITHUB_CONFIG.REPO,
    'contents',
    GITHUB_CONFIG.FOLDER,
  ].join('/');

const getFileUrl = (fileName) => `${getFolderUrl()}/${encodeURIComponent(fileName)}`;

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

export const normalizeFileName = (rawTitle) => {
  const clean = (rawTitle || GITHUB_CONFIG.DEFAULT_FILENAME).trim().replace(/\.json$/i, '');
  return `${clean || GITHUB_CONFIG.DEFAULT_FILENAME}${GITHUB_CONFIG.FILE_EXTENSION}`;
};

export async function fetchDialogueList(token) {
  const res = await fetch(getFolderUrl(), {
    method: 'GET',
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

export async function saveDialogueToCloud(title, payload, token) {
  const fileName = normalizeFileName(title);
  const url = getFileUrl(fileName);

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
      message: `Update dialogue ${fileName}`,
      content: encodeUtf8ToBase64(JSON.stringify(payload, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errData = await putRes.json().catch(() => ({}));
    throw new Error(errData.message || 'Ошибка сохранения файла на GitHub');
  }

  return fileName;
}
