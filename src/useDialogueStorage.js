import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS, GITHUB_CONFIG } from './constants';
import { parseDlgFileToDialogue } from './dlgImporter';

export const getStoredJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export function useDialogueStorage({
  isEditorScreen,
  hasUnsavedChanges,
  setHasUnsavedChanges,
  buildPayload,
  applyDialogueData,
  onRestoreSuccess,
}) {
  const [lastLocalSave, setLastLocalSave] = useState(null);

  useEffect(() => {
    const savedDraft = getStoredJson(STORAGE_KEYS.DRAFT, null);
    if (savedDraft && savedDraft.nodes && savedDraft.nodes.length > 0) {
      applyDialogueData(savedDraft);
      onRestoreSuccess();
    }
  }, [applyDialogueData, onRestoreSuccess]);

  useEffect(() => {
    if (!isEditorScreen || !hasUnsavedChanges) return undefined;

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(buildPayload()));
        setHasUnsavedChanges(false);
        setLastLocalSave(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      } catch (err) {
        console.warn('Не удалось сохранить локальный черновик:', err);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [isEditorScreen, hasUnsavedChanges, buildPayload, setHasUnsavedChanges]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
    setLastLocalSave(null);
  }, []);

  const downloadToPc = useCallback(
    (dialogueTitle) => {
      const payload = buildPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const cleanName = (dialogueTitle || GITHUB_CONFIG.DEFAULT_FILENAME)
        .trim()
        .replace(/\.json$/i, '');
      a.href = url;
      a.download = `${cleanName || GITHUB_CONFIG.DEFAULT_FILENAME}${GITHUB_CONFIG.FILE_EXTENSION}`;
      a.click();
      URL.revokeObjectURL(url);
    },
    [buildPayload]
  );

  const importFromPc = useCallback(
    async (file, onSuccess) => {
      if (!file) return;

      if (file.name.toLowerCase().endsWith('.dlg')) {
        try {
          const parsedDialogue = await parseDlgFileToDialogue(file);
          applyDialogueData(parsedDialogue);
          clearDraft();
          if (onSuccess) onSuccess();
        } catch (err) {
          alert(`Ошибка конвертации .dlg файла: ${err.message}`);
        }
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          applyDialogueData(parsed);
          clearDraft();
          if (onSuccess) onSuccess();
        } catch {
          alert('Ошибка: Выбранный файл не является корректным JSON или DLG диалогом!');
        }
      };
      reader.readAsText(file);
    },
    [applyDialogueData, clearDraft]
  );

  return {
    lastLocalSave,
    clearDraft,
    downloadToPc,
    importFromPc,
  };
}
