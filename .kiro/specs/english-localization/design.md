# Design Document

## Overview

This feature switches everything shown to players in Re:Cardventure from Japanese to English. The targets are `src/` (the React frontend), `server/` (the Express API), `index.html`, and the documents under `.kiro/steering/`.

The central design decision is **separating internal identifiers (Element_Id / Stage_Id / Trait_Id) from display strings**. The current code uses Japanese strings such as the Japanese words for fire (`'En'`) and hatchling stage (`'Younenki'`) as the same value for logic decisions, comparisons, Save_Data, and UI display (`determineElement` in `src/systems/lifeformLogic.js`, `STAGES` in `src/systems/cardGenerator.js`, `ELEMENT_ICONS` in `src/components/LifeformPanel.jsx`, and so on). In this design, the logic layer handles only English identifiers, and the strings needed on screen come from a single new table, `displayNames.js`. As a result, if Japanese display is added again in the future, it is enough to add entries to the table, and the logic and the data structures are not touched.

The game rules and formulas (the stat formulas, the stage/rarity multipliers, the battle damage calculation, and the decision order of `determineElement`) are not changed at all. The only things that change are the "value" each identifier takes (Japanese → English) and where the strings shown on screen are generated.

> This feature is a design that involves code changes, but this task ends with the creation of design.md, and the implementation (code changes) is not done.

## Architecture

```mermaid
flowchart TB
    subgraph Logic["Logic layer (English identifiers only)"]
        LL[lifeformLogic.js<br/>determineElement → Element_Id<br/>CHOICE_EFFECTS → Trait_Id]
        CG[cardGenerator.js<br/>STAGES → Stage_Id<br/>SKILL_MAP effect]
        BE[battleEngine.js<br/>English log templates]
        SD[saveData.js<br/>VERSION up / discard old data]
    end

    subgraph Names["Display name table (new)"]
        DN[displayNames.js<br/>ELEMENT_NAMES<br/>STAGE_NAMES<br/>TRAIT_NAMES<br/>RARITY_NAMES<br/>SKILL_DEFAULTS<br/>getDisplayName(category, id)]
    end

    subgraph UI["Screen layer"]
        Scenes[scenes/*.jsx]
        Components[components/*.jsx]
    end

    subgraph Server["server/"]
        Prompts[prompts.js English + identifier specification]
        Routes[routes/*.js add sanitizing]
        MockS[server/mockData.js English]
    end

    LL --> Names
    CG --> Names
    Names --> UI
    Logic --> UI
    Server --> UI
```

- `displayNames.js` is a pure data module placed in `src/systems/`. The logic side (`lifeformLogic.js`, `cardGenerator.js`) does not depend on this file (it only returns identifiers). Only the UI side refers to this table. This follows the separation of responsibilities that `structure.md` already states ("the logic handles only identifiers").
- On the server side, `prompts.js` is translated to English, and the AI is made to return Element_Id / Trait_Id directly. A validity check on identifiers (allow-list validation) is added to `routes/story.js` / `routes/card.js`, which receive the AI output.

## Components and Interfaces

### 1. `src/systems/displayNames.js` (new)

```js
export const ELEMENT_NAMES = { fire: 'Fire', water: 'Water', wind: 'Wind', earth: 'Earth', light: 'Light', dark: 'Dark' }
export const ELEMENT_ICONS = { fire: '🔥', water: '💧', wind: '🌀', earth: '🪨', light: '✨', dark: '🌑' }
export const ELEMENT_COLORS = { fire: '#ff6b35', water: '#4a9eff', wind: '#7ae582', earth: '#c9a84c', light: '#ffd84a', dark: '#9c27b0' }

export const STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate'] // Accessed with the same order and index as STAGES

export const TRAIT_NAMES = { brave: 'Brave', wise: 'Sage', swift: 'Swift', bond: 'Bonded', cautious: 'Cautious', wild: 'Wild', lone: 'Lone' }

export const RARITY_NAMES = {
  R:   { label: 'R',   description: 'Common' },
  SR:  { label: 'SR',  description: 'Rare' },
  SSR: { label: 'SSR', description: 'Super Rare' },
}

export const SKILL_DEFAULTS = {
  power_strike:   { name: 'Blazing Strike',  description: 'A fierce blow that pierces half the target\u2019s defense.' },
  speed_boost:    { name: 'Gale Step',       description: 'Greatly boosts speed for 2 turns.' },
  wisdom_barrier: { name: 'Sage\u2019s Ward', description: 'Halves damage taken for 1 turn.' },
  bond_surge:     { name: 'Bond Surge',      description: 'Raises all stats for 1 turn.' },
}

/** category: 'element' | 'stage' | 'trait' | 'rarityLabel' | 'rarityDescription'
 *  If the id is undefined, return the id itself (never an empty string) */
export function getDisplayName(category, id) { /* ... */ }
```

