import { useState, useEffect, useCallback } from 'react';
import { GITHUB_CONFIG, STORAGE_KEYS, AUTOSAVE_CONFIG } from './constants';
import { normalizeFileName } from './githubApi';

export const getStoredJson = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const formatTime = (date) =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function useDialogueStorage({
  isEditorScreen,
  hasUnsavedChanges,
  setHasUnsavedChanges,
  buildPayload,
  applyDialogueData,
  onRestoreSuccess,
}) {
  const [lastLocalSave, setLastLocalSave] = useState(null);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_DRAFT);
    setLastLocalSave(null);
  }, []);

  // Проверка наличия несохраненного черновика при открытии сайта
  useEffect(() => {
    const draft = getStoredJson(STORAGE_KEYS.AUTOSAVE_DRAFT, null);
    if (draft && (draft.nodes?.length > 0 || draft.edges?.length > 0)) {
      const shouldRestore = window.confirm(
        `Найден несохраненный локальный черновик «${draft.title || GITHUB_CONFIG.DEFAULT_FILENAME}». Восстановить его?`
      );
      if (shouldRestore) {
        applyDialogueData(draft);
        setHasUnsavedChanges(true);
        onRestoreSuccess();
      } else {
        clearDraft();
      }
    }
  }, [applyDialogueData, setHasUnsavedChanges, onRestoreSuccess, clearDraft]);

  // Автосохранение черновика в браузер через 2 секунды после правок
  useEffect(() => {
    if (!isEditorScreen || !hasUnsavedChanges) return undefined;

    const timer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEYS.AUTOSAVE_DRAFT, JSON.stringify(buildPayload()));
      setLastLocalSave(formatTime(new Date()));
    }, AUTOSAVE_CONFIG.LOCAL_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [isEditorScreen, hasUnsavedChanges, buildPayload]);

  const downloadToPc = (dialogueTitle) => {
    const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = normalizeFileName(dialogueTitle);
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFromPc = (file, onSuccess) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.title) {
          parsed.title = file.name.replace(/\.json$/i, '');
        }
        applyDialogueData(parsed);
        clearDraft();
        onSuccess();
      } catch {
        alert('Ошибка чтения JSON файла!');
      }
    };
    reader.readAsText(file);
  };

  return {
    lastLocalSave,
    clearDraft,
    downloadToPc,
    importFromPc,
  };
}
