# Implementation Plan: English Localization

## Overview

The implementation language is JavaScript (`.js` / `.jsx`), the same as the existing code. The order is as follows.

1. Introduce the test infrastructure (vitest / fast-check).
2. Convert to identifiers (`displayNames.js`, `determineElement`, `STAGES`, `CHOICE_EFFECTS`, and `VERSION` of `saveData`).
3. Replace the text in scenes and components.
4. Translate the server side (prompts, sanitizing, mocks, routes) into English.
5. Do the leftover-Japanese detection test, the steering update, and an end-to-end check in mock mode.

The game rules and formulas are not changed. Comments in the code are left in Japanese. (This was the policy at the time. The comments in the code were translated to English later.)

The tests for Properties 1 to 7 are required by requirement 14.4, so they are not marked with `*` (optional).

## Tasks

- [x] 1. Introduce the test infrastructure
  - [x] 1.1 Introduce vitest and fast-check
    - Add `vitest`, `fast-check`, and `jsdom` to `devDependencies` in the root `package.json` (also update `package-lock.json` with `npm install`).
    - Add `"test": "vitest run"` to `scripts`. The existing `dev` / `build` / `preview` / `server` are not changed.
    - Create `vitest.config.js` at the root. The default `environment` is `'node'`. A test that needs `localStorage` switches with `// @vitest-environment jsdom` at the top of the file. Do not add a `test` section to `vite.config.js`.
    - _Requirements: 14.1, 14.2, 14.3, 14.9_

- [x] 2. Create the display name table
  - [x] 2.1 Create `src/systems/displayNames.js`
    - Define `ELEMENT_NAMES`, `ELEMENT_ICONS`, `ELEMENT_COLORS`, `STAGE_NAMES` (Hatchling / Juvenile / Adult / Perfect / Ultimate), `TRAIT_NAMES` (7 kinds including `lone`), `RARITY_NAMES`, and `SKILL_DEFAULTS` with identifier keys.
    - Implement `getDisplayName(category, id)`. For an unknown id, `null`, `undefined`, or an invalid category, it does not throw an exception and returns the id converted to a string.
    - Make the structure such that a second language can be added as a parallel table.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 5.8, 7.4_

  - [x] 2.2 Write the test for Property 4 in `src/systems/displayNames.test.js`
    - **Property 4: A display name lookup always returns a non-empty English string**
    - With fast-check, generate defined identifiers and arbitrary strings, and check that the result is non-empty and contains no Japanese characters (U+3040–U+30FF, U+4E00–U+9FFF, U+3000–U+303F). Also check that the identifier itself is returned for an unknown identifier. `numRuns` is 100 or more.
    - Also write unit tests with concrete examples of known IDs and unknown IDs for each category.
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 12.6, 14.6**

- [x] 3. Convert the lifeform logic to identifiers
  - [x] 3.1 Convert `src/systems/lifeformLogic.js` to identifiers
    - Make the `trait` of `CHOICE_EFFECTS` a Trait_Id (`brave` / `wise` / `swift` / `bond` / `cautious` / `wild`).
    - Make the return value of `determineElement` an Element_Id (`fire` / `water` / `wind` / `earth` / `light` / `dark`). The decision order and thresholds are not changed.
    - Make the sentences that `buildAdventureSummary` assembles English.
    - Export the constants `ELEMENT_IDS` and `TRAIT_IDS` (used by the tests).
    - _Requirements: 4.1, 4.3, 4.5, 4.6, 4.7_

  - [x] 3.2 Write the tests for Property 1 and Property 2 in `src/systems/lifeformLogic.test.js`
    - **Property 1: determineElement always returns a valid Element_Id** (each stat 10 to 100).
    - **Property 2: The decision order of determineElement is equivalent to before the change**. Put a reference implementation that maps the decision rules before the change 1:1 onto English identifiers inside the test file and compare against it.
    - Also write unit tests for the boundary values (power and speed ≥70, wisdom and bond ≥70, total <200, each stat being the maximum).
    - **Validates: Requirements 4.1, 4.5, 4.6, 14.5**

  - [x] 3.3 Write the test for Property 3 in `src/systems/lifeformLogic.test.js`
    - **Property 3: applyChoice adds a Trait_Id only from the set of the game's Trait_Ids**
    - Check that at most 1 trait is added, that it is an element of `TRAIT_IDS`, and that the total does not exceed 5 and has no duplicates.
    - Also write a unit test that applies each choiceType once, and a check that it does not increase when 5 are reached.
    - **Validates: Requirements 4.3**

