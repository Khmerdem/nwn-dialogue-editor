import { GITHUB_CONFIG } from '../constants';
import { buildGffBinary } from './gffWriter';
import { convertGraphToDlgStruct } from './dlgConverter';

export function exportDialogueToDlg(rawTitle, nodes, edges) {
  if (!nodes || nodes.length === 0) {
    alert('Диалог пуст — добавьте хотя бы одну реплику НПС перед экспортом в .dlg!');
    return;
  }

  const rootStruct = convertGraphToDlgStruct(nodes, edges);
  const binaryBuffer = buildGffBinary(rootStruct, 'DLG ', 'V3.2');

  const blob = new Blob([binaryBuffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);

  const baseName = (rawTitle || GITHUB_CONFIG.DEFAULT_FILENAME)
    .trim()
    .replace(/\.(json|dlg)$/i, '')
    .slice(0, 16) || GITHUB_CONFIG.DEFAULT_FILENAME;

  const link = document.createElement('a');
  link.href = url;
  link.download = `${baseName}.dlg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
