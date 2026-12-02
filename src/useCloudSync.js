import { useState, useCallback, useEffect } from 'react';
import { GITHUB_CONFIG, STORAGE_KEYS, DIALOGUE_ROOT_FOLDERS } from './constants';
import {
  fetchFolderContents,
  fetchAllDialogueFolders,
  fetchDialogueContent,
  saveDialogueToCloud,
  createFolderInCloud,
  fetchPatternsHub,
  savePatternToHub,
} from './githubApi';

export function useCloudSync({
  isMenuScreen,
  dialogueTitle,
  buildPayload,
  applyDialogueData,
  clearDraft,
  onEnterEditor,
  onExitToMenu,
}) {
  const [githubToken, setGithubToken] = useState(
    () => localStorage.getItem(STORAGE_KEYS.GITHUB_TOKEN) || ''
  );
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isExitingToMenu, setIsExitingToMenu] = useState(false);

  // Навигация по папкам в Главном меню (null = экран 3 корневых папок)
  const [currentMenuFolder, setCurrentMenuFolder] = useState(null);
  const [cloudFolders, setCloudFolders] = useState([]);
  const [cloudFiles, setCloudFiles] = useState([]);

  // Папка текущего открытого в редакторе диалога
  const [activeDialogueFolder, setActiveDialogueFolder] = useState(
    DIALOGUE_ROOT_FOLDERS[0].path
  );

  // Модальное окно выбора папки при сохранении
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [allFoldersList, setAllFoldersList] = useState([]);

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
      const targetPath = currentMenuFolder || GITHUB_CONFIG.FOLDER;
      const { folders, files } = await fetchFolderContents(targetPath, githubToken);

      // В корне (currentMenuFolder === null) показываем только старые неприкреплённые файлы в dialogues/
      if (!currentMenuFolder) {
        setCloudFolders([]);
        setCloudFiles(files);
      } else {
        setCloudFolders(folders);
        setCloudFiles(files);
      }

      const treeFolders = await fetchAllDialogueFolders(githubToken);
      setAllFoldersList(treeFolders);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingCloud(false);
    }
  }, [currentMenuFolder, githubToken]);

  useEffect(() => {
    if (isMenuScreen) {
      refreshCloudList();
    }
  }, [isMenuScreen, refreshCloudList]);

  const selectCloudFile = async (fileItem) => {
    setIsLoadingCloud(true);
    try {
      const data = await fetchDialogueContent(fileItem.url, githubToken);
      setActiveDialogueFolder(fileItem.folderPath || DIALOGUE_ROOT_FOLDERS[0].path);
      applyDialogueData(data);
      clearDraft();
      onEnterEditor();
    } catch (err) {
      alert(`Ошибка открытия файла: ${err.message}`);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  // Открыть диалог выбора папки при нажатии кнопки «Сохранить»
  const openSaveDialog = async () => {
    const token = githubToken || configureGithubToken();
    if (!token) return;

    setIsLoadingCloud(true);
    try {
      const treeFolders = await fetchAllDialogueFolders(token);
      setAllFoldersList(treeFolders);
      setIsSaveModalOpen(true);
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleCreateSubfolder = async (parentPath, newName) => {
    const token = githubToken || configureGithubToken();
    if (!token) return null;

    setIsLoadingCloud(true);
    try {
      const createdPath = await createFolderInCloud(parentPath, newName, token);
      const treeFolders = await fetchAllDialogueFolders(token);
      setAllFoldersList(treeFolders);
      return createdPath;
    } catch (err) {
      alert(`Не удалось создать папку: ${err.message}`);
      return null;
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const saveCloudToFolder = async (targetFolderPath, silent = false) => {
    const token = githubToken || configureGithubToken();
    if (!token) return false;

    const folderToUse = targetFolderPath || activeDialogueFolder || DIALOGUE_ROOT_FOLDERS[0].path;
    setIsLoadingCloud(true);
    try {
      const savedName = await saveDialogueToCloud(
        dialogueTitle,
        buildPayload(),
        token,
        folderToUse
      );
      setActiveDialogueFolder(folderToUse);
      setIsSaveModalOpen(false);
      clearDraft();
      if (!silent) {
        alert(`Файл "${savedName}" успешно сохранен в папку "${folderToUse}"!`);
      }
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
    const saved = await saveCloudToFolder(activeDialogueFolder, true);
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
    currentMenuFolder,
    setCurrentMenuFolder,
    cloudFolders,
    cloudFiles,
    allFoldersList,
    activeDialogueFolder,
    setActiveDialogueFolder,
    refreshCloudList,
    selectCloudFile,
    isSaveModalOpen,
    setIsSaveModalOpen,
    openSaveDialog,
    handleCreateSubfolder,
    saveCloudToFolder,
    saveAndBackToMenu,
    isHubOpen,
    setIsHubOpen,
    isHubLoading,
    hubPatterns,
    openPatternsHub,
    pushPatternToHub,
  };
}