- [x] 4. Convert the card generation to identifiers
  - [x] 4.1 Convert `src/systems/cardGenerator.js` to identifiers
    - Make `STAGES` `{ id, mul }` (`hatchling` / `juvenile` / `adult` / `perfect` / `ultimate`). The multipliers are not changed.
    - Make `refreshCard` not hold a display name, or resolve it with `getDisplayName('stage', id)`. Following design.md, prefer the form in which the caller resolves it.
    - Make `SKILL_MAP` only a correspondence table of effects, and have the names and descriptions refer to `SKILL_DEFAULTS`. Keep the existing rule that an AI-generated skill text is used only while the effect is the same.
    - Make the default value of `traitPrefix` `'lone'`. Make the initial value of `flavorText` in `createPartnerCard` English.
    - The stat formulas, the stage multipliers, and the rarity multipliers are not changed.
    - _Requirements: 4.2, 4.3, 4.6, 4.7, 5.5, 5.6, 8.8_

- [x] 5. Fix the places that refer to the identifier conversion
  - [x] 5.1 Find and fix the places that compare or refer by a Japanese value
    - With `rg`, search `src/systems/gameState.js`, `cardService.js`, `apiClient.js`, and others for comparisons, branches, and logs on Japanese strings, and change them to comparisons by identifiers (references to `stageName`, defaults such as the Japanese hatchling stage name, element comparisons, and so on).
    - The behavior of the reducer and the constants (`TOTAL_SCENES`, `BATTLE_AT_SCENE`, `pickCpuCard`) in `gameState.js` is not changed.
    - If there is any user-facing text (a fallback message and the like), make it English.
    - _Requirements: 4.7, 9.3, 1.3_

- [x] 6. Update the save data
  - [x] 6.1 Raise `VERSION` in `src/systems/saveData.js` to 3 and discard old data
    - Delete `migrateV1`. `loadGame` returns `null` without an exception when `data.version !== VERSION` or when parsing fails.
    - Keep the existing handling that drops image URLs and retries when the storage capacity is exceeded.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 6.2 Write the tests for Property 5 and Property 6 in `src/systems/saveData.test.js` (with `// @vitest-environment jsdom` at the top)
    - **Property 5: A Save_Data round trip preserves the game state**. Generate party (1 to 3 entries), `activeIndex`, `chaptersCleared`, `wins`, and `score`, and check that they are equal after `saveGame` → `loadGame`. Run `localStorage.clear()` before each run.
    - **Property 6: Loading broken Save_Data or an old version always gives null**. Generate non-JSON strings and JSON with a different version. Also write concrete examples of `version: 1` and `version: 2`.
    - **Validates: Requirements 6.2, 6.3, 6.7, 14.3, 14.7**

- [x] 7. Translate the battle log and the mock data into English
  - [x] 7.1 Make the log of `src/systems/battleEngine.js` English
    - Make the logs for the first move, the normal attack, the skill use, the defeat, and no skill uses left English with the templates in design.md.
    - The numeric logic such as the damage calculation, `tickBuffs`, and the win/loss decision is not changed. The known buff defects are not fixed either.
    - _Requirements: 3.1, 3.2, 3.3, 4.6_

  - [x] 7.2 Translate `src/systems/mockData.js` into English and convert it to identifiers
    - Make the lifeform names and appearances, the scene titles, bodies, and 3 choices, the CPU cards, and the skill text English.
    - The CPU card names are "Ironwall Golem", "Windblade Sylph", and "Freya, the Flame Empress". Make `element` `earth` / `wind` / `fire`.
    - The `type` of the scene choices is not changed.
    - _Requirements: 7.1, 7.3, 7.5, 7.6_

- [x] 8. Checkpoint - Check the identifier conversion
  - Run `npm test` and confirm that all tests pass. If they do not pass or there is any doubt, ask the user.

- [x] 9. Component text and identifier handling
  - [x] 9.1 Translate `CardViewer.jsx` and `LifeformPanel.jsx` into English
    - Replace the duplicated `ELEMENT_ICONS` / `ELEMENT_COLORS` with an import from `displayNames.js`.
    - Get the display of elements, stages, traits, rarities, and skills from `getDisplayName` / `SKILL_DEFAULTS`.
    - The value of `data-element` becomes an identifier, so change the selectors such as `[data-element=<Japanese element name>]` in `LifeformPanel.css` and `CardViewer.css` to identifiers.
    - Make all labels, buttons, and tooltips English.
    - _Requirements: 1.2, 1.7, 4.7, 5.6_

  - [x] 9.2 Translate `StoryText.jsx` and `ChoiceButtons.jsx` into English
    - Make the text of labels, loading, and tooltips English.
    - _Requirements: 1.2, 1.3_

