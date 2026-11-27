# Folder structure and naming conventions

## Folder structure

```
/
├─ index.html, vite.config.js, vitest.config.js, package.json, .env.example, .gitignore, .gitattributes (*.sh keeps LF), LICENSE (MIT)
├─ dist/                 Build output (do not edit)
├─ build/                Lambda package built by infra/build.sh (ignored by git)
├─ docs/                 basic-design.md, detailed-design.md (contain old descriptions. The code is the source of truth), deploy.md (deploying to AWS with SAM)
├─ infra/                template.yaml (SAM: Amplify Hosting, API Gateway HTTP API, Lambda, IAM role), build.sh (Lambda package), deploy.sh (deploy with environment variables)
├─ scripts/              simulate-win-rate.mjs: the win rate simulation (plays whole adventures with gameReducer; see tech.md)
├─ .kiro/
│   ├─ steering/         product.md, tech.md, structure.md (this document)
│   ├─ hooks/            Kiro hooks (run-tests-and-build.json, guard-gitignore.json, check-gitignore.mjs)
│   └─ specs/            english-localization / image-generation-stable-core / adventure-illustration-and-partner-panel / party-select-opponent-preview
│                        Each folder has requirements.md, design.md, tasks.md, .config.kiro. tasks.meta.json (Kiro's task execution record) exists only in english-localization
├─ server/               API server (separate package.json)
│   ├─ index.js          Express app, CORS, route registration, /api/health. Exports the app; opens a port only when AWS_LAMBDA_FUNCTION_NAME is not set
│   ├─ lambda.js         AWS Lambda entry point (serverless-http). Handler: lambda.handler
│   ├─ lambda.test.js    Tests for lambda.js and index.js (needs npm install in server/; never opens a port)
│   ├─ bedrock.js        Bedrock calls (invokeText / invokeImage / extractJson)
│   ├─ stableImage.js    Request building and response parsing for Stable Image Core (pure functions that do not depend on the AWS SDK)
│   ├─ stableImage.test.js  Tests for stableImage.js
│   ├─ prompts.js        Prompt definitions
│   ├─ prompts.test.js   Tests for prompts.js (illustration prompt)
│   ├─ mockData.js       Data for server-side fallback (English)
│   ├─ validators.js     Allow lists and sanitizing of AI output (sanitizeElement / sanitizeChoiceType / sanitizeTrait)
│   ├─ validators.test.js  Tests for validators.js
│   ├─ routes/           story.js, card.js, image.js
│   └─ .env.example
└─ src/
    ├─ main.jsx, App.jsx, index.css
    ├─ scenes/           One per screen. XxxScene.jsx and XxxScene.css come as a pair. LoginScene.test.js (the login screen is shown only when VITE_LOGIN_PASSWORD is set) sits next to them
    ├─ components/       CardViewer, LifeformPanel, StoryText, ChoiceButtons (each .jsx + .css). LifeformPanel.test.js sits next to them. ElementRelation (the Strong / Weak / Clash badge of the party select screen) is one of them
    └─ systems/          Logic that does not depend on the UI
        ├─ gameState.js      Reducer, initialState, and the rules for chapters / towns / the party
        ├─ battleEngine.js   Battle calculation and the rules of a round (initBattle / beginBattle / startRound / finishRound)
        ├─ cardGenerator.js  Card generation, stats, and evolution
        ├─ lifeformLogic.js  Growth from choices and element determination
        ├─ cardService.js    Fetching the assets attached to a card (name, image)
        ├─ elements.js       Element chart (water > fire > wind > earth > water, light and dark strong against each other), getRelation, getEffectiveness, isClash
        ├─ illustrationService.js  Requests for adventure scene illustrations (once per scene; a response that arrives after the scene has changed is discarded)
        ├─ apiClient.js      API calls (`apiUrl`)
        ├─ displayNames.js   Display name tables, element icons/colors, getDisplayName(category, id)
        ├─ saveData.js       localStorage save (saveGame/loadGame/clearSave)
        ├─ mockData.js       Mock data (lifeforms, scenes, CPU cards. English)
        ├─ fixtures/         legacyBattleEngine.js: a frozen copy of the engine before the round-based change. A reference for battleEngine.test.js only; the app does not import it
        └─ *.test.js         Tests placed next to the implementation (lifeformLogic / displayNames / gameState / battleEngine / elements / mockData / simulateWinRate / saveData / noJapanese / illustrationService)
```

## Tests
- Vitest (`vitest.config.js`). `npm test` (`vitest run`) runs `src/**/*.test.js` and `server/**/*.test.js`. The default is the node environment, and a test that needs localStorage writes `// @vitest-environment jsdom` at the top (currently `saveData.test.js` and `LoginScene.test.js`).
- Use `fast-check` for property-based tests.
- `.jsx` components are transformed with `esbuild.jsx: 'automatic'` in `vitest.config.js`, turned into HTML with `renderToStaticMarkup` from `react-dom/server`, and verified (`LifeformPanel.test.js`).
- `src/systems/noJapanese.test.js` checks that no Japanese text remains in the text files tracked by git (`.js`, `.jsx`, `.mjs`, `.css`, `.md`, `.json`, `.yaml`, `.html`, `Dockerfile`, `.env.example`), comments included. It excludes `.kiro/specs/english-localization/tasks.meta.json`, `node_modules`, `dist`, and `package-lock.json`.