- `STAGE_NAMES` is an array so that it corresponds to the index of `STAGES[stage].name` (`STAGES` in `cardGenerator.js` becomes an array of `{ id, mul }`, where `id` is a Stage_Id such as `'hatchling'`).
- `TRAIT_NAMES` includes the 6 kinds in `CHOICE_EFFECTS`, plus `lone` (currently the Japanese word for "aloof") for the default value of `traitPrefix` in `cardGenerator.js`.
- To satisfy requirement 5.7, `getDisplayName` returns the identifier itself for an unknown identifier (it never returns an empty string or `undefined`).
- To add a second language (Japanese), the design needs only a parallel table such as `ELEMENT_NAMES_JA` and an extension of `getDisplayName(category, id, locale)` (requirement 5.8).

### 2. `src/systems/lifeformLogic.js` (identifier conversion)

- Change the `trait` field of `CHOICE_EFFECTS` from a Japanese string to a Trait_Id (the Japanese word for "brave" → `'brave'` and so on; since naming it the same as the key is enough, it is effectively `trait: the equivalent of choiceKey`).
- Change the return value of `determineElement` from the Japanese strings for fire / water / wind / earth / light / dark to `'fire'/'water'/'wind'/'earth'/'light'/'dark'`. **The decision order, thresholds, and logic structure are not changed.**
- `buildAdventureSummary` is a function that builds a Japanese summary for the Bedrock prompt. Because the prompt itself is translated to English, this function is also changed to assemble English sentences (a form like `Scene {n}: chose "{text}"`).

### 3. `src/systems/cardGenerator.js` (identifier conversion)

- Add an `id` (Stage_Id) to each element of `STAGES`, or change `name` to a Stage_Id. Because display names come from `displayNames.js`, `STAGES` itself holds only the `id` for logic and `mul` (for example `{ id: 'hatchling', mul: 1.0 }`).
- For `stageName`, which `refreshCard` returns: if it is kept for UI compatibility, make it the result of calling `getDisplayName('stage', stageInfo.id)`, or abolish the `stageName` field itself and have the UI side call `getDisplayName`. **From the viewpoint of separating responsibilities, the latter (resolving on the UI side) is preferable**, but there are many places that use the return value of `refreshCard` (`CardViewer.jsx`, `TitleScene.jsx`), so to keep the migration cost down, unify on returning only `card.stage` (a numeric index or a Stage_Id) and having the caller obtain the display name.
- Move the `name` / `description` of `SKILL_MAP` to `SKILL_DEFAULTS` in `displayNames.js`, and let `SKILL_MAP` itself hold only the correspondence table of `effect` (`power: 'power_strike'` and so on).
- Change the default value of `traitPrefix`, the Japanese word for "aloof", to the Trait_Id `'lone'`.
- Change the initial value of `flavorText` in `createPartnerCard` (a Japanese sentence meaning "${lifeform.name}'s adventure has just begun.") to an English sentence.

### 4. `src/systems/battleEngine.js` (English log)

- The logic (`calcDamage`, `tickBuffs`, `applySkillBuff`, win/loss decision) is not changed.
- Only the string templates pushed into the `log` array are translated to English. For example:
  - `` `${cpuCard.name} moves first!` `` / `'You move first!'`
  - `` `${playerCard.name} attacks! ${cpuCard.name} takes ${dmg} damage!` ``
  - `` `${playerCard.name} uses ${playerCard.skill.name}! ${cpuCard.name} takes ${dmg} damage!` ``
  - `` `${cpuCard.name} is defeated!` `` / `` `${playerCard.name} is defeated...` ``
  - When there are no skill uses left: `'No skill uses left!'`
- The condition for `isPlayerTurn` in `initBattle` and the numeric calculations such as `mitigation` are not touched.

### 5. `src/systems/saveData.js` (VERSION update, discard old data)

