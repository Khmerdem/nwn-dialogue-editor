# Technical Documentation: NWN Dialogue Node Editor (DNE)

A web application for visual design of branching **Neverwinter Nights** dialogues featuring bidirectional conversion between the working node-graph format (`.json`) and the binary Aurora Engine format (`.dlg` / GFF V3.2), along with cloud synchronization via the GitHub API.

---

## 1. Tech Stack & Build Pipeline

* **Framework:** React 18 + Vite
* **Graph Engine:** `@xyflow/react` (React Flow)
* **Icons:** `lucide-react`
* **Hosting & CI/CD:** GitHub Pages + GitHub Actions (`.github/workflows/deploy.yml` automatically builds and deploys the app on every push to `main`).
* **Backend:** None (Serverless). File storage, trash bin, and the shared character patterns hub operate directly through the GitHub Contents API using a Personal Access Token (PAT).

---

## 2. Project Structure

```text
nwn-dialogue-editor/
├── public/
│   └── logo.png                  # Header logo and browser tab favicon
├── dialogues/                    # Cloud folder storing working dialogue .json files
├── config/
│   └── patterns_hub.json         # Shared cloud registry of character presets (Patterns Hub)
├── trash/                        # Soft-deleted dialogue files (prefixed with timestamp)
├── src/
│   ├── main.jsx                  # React entry point
│   ├── index.css                 # Global styles, dark theme, node and context menu styling
│   ├── constants.js              # Central config: repo settings, colors, tokens, branch IDs (1..30)
│   ├── App.jsx                   # Root coordinator managing screens (Menu / Editor) and canvas
│   │
│   ├── MainMenu.jsx              # Start screen: cloud file list, search, import, file actions
│   ├── Sidebar.jsx               # Left editor panel: cloud save, dual export (.json/.dlg), node creation
│   ├── TokensPanel.jsx           # Tabbed panel with NWN formatting tags (<cRGB>, tokens)
│   ├── PatternsHubModal.jsx      # Modal dialog for the shared Character Patterns Hub
│   ├── CanvasToolbar.jsx         # Floating cursor mode toolbar (Select / Hand / Lock)
│   ├── NodeSearchBar.jsx         # Node text search bar and live dialogue character counter
│   ├── NodeContextMenu.jsx       # Right-click context menu for canvas nodes
│   │
│   ├── nodes.jsx                 # Node components: NpcNode, PlayerNode, CommentNode
│   ├── LinkNode.jsx              # "Link" node component (up to 10 target jump slots)
│   ├── autoLayout.js             # Tree auto-layout algorithm for arranging graph nodes
│   │
│   ├── githubApi.js              # Low-level GitHub API wrapper (CRUD operations & trash)
│   ├── patternsHubApi.js         # Read/write operations for config/patterns_hub.json
│   ├── useCloudSync.js           # Hook managing GitHub authentication and cloud sync state
│   ├── useDialogueStorage.js     # Hook for localStorage auto-drafts and file import/export
│   ├── useCanvasClipboard.js     # Hook for canvas clipboard operations (Ctrl+C, Ctrl+V, Ctrl+X)
│   │
│   ├── dlgExporter/              # Isolated module compiling node graph into binary .dlg
│   │   ├── index.js              # Entry point exportDialogueToDlg()
│   │   ├── dlgConverter.js       # Converts graph into EntryList/ReplyList/StartingList tree
│   │   └── gffWriter.js          # Binary BioWare GFF V3.2 serializer (Windows-1251)
│   │
│   └── dlgImporter/              # Isolated module decompiling .dlg back into a node graph
│       ├── index.js              # Entry point parseDlgFileToDialogue()
│       ├── dlgToGraph.js         # Reconstructs nodes, edges, branch IDs (1..30), and Link nodes
│       └── gffReader.js          # Binary BioWare GFF V3.2 parser (UTF-8 / CP1251)
└── vite.config.js                # Vite build config (base: '/nwn-dialogue-editor/')
```

---

## 3. Working `.json` Data Schema

Each dialogue is persisted as a JSON document with the following structure:

```json
{
  "title": "garkin",
  "updatedAt": "2026-11-30T15:00:00.000Z",
  "patterns": [
    { "id": "pat_1", "charName": "Garkin", "charTag": "GERKAN" }
  ],
  "tokens": {
    "general": ["<FirstName>", "<FullName>", "<Boy/Girl>"],
    "color": ["<cÿÿÿ>Text</c>"]
  },
  "nodes": [
    {
      "id": "node_1700000000001",
      "type": "npcNode",
      "position": { "x": 100, "y": 50 },
      "data": {
        "charName": "Garkin",
        "charTag": "GERKAN",
        "text": "Greetings",
        "color": "amber",
        "branchValue": "1",
        "links": []
      }
    }
  ],
  "edges": [
    { "id": "edge_1", "source": "node_1", "target": "node_2" }
  ]
}
```

### Node Types (`NODE_TYPES` in `constants.js`)
1. `npcNode` — **NPC Line**. Stores character name, tag (`Speaker`), dialogue text, color preset (`color`), and starting priority (`branchValue`: strings `"1"`..`"30"`).
2. `playerNode` — **Player Response**. Stores a condition note (`condition`) and response text.
3. `commentNode` — **Comment**. Writer's sticky note; completely ignored during `.dlg` export and character counting.
4. `linkNode` — **Link**. Stores an array of `links` formatted as `filename#node_id` (up to 10 slots). Enables one-click camera navigation in the editor and compiles into cross-branch references in `.dlg`.

---

## 4. `.json` ↔ `.dlg` Conversion Rules (BioWare GFF V3.2)

### Export (`src/dlgExporter/`)
* **Text Encoding:** Strings in `CExoLocString` (`LanguageID = 0`) and `CExoString` are encoded into single-byte **Windows-1251** (`encodeWindows1251` in `gffWriter.js`) to match standard Aurora Toolset localization.
* **Starting Branch Order (`StartingList`):** Aurora Toolset evaluates root branches top-to-bottom, making the bottom-most branch the default fallback (unconditional). In the editor, branch **`1`** represents the bottom-most default line, so NPC nodes with labels `1..30` are sorted in **descending order (`30 → ... → 2 → 1`)** during export.
* **Strict `Entry` ↔ `Reply` Alternation:**
  * Direct `NPC → NPC` connections are automatically bridged with an empty `Reply` (`Text = ""`), which the NWN engine renders as `[Continue]`.
  * Leaf NPC lines (having no outgoing edges and no `linkNode`) are automatically terminated with an empty `Reply` (`Text = ""`), which the engine renders as `[End Dialogue]`.
  * Direct `Player → Player` connections are bridged with an empty `Entry` (`Text = ""`).
* **Cross-Links (`IsChild`):** Transitions routed through a `linkNode` or pointing to an already-visited node are written into `RepliesList` / `EntriesList` with `IsChild = 1` (displayed in gray inside Aurora Toolset).
* **Scripts & Animations:** `Script` and `Active` ResRef fields remain blank for manual assignment in Aurora Toolset. Root fields `EndConversation` and `EndConverAbort` are automatically populated with `"nw_walk_wp"`, while `Animation` and `AnimLoop` default to `0`.
* **GFF Binary Constraints:** All structs inside `EntryList` and `ReplyList` must have `StructType = 0`; sequential struct IDs (`0, 1, 2...`) are only used inside reference lists (`StartingList`, `RepliesList`, `EntriesList`). Output `.dlg` filenames are truncated to 16 characters (NWN ResRef limit).

### Import (`src/dlgImporter/`)
* Automatically detects string encoding (`UTF-8` with fallback to `Windows-1251`).
* Restores starting branch priorities (`1..30`) in reverse order from the bottom of `StartingList` upward.
* Strips technical empty `Reply` nodes (`[End Dialogue]` and single-target `[Continue]` bridges) to reconstruct a clean visual graph.
* Groups `IsChild = 1` references into `linkNode` cards (up to 10 slots each) and arranges the entire tree via `computeAutoLayout.js`.

---

## 5. Extension Guidelines

* **Adding New Tokens/Tags:** Update `DEFAULT_TOKENS_BY_CATEGORY` in `src/constants.js` (clear `nwn_dialogue_tokens_v2` in browser `localStorage` to apply new defaults).
* **Adding New Node Types:** Create a React node component, register the type in `NODE_TYPES` (`src/constants.js`) and `NODE_COMPONENTS` (`src/nodes.jsx`), and add traversal handling in `dlgConverter.js`.
* **Changing Target Repository:** Update `GITHUB_CONFIG.OWNER` and `GITHUB_CONFIG.REPO` in `src/constants.js`, and adjust `base` in `vite.config.js`.