## Division of responsibilities
- Put game rules, numbers, and calculations in `src/systems/`, centered on pure functions and constants. Screens call the reducer with `dispatch`.
- The screen state transitions are owned by the reducer in `gameState.js`. A scene gets `state` and `dispatch` with `useGame()` (exported from `App.jsx`).
- Register a scene by adding it to `SCENES` in `App.jsx`.
- To change where the save is stored, replace only the 3 functions in `saveData.js`.
- AI calls are gathered in the server's `routes/`, and on failure they return the mock with `_fallback: true`.

## Naming conventions
- File names
  - Components and scenes: PascalCase `.jsx`. A scene ends with `Scene` (e.g. `TownScene.jsx`).
  - `systems/` and the server: camelCase `.js`.
  - CSS has the same name as the matching `.jsx`. Do not use CSS Modules; use `import './XxxScene.css'`.
- Components: function components only. A scene is `export default function XxxScene()`.
- Functions and variables: camelCase, starting with a verb (`applyChoice`, `refreshCard`, `pickCpuCard`). Handlers are `handleXxx`.
- Constants: UPPER_SNAKE_CASE (`TOTAL_SCENES`, `MAX_PARTY`, `STAGES`, `RARITIES`, `MOCK_*`). The exception is `initialState`.
- Reducer action names and scene names: UPPER_SNAKE_CASE (`ADD_MEMBER`, `'PARTY_SELECT'`).
- CSS classes: BEM-style kebab-case. The block name is the scene name in kebab case (`PartySelectScene` → `party-select-scene`). `block__element`, `block--modifier`. Shared ones are `.app`, `.btn`, `.btn--primary`, `.spinner`, and so on.
- CSS variables: defined in `:root` of `index.css` (`--color-*`, `--element-*`, `--font-base`, `--font-title`). Prefer variables over hard-coded colors.
- Domain values
  - Both the display text and the internal identifiers are in English. Get display names from `src/systems/displayNames.js` (`getDisplayName(category, id)`).
  - Keep identifiers (`fire/water/wind/earth/light/dark`) and display names (`Fire/Water/Wind/Earth/Light/Dark`) separate. The logic layer handles only identifiers, so a table for another language can be added later.
  - Examples of internal identifiers: elements (`fire` and so on), traits (`brave` and so on), `status` ('ongoing'/'playerWin'/'cpuWin'), skill effects (`power_strike` and so on), choice types (`brave` and so on), stats keys, rarities (`R/SR/SSR`).

## Code style
- No semicolons, single quotes, 2-space indentation.
- Existing code aligns the `=` of assignments and definitions vertically (not enforced, but match the surroundings).
- Comments are in English. UI text, error messages, AI output, and mock data are also in English. A one-line `/** ... */` comment is the basic way to describe a function or constant.
- Japanese anywhere in a tracked text file, comments included, makes `noJapanese.test.js` fail.
- Imports: in the frontend, many places omit the extension, and inside `systems/` the `.js` extension is mixed. Match the existing style of the file you are editing. The server is ESM, so relative imports require the `.js` extension.
- `App.jsx` and `scenes/` import each other (a circular reference, but it causes no problem at runtime).

## Checkpoints when making changes
- When changing the card or stat formulas, see `cardGenerator.js`; for battle, `battleEngine.js`; for chapter length and difficulty, `gameState.js` (`TOTAL_SCENES`, `BATTLE_AT_SCENE`, `pickCpuCard`, `CPU_SCALE`). After changing a number that affects the win rate (`CPU_SCALE`, `RARITIES`, the element multipliers, the opponents, the buffs), run `node scripts/simulate-win-rate.mjs` with seeds 1 and 2 and compare with `.kiro/specs/battle-balance-and-elements/balance-results.md`.
- When changing how the battle on the road starts (`CHOOSE_OPTION` → `PARTY_SELECT` / `startBattle`), keep the opponent `pendingCpuCard` shown in party select and the opponent actually fought the same (`gameState.test.js` verifies this).
- When changing the fields that are saved, raise `VERSION` in `saveData.js` (currently 3). There is no migration, and old data whose `VERSION` does not match is discarded. To carry data over, add migration to `loadGame`.
- When adding or changing display names (elements, traits, stages, rarities, default skill names, and so on), edit `displayNames.js`.
- When adding a new element or trait, update the identifier allow lists in both `lifeformLogic.js` (`ELEMENT_IDS` / `TRAIT_IDS`) and `server/validators.js`, and add the display name to `displayNames.js`. A new element also needs its row in `ELEMENT_CHART` (`elements.js`), and at least one opponent of that element in both mock data files (`mockData.test.js` and `server/mockData.test.js` check this).
- Do not produce horizontal scrolling even at smartphone width (360px). Do not change the `width` of `.card--sm/md/lg`; change how the screen CSS lays things out to fit. The current handling is as follows.
  - `EvolutionScene.css`: at 600px and below, the cards before and after evolution are stacked vertically (`.evolution-scene__cards` is `flex-direction: column`, and the arrow is rotated 90 degrees).
  - `TownScene.css`: at 640px and below, the party list (`.town-scene__party-list`) becomes 1 column. `.card--sm` (170px) does not fit in 3 columns.
  - After changing the layout, check that there is no horizontal scrolling at 360px, 768px, and 1280px.
- After a change, run `npm test`.
- When adding a new API, add it under `server/routes/`, and align the fallback and the call on the `apiClient.js` side as well.