- Raise `VERSION` from `2` to `3` (requirement 6.1).
- Delete `migrateV1` (requirement 6.5).
- `loadGame` always returns `null` when `data.version !== VERSION` (the special branch for v1 is also deleted). As a result, old v1/v2 data is treated the same as "data that cannot be parsed", and `App.jsx` starts a new game (the title screen) as before (requirements 6.2, 6.3).
- The old record is not explicitly deleted (requirement 6.4 may be satisfied either by "deleting" or by "being overwritten at the next save"). `saveGame` writes to the same key with `VERSION` every time, so the old record is overwritten naturally at the next save. This is the minimum implementation that needs no additional code, and an explicit deletion with `clearSave` is not done.
- The `lifeform.element` / `card.stage` / `lifeform.traits` of `party` that `toSaveData` writes automatically become English identifiers after the identifier conversion (a result of the changes in `lifeformLogic.js` / `cardGenerator.js`, and no logic change to `saveData.js` itself is needed).

### 6. UI components and scenes

Replace the Japanese string literals in all 14 files (8 `src/scenes/*.jsx` + 4 `src/components/*.jsx` + `App.jsx`) with English. The corresponding changes on the logic side:

- `CardViewer.jsx` / `LifeformPanel.jsx`: change the keys of `ELEMENT_ICONS` / `ELEMENT_COLORS` from Japanese to the English keys of `displayNames.js` (import the actual tables from `displayNames.js` to share them, which removes the duplicate definition in 2 places). The `data-element` attribute value also becomes an English identifier, so the corresponding CSS selectors (such as `[data-element='<Japanese fire>']` in `LifeformPanel.css`) are also changed to identifiers.
- `DESTINATIONS` in `TownScene.jsx`: make `name` English (`'Misty Forest'`, `'Scorching Desert'`, `'Frozen Pass'`, and so on). The `id` field (`forest`/`desert`/`peak`) is already English, so no change is needed. The fact that the value passed to `dispatch` is `d.name` (the display name) does not affect the behavior after the English conversion (the destination name for display is still passed to story generation).
- The label generation of "Continue" in `TitleScene.jsx` (`${a.card.stageName ?? '<Japanese hatchling stage>'}` and so on) is changed to a call to `getDisplayName('stage', ...)` when `stageName` no longer exists.
- `MaintenanceScene.jsx`: change the text to the fixed text `"The game is temporarily unavailable. Please try again later."`. Remove the display of business hours and time zone (requirement 2.2).

### 7. `server/prompts.js` (English, identifier output instructions)

- `buildLifeformPrompt`: translate the Japanese instruction text into English. The structure of the output JSON (`name`, `appearance`) is not changed. The instruction about the character type of the name (currently "katakana") is changed to an instruction that asks for an English name.
- `buildScenePrompt`: change to English instruction text. State explicitly the values allowed for the `type` field (`brave | wise | swift | bond | cautious | wild`, already English).
- `buildCardPrompt`: change to English instruction text. State the `element` instruction explicitly with the list of Element_Id (`fire/water/wind/earth/light/dark`) (requirement 8.5). Change the mapping of `statLabel` (the Japanese labels for power / speed / wisdom / bond) to English labels (Power/Speed/Wisdom/Bond).
- `buildIllustrationPrompt` / `buildCardImagePrompt`: already English, so no change (requirement 8.9).

### 8. Identifier sanitizing on the server side (requirements 8.6, 8.7)

The AI response is parsed as a JSON structure with `extractJson` + `JSON.parse`, but the contents of the values are not currently validated. In this design, a lightweight sanitizing step before returning is added to the `/scene` handler in `server/routes/story.js` and the `/generate` handler in `server/routes/card.js`:

- `server/validators.js` (new, under `server/`): provides the arrays `ELEMENT_IDS = ['fire','water','wind','earth','light','dark']`, `TRAIT_IDS`, and `CHOICE_TYPES`, and functions such as `sanitizeChoiceType(value)` that "fall back to a default value if the value is not in the allow list".
- In the `/api/story/scene` response, if a `choices[].type` is not in `CHOICE_TYPES`, replace it with a default such as `'brave'` (requirement 8.6).
- The existing return of mock data with `_fallback: true` through `try/catch` (when `JSON.parse` fails) is used as is (requirement 8.7 is already satisfied by the existing mechanism, and no change is needed).

### 9. English conversion of Mock_Data

