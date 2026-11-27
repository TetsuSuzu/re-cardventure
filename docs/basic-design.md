# Re:Cardventure Basic Design

> Some descriptions in this document differ from the current implementation. Treat the code and `.kiro/steering/` as the source of truth.

**Version:** 0.1.0  
**Created:** November 2026  
**Status:** MVP design (prototype phase)

---

## 1. Product overview

### Concept

> "Your adventure creates a card that exists only once in the world."

A web game that fuses a text adventure with a trading card game, using generative AI.  
The player's choices are reflected directly in the story, the character, and the card, which creates a **one-of-a-kind experience**.

### Target
- PC browser users
- People in their 20s to 40s who are familiar with text RPGs and card games

---

## 2. Game flow (MVP)

```
[Start screen]
    ↓
[Encounter with the AI lifeform]
    ↓ A name and appearance are generated randomly
[Text adventure (3 to 5 scenes)]
    ↓ Choices are presented in each scene
[Choice → story branch + change in the AI lifeform's parameters + illustration generation]
    ↓
[End of the adventure → the AI generates the card]
    ↓ The card image, element, abilities, and parameters are fixed
[Card reveal effect]
    ↓
[CPU battle (simple battle)]
    ↓
[Result & on to the next adventure]
```

---

## 3. System configuration

### 3.1 Architecture overview

```mermaid
graph TD
    subgraph Front["🌐 Frontend (React)"]
        ADV["AdventureScene"]
        CARD["CardViewer"]
        BAT["BattleScene"]
        CTX["State Management\nuseReducer + useContext"]
        ADV & CARD & BAT <-->|dispatch / state| CTX
    end

    Front -->|HTTP localhost:3001| Back

    subgraph Back["🖥️ Backend (Node.js + Express)"]
        EXP["Express Server\nserver/index.js"]
    end

    Back -->|AWS SDK v3| Bedrock

    subgraph Bedrock["☁️ Amazon Bedrock"]
        CLAUDE["Claude 3.5 Sonnet\nText generation"]
        STABLE["Stable Image Core\nImage generation"]
    end
```

### 3.2 Frontend tech stack

| Item | Technology | Reason |
|------|------------|--------|
| UI framework | React 18 | Component design, a rich ecosystem |
| Build tool | Vite | A fast development experience |
| Styling | CSS Modules + CSS variables | Minimizes dependent libraries, easy theme management |
| State management | useReducer + useContext | Enough for small to medium scale, no external library needed |
| Animation | CSS Animations | Handles complex animations such as card effects |

### 3.3 Backend tech stack

| Item | Technology | Reason |
|------|------------|--------|
| Runtime | Node.js | Same language as the frontend, which raises development efficiency |
| Framework | Express | Thin and simple, best for an MVP |
| AWS integration | AWS SDK v3 (@aws-sdk/client-bedrock-runtime) | The official Bedrock SDK |

### 3.4 AI service integration (Amazon Bedrock)

**Text generation**
- Model: `anthropic.claude-3-5-sonnet-20241022-v2:0` (Claude 3.5 Sonnet)
- Use: story development, choice generation, card ability text, and flavor text generation
- Prompt design is managed in one place in `server/prompts.js`

**Image generation**
- Model: `stability.stable-image-core-v1:1` (us-west-2. LEGACY, available until 2027-05-09)
- Use: illustrations for each scene and character images for cards

> ⚠️ **Note:** Calling Bedrock directly from the browser has CORS restrictions and a risk of leaking credentials,  
> so always call it through the Node.js/Express backend server.

---

## 4. Data model

### 4.1 AI lifeform (Lifeform)

```js
{
  id: "uuid",
  name: "Exia",                 // AI-generated or random
  appearance: "Glowing pale blue...",   // AI-generated text
  avatarUrl: "...",             // URL of the generated image (base64 or S3 URL)

  // Parameters that change during the adventure
  stats: {
    power: 50,      // Attack power (10-100)
    speed: 50,      // Speed        (10-100)
    wisdom: 50,     // Intellect    (10-100)
    bond: 50,       // Bond         (10-100)
  },

  // Tags accumulated through choices
  traits: ["Brave", "Cautious", "Sage"],  // Up to 5

  // Card element (decided by the AI at the end of the adventure)
  element: "Fire" | "Water" | "Wind" | "Earth" | "Light" | "Dark",
}
```

### 4.2 Adventure log (AdventureLog)