- [x] 10. Scene text and identifier handling
  - [x] 10.1 Translate `TitleScene.jsx`, `EncounterScene.jsx`, and `AdventureScene.jsx` into English
    - Make the game title, buttons, loading, and error display English.
    - Resolve the stage name of the "Continue" label with `getDisplayName`.
    - _Requirements: 1.1, 1.3, 1.4, 1.6, 1.7, 12.4_

  - [x] 10.2 Translate `PartySelectScene.jsx`, `BattleScene.jsx`, and `ResultScene.jsx` into English
    - Make the action buttons, the remaining skill uses, the turn display, the HP label, the result, the score addition, and the continue button English.
    - _Requirements: 1.1, 1.5, 3.4, 3.5_

  - [x] 10.3 Translate `EvolutionScene.jsx` and `TownScene.jsx` into English
    - Make the `name` of `DESTINATIONS` English (Misty Forest / Scorching Desert / Frozen Pass). The `id` is not changed.
    - Make the encounter with companions, the party management, the release confirmation dialog, and the score display English.
    - Resolve the stage names before and after evolution with `getDisplayName`.
    - _Requirements: 1.1, 1.4, 1.5, 12.3_

  - [x] 10.4 Translate `MaintenanceScene.jsx`, `LoginScene.jsx`, and `App.jsx` into English
    - MaintenanceScene shows only "The game is temporarily unavailable. Please try again later." It does not show business hours or the time zone.
    - Make the labels, placeholder, button, and the password mismatch error of LoginScene English.
    - If there is any Japanese text in `App.jsx`, make it English.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 1.3_

- [x] 11. Layout and page metadata
  - [x] 11.1 Adjust the CSS to withstand long English text
    - `CardViewer.css`: put `overflow-wrap` on `.card__name` and a line limit on `.card__skill-desc`. The frame size is not changed.
    - `ChoiceButtons.css`: if there is a fixed `height`, make it `min-height`.
    - `BattleScene.css`: widen the `min-width` of the action buttons.
    - `index.css`: add a Latin font to the front of `--font-base`, and check `--font-title`.
    - Check in the CSS that horizontal scrolling does not appear at 360px width.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

  - [x] 11.2 Make `index.html` English
    - Make it `<html lang="en">`. Keep the English title in `<title>`. If there is a `meta description`, make it English.
    - _Requirements: 10.1, 10.2, 10.3_

- [x] 12. Translate the server side into English
  - [x] 12.1 Create `server/validators.js`
    - Implement `ELEMENT_IDS`, `TRAIT_IDS`, `CHOICE_TYPES`, and `sanitizeChoiceType`, `sanitizeElement`, and `sanitizeTrait`, which correct to a default value when the input is outside the allow list.
    - Relative imports use the `.js` extension.
    - _Requirements: 8.5, 8.6_

  - [x] 12.2 Write the test for Property 7 in `server/validators.test.js`
    - **Property 7: Sanitizing a scene's choice type always returns a value in the allow list**
    - Check that one of `CHOICE_TYPES` is returned for any string, an empty string, and `undefined`. Express is not started.
    - **Validates: Requirements 8.6, 14.9**

  - [x] 12.3 Translate `server/prompts.js` into English
    - Make the prompts for lifeforms, scenes, and cards English instructions, and make the AI output English. The JSON output structure is not changed.
    - In the card prompt, state the candidates for `element` explicitly as `fire/water/wind/earth/light/dark`. Also state the allow list explicitly when traits are to be returned.
    - Make `statLabel` Power / Speed / Wisdom / Bond. The image prompts are not changed.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.9_

  - [x] 12.4 Translate `server/mockData.js` into English and convert it to identifiers
    - Synchronize the content with `src/systems/mockData.js`. Make values such as `element` identifiers.
    - _Requirements: 7.2, 7.5, 9.2_

  - [x] 12.5 Put sanitizing and English error messages into `server/routes/` and `server/index.js`
    - In `/scene` of `routes/story.js`, correct each `choices[].type` with `sanitizeChoiceType`.
    - In `/generate` of `routes/card.js`, correct `element` with `sanitizeElement`.
    - Keep `_fallback: true` (HTTP 200) for Bedrock failures and JSON parse failures.
    - Make the error messages for invalid requests English.
    - If there is any Japanese string in `index.js` or `routes/image.js`, make it English.
    - _Requirements: 8.6, 8.7, 9.1, 9.2_