- Because `src/systems/mockData.js` and `server/mockData.js` are operated so that they keep "the same content" as described in `structure.md`, both files are rewritten in sync after the English conversion.
- Translate the names and appearance text of `MOCK_LIFEFORMS`, the titles, bodies, and choice text of `MOCK_SCENES`, and the names, flavor text, and skill text of `MOCK_CPU_CARDS` into English.
- Change the value of the `element` field of `MOCK_CPU_CARDS` from Japanese (the Japanese words for earth, wind, and fire) to identifiers (`'earth'`, `'wind'`, `'fire'`).
- English names of the CPU cards (final, requirement 7.3): the Japanese "Tekiheki no Golem" (Golem of the Iron Wall) → **Ironwall Golem**, "Fuujin no Sylph" (Sylph of the Wind Blade) → **Windblade Sylph**, "Entei Freya" (Flame Emperor Freya) → **Freya, the Flame Empress**.
- The `type` field of the choices in `MOCK_SCENES` (`brave`/`wise` and so on) is already English, so no change is needed.

### 10. `index.html`

- `<html lang="ja">` → `<html lang="en">`.
- Translate the content of `<meta name="description">` into English (for example: `"Your adventure forges a card that exists nowhere else in the world."`).
- `<title>` is already English now (`Re:Cardventure - Your Adventure, Your Card -`), so no change is needed.

### 11. Layout measures (requirement 11)

Places where strings tend to become longer in English, and the response policy:

| Target file | Risk | Response |
|---|---|---|
| `CardViewer.css` (`.card__name`, `.card__skill-name`, `.card__skill-desc`) | Card names, skill names, and descriptions become longer than in Japanese | Add `overflow-wrap: break-word` to `.card__name`, and consider a line limit (`-webkit-line-clamp`) for `.card__skill-desc` in addition to the existing wrapping. Do not change the card frame size (the `width` of `.card--sm/md/lg`) |
| `ChoiceButtons.css` (`.choice-btn__text`) | English choice text may not fit in 3 lines | Make the existing button height variable (change to `min-height`, and remove a fixed `height` if there is one) |
| `TownScene.css` (`.town-scene__member-name`) | Already has `text-overflow: ellipsis; white-space: nowrap` | No change needed. English names are also truncated by this existing rule |
| Description text with `max-width: 420px` in `EncounterScene.css` / `EvolutionScene.css` | English text tends to break lines in unnatural places compared with Japanese | Keep `word-break: normal` (the default) and do not use `overflow-wrap: anywhere` (to avoid splitting words unnaturally) |
| `BattleScene.css` (`.battle-scene__action-btn`, `min-width: 140px`) | "⚔️ Attack" and so on may be longer than in Japanese | Increase `min-width` to about `160px`, or check `white-space: nowrap` and adjust so that it fits within the width |
| `index.css` (`--font-base: 'Noto Sans JP'`) | A Japanese font may not be optimal in rendering quality for Latin characters | Add a Latin font such as `'Inter', 'Segoe UI', sans-serif` to the front of the font stack of `--font-base` (requirement 11.5). The `'Cinzel'` of `--font-title` is already for Latin characters and can be used as is |
| `@import` (Google Fonts) in `src/index.css` | Loading Noto Sans JP may become unnecessary | Japanese comments remain, so whether to delete the `@import` completely is decided after checking the font display on a real device (this design keeps it by default and treats it as a deletion candidate if needed) |

For every file, **the outer frame size (width/height) of the card or button is not changed**. When the text does not fit, it is absorbed by wrapping, truncation (ellipsis), or shrinking (requirements 11.1, 11.4).

### 12. Maintenance screen text (requirement 2.2)

Change the text of `MaintenanceScene.jsx` to the following fixed text:

```
The game is temporarily unavailable. Please try again later.
```

The business hours and time zone (JST/UTC) are not shown (requirement 2.2). The operating schedule itself in `infra/schedule.yaml` is not changed (out of the scope of this feature), but the screen shows no information about the operating hours at all.

## Data Models

### Element_Id

```
type ElementId = 'fire' | 'water' | 'wind' | 'earth' | 'light' | 'dark'
```
The value held by `lifeform.element` and `card.element`. `determineElement(lifeform): ElementId`.

### Stage_Id / Stage index

