import { GITHUB_CONFIG } from './constants';
import {
  buildRepoContentsUrl,
  buildHeaders,
  decodeBase64ToUtf8,
  putFileToFolder,
} from './githubApi';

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
