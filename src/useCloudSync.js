import { useState, useCallback, useEffect } from 'react';
import { GITHUB_CONFIG, STORAGE_KEYS } from './constants';
import {
  fetchDialogueList,
  fetchDialogueContent,
  saveDialogueToCloud,
  fetchPatternsHub,
  savePatternToHub,
} from './githubApi';

export function useCloudSync({ isMenuScreen, dialogueTitle, buildPayload, applyDialogueData, clearDraft, onEnterEditor, onExitToMenu }) {
  const [githubToken, setGithubToken] = useState(
    () => localStorage.getItem(STORAGE_KEYS.GITHUB_TOKEN) || ''
  );
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isExitingToMenu, setIsExitingToMenu] = useState(false);
  const [cloudFiles, setCloudFiles] = useState([]);

  const [isHubOpen, setIsHubOpen] = useState(false);
  const [isHubLoading, setIsHubLoading] = useState(false);
  const [hubPatterns, setHubPatterns] = useState([]);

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
    if (isMenuScreen) {
      refreshCloudList();
    }
  }, [isMenuScreen, refreshCloudList]);

  const selectCloudFile = async (fileItem) => {
    setIsLoadingCloud(true);
    try {
      const data = await fetchDialogueContent(fileItem.url, githubToken);
      applyDialogueData(data);
      clearDraft();
      onEnterEditor();
    } catch (err) {
      alert(`Ошибка открытия файла: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const saveCloud = async (silent = false) => {
    const token = githubToken || configureGithubToken();
    if (!token) return false;

    setIsLoadingCloud(true);
    try {
      const savedName = await saveDialogueToCloud(dialogueTitle, buildPayload(), token);
      clearDraft();
      if (!silent) alert(`Файл "${savedName}" успешно сохранен в репозиторий!`);
      return true;
    } catch (err) {
      alert(`Не удалось сохранить в облако: ${err.message}`);
      return false;
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const saveAndBackToMenu = async () => {
    setIsExitingToMenu(true);
    const saved = await saveCloud(true);
    setIsExitingToMenu(false);
    if (saved) onExitToMenu();
  };

  const openPatternsHub = async () => {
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

  const pushPatternToHub = useCallback(
    async (newPattern) => {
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

  return {
    githubToken,
    configureGithubToken,
    isLoadingCloud,
    isExitingToMenu,
    cloudFiles,
    refreshCloudList,
    selectCloudFile,
    saveCloud,
    saveAndBackToMenu,
    isHubOpen,
    setIsHubOpen,
    isHubLoading,
    hubPatterns,
    openPatternsHub,
    pushPatternToHub,
  };
}