```js
{
  id: "uuid",
  startedAt: "ISO8601",

  scenes: [
    {
      sceneId: 1,
      title: "A Stormy Night",
      narrative: "...story text...",
      choices: [
        { id: "a", text: "Detour around the river" },
        { id: "b", text: "Fell a big tree to make a bridge" },
        { id: "c", text: "Leave it to the AI lifeform" },
      ],
      chosenId: "b",           // The player's choice
      illustrationUrl: "...",  // The illustration generated after the choice
      statsDelta: {            // The parameter change caused by this choice
        power: +5,
        wisdom: -2,
      },
    },
    // ... the following scenes
  ],
}
```

### 4.3 Trading card (Card)

```js
{
  id: "uuid",
  name: "Exia, Storm Crosser",    // AI-generated card name
  lifeform: { ...Lifeform },
  imageUrl: "...",             // AI-generated image for the card
  element: "Wind",
  rarity: "R" | "SR" | "SSR", // Decided by the number of choices and rarity in the adventure

  // Parameters for battle
  hp: 120,
  atk: 75,
  def: 45,
  spd: 80,

  // AI-generated flavor text & special skill
  skill: {
    name: "Storm Bridge",
    description: "...",
    effect: "speed_boost",    // Identifier of an implemented effect
  },

  // Proof of the adventure
  adventureLog: { ...AdventureLog },
  createdAt: "ISO8601",
}
```

---

## 5. Screen configuration

### 5.1 Screen list

| Screen ID | Screen name | Role |
|-----------|-------------|------|
| `TITLE` | Title screen | Start the game / view past cards |
| `ENCOUNTER` | Encounter screen | Generate the AI lifeform's name and appearance |
| `ADVENTURE` | Adventure screen | The text adventure itself (main) |
| `CARD_REVEAL` | Card reveal | Card generation effect |
| `BATTLE` | Battle screen | CPU battle |
| `RESULT` | Result | Battle result & on to the next adventure |

### 5.2 Adventure screen layout

```
┌──────────────────────────────────────────────────────┐
│  🌌 Re:Cardventure                [Progress ●●●○○]    │
├─────────────────────────┬────────────────────────────┤
│                         │                            │
│    [Illustration area]  │     [AI lifeform panel]    │
│    Shows the scene's    │  Shows the name, avatar,   │
│    illustration         │  and parameter gauges      │
│    (generated image or  │                            │
│     placeholder)        │  ┌──────────────────────┐ │
├─────────────────────────┤  │ Power ████████░░  75  │ │
│                         │  │ Speed ██████░░░░  60  │ │
│    [Story text]         │  │ Wisdom ████░░░░░░  45 │ │
│    The text is shown    │  │ Bond  ██████████  90  │ │
│    like a typewriter    │  └──────────────────────┘ │
│                         │                            │
├─────────────────────────┴────────────────────────────┤
│  [Choice buttons]                                     │
│  ┌──────────────────────┐  ┌───────────────────────┐ │
│  │ A. Detour the river  │  │ B. Fell a tree, bridge │ │
│  └──────────────────────┘  └───────────────────────┘ │
│  ┌──────────────────────┐                             │
│  │ C. Leave it to the AI │                            │
│  └──────────────────────┘                             │
└──────────────────────────────────────────────────────┘
```

### 5.3 Card design specification

```
┌────────────────────┐
│ ✦ SR               │  ← Rarity
│  [Card image]      │
│  (AI-generated     │
│   600×400)         │
│                    │
│ Exia, Storm Crosser│  ← Card name
│ ⚡ Wind element     │  ← Element icon
├────────────────────┤
│ HP  120  ATK  75   │
│ DEF  45  SPD  80   │
├────────────────────┤
│ [Storm Bridge]     │  ← Skill name
│ Greatly raises     │
│ speed for 2 turns. │
├────────────────────┤
│ "On that stormy    │  ← Flavor text
│  night, the one    │  (AI-generated)
│  who built the     │
│  bridge."          │
└────────────────────┘
```

---

## 6. AI usage policy (division of roles)

| Function | Handled by AI | Handled by game logic | Reason |
|----------|---------------|-----------------------|--------|
| Story text generation | ✅ Bedrock Claude | — | The story differs every time |
| Choice generation | ✅ Bedrock Claude | — | Natural choices that depend on the situation |
| Parameter changes | — | ✅ Fixed table | To keep the game balance stable |
| Illustration generation | ✅ Bedrock image generation | — | Strengthens the experience with a "picture" of the choice |
| Card element and rarity decision | ✅ Bedrock Claude | ✅ Corrected by rules | Leave it to the AI while correcting extreme values |
| Card image generation | ✅ Bedrock image generation | — | The core of the one-of-a-kind feel |
| Card text and skill name | ✅ Bedrock Claude | — | Text that reflects the story is needed |
| The actual effect of a skill | — | ✅ Mapped by identifier | For balance management |
| CPU battle calculation | — | ✅ Deterministic logic | For fairness and reproducibility |

