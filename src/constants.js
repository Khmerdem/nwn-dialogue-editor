export const GITHUB_CONFIG = {
  OWNER: 'khmerdem',
  REPO: 'nwn-dialogue-editor',
  FOLDER: 'dialogues',
  TRASH_FOLDER: 'trash',
  CONFIG_FOLDER: 'config',
  PATTERNS_HUB_FILE: 'patterns_hub.json',
  PROTOCOL: 'https:/',
  HOST: 'api' + '.' + 'github' + '.' + 'com',
  ACCEPT_HEADER: 'application/vnd.github+json',
  FILE_EXTENSION: '.json',
  DEFAULT_FILENAME: 'npc_dialogue_01',
};

export const DIALOGUE_ROOT_FOLDERS = [
  {
    id: 'writer_zone',
    label: 'Рабочая зона сценариста',
    path: 'dialogues/writer_zone',
    allowSubfolders: true,
    description: 'Вложенные папки по квестам и локациям (ПКМ для создания)',
  },
  {
    id: 'final',
    label: 'Финальные диалоги',
    path: 'dialogues/final',
    allowSubfolders: false,
    description: 'Утверждённые диалоги, готовые к экспорту в модуль',
  },
  {
    id: 'drafts',
    label: 'Черновики',
    path: 'dialogues/drafts',
    allowSubfolders: false,
    description: 'Черновые наброски и тестовые сцены',
  },
];

export const STORAGE_KEYS = {
  PATTERNS: 'nwn_patterns',
  TOKENS: 'nwn_tokens',
  GITHUB_TOKEN: 'nwn_gh_token',
};

export const NODE_TYPES = {
  NPC: 'npc',
  PLAYER: 'player',
  COMMENT: 'comment',
  LINK: 'link',
};

export const CANVAS_CONFIG = {
  NPC_START_X: 250,
  NPC_START_Y: 150,
  PLAYER_START_X: 250,
  PLAYER_START_Y: 300,
  RANDOM_OFFSET: 100,
  GRID_GAP: 20,
  COPY_FEEDBACK_MS: 1200,
  EDGE_COLOR: '#94a3b8',
  EDGE_WIDTH: 2,
  NPC_MINIMAP_COLOR: '#d97706',
  PLAYER_MINIMAP_COLOR: '#14b8a6',
  MINIMAP_BG: '#1a1d24',
  GRID_COLOR: '#2d323e',
  COMMENT_START_X: 300,
  COMMENT_START_Y: 200,
  COMMENT_MINIMAP_COLOR: '#a855f7',
  LINK_START_X: 350,
  LINK_START_Y: 250,
  LINK_MINIMAP_COLOR: '#38bdf8',

};

export const DEFAULT_PATTERNS = [];

export const TOKEN_CATEGORIES = [
  { id: 'general', label: 'Общие' },
  { id: 'skill', label: 'Навык' },
  { id: 'ability', label: 'Хар-ка' },
  { id: 'spell', label: 'Заклинание' },
  { id: 'result', label: 'Результат' },
];