- [x] 13. Leftover-Japanese detection test
  - [x] 13.1 Create `src/systems/noJapanese.test.js`
    - Recursively read the `.js` / `.jsx` files under `src/` and `server/`. Exclude `node_modules` and `dist`.
    - Check that the string literals and JSX text, excluding `//` and `/* */` comments (including `{/* */}` in JSX), contain no characters in the Japanese_Text range.
    - On a violation, report the file name and the matching line. The visible text of `index.html` is also included in the targets.
    - _Requirements: 12.5, 14.8, 12.1_

- [x] 14. Update the steering documents
  - [x] 14.1 Update `.kiro/steering/product.md`
    - Write the elements, stages, traits, skill names, and CPU card names with identifiers and English display names.
    - Make the `version` of the save 3, and delete the entry about `migrateV1`.
    - Describe the maintenance screen as the generic "temporarily unavailable" message, and remove the mention of showing business hours (keep the description of the infrastructure-side schedule).
    - _Requirements: 13.1, 13.3, 13.4_

  - [x] 14.2 Update `.kiro/steering/structure.md`
    - Change the rule in domain values to "both the display text and the internal identifiers are in English. Get display names from `src/systems/displayNames.js`".
    - Add `displayNames.js` to the list of `src/systems/`, and `validators.js` to the list of `server/`.
    - _Requirements: 13.2_

  - [x] 14.3 Update `.kiro/steering/tech.md`
    - Delete "there is no configuration for tests, linter, or formatter", and describe Vitest, fast-check, jsdom, and `npm test` (`vitest run`).
    - Add `npm test` to the command table, and write how the default `node` environment and the jsdom for `localStorage` are used.
    - _Requirements: 13.5, 14.3_

- [x] 15. Checkpoint - Check all tests and leftover Japanese
  - Run `npm test` and confirm that all tests, including Properties 1 to 7 and the `noJapanese` test, pass. If they do not pass or there is any doubt, ask the user.

- [x] 16. End-to-end check in mock mode (done manually by the user)
  - The dev server stays running, so the agent does not start it. The user runs `npm run dev` with `VITE_USE_MOCK=true` and checks.
  - Check items:
    - No Japanese is shown in the flow from the start to clearing a chapter. The flow is title → encounter → 4 adventure scenes (battle after the 2nd scene) → result → evolution → town.
    - No `undefined` or empty display names appear.
    - The encounter with companions in town, the release confirmation when the party is full, and the party select when there are 2 or more partners are in English.
    - The title with no saved data is in English.
    - Even if an old-version save (`version: 2`) remains, a new game starts.
    - At viewport widths of 360px, 768px, and 1280px, there is no horizontal scrolling and no cut-off button text.
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 11.1, 11.3_
  - Check results (done by the user in the browser. Played 3 chapters and went as far as the release confirmation with a full party of 3):
    - Japanese display is 0 cases on all screens. Attributes such as title, the tab name, and `lang="en"` are also English.
    - `undefined`, `null`, `NaN`, and empty display names are 0 cases.
    - The encounters in town, the release confirmation when the party is full, and the party select with 2 and 3 partners are all in English.
    - The title with no save is in English, and the only button is "✦ Start Adventure".
    - Even if an old save (`version: 2`) remains, Continue does not appear, and a new game starts from the first encounter.
    - At 768px and 1280px there is no horizontal scrolling and no cut-off button text on any screen.
    - At 360px there was overflow on the evolution screen and the town screen. It was handled in task 21.
    - The only console error is a 404 for `/favicon.ico`, which does not affect the behavior.

- [x] 17. Fix the misalignment of the logo on the login screen
  - [x] 17.1 Make the logo in LoginScene.css fit in the frame and be centered
    - "Cardventure" fits inside the frame at widths of 360px, 768px, and 1280px, and is centered with "Re:". No wrapping, truncation, or horizontal scrolling. The font size is the largest that fits in the frame. The change is to LoginScene.css only (the logo of TitleScene is not changed). `npm test` and `npm run build` must pass.
    - _Requirements: 11.1, 11.3, 11.5_