---

## 7. Battle rules (simple version)

### 7.1 Basic rules
- **Turn-based 1 vs 1 battle**
- First move: the side with the higher SPD (random on a tie)
- Each turn, choose "normal attack" or "use skill"
- The side whose HP reaches 0 or less loses

### 7.2 Damage calculation

```
Normal attack damage = attacker ATK - defender DEF/2  (minimum 1)
Skill damage         = a calculation formula specific to each skill
```

### 7.3 Skill effects (implemented in the MVP)

| Identifier | Effect |
|------------|--------|
| `speed_boost` | Own SPD ×1.5 (2 turns) |
| `power_strike` | Defense-ignoring damage (ATK×1.5) |
| `heal` | Recover 20% of max HP |
| `wisdom_barrier` | Halve the damage taken for 1 turn |
| `bond_surge` | All parameters ×1.2 (1 turn) |

---

## 8. Prototype constraints and future extensions

### MVP constraints (intentional omissions)
- When AWS keys are not set, the game is playable with **mock data**
- Illustrations and card images may be replaced with **placeholder images**
- **No data persistence** (it resets on a page reload)
- **No online battles** (CPU battles only)

### Extension candidates for phase 2 and later

| Priority | Feature |
|----------|---------|
| High | Bedrock API integration (actual image and text generation) |
| High | Local saving of cards (localStorage) |
| Medium | Card collection screen |
| Medium | More scenes and deeper story branching |
| Low | Online battles |
| Low | Card trading feature |

---

## 9. Directory structure

```
re-cardventure/
├── public/
├── src/                         # Frontend (React)
│   ├── main.jsx
│   ├── App.jsx
│   ├── components/
│   │   ├── LifeformPanel.jsx
│   │   ├── StoryText.jsx
│   │   ├── ChoiceButtons.jsx
│   │   ├── CardViewer.jsx
│   │   └── BattleArena.jsx
│   ├── scenes/
│   │   ├── TitleScene.jsx
│   │   ├── EncounterScene.jsx
│   │   ├── AdventureScene.jsx
│   │   ├── CardRevealScene.jsx
│   │   ├── BattleScene.jsx
│   │   └── ResultScene.jsx
│   ├── systems/
│   │   ├── gameState.js
│   │   ├── lifeformLogic.js
│   │   ├── cardGenerator.js
│   │   ├── battleEngine.js
│   │   └── mockData.js
│   └── assets/
├── server/                      # Backend (Node.js + Express)
│   ├── index.js                 # Express server startup
│   ├── routes/
│   │   ├── story.js             # Story generation API
│   │   ├── card.js              # Card generation API
│   │   └── image.js             # Image generation API
│   ├── prompts.js               # Prompt templates for Bedrock
│   └── .env                     # AWS keys (do not commit to Git)
├── docs/
│   └── basic-design.md
├── .env.example                 # Sample environment variables for the frontend
├── .gitignore
├── package.json
├── vite.config.js
└── README.md
```

---

## 10. Environment variables

### Frontend (.env)
```bash
# .env.example

# Mock mode (playable without AWS keys / true is recommended in the early stage of development)
VITE_USE_MOCK=true

# URL of the backend API
VITE_API_BASE_URL=http://localhost:3001
```

### Backend (server/.env)
```bash
# server/.env.example

# AWS credentials (needed for Bedrock access)
AWS_ACCESS_KEY_ID=your_access_key_id_here
AWS_SECRET_ACCESS_KEY=your_secret_access_key_here
AWS_REGION=ap-northeast-1

# Text generation model (model ID on Bedrock)
BEDROCK_TEXT_MODEL=anthropic.claude-3-5-sonnet-20241022-v2:0

# Image generation model (model ID on Bedrock)
BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1

# Region for image generation (this model is not available in Tokyo)
BEDROCK_IMAGE_REGION=us-west-2

# Server port
PORT=3001
```

> **Note:**  
> - Include `.env` and `server/.env` in `.gitignore` and **never commit them to the repository**  
> - It is recommended to issue the AWS keys for an IAM **user with minimum privileges that allows only Bedrock**  
> - Calling Bedrock directly from the browser has a risk of CORS problems and leaking credentials, so always call it through the Express server

---

## 11. How to proceed with development

```
Phase 1 (this time):  Write the basic design
Phase 2 (next):       Implement the MVP with mock data and check the behavior
Phase 3:              Bedrock API integration (text generation)
Phase 4:              Bedrock API integration (image generation)
Phase 5:              UI/UX polish and balance tuning
```

---

*This document is the design for the prototype phase, and will be updated from time to time as implementation proceeds.*
