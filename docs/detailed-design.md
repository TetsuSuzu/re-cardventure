# Re:Cardventure Detailed Design

> Some descriptions in this document differ from the current implementation. Treat the code and `.kiro/steering/` as the source of truth.

**Version:** 0.1.0  
**Created:** November 2026  
**Target phase:** MVP (running on mock data + preparation for Bedrock API integration)

---

## Table of contents

1. [Frontend detailed design](#1-frontend-detailed-design)
2. [State management design](#2-state-management-design)
3. [Component detailed design](#3-component-detailed-design)
4. [Screen transition and scene detailed design](#4-screen-transition-and-scene-detailed-design)
5. [Game logic detailed design](#5-game-logic-detailed-design)
6. [Backend API detailed design](#6-backend-api-detailed-design)
7. [Bedrock prompt design](#7-bedrock-prompt-design)
8. [Mock data design](#8-mock-data-design)
9. [CSS and design token design](#9-css-and-design-token-design)
10. [Error handling design](#10-error-handling-design)
11. [Service integration diagram](#11-service-integration-diagram)
12. [Prompt integration diagram](#12-prompt-integration-diagram)
13. [Sequence diagram (game flow)](#13-sequence-diagram-game-flow)

---

## 1. Frontend detailed design

### 1.1 Entry point (main.jsx)

```jsx
// src/main.jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
```

### 1.2 Root component (App.jsx)

Responsibilities:
- Provide `GameContext`
- Switch the screen component according to the current `scene`
- Apply the global CSS

```jsx
// src/App.jsx
const SCENES = {
  TITLE:       TitleScene,
  ENCOUNTER:   EncounterScene,
  ADVENTURE:   AdventureScene,
  CARD_REVEAL: CardRevealScene,
  BATTLE:      BattleScene,
  RESULT:      ResultScene,
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState)
  const SceneComponent = SCENES[state.scene]
  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <div className="app">
        <SceneComponent />
      </div>
    </GameContext.Provider>
  )
}
```

---

## 2. State management design

### 2.1 Global state structure (gameState.js)

```js
export const initialState = {
  scene: 'TITLE',           // The current screen
  lifeform: null,           // The AI lifeform object
  adventureLog: null,       // The adventure log object
  currentSceneIndex: 0,     // Which scene of the adventure it is (0 to 3)
  currentSceneData: null,   // The scene data currently shown
  isLoading: false,         // Flag for an API call in progress
  error: null,              // Error message
  card: null,               // The completed card
  battle: null,             // The battle state
}
```

### 2.2 List of actions

| Action type | Payload | Description |
|-------------|---------|-------------|
| `SET_SCENE` | `sceneName: string` | Switch the screen |
| `SET_LIFEFORM` | `lifeform: Lifeform` | Set the AI lifeform |
| `SET_SCENE_DATA` | `sceneData: SceneData` | Set the scene data |
| `CHOOSE_OPTION` | `choiceId, choiceType, choiceText` | Choose an option → update the parameters |
| `SET_CARD` | `card: Card` | Set the completed card |
| `SET_LOADING` | `isLoading: boolean` | Switch the loading state |
| `SET_ERROR` | `error: string \| null` | Set the error |
| `INIT_BATTLE` | — | Initialize the battle (the CPU card is chosen at random) |
| `BATTLE_ACTION` | `'attack' \| 'skill'` | Execute a battle action |
| `RESET_GAME` | — | Reset the game to the start |

### 2.3 Processing flow of CHOOSE_OPTION

```mermaid
flowchart TD
    A["Receive CHOOSE_OPTION\n{ choiceId, choiceType, choiceText }"] --> B["lifeformLogic.applyChoice()\nParameter change and trait addition"]
    B --> C["Record in adventureLog.scenes"]
    C --> D{"currentSceneIndex + 1\n≥ TOTAL_SCENES ?"}
    D -->|Yes: final scene| E["determineElement()\nFix the element"]
    E --> F["SET_SCENE: CARD_REVEAL"]
    D -->|No: continue| G["currentSceneIndex ++\nSET_SCENE: ADVENTURE"]
```

---

## 3. Component detailed design

### 3.1 LifeformPanel.jsx

**Role:** Show the AI lifeform's avatar, name, and parameter gauges in real time

| Props | Type | Required | Description |
|-------|------|----------|-------------|
| `lifeform` | `Lifeform` | ✅ | The AI lifeform object to show |

```mermaid
graph TD
    LP["LifeformPanel"] --> AV["Avatar image\n(null → placeholder)"]
    LP --> NM["Name text"]
    LP --> EL["Element icon\n(after the element is fixed)"]
    LP --> TR["Traits tag list\n(badge style)"]
    LP --> ST["Parameter gauges × 4\npower / speed / wisdom / bond"]
    ST --> AN["Animation on change\nRise → green flash\nFall → red flash\n(CSS transition 0.5s)"]
```

### 3.2 StoryText.jsx

**Role:** Show text one character at a time like a typewriter

| Props | Type | Default | Description |
|-------|------|---------|-------------|
| `text` | `string` | — | The text to show |
| `speed` | `number` | `28` | ms per character |
| `onComplete` | `() => void` | — | Callback when the display is complete |

```mermaid
flowchart LR
    A["text changes"] --> B["Reset index"]
    B --> C["Start setInterval\nAdd one character at a time"]
    C --> D{"index ≥\ntext.length?"}
    D -->|No| C
    D -->|Yes| E["clearInterval\nCall onComplete"]
    F["Click"] --> G["Force the full text to show\nCall onComplete"]
```

### 3.3 ChoiceButtons.jsx

**Role:** Show the group of choice buttons. They fade in after the text display is complete

| Props | Type | Default | Description |
|-------|------|---------|-------------|
| `choices` | `Choice[]` | — | Array of choices |
| `onChoose` | `(choice) => void` | — | Callback on selection |
| `disabled` | `boolean` | `false` | Disabled while loading |

Grid layout specification:

| Number of choices | Layout |
|-------------------|--------|
| 2 | 2 columns across |
| 3 | 2 columns across + 1 centered below |
| 4 | 2×2 grid |

### 3.4 CardViewer.jsx

**Role:** Visual display of a trading card. Also used for the card reveal effect

| Props | Type | Default | Description |
|-------|------|---------|-------------|
| `card` | `Card` | — | The card to show |
| `animated` | `boolean` | `false` | Whether to play the reveal animation |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Display size |

```mermaid
graph TD
    CV["CardViewer"] --> FR["Card frame\nR=silver / SR=gold / SSR=rainbow"]
    CV --> IM["Card image area\n(null → gradient + element icon)"]
    CV --> NM["Card name"]
    CV --> EL["Element icon + element name"]
    CV --> ST["HP / ATK / DEF / SPD"]
    CV --> SK["Skill name + description"]
    CV --> FL["Flavor text"]

    AN["Effect when animated=true"] --> S1["0.0s: dark state"]
    S1 --> S2["0.5s: 180-degree flip-in on the Y axis"]
    S2 --> S3["1.0s: particle effect"]
    S3 --> S4["1.5s: rarity light aura"]
```

### 3.5 BattleArena.jsx

**Role:** The battle UI of the battle screen (HP gauges, cards, action buttons, battle log)

| Props | Type | Description |
|-------|------|-------------|
| `battle` | `BattleState` | The battle state |
| `onAction` | `(action) => void` | Callback when an action is chosen |

```mermaid
graph TD
    BA["BattleArena"] --> CPU["Top: CPU card + HP gauge"]
    BA --> LOG["Center: battle log (the latest 3 lines slide in)"]
    BA --> PLR["Bottom: player card + HP gauge"]
    BA --> BTN["Action buttons\nAttack / Skill (2 left)"]
    BTN --> DIS["Disabled except on the player's turn"]
```

---

## 4. Screen transition and scene detailed design

### 4.1 Screen transition diagram

```mermaid
stateDiagram-v2
    [*] --> TITLE
    TITLE --> ENCOUNTER : "Start Adventure" button
    ENCOUNTER --> ADVENTURE : AI lifeform generation complete
    ADVENTURE --> ADVENTURE : Scene 0→1→2→3
    ADVENTURE --> CARD_REVEAL : 4 scenes of choices complete
    CARD_REVEAL --> BATTLE : "Battle with this card" button
    BATTLE --> RESULT : Either side's HP reaches 0
    RESULT --> TITLE : "Adventure again" button
```

### 4.2 TitleScene.jsx

| Element | Content |
|---------|---------|
| Logo | "Re:Cardventure" glowing text animation |
| Tagline | "Your adventure creates a card that exists only once in the world" |
| Button | "Start Adventure" → `dispatch({ type: 'SET_SCENE', payload: 'ENCOUNTER' })` |
| Background | Starry sky + flowing light particles (CSS animation) |

### 4.3 Processing flow of EncounterScene.jsx

```mermaid
flowchart TD
    A["EncounterScene mounts"] --> B["SET_LOADING: true"]
    B --> C{"VITE_USE_MOCK\n= true ?"}
    C -->|Yes| D["Choose at random from mockData"]
    C -->|No| E["POST /api/story/lifeform"]
    D & E --> F["SET_LIFEFORM: lifeform"]
    F --> G["SET_LOADING: false"]
    G --> H["AI lifeform appearance animation"]
    H --> I["Show the 'Set out on the adventure' button"]
    I --> J["SET_SCENE: ADVENTURE"]
```

### 4.4 Processing flow of AdventureScene.jsx

```mermaid
flowchart TD
    A["AdventureScene mounts\nor sceneIndex changes"] --> B{"VITE_USE_MOCK\n= true ?"}
    B -->|Yes| C["mockData.scenes[sceneIndex]"]
    B -->|No| D["POST /api/story/scene\n{ sceneIndex, lifeform, previousChoices }"]
    C & D --> E["SET_SCENE_DATA: sceneData"]
    E --> F["Start showing the narrative with StoryText"]
    F --> G["Text display complete\nonComplete callback"]
    G --> H["ChoiceButtons fade in"]
    H --> I["The player chooses"]
    I --> J["CHOOSE_OPTION dispatch"]
    J --> K["Illustration request (async)\nPOST /api/image/illustration"]
    K -->|Complete| L["SET_ILLUSTRATION: url"]
    J --> M{"Final scene?"}
    M -->|Yes| N["Go to CARD_REVEAL"]
    M -->|No| A
```

### 4.5 Processing flow of CardRevealScene.jsx

```mermaid
flowchart TD
    A["CardRevealScene mounts"] --> B{"VITE_USE_MOCK\n= true ?"}
    B -->|Yes| C["cardGenerator.generateFromLog()\nParameter calculation"]
    B -->|No| D["POST /api/card/generate\n{ lifeform, adventureSummary }"]
    C & D --> E["Get the card text"]
    E --> F["POST /api/image/card\n(API mode only)"]
    F --> G["SET_CARD: card"]
    G --> H["CardViewer animated=true\nStart the flip animation"]
    H --> I["Show the 'Battle with this card' button"]
    I --> J["INIT_BATTLE dispatch"]
```

### 4.6 Processing flow of BattleScene.jsx

```mermaid
flowchart TD
    A["BattleScene mounts"] --> B["INIT_BATTLE\nChoose the CPU card at random"]
    B --> C{"Player's turn?"}
    C -->|Yes| D["Enable the action buttons"]
    D --> E["The player chooses\nAttack or Skill"]
    E --> F["BATTLE_ACTION dispatch"]
    F --> G["Update the HP gauges\nAppend to the battle log"]
    G --> H{"Either side's HP 0?"}
    H -->|No| I["CPU turn\nAutomatic action after 1 second"]
    I --> G
    H -->|Yes| J["SET_SCENE: RESULT"]
    C -->|No: CPU side| I
```

### 4.7 ResultScene.jsx

| Element | Content |
|---------|---------|
| Win/loss text | Victory / Defeat |
| Card summary | CardViewer (size='sm') |
| Stats | Total damage dealt, total damage taken, number of skills used |
| Button 1 | "Adventure again" → `RESET_GAME` |
| Button 2 | "Save the card" (phase 2: localStorage) |

---

## 5. Game logic detailed design

### 5.1 Choice types and the parameter change table

| Choice type | power | speed | wisdom | bond | Trait added |
|-------------|------:|------:|-------:|-----:|-------------|
| `brave`   | +8    | +3    | -2     | +2   | Brave       |
| `wise`    | -2    | -2    | +10    | +3   | Sage        |
| `swift`   | +2    | +10   | -2     | -2   | Swift       |
| `bond`    | -2    | +2    | +3     | +10  | Bonded      |
| `cautious`| -3    | -3    | +5     | +5   | Cautious    |
| `wild`    | +10   | +5    | -5     | -3   | Wild        |

Parameters are always clamped to the range `10-100`.

### 5.2 Element decision logic

```mermaid
flowchart TD
    A["determineElement(lifeform)"] --> B{"power≥70\nand speed≥70?"}
    B -->|Yes| C["→ Fire"]
    B -->|No| D{"wisdom≥70\nand bond≥70?"}
    D -->|Yes| E["→ Dark"]
    D -->|No| F{"Parameter total\n< 200?"}
    F -->|Yes| G["→ Earth"]
    F -->|No| H["Identify the highest parameter"]
    H --> I{"Which is the maximum?"}
    I -->|power| J["→ Fire"]
    I -->|speed| K["→ Wind"]
    I -->|wisdom| L["→ Light"]
    I -->|bond| M["→ Water"]
```

### 5.3 Card parameter formulas

| Card stat | Formula |
|-----------|---------|
| HP  | `round(50 + bond × 1.2)` |
| ATK | `round(10 + power × 0.8)` |
| DEF | `round(5 + wisdom × 0.5)` |
| SPD | `round(10 + speed × 0.7)` |

**Rarity decision:**

| Condition (total of HP+ATK+DEF+SPD) | Rarity |
|-------------------------------------|--------|
| Total > 290 | SSR |
| Total > 240 | SR |
| Otherwise | R |

### 5.4 Battle damage calculation

```
Normal attack damage = max(1, round(ATK × atkMul - DEF × defMul ÷ 2))
power_strike         = max(1, round(ATK × atkMul × 1.5))  * ignores defense
heal                 = No damage. Recover own HP by max(HP × 20%)
```

---

## 6. Backend API detailed design

### 6.1 List of endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/story/lifeform` | Generate the initial data of the AI lifeform |
| `POST` | `/api/story/scene` | Generate the narrative and choices of a scene |
| `POST` | `/api/card/generate` | Generate the card text and element |
| `POST` | `/api/image/illustration` | Generate a scene illustration |
| `POST` | `/api/image/card` | Generate the card image |
| `GET`  | `/api/health` | Server health check |

### 6.2 POST /api/story/lifeform

**Request:** `{}`

**Response (success):**
```json
{
  "id": "uuid",
  "name": "Exia",
  "appearance": "A translucent being wrapped in a pale blue light. Its eyes shine like stars.",
  "element": null,
  "stats": { "power": 50, "speed": 50, "wisdom": 50, "bond": 50 },
  "traits": []
}
```

### 6.3 POST /api/story/scene

**Request:**
```json
{
  "sceneIndex": 1,
  "lifeform": { "name": "Exia", "traits": ["Brave"], "stats": {} },
  "previousChoices": [{ "sceneId": 0, "chosenText": "Fell a big tree to make a bridge" }]
}
```

**Response (success):**
```json
{
  "sceneId": 1,
  "title": "The Misty Forest",
  "narrative": "The next morning, the two stepped into a forest wrapped in deep mist...",
  "choices": [
    { "id": "a", "text": "Keep running until we get out of the mist", "type": "swift" },
    { "id": "b", "text": "Ask Exia for the way", "type": "bond" },
    { "id": "c", "text": "Climb a tree to check the direction", "type": "wise" }
  ]
}
```

### 6.4 POST /api/card/generate

**Request:**
```json
{
  "lifeform": { "name": "Exia", "traits": ["Brave","Bonded"], "element": "Wind" },
  "adventureSummary": "Built a bridge on a stormy night, and in the misty forest, trusting Exia..."
}
```

**Response (success):**
```json
{
  "cardName": "Exia, Storm Crosser",
  "flavorText": "\"On that stormy night, the one who built the bridge.\"",
  "skillName": "Storm Bridge",
  "skillDescription": "Greatly raises speed for 2 turns."
}
```

### 6.5 POST /api/image/illustration

**Request:**
```json
{
  "sceneTitle": "A Stormy Night",
  "chosenText": "Fell a big tree to make a bridge",
  "lifeformAppearance": "A translucent being wrapped in a pale blue light",
  "element": "Wind"
}
```

**Response (success):**
```json
{ "imageBase64": "data:image/png;base64,..." }
```

### 6.6 Bedrock call flow

```mermaid
flowchart TD
    R["Express route receives"] --> P["prompts.js\nBuild the prompt string"]
    P --> B["bedrock.js\nSend InvokeModelCommand"]
    B --> C{"Success?"}
    C -->|Yes: text| D["Extract and parse the JSON part"]
    C -->|Yes: image| E["Return the base64 string"]
    C -->|No: error| F["Fall back to mock data"]
    D --> G["Return the response"]
    E --> G
    F --> G
```

---

## 7. Bedrock prompt design

### 7.1 Common rules

- **JSON output is specified** in all prompts (one retry on a parse failure)
- Text is in Japanese, and image prompts are in English
- Tone: fantasy, lyrical, suitable for all ages

### 7.2 LIFEFORM_GENERATE

```
You are an AI lifeform designer for a fantasy game.
Generate one unique AI lifeform in the JSON format below.
The name is 2 to 5 characters of katakana, and the appearance is expressed in 2 to 3 poetic Japanese sentences.

Output format (JSON only, no explanation needed):
{
  "name": "Name in katakana",
  "appearance": "Description of the appearance"
}
```

### 7.3 SCENE_GENERATE

```
You are a storyteller for a text adventure game.
Generate scene {{sceneIndex + 1}} under the following conditions.

[AI lifeform]
- Name: {{lifeform.name}}
- Traits: {{lifeform.traits.join(', ')}}
- Choices so far: {{previousChoices}}

[Rules]
- The narrative is 200 to 300 characters of Japanese
- There are 3 choices, each with a different direction (brave / intellectual / swift / bond / cautious / wild)
- Reflect the content of the previous choices naturally in the story
- type is one of: brave / wise / swift / bond / cautious / wild

Output format (JSON only):
{
  "title": "Title of the scene (within 10 characters)",
  "narrative": "Story text",
  "choices": [
    { "id": "a", "text": "Choice text", "type": "type" },
    { "id": "b", "text": "Choice text", "type": "type" },
    { "id": "c", "text": "Choice text", "type": "type" }
  ]
}
```

### 7.4 CARD_GENERATE

```
You are a card writer for a trading card game.
Generate the card text based on the following record of the adventure.

[AI lifeform]
- Name: {{lifeform.name}}
- Traits: {{lifeform.traits.join(', ')}}
- Element: {{lifeform.element}}
- Highest parameter: {{dominantStat}}

[Summary of the adventure]
{{adventureSummary}}

[Rules]
- The card name is in the format "adjective + 'no' + name" ("no" is the Japanese particle meaning "of". Example: Exia, Storm Crosser)
- The flavor text is one poetic sentence of 20 to 40 characters (enclosed in quotation marks)
- The skill name is an impressive name of 4 to 8 characters
- The skill description is within 30 characters

Output format (JSON only):
{
  "cardName": "Card name",
  "flavorText": "\"Flavor text\"",
  "skillName": "Skill name",
  "skillDescription": "Skill description"
}
```

### 7.5 ILLUSTRATION_GENERATE (image prompt, English)

```
Fantasy illustration, {{lifeformAppearance}},
{{sceneTitle}} scene, {{chosenText}},
glowing energy, adventurous atmosphere,
anime style, vibrant colors, detailed background,
16:9 aspect ratio
```

### 7.6 CARD_IMAGE_GENERATE (image prompt, English)

```
Trading card game character art,
{{lifeformAppearance}}, {{element}} element,
traits: {{traits}},
full body portrait, dramatic lighting,
fantasy RPG style, highly detailed,
portrait orientation, clean background
```

---

## 8. Mock data design

The mock data is placed in two places: `src/systems/mockData.js` (frontend) and `server/mockData.js` (backend).

| Data type | Content |
|-----------|---------|
| `MOCK_LIFEFORMS` | 3 AI lifeforms (Exia, Luna, Velt) |
| `MOCK_SCENES` | 4 scenes (A Stormy Night, The Misty Forest, The Ruined Tower, The Final Trial) |
| `MOCK_CPU_CARDS` | 3 CPU cards (Golem, Sylph, Freya) |

---

## 9. CSS and design token design

### 9.1 Color palette (CSS variables)

| Variable name | Value | Use |
|---------------|-------|-----|
| `--color-bg` | `#0a0a1a` | Deep space navy (background) |
| `--color-surface` | `#12122a` | Panel background |
| `--color-border` | `#2a2a5a` | Border |
| `--color-text` | `#e8e8ff` | Main text |
| `--color-text-sub` | `#8888aa` | Sub text |
| `--color-primary` | `#7c6aff` | Main purple |
| `--color-glow` | `#a08cff` | For glow |
| `--color-power` | `#ff6b6b` | Power gauge (red) |
| `--color-speed` | `#4ecdc4` | Speed gauge (cyan) |
| `--color-wisdom` | `#ffe66d` | Wisdom gauge (yellow) |
| `--color-bond` | `#a8e6cf` | Bond gauge (green) |

### 9.2 Element colors

| Element | Variable name | Value |
|---------|---------------|-------|
| Fire | `--element-fire` | `#ff6b35` |
| Water | `--element-water` | `#4a9eff` |
| Wind | `--element-wind` | `#7ae582` |
| Earth | `--element-earth` | `#c9a84c` |
| Light | `--element-light` | `#fff9c4` |
| Dark | `--element-dark` | `#9c27b0` |

### 9.3 Rarity colors

| Rarity | Style |
|--------|-------|
| R | Silver (`#c0c0c0`) |
| SR | Gold (`#ffd700`) |
| SSR | Rainbow gradient |

### 9.4 Main animations

| Animation name | Use |
|----------------|-----|
| `blink` | Blinking of the typewriter cursor |
| `cardFlip` | Flip effect for the card reveal |
| `glowPulse` | Blinking glow of the panel |
| `fadeInUp` | Fade-in of the choice buttons |
| `starFloat` | Star particles in the title background |

---

## 10. Error handling design

### 10.1 Error classification and response policy

| Error type | Where it occurs | Response |
|------------|-----------------|----------|
| API call failure (network) | Frontend → server | Toast notification + one automatic retry |
| Bedrock call failure | Server → Bedrock | Fall back to mock data |
| JSON parse failure (AI output) | Server | One retry → if it fails, fall back to the mock |
| Image generation failure | Server | Use a placeholder image (the game continues) |
| AWS keys not set | At server startup | Treated as `VITE_USE_MOCK=true` |

### 10.2 Error handling flow

```mermaid
flowchart TD
    A["Send the API request"] --> B{"Response success?"}
    B -->|Yes| C["Normal processing"]
    B -->|No: network| D["Retry after 1 second"]
    D --> E{"Retry success?"}
    E -->|Yes| C
    E -->|No| F["SET_ERROR: message\nFall back to mock data"]
    F --> G["Show a toast notification\nThe game continues"]
    B -->|No: Bedrock| H["Server-side fallback\nReturn mock data"]
    H --> C
```

---

## 11. Service integration diagram

```mermaid
graph TD
    subgraph Browser["🌐 Browser (React)"]
        TITLE["🏠 TitleScene"]
        ENCOUNTER["✨ EncounterScene"]
        ADVENTURE["⚔️ AdventureScene"]
        CARD_REVEAL["🃏 CardRevealScene"]
        BATTLE["💥 BattleScene"]
        RESULT["🏆 ResultScene"]
        TITLE -->|"Start Adventure"| ENCOUNTER
        ENCOUNTER -->|Lifeform generation complete| ADVENTURE
        ADVENTURE -->|4 scenes of choices complete| CARD_REVEAL
        CARD_REVEAL -->|"To battle"| BATTLE
        BATTLE -->|HP 0| RESULT
        RESULT -->|"Once more"| TITLE
    end

    subgraph State["🔄 State management (GameContext)"]
        REDUCER["gameReducer / useReducer"]
        STATE["scene / lifeform / adventureLog / card / battle"]
        REDUCER <-->|dispatch / state| STATE
    end

    subgraph Systems["⚙️ Game systems"]
        LIFEFORM_LOGIC["lifeformLogic.js\nParameter calculation and element decision"]
        CARD_GEN["cardGenerator.js\nCard parameter generation"]
        BATTLE_ENGINE["battleEngine.js\nDamage calculation and CPU action"]
        MOCK_DATA["mockData.js\nMock data"]
    end

    Browser <-->|dispatch / read state| State
    ADVENTURE -->|CHOOSE_OPTION| LIFEFORM_LOGIC
    CARD_REVEAL -->|generateFromLog| CARD_GEN
    BATTLE -->|calcDamage / cpuDecide| BATTLE_ENGINE
    ENCOUNTER & ADVENTURE & CARD_REVEAL -->|API mode OFF| MOCK_DATA

    subgraph Server["🖥️ Backend (Express :3001)"]
        STORY_ROUTE["POST /api/story/lifeform\nPOST /api/story/scene"]
        CARD_ROUTE["POST /api/card/generate"]
        IMAGE_ROUTE["POST /api/image/illustration\nPOST /api/image/card"]
        BEDROCK_CLIENT["bedrock.js / AWS SDK v3"]
    end

    ENCOUNTER -->|HTTP POST, API mode ON| STORY_ROUTE
    ADVENTURE -->|HTTP POST, API mode ON| STORY_ROUTE
    CARD_REVEAL -->|HTTP POST, API mode ON| CARD_ROUTE
    ADVENTURE & CARD_REVEAL -->|HTTP POST, API mode ON| IMAGE_ROUTE
    STORY_ROUTE & CARD_ROUTE & IMAGE_ROUTE --> BEDROCK_CLIENT

    subgraph Bedrock["☁️ Amazon Bedrock"]
        CLAUDE["Claude 3.5 Sonnet\nText generation"]
        STABLE["Stable Image Core\nImage generation"]
    end

    BEDROCK_CLIENT -->|InvokeModelCommand| CLAUDE
    BEDROCK_CLIENT -->|InvokeModelCommand| STABLE
```

---

## 12. Prompt integration diagram

```mermaid
graph TD
    subgraph Prompts["📝 Prompt group (server/prompts.js)"]
        P1["LIFEFORM_GENERATE\nInput: none\nOutput: name, appearance"]
        P2["SCENE_GENERATE\nInput: sceneIndex, lifeform, previousChoices\nOutput: title, narrative, choices"]
        P3["CARD_GENERATE\nInput: lifeform, adventureSummary\nOutput: cardName, flavorText, skillName"]
        P4["ILLUSTRATION_GENERATE\nInput: sceneTitle, chosenText, lifeformAppearance\nOutput: illustration image (base64)"]
        P5["CARD_IMAGE_GENERATE\nInput: lifeformAppearance, element, traits\nOutput: card image (base64)"]
    end

    P1 -->|name, appearance| F1["① Lifeform generation"]
    F1 -->|Carry over the lifeform info| P2
    F1 -->|Carry over lifeformAppearance| P4
    F1 -->|Carry over lifeformAppearance| P5

    P2 -->|narrative, choices| F2["② Scene data generation × 4 times"]
    F2 -->|Pass as previousChoices to the next call| P2
    F2 -->|Gather the scene info| F3["③ adventureSummary generation"]
    F2 -->|Pass chosenText and sceneTitle| P4

    F3 -->|adventureSummary| P3
    F1 -->|traits, element| P3
    P3 -->|cardName, flavorText, skillName| F4["④ Card text generation"]

    P4 -->|Illustration image| F5["⑤ Illustration generation × 4 times"]
    P5 -->|Card image| F6["⑥ Card image generation"]

    F1 & F2 -->|Use stats and traits for the final decision| ELEM["⚡ Element decision\nlifeformLogic.determineElement"]
    ELEM -->|element| P3
    ELEM -->|element| P5

    F1 & F2 & F3 & F4 & F5 & F6 -->|Integrate all| CARD["🃏 Completed card (Card object)"]
```

---

## 13. Sequence diagram (game flow)

```mermaid
sequenceDiagram
    actor Player as 🧑 Player
    participant Front as React (frontend)
    participant Server as Express (server)
    participant Bedrock as Amazon Bedrock

    Note over Player,Bedrock: ① Encounter phase
    Player->>Front: Click "Start Adventure"
    Front->>Server: POST /api/story/lifeform
    Server->>Bedrock: LIFEFORM_GENERATE prompt
    Bedrock-->>Server: JSON { name, appearance }
    Server-->>Front: Lifeform object
    Front-->>Player: AI lifeform appearance effect

    Note over Player,Bedrock: ② Adventure phase (× 4 scenes)
    loop Each scene (sceneIndex: 0 to 3)
        Front->>Server: POST /api/story/scene
        Server->>Bedrock: SCENE_GENERATE prompt (includes the previous choices as context)
        Bedrock-->>Server: JSON { title, narrative, choices[] }
        Server-->>Front: Scene data
        Front-->>Player: Show the text + show the choices
        Player->>Front: Choose an option
        Front->>Front: lifeformLogic.applyChoice() parameter change
        Front->>Server: POST /api/image/illustration
        Server->>Bedrock: ILLUSTRATION_GENERATE prompt (English)
        Bedrock-->>Server: base64 image
        Server-->>Front: Illustration data
        Front-->>Player: Fade in the illustration
    end

    Note over Player,Bedrock: ③ Card generation phase
    Front->>Front: cardGenerator.generateFromLog() HP/ATK/DEF/SPD calculation
    Front->>Server: POST /api/card/generate
    Server->>Bedrock: CARD_GENERATE prompt (includes the adventure summary as context)
    Bedrock-->>Server: JSON { cardName, flavorText, skillName, skillDescription }
    Front->>Server: POST /api/image/card
    Server->>Bedrock: CARD_IMAGE_GENERATE prompt (English)
    Bedrock-->>Server: base64 image
    Server-->>Front: Card image
    Front-->>Player: Card reveal effect (flip animation)

    Note over Player,Bedrock: ④ Battle phase (local processing only)
    Player->>Front: Choose "Attack" or "Skill"
    Front->>Front: battleEngine.calcDamage() / cpuDecide()
    Front-->>Player: Update the battle log, HP gauge animation
```

---

*Detailed design v0.1.0 — updated from time to time as implementation proceeds.*