- [x] 18. Remove the star display of card rarity
  - [x] 18.1 Remove the rarity stars (★☆) from CardViewer
    - Remove the `.card__rarity-stars` element and the `RARITY_STARS` constant from `CardViewer.jsx`, and `.card__rarity-stars` from `CardViewer.css`. Keep the "R / SR / SSR" text and the description in the title attribute. The frame color, the multipliers, and the calculation are not changed. Arrange it so that the rarity text does not float in an unnatural position after the stars are removed, and so that the battle screen at 360px width does not break. `npm test` and `npm run build` must pass.
    - _Requirements: 1.2, 11.1_

- [x] 19. Make the logo "Re:Cardventure" one line
  - [x] 19.1 Make the logos of LoginScene and TitleScene one line
    - Make "Re:" a little smaller than "Cardventure", align the baseline, and show it on one line. The gradient, shadow, and color are not changed. Widen the width of `.login-scene__box` on the login screen to about `min(520px, 90vw)`, and do not wrap or truncate (`white-space: nowrap`). The `--zoom` animation on the title screen runs without breaking even on one line. The target is PC widths (768px and 1280px), and horizontal scrolling must not appear. The changes are only to `LoginScene.css`, `TitleScene.css`, and JSX if needed. `npm test` and `npm run build` must pass.
    - _Requirements: 11.1, 11.3, 11.5_

- [x] 20. Show the opponent of the battle on the road first on the party select screen
  - [x] 20.1 Draw the opponent CPU card first and show it on the party select screen
    - At the point of entering the party select screen with 2 or more partners, draw the opponent and hold it in the state. Show the opponent's card (CardViewer), name, element, and HP, ATK, DEF, and SPD in English on the party select screen. The battle after a partner is chosen is fought with a card of the same id and the same stats as the one shown. With 1 partner, it goes directly into battle as before. The battle rules, the damage calculation, and the scale formula of `pickCpuCard` are not changed. No horizontal scrolling or overflow appears at 768px and 1280px.
    - _Requirements: 1.1, 1.5, 11.1, 12.5_
  - [x] 20.2 Add a test that confirms "the opponent shown and the opponent actually fought are the same"
    - Using `gameReducer`, confirm that the opponent at the point of entering party select with `CHOOSE_OPTION` and the `state.battle.cpuCard` after `SELECT_BATTLE_MEMBER` have the same id and the same stats. Also confirm that with 1 partner it goes directly into battle. `npm test` and `npm run build` must pass.
    - _Requirements: 14.1, 14.4_

- [x] 21. Fix the overflow at smartphone width (360px)
  - It was left out of scope in this English localization. Check the requirements and the design when starting on it.
  - Evolution screen (EvolutionScene): the cards before and after evolution overflow to the left and right, and the page width becomes 381px. The name of the card before evolution wraps into fragments.
  - Town screen (TownScene): with 3 partners the cards overlap and overflow, and the page width becomes 378px. The leftmost card is cut off even with 1 partner.
  - _Requirements: 11.1, 11.3_

## Notes

- The tests for Properties 1 to 7 are required by requirement 14.4. Map one test to each Property, and make `numRuns` of fast-check 100 or more.
- Only `saveData.test.js`, which needs `localStorage`, uses jsdom. The others run in the default `node` environment.
- The screen checks for requirements 12.2 to 12.4 and 11.x cannot be verified by automated tests, so they are done in the last manual check task.
- Each task can be traced by the number of its requirement.
- At implementation time, leave the comments in the code in Japanese. (This was the policy at the time. The comments were translated to English afterwards.)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "6.1", "7.1", "12.1", "12.3", "12.4"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.1", "6.2", "12.2", "12.5"] },
    { "id": 3, "tasks": ["3.3", "5.1", "7.2"] },
    { "id": 4, "tasks": ["8"] },
    { "id": 5, "tasks": ["9.1", "9.2", "10.1", "10.2", "10.3", "10.4", "11.2"] },
    { "id": 6, "tasks": ["11.1"] },
    { "id": 7, "tasks": ["13.1", "14.1", "14.2", "14.3"] },
    { "id": 8, "tasks": ["15"] },
    { "id": 9, "tasks": ["16"] },
    { "id": 10, "tasks": ["17.1", "18.1", "19.1", "20.1"] },
    { "id": 11, "tasks": ["20.2"] },
    { "id": 12, "tasks": ["21"] }
  ]
}
```