```
STAGES: { id: StageId, mul: number }[]  // index 0..4 is hatchling..ultimate
type StageId = 'hatchling' | 'juvenile' | 'adult' | 'perfect' | 'ultimate'
```
`card.stage` is kept as an array index (`0..4`) as it is now, and when resolving the display name it is `STAGES[card.stage].id` → `getDisplayName('stage', id)`. Only the index (a number) goes into Save_Data, so on this point there is no change to the Save_Data schema caused by the English conversion.

### Trait_Id

```
type TraitId = 'brave' | 'wise' | 'swift' | 'bond' | 'cautious' | 'wild' | 'lone'
```
`lifeform.traits: TraitId[]` (at most 5, no duplicates).

### Display_Name_Table (`displayNames.js`)

```
ELEMENT_NAMES:  Record<ElementId, string>
ELEMENT_ICONS:  Record<ElementId, string>   // Integrates the existing emoji map
ELEMENT_COLORS: Record<ElementId, string>   // Integrates the existing color map
STAGE_NAMES:    string[]                     // The index corresponds to the array index of Stage
TRAIT_NAMES:    Record<TraitId, string>
RARITY_NAMES:   Record<Rarity, { label: string, description: string }>
SKILL_DEFAULTS: Record<SkillEffect, { name: string, description: string }>
getDisplayName(category: string, id: string): string
```

### Save_Data (v3)

```
{
  version: 3,
  savedAt: string,
  party: { lifeform: Lifeform, card: Card }[],
  activeIndex: number,
  chaptersCleared: number,
  wins: number,
  score: number,
}
```
Only the value ranges of `Lifeform.element: ElementId`, `Lifeform.traits: TraitId[]`, and `Card.stage: number(0-4)` change, and the top-level field structure is the same as the current v2.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Most of this feature (the English conversion of UI text, mock data, prompts, and documents) is work that replaces individual string literals, and it cannot be expressed in the form "a property that holds for any input". Therefore the targets of property-based testing are limited to the following pure functions and identifier logic, whose behavior changes with the input.

### Property 1: determineElement always returns a valid Element_Id

*For any* combination of stats (`power, speed, wisdom, bond`, each an integer from 10 to 100), the return value of `determineElement` is one of `['fire','water','wind','earth','light','dark']`.

**Validates: Requirements 4.1, 4.5**

### Property 2: The decision order of determineElement is equivalent to before the change

*For any* combination of stats, the result of the logic before the change (a reference implementation that maps the decision rules of the Japanese-returning version as they are onto English identifiers) and the result of the changed `determineElement` point to the same category (fire/water/wind/earth/light/dark).

**Validates: Requirements 4.5, 4.6**

### Property 3: applyChoice adds a Trait_Id only from the set of the game's Trait_Ids

*For any* valid lifeform and any choiceType that exists in `CHOICE_EFFECTS`, the `traits` array returned by `applyChoice` consists only of the elements that were in `traits` before the call and at most one newly added Trait_Id (an element of `TRAIT_IDS`), and the number of elements does not exceed 5.

**Validates: Requirements 4.3**

### Property 4: A display name lookup always returns a non-empty English string

*For any* string `id` (any of the Element_Id / Stage_Id / Trait_Id / Rarity / Skill effect that the game defines, or an unknown string), `getDisplayName(category, id)` does not return an empty string, and the result contains no Japanese characters (the Unicode ranges of hiragana, katakana, CJK unified ideographs, and fullwidth punctuation).

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 12.6**

### Property 5: A Save_Data round trip preserves the game state

*For any* valid game state (`party` with 1 to 3 entries, each element having a valid `lifeform`/`card`), the result of saving with `saveGame` and loading with `loadGame` has the fields `party` / `activeIndex` / `chaptersCleared` / `wins` / `score` equal to those of the original state (round trip).

**Validates: Requirements 6.7**

### Property 6: Loading broken Save_Data or an old version always gives null

*For any* string stored in `localStorage` (an unparseable string, or well-formed JSON whose `version` differs from the current `VERSION`), `loadGame()` does not throw and returns `null`.

**Validates: Requirements 6.2, 6.3**

### Property 7: Sanitizing a scene's choice type always returns a value in the allow list

*For any* string (any `type` value the AI may return, including an empty string and values outside the allow list), `sanitizeChoiceType` returns one of `CHOICE_TYPES` (`brave/wise/swift/bond/cautious/wild`).

**Validates: Requirements 8.6**

