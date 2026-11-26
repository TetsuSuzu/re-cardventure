# Implementation Plan: Adventure Illustration and Partner Panel

## Overview

All tasks are complete. Everything except task 2.3 was merged by PR #10 (merge commit `ac9dc23`). Task 2.3, the prompt reorder, was added afterwards on the branch `fix/illustration-prompt-order`. Tasks are listed with the commits that implemented them.

## Tasks

- [x] 1. Illustration request service
  - [x] 1.1 Create `src/systems/illustrationService.js`
    - Add `buildIllustrationBody` and `fetchSceneIllustration` with an injectable `post` and an `isStale` callback. The function must never throw.
    - Commit `6a6ab81`.
    - _Requirements: 1.1, 1.2, 1.5, 2.2, 2.4_
  - [x] 1.2 Create `src/systems/illustrationService.test.js`
    - Seven tests: body fields, one request, stale response, fallback response, invalid images, failing request.
    - Commit `6a6ab81`.
    - _Requirements: 8.1, 8.2, 8.6_

- [x] 2. Server prompt
  - [x] 2.1 Change `buildIllustrationPrompt` in `server/prompts.js`
    - Take `narrative` instead of the chosen text, write the prompt in English, cut the narrative to 800 characters, and omit empty parts. `routes/image.js` needs no change.
    - Commit `6a6ab81`.
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.6, 4.7_
  - [x] 2.2 Create `server/prompts.test.js`
    - Five tests for the fields, the cut, missing fields, and content-filter words.
    - Commit `6a6ab81`.
    - _Requirements: 8.3_
  - [x] 2.3 Put the scene first in the prompt
    - Reorder to `scene "<title>"`, `scene description`, `featuring <hero>`, `<element> element magic`, `Fantasy storybook illustration`, and the fixed text. Add six tests for the start, the order, the exact prompt, empty parts, partial input, and the exact cut. Check that the new tests fail with the old order.
    - Implemented on the branch `fix/illustration-prompt-order` after PR #10, in `server/prompts.js` and `server/prompts.test.js`. Before this task, `master` built the prompt in the first order from `6a6ab81`: `Fantasy storybook illustration`, the title, `the hero is <appearance>`, the element, and then the scene description. Of the 11 tests in `server/prompts.test.js`, 4 fail against that first order (the start of the prompt, the order, the exact prompt, and partial input). The other 7 pass with both orders.
    - _Requirements: 4.3, 4.4, 4.7, 8.3_

- [x] 3. Adventure scene and log
  - [x] 3.1 Change `src/scenes/AdventureScene.jsx`
    - Request the illustration after the scene text arrives, discard stale responses, show "Generating illustration…" while pending, skip Mock_Mode and the fallback scene, and stop fetching after the choice.
    - Commit `6a6ab81`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.5, 7.2_
  - [x] 3.2 Change `src/systems/gameState.js` and its test
    - Store `illustrationUrl` from the `CHOOSE_OPTION` payload, remove `SET_ILLUSTRATION`, and add two tests.
    - Commit `6a6ab81`.
    - _Requirements: 3.1, 3.2, 8.4_

- [x] 4. Partner panel
  - [x] 4.1 Change `src/components/LifeformPanel.jsx` and `LifeformPanel.css`
    - Show `card.imageUrl` or the element icon, add the heading and the `PartyList`, and cut long names with an ellipsis.
    - Commit `6353d53`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5, 7.1_
  - [x] 4.2 Pass the panel props from `AdventureScene.jsx`
    - Pass `card`, `party`, `activeIndex`, and `heading="Next Battle Partner"`.
    - Commit `6353d53`.
    - _Requirements: 5.3, 6.1_
  - [x] 4.3 Create `src/components/LifeformPanel.test.js` and update `vitest.config.js`
    - Add `esbuild: { jsx: 'automatic' }` and nine render tests with `react-dom/server`.
    - Commit `6353d53`.
    - _Requirements: 8.5, 8.6_

- [x] 5. Checkpoint - tests and build
  - `npx vitest run` passed with 75 tests after `6a6ab81` and 84 after `6353d53` (both merged by PR #10), and with 90 tests in 10 files on `fix/illustration-prompt-order`. `npm run build` succeeded each time.

## Notes

- Not verified: the quality of the illustrations with a real image generation, the timing in production, and the layout in a real browser.
- Known cost: when a player chooses before the image arrives, the request is wasted.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.1", "3.2", "4.1"] },
    { "id": 2, "tasks": ["2.3", "4.2"] },
    { "id": 3, "tasks": ["4.3"] },
    { "id": 4, "tasks": ["5"] }
  ]
}
```
