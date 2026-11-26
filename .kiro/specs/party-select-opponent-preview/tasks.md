# Implementation Plan: Party Select Opponent Preview

## Overview

All tasks are complete. They are listed with the commits that implemented them. In the `english-localization` spec the same work is recorded as tasks 20.1 and 20.2.

## Tasks

- [x] 1. Reducer
  - [x] 1.1 Store and use the pending opponent in `src/systems/gameState.js`
    - Add `pendingCpuCard` to `initialState`. Draw it in `CHOOSE_OPTION` for a party of two or more. Use it in `startBattle` and clear it there. Clear it in `START_CHAPTER`. Keep `pickCpuCard` unchanged.
    - Commit `363c708`.
    - _Requirements: 1.1, 1.2, 1.3, 3.1, 3.3, 3.4, 4.1, 4.2, 4.3, 5.1, 5.2, 5.3, 5.4_

- [x] 2. Screen
  - [x] 2.1 Show the opponent in `src/scenes/PartySelectScene.jsx` and its CSS
    - Add the "Opponent" label, the small `CardViewer`, and the element hint. Use `getDisplayName('element', ...)`. Keep the layout inside the screen width.
    - Commit `363c708`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 6.1, 6.2_

- [x] 3. Tests
  - [x] 3.1 Add `src/systems/gameState.test.js`
    - Five example tests and one fast-check property test (100 runs). Build states with the real `initialState`, `createPartnerCard`, and `determineElement`.
    - Commit `630d7eb`.
    - _Requirements: 3.2, 3.5, 7.1, 7.2, 7.3_

- [x] 4. Checkpoint - tests and build
  - `npm test` and `npm run build` passed (50 tests at the time). The spec was merged by PR #8 (`49ccbd7`).

## Notes

- Not implemented on purpose: the element advantage calculation. The opponent's element is only shown.
- The manual layout check covered 768 px and 1280 px only.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["4"] }
  ]
}
```