#### Property Reflection

- Property 1 and Property 2 look alike at first glance, but they verify different concerns: Property 1 is "soundness of the value range" (whether the output fits in the new identifier set), and Property 2 is "whether the decision logic has changed" (regression prevention). Both are kept. Property 2 is a comparison with a reference implementation, while Property 1 verifies the output on its own; if Property 2 holds, Property 1 follows logically, but Property 1 is worth keeping independently as insurance in case the reference implementation of Property 2 has a bug.
- Property 4 can verify requirements 5.1 to 5.5 (each category has display names), requirement 5.7 (fallback for unknown keys), and 12.6 (no Japanese mixed in) together in one property, so they were merged (splitting into one property per category would be redundant).
- The property "no Japanese goes into Save_Data" is already guaranteed by Properties 1 to 4 ("the identifiers that the logic returns contain no Japanese"), so there is no need to verify it redundantly on the Save_Data side, and it is not included in the round-trip verification of Property 5.

## Error Handling

- `getDisplayName(category, id)`: when `id` is `null`/`undefined`/not in the table, it returns `id` converted to a string as is (`String(id ?? '')`). It falls back in the same way when the category name itself is invalid, and does not throw an exception (not stopping the UI rendering takes priority).
- `loadGame()`: keep the existing `try/catch`. In any of the cases of a `JSON.parse` exception, a mismatch of `data.version !== VERSION`, or an invalid shape of `party`, it returns `null`, and the caller (`TitleScene.jsx`) shows the new-game flow as "no save". Exceptions are not logged (as before).
- `server/routes/story.js`, `server/routes/card.js`: keep the existing return of mock data with `_fallback: true` through `try/catch`. The new sanitizing (allow-list validation of identifiers) is done after parsing succeeds, and when an invalid value is detected, it does not throw an exception but replaces it with a default and returns the response (requirement 8.6 is satisfied by "correcting to a valid identifier", not by "replacing with fallback data", because we want to make use of the AI's text itself).
- Changes to `index.html` / CSS are not subject to runtime errors.

## Testing Strategy

### Introducing the test infrastructure (final, requirement 14)

This feature newly introduces `vitest` and `fast-check`, and implements each of the Correctness Properties (Properties 1 to 7) as one property-based test. The option of relying only on manual checks is not adopted.

#### Dependencies and scripts

- Add `vitest` and `fast-check` to `devDependencies` in `package.json` (requirement 14.1). Place them in the same devDependencies as the existing `@vitejs/plugin-react` / `vite`.
- Add `"test": "vitest run"` to `scripts` in `package.json` (requirement 14.2). `vitest run` exits in one run without entering watch mode, so it suits execution from CI and the agent.
- The existing `dev` / `build` / `preview` / `server` scripts are not changed.

#### Configuration and test environment (jsdom adopted)

- Separate it from the existing Vite configuration (`vite.config.js`) and create a new `vitest.config.js` (mixing a `test` section into `vite.config.js` would add settings unrelated to the production build, so it is avoided).
- The default `environment` of `vitest.config.js` is `'node'`. Only the test that depends on `localStorage` (`saveData.test.js`) specifies `// @vitest-environment jsdom` at the top of the file to switch to the jsdom environment (Vitest's per-file environment override). The other pure-function tests (`lifeformLogic`, `displayNames`, `validators`) run in the default `node` environment and avoid the DOM initialization cost (requirement 14.3).
- **jsdom is adopted, and happy-dom is not.** Reason: jsdom is the standard DOM implementation that Vitest guides to first in its documentation, and it has a track record of compatibility in which the behavior of `localStorage` is close to real browser use. happy-dom has the advantage of starting fast, but the only test file in this feature that needs a DOM environment is `saveData.test.js`, so the difference in execution cost is not a problem, and the track record of compatibility is given priority.
- If the `jsdom` package itself is separately needed for `vitest` to resolve `environment: 'jsdom'`, also add `jsdom` to devDependencies.

#### Test file structure

| Test file | Target | Corresponding Correctness Property |
|---|---|---|
| `src/systems/lifeformLogic.test.js` | `determineElement`, `applyChoice` | Properties 1, 2, 3 |
| `src/systems/displayNames.test.js` | `getDisplayName` | Property 4 |
| `src/systems/saveData.test.js` (`// @vitest-environment jsdom`) | `saveGame`, `loadGame` | Properties 5, 6 |
| `server/validators.test.js` | `sanitizeChoiceType` | Property 7 |
| `src/systems/noJapanese.test.js` | Scan of the sources under `src/` and `server/` | Requirements 12.5, 14.8 (not a property, so implemented as a unit test; see below) |

Each property test specifies at least 100 runs in the form `fc.assert(fc.property(...), { numRuns: 100 })` (requirement 14 / Property Test Configuration), and a comment that refers to the property is placed right before the test body. The tag format is as follows:

```js
// Feature: english-localization, Property 1: For any stats combination (power, speed, wisdom, bond integers 10-100), determineElement returns one of fire/water/wind/earth/light/dark
it('determineElement always returns a valid ElementId', () => {
  fc.assert(
    fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
      const result = determineElement({ power, speed, wisdom, bond })
      return ELEMENT_IDS.includes(result)
    }),
    { numRuns: 100 },
  )
})
```

For Property 2 (equivalence of the decision order with before the change), a reference implementation of the decision rules before the change (the Japanese branches mapped 1:1 onto English identifiers) is prepared as a local function in the test file and compared with the result of `determineElement`. The reference implementation is not exported to the production code (test only).

For Property 5 (save/load round trip), `party` (1 to 3 entries), `activeIndex`, `chaptersCleared`, `wins`, and `score` are generated with `fc.record` / `fc.array` and so on of `fast-check`, and the result of `saveGame` → `loadGame` is compared with the original values. For `localStorage`, the one that the jsdom environment provides is used, and it is reset with `localStorage.clear()` before each test run.

For Property 6 (loading broken data or an old version), `fc.oneof` generates "a random non-JSON string" and "a well-formed JSON string whose `version` differs from the current `VERSION`", and after `localStorage.setItem`, it is checked that `loadGame()` does not throw and returns `null`.

#### Unit Tests (concrete examples and boundary values that complement the properties)

- `determineElement`: check the boundary values individually as concrete examples (power/speed ≥70, wisdom/bond ≥70, total <200, and the cases where each stat is the maximum).
- `applyChoice`: apply each `choiceType` once and check that the corresponding Trait_Id is added. Check that it does not increase when there are already 5 traits.
- `getDisplayName`: pass known IDs (at least one per category) and an unknown ID (for example `'unknown_id'`), and check that the English name is returned for a known one and the ID itself for an unknown one.
- `saveData.js`: after `migrateV1` is deleted, explicitly check that data with `version: 1` becomes `null` (it is included in the generalization of Property 6, but is kept as a concrete example showing the regression from the old specification).
- `sanitizeChoiceType`: pass a value in the allow list, a value outside it, an empty string, and `undefined`, and check with concrete examples that a value in the allow list is always returned (a complement to Property 7).

#### Making the leftover-Japanese check a test (requirements 12.5, 14.8)

In `src/systems/noJapanese.test.js`, place one test that recursively reads the `.js`/`.jsx` files under `src/` and `server/` and checks that the string literals and JSX text, excluding comment lines (`//` and `/* ... */`), contain no Japanese characters (the range defined for Japanese_Text). This is "an exhaustive static check over all the source files", and it is not a target of property tests that generate inputs and verify a property, so it is implemented as an example-based unit test (outside PBT).

#### Conditions for running `npm test` (requirement 14.9)

All tests depend only on pure functions or a mocked `localStorage`, and do not start the dev server, make HTTP calls to the `API_Server`, or call Amazon Bedrock. `server/validators.test.js` directly imports only the sanitizing functions of `server/validators.js` and tests them, and does not start the Express server.

### Leftover-Japanese check (scan with grep, requirements 12.1, 12.5)

After the implementation is complete, scan for lines that contain Japanese characters (hiragana, katakana, CJK unified ideographs, fullwidth punctuation) with the following command, and confirm that there are no matches other than comment lines:

```
# PowerShell example (using ripgrep)
rg "[\x{3040}-\x{30FF}\x{4E00}-\x{9FFF}\x{3000}-\x{303F}]" src server --glob "*.{js,jsx,html}"
```

Among the detected lines, those that start with `//` or `/* */` (or are entirely inside a comment) are allowed (the requirement states "comments stay in Japanese"). Every line that matches in a JSX text node or a string literal is a target for correction. CI integration is out of scope, but this command is included in the checklist as a review point of the implementation PR.

### Integration and manual checks (equivalent to E2E)

Vitest does not verify play flows equivalent to E2E that involve DOM operations or scene transitions, so requirements 12.2 to 12.4 (completing one chapter of play, no undefined labels, English encounter and release confirmation) are checked by manual play in the browser with `VITE_USE_MOCK=true`:
1. Go through one full loop of title → encounter → 4 adventure scenes (going through party select / battle / result at the 2nd scene) → evolution → town.
2. In town, choose "meet a new partner", create a full-party state, and check the text of the "release" confirmation dialog.
3. At each point of the screen transitions, check visually that no Japanese appears and that there are no labels that are `undefined` or empty strings.

### Layout check (requirement 11, manual)

With the browser's DevTools, switch the viewport width to the three levels of 360px, 768px, and 1280px, and check visually that cards, choice buttons, and panels do not cause horizontal scrolling and that the button text is not cut off.

## Steering updates (requirement 13, user instruction 1)

- `.kiro/steering/product.md`:
  - "Lifeform stats and choices" section: write the traits of `CHOICE_EFFECTS` as Trait_Ids (`brave/wise/swift/bond/cautious/wild/lone`) and add the English display names in parentheses.
  - Change the description of "elements" (the Japanese words for fire / water / wind / earth / light / dark) to the Element_Ids (`fire/water/wind/earth/light/dark`), and add that the display names are defined in `displayNames.js`.
  - Change the growth stage names in the "Cards" section (the Japanese hatchling → juvenile → adult → perfect → ultimate stages) to Stage_Ids and English display names (the adopted proposal; see below).
  - Change the skill names in the "Skills" section (the Japanese names such as Blazing Strike) to the English names in `SKILL_DEFAULTS`.
  - Change the names in the "CPU cards" section (the Japanese names such as Tekiheki no Golem) to the English names (Ironwall Golem and so on).
  - Update the `version: 2` entry in the "Save, authentication, and maintenance" section to the new `VERSION` (3), and delete the entry about `migrateV1`.
- `.kiro/steering/structure.md`:
  - Change the rule in "Domain values" (display text in Japanese, internal identifiers in English) to the entry "both the display text and the internal identifiers are in English. Display names come from the table in `src/systems/displayNames.js`".
  - Add `displayNames.js` (the display name table) to the file list of `src/systems/`.
- `.kiro/steering/tech.md` (requirement 13.5):
  - Delete the entry "there is no configuration for tests, linter, or formatter" in the frontend section.
  - State the test runner `vitest`, the property-based testing library `fast-check`, and the command `npm test` (`vitest run`) explicitly. Also add the test environment (default `node`, jsdom for tests that depend on `localStorage`).

## English names of the stages (final)

The English names of the current 5 stages (the Japanese hatchling → juvenile → adult → perfect → ultimate stages, romanized as Younenki → Seichouki → Seijukuki → Kanzentai → Kyuukyokutai) are fixed as follows (requirement 7.4).

| Japanese (current, romanized) | English (final) | Stage_Id |
|---|---|---|
| Younenki | Hatchling | `hatchling` |
| Seichouki | Juvenile | `juvenile` |
| Seijukuki | Adult | `adult` |
| Kanzentai | Perfect | `perfect` |
| Kyuukyokutai | Ultimate | `ultimate` |

It follows vocabulary that is familiar from creature-raising games in the English-speaking world for the growth stages of a living thing (Hatchling = a young one that has come out of the egg, Juvenile = immature, Adult = mature), while "Perfect"/"Ultimate" keep the nuance of "the perfect form" and "the ultimate form" (the final stage of strength). All five words are short adjectives/nouns of 1 to 2 words, and fit in the limited display area of the card UI (the `.card__stage` badge).

Rejected proposals: "Larva / Juvenile / Adult / Perfected / Ultimate" ("Larva", which is insect-like, is unnatural for the setting of an AI lifeform, and "Perfected" sounds stiff), "Newborn / Growing / Mature / Evolved / Ultimate" (it is less of a literal translation, but "Evolved" weakens the nuance of "having nothing beyond it, the extreme" that the Japanese "Kanzentai" has, and the difference from "Ultimate" becomes thin).

This design adopts `STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate']` (already stated in the Data Models section). The Stage_Ids themselves (`hatchling/juvenile/adult/perfect/ultimate`) are derived naturally from these display names.
