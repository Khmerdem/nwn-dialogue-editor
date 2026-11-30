# NWN Dialogue Node Editor (DNE) — User Guide / Руководство пользователя

* [English Guide](#english-user-guide)
* [Руководство на русском языке](#руководство-сценариста-на-русском-языке)

---

# English User Guide

**NWN Dialogue Node Editor (DNE)** is a visual node-based dialogue writer built specifically for **Neverwinter Nights** modules. It lets you write branching conversations, manage character presets across your team, and compile directly into game-ready `.dlg` files (or import existing `.dlg` files back into visual nodes).

## 1. Getting Started & Cloud Sync
* **Main Menu:** View all dialogues stored in the repository, search by title, rename, duplicate, or move files to the trash bin (`trash/`).
* **GitHub Token Setup:** Click the **Token** button in the top-right corner of the Main Menu (or the key icon in the editor sidebar) and paste your GitHub Personal Access Token (`repo` scope). This enables cloud saving and shared character presets.
* **Create or Load:**
  * Click **Create Dialogue** to start a blank graph.
  * Click **Load Dialogue** to open a working `.json` file or decompile an existing Neverwinter Nights `.dlg` file directly into editable nodes.

## 2. Node Types
Use the **Create Element** section in the left sidebar to add cards to the canvas:
* **NPC Line (Amber):** Character dialogue card. Fill in the character's display **Name**, **Tag** (`Speaker` in Aurora Toolset), and spoken **Text**. Displays a live character counter at the bottom right.
* **Player Response (Teal):** Player choice card. Includes an optional **Condition / Check** note for scripters (e.g., `[Persuade DC 15]`) and the response **Text**.
* **Comment (Purple):** Sticky note for writers and scripters (quest notes, reminders). Comments are completely ignored when exporting to `.dlg` and are excluded from the dialogue character counter.
* **Link (Blue):** Cross-branch jump card (holds up to 10 target links). Use it to loop back to earlier lines or merge branches without duplicating text. Click the arrow icon next to any link slot to jump the camera directly to that node.

## 3. Right-Click Context Menu (Node Actions)
Right-click the header or border of any card (right-clicking inside a text box opens the standard browser menu for copy/paste):
* **Add to Patterns (NPC only):** Saves the character's Name and Tag to your dialogue and pushes it to the shared cloud **Patterns Hub** (`From Hub` button in the sidebar).
* **Value (`1` to `30`, NPC only):** Sets the starting priority of an initial NPC line in Aurora Toolset. **Branch `1` is the bottom-most (default/unconditional) branch in Aurora**, while `2`, `3`, etc. are placed above it for conditional scripts.
* **Color (NPC only):** Highlights the card in one of 6 colors for visual organization.
* **Copy / Cut (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`):** Duplicates or moves selected nodes along with their internal connections.
* **Copy Link:** Copies the node's unique address (`filename#node_id`) to your clipboard for pasting into a **Link** node.

## 4. Formatting Tags, Search & Canvas Controls
* **NWN Tags Panel:** Click any tag in the left sidebar (e.g., `<FirstName>`, `<cRGB>`) to insert it directly at your cursor position inside the active text field. Highlight text first to wrap it in color tags automatically.
* **Top-Right Search & Counter:** Search across all node texts, names, tags, and conditions (`Enter` / `Shift+Enter` to cycle matches). Next to it is the total character count for all NPC and Player lines.
* **Bottom Toolbar:** Switch between **Select Mode** (drag box to multi-select; hold Middle Mouse Button to pan), **Hand Mode** (drag canvas), and **Canvas Lock** (prevents accidental edits).
* **Auto Layout:** Click **Auto Layout** at the bottom of the sidebar to automatically arrange all cards into a clean tree.

## 5. Saving & Exporting to Neverwinter Nights (`.dlg`)
* **Save:** Uploads the working `.json` file to the `dialogues/` folder in your GitHub repository. (A local backup is also saved automatically in your browser every second).
* **Download → `.json`:** Saves the working graph file to your PC.
* **Download → `.dlg (NWN)`:** Compiles the graph into a binary Neverwinter Nights `.dlg` file ready for Aurora Toolset:
  * Automatically inserts `[Continue]` for direct `NPC → NPC` links and `[End Dialogue]` at the end of leaf NPC lines.
  * Sets `EndConversation` and `EndConverAbort` to `nw_walk_wp` so NPCs safely resume their waypoints.

---

# Руководство сценариста на русском языке

**NWN Dialogue Node Editor (DNE)** — это визуальный нодовый редактор диалогов, созданный специально для разработки модулей **Neverwinter Nights**. Инструмент позволяет писать разветвлённые диалоги, обмениваться шаблонами персонажей внутри команды и компилировать граф напрямую в игровой формат `.dlg` (а также открывать готовые `.dlg` файлы из игры в виде нод).

## 1. Начало работы и облачная синхронизация
* **Главное меню:** Отображает все диалоги из репозитория. Доступны поиск по названию, переименование, создание копии и удаление в корзину (`trash/`).
* **Настройка токена GitHub:** Нажмите кнопку **Токен** в правом верхнем углу Главного меню (или значок ключа в левой панели редактора) и вставьте ваш GitHub Personal Access Token (с правами `repo`). Это включит сохранение в облако и общий Хаб паттернов.
* **Создание и загрузка:**
  * **Создать диалог** — открывает чистое полотно для нового диалога.
  * **Загрузить диалог** — позволяет открыть рабочий `.json` файл с компьютера или загрузить готовый игровой `.dlg` файл, автоматически развернув его в дерево карточек.

## 2. Типы карточек (нод)
В разделе **Создать элемент** на левой панели доступны 4 типа карточек:
* **Реплика НПС (янтарная):** Карточка фразы персонажа. Укажите **Имя**, **Tag** (`Speaker` в Aurora Toolset) и **Текст реплики**. В правом нижнем углу отображается счётчик символов.
* **Ответ Игрока (бирюзовая):** Вариант реплики игрока. Содержит поле заметки для скриптера (**Проверка / Условие**, например `[Persuade DC 15]`) и **Текст ответа**.
* **Комментарий (фиолетовая):** Заметка сценариста по квесту или постановке. Комментарии полностью игнорируются при экспорте в `.dlg` и не учитываются в общем счётчике символов.
* **Ссылка (синяя):** Карточка перехода на другие ветки (до 10 слотов в одной карточке). Позволяет зацикливать диалог или сводить несколько веток в одну без дублирования текста. Нажмите на иконку со стрелкой рядом со слотом, чтобы мгновенно перенести камеру к целевой ноде.

## 3. Контекстное меню (правый клик по карточке)
Нажмите правой кнопкой мыши по шапке или рамке карточки (клик внутри текстового поля открывает стандартное меню браузера для копирования и вставки):
* **Добавить в паттерны (только НПС):** Сохраняет Имя и Тег персонажа в текущий диалог и отправляет их в общий облачный **Хаб паттернов** (кнопка **Из хаба** на левой панели).
* **Значение (`1` – `30`, только НПС):** Задаёт приоритет стартовой ветки диалога в Aurora Toolset. **Ветка `1` попадает в самый низ списка в Авроре** (как базовая стартовая реплика по умолчанию без условий), а ветки `2`, `3` и выше располагаются над ней для проверки условных скриптов.
* **Цвет (только НПС):** Окрашивает карточку в один из 6 цветов для удобной навигации по большим деревьям.
* **Копировать / Вырезать (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`):** Копирует или переносит выделенные ноды вместе со связями между ними.
* **Скопировать ссылку:** Копирует адрес карточки (`имя_файла#node_id`) в буфер обмена для вставки в ноду **Ссылка**.

## 4. Токены, поиск и управление полотном
* **Панель токенов:** Кликните по любому тегу на левой панели (например, `<FirstName>`, `<cRGB>`), чтобы вставить его в место курсора внутри текстового поля. Если заранее выделить фрагмент текста, цветовой тег автоматически обернёт выделение.
* **Поиск и счётчик символов (справа вверху):** Ищет совпадения по текстам, именам, тегам и условиям (`Enter` / `Shift+Enter` — переход между результатами). Рядом отображается общее количество символов во всех репликах НПС и Игрока.
* **Нижняя панель инструментов:** Переключение между **Режимом выделения** (рамка выделения мышью; перемещение холста — зажатым колёсиком мыши), **Рукой** (перетаскивание полотна) и **Блокировкой** (защита от случайных правок).
* **Автоматическое выравнивание:** Кнопка в самом низу левой панели автоматически выстраивает все карточки в ровное дерево.

## 5. Сохранение и экспорт в Neverwinter Nights (`.dlg`)
* **Сохранить:** Загружает рабочий `.json` файл в папку `dialogues/` вашего репозитория GitHub. Дополнительно редактор каждую секунду сохраняет резервный черновик в память браузера.
* **Скачать → Формат .json:** Сохраняет рабочий файл графа на ваш компьютер.
* **Скачать → Формат .dlg (NWN):** Компилирует граф в готовый бинарный `.dlg` файл для Aurora Toolset:
  * Автоматически расставляет системные переходы `[Продолжить]` при прямом соединении двух реплик НПС и `[Конец диалога]` в конце тупиковых веток.
  * Прописывает стандартный скрипт `nw_walk_wp` в `EndConversation` и `EndConverAbort`, чтобы НПС возвращался к своему маршруту после разговора.