export const DEFAULT_TOKENS_BY_CATEGORY = {
  general: [
    '<Boy/Girl>', '<boy/girl>', '<Brother/Sister>', '<brother/sister>',
    '<Class>', '<class>', '<Day/Night>', '<day/night>',
    '<FirstName>', '<FullName>', '<GameMonth>', '<GameTime>', '<GameYear>',
    '<Good/Evil>', '<good/evil>', '<He/She>', '<he/she>',
    '<Him/Her>', '<him/her>', '<His/Her>', '<his/hers>',
    '<Lad/Lass>', '<Lord/Lady>', '<lord/lady>',
    '<Male/Female>', '<male/female>', '<Man/Woman>', '<man/woman>',
    '<Master/Mistress>', '<master/mistress>', '<QuarterDay>', '<quarterday>',
    '<Race>', '<race>', '<Sir/Madam>', '<sir/madam>',
    '<StartAction>', '<StartCheck>', '<StartHighlight>', '</Start>',
    '<bitch/bastard>',
  ],
  skill: [
    '<CUSTOM3103>[Сочувствие животным]</Start>',
    '<CUSTOM3103>[Оценка]</Start>',
    '<CUSTOM3103>[Обман]</Start>',
    '<CUSTOM3103>[Концетрация]</Start>',
    '<CUSTOM3103>[Создание брони]</Start>',
    '<CUSTOM3103>[Изготовление ловушек]</Start>',
    '<CUSTOM3103>[Создание оружия]</Start>',
    '<CUSTOM3103>[Обезвреживание ловушек]</Start>',
    '<CUSTOM3103>[Дисциплина]</Start>',
    '<CUSTOM3103>[Лечение]</Start>',
    '<CUSTOM3103>[Маскировка]</Start>',
    '<CUSTOM3103>[Запугивание]</Start>',
    '<CUSTOM3103>[Тонкий слух]</Start>',
    '<CUSTOM3103>[Знание]</Start>',
    '<CUSTOM3103>[Тихое передвижение]</Start>',
    '<CUSTOM3103>[Взлом замков]</Start>',
    '<CUSTOM3103>[Парирование]</Start>',
    '<CUSTOM3103>[Артистизм]</Start>',
    '<CUSTOM3103>[Убеждение]</Start>',
    '<CUSTOM3103>[Карманное воровство]</Start>',
    '<CUSTOM3103>[Верховая езда]</Start>',
    '<CUSTOM3103>[Поиск]</Start>',
    '<CUSTOM3103>[Установка ловушек]</Start>',
    '<CUSTOM3103>[Колдовство]</Start>',
    '<CUSTOM3103>[Выслеживание]</Start>',
    '<CUSTOM3103>[Насмешка]</Start>',
    '<CUSTOM3103>[Акробатика]</Start>',
    '<CUSTOM3103>[Использование магических устройств]</Start>',
  ],
  ability: [
    '<CUSTOM3103>[Сила]</Start>',
    '<CUSTOM3103>[Ловкость]</Start>',
    '<CUSTOM3103>[Телосложение]</Start>',
    '<CUSTOM3103>[Интеллект]</Start>',
    '<CUSTOM3103>[Мудрость]</Start>',
    '<CUSTOM3103>[Харизма]</Start>',
  ],
  spell: ['[Spell: Magic Missile]', '[Spell: Charm Person]', '[Spell: Detect Magic]'],
  result: ['<StartAction>[Успех]</Start>', '<StartCheck>[Провал]</Start>'],
};


export const AUTOSAVE_CONFIG = {
  LOCAL_DEBOUNCE_MS: 2000,
};

export const LAYOUT_CONFIG = {
  START_X: 100,
  START_Y: 80,
  NODE_WIDTH: 320,
  HORIZONTAL_GAP: 60,
  VERTICAL_GAP: 220,
};

export const NPC_COLORS = [
  { id: 'red', label: 'Красный', border: '#ef4444', bg: '#27171a', headerBg: 'rgba(239, 68, 68, 0.22)' },
  { id: 'blue', label: 'Синий', border: '#3b82f6', bg: '#161f2e', headerBg: 'rgba(59, 130, 246, 0.22)' },
  { id: 'yellow', label: 'Желтый', border: '#eab308', bg: '#262215', headerBg: 'rgba(234, 179, 8, 0.22)' },
  { id: 'green', label: 'Зеленый', border: '#22c55e', bg: '#15241c', headerBg: 'rgba(34, 197, 94, 0.22)' },
  { id: 'purple', label: 'Фиолетовый', border: '#a855f7', bg: '#21172b', headerBg: 'rgba(168, 85, 247, 0.22)' },
  { id: 'gray', label: 'Серый', border: '#64748b', bg: '#1c2026', headerBg: 'rgba(100, 116, 139, 0.22)' },
];

export const MAX_LINKS_PER_NODE = 10;

export const BRANCH_VALUES = Array.from({ length: 30 }, (_, idx) => ({
  id: String(idx + 1),
  label: `Старт ветки ${idx + 1}`,
  isCrown: false,
}));

