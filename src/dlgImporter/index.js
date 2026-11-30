import { GITHUB_CONFIG, DEFAULT_PATTERNS } from '../constants';
import { parseGffBinary } from './gffReader';
import { convertDlgRootToGraph } from './dlgToGraph';

export async function parseDlgFileToDialogue(file) {
  const buffer = await file.arrayBuffer();
  const rootObj = parseGffBinary(buffer);

  const cleanTitle =
    (file.name || GITHUB_CONFIG.DEFAULT_FILENAME)
      .trim()
      .replace(/\.(dlg|json)$/i, '') || GITHUB_CONFIG.DEFAULT_FILENAME;

  const { nodes, edges } = convertDlgRootToGraph(rootObj, cleanTitle);

  return {
    title: cleanTitle,
    updatedAt: new Date().toISOString(),
    patterns: DEFAULT_PATTERNS,
    nodes,
    edges,
  };
}
