# Design Document

## Overview

The reducer draws the opponent at the moment it decides to show the party select screen, keeps it in a new state field `pendingCpuCard`, and uses that same object when the battle starts. The screen only reads the field. No new random draw happens in the UI, so what is shown and what is fought cannot differ.

> This design was written after the implementation (2026-11-26) from the code and the commits `363c708` and `630d7eb`.

## Architecture

```mermaid
stateDiagram-v2
    [*] --> ADVENTURE
    ADVENTURE --> PARTY_SELECT: "choice completes the scene before the battle, party has 2 or more members, draw pendingCpuCard"
    ADVENTURE --> BATTLE: "party has 1 member, draw inside startBattle"
    PARTY_SELECT --> BATTLE: "SELECT_BATTLE_MEMBER, startBattle uses pendingCpuCard, then sets it to null"
    BATTLE --> RESULT
    RESULT --> ADVENTURE
    ADVENTURE --> ADVENTURE: "START_CHAPTER sets pendingCpuCard to null"
```

## Components and Interfaces

### 1. `src/systems/gameState.js`

- `initialState.pendingCpuCard = null`. `LOAD_GAME` and `RESET_GAME` start from `initialState`, so the field is `null` after loading or resetting.
- `CHOOSE_OPTION`: when `nextIndex === BATTLE_AT_SCENE` and the battle of the chapter is not done, a party of two or more members gets `pendingCpuCard: pickCpuCard(state.chaptersCleared)` and `scene: 'PARTY_SELECT'`. A party of one calls `startBattle` directly.
- `startBattle(state)`: `const cpuCard = state.pendingCpuCard ?? pickCpuCard(state.chaptersCleared)`, then returns the state with `pendingCpuCard: null`.
- `SELECT_BATTLE_MEMBER`: unchanged except that it calls the new `startBattle`. An invalid index returns the state unchanged, so the opponent is kept.
- `START_CHAPTER`: sets `pendingCpuCard: null`.
- `pickCpuCard` is unchanged: it picks one of the three CPU templates and scales `hp`, `atk`, and `def` by `min(1.6, 0.88 + 0.12 × chaptersCleared)`.

### 2. `src/scenes/PartySelectScene.jsx` and `PartySelectScene.css`

- Reads `pendingCpuCard` from `state`.
- Renders the Opponent_Panel before the partner list: the label "Opponent", `CardViewer` with `size="sm"`, and the hint "Its element is {getDisplayName('element', pendingCpuCard.element)}. Choose your fighter."
- `CardViewer` already shows the name, element, and stats, so the panel adds no duplicate stat text.
- The panel is a vertical flex column with `max-width: 100%`, so it does not overflow at 768 px and 1280 px.

## Data Models

### `state.pendingCpuCard`

`null`, or the card object returned by `pickCpuCard` (for example `id: 'cpu-1'`, `name`, `element`, `rarity`, scaled `hp`, `atk`, `def`, unscaled `spd`, and `skill`). It is never written to the save data.

"Same card" means the same template (same `id`) and the same scaled values. The `id` is fixed per template, not per draw, so the equality of the stats and the object identity are what show that no second draw happened.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. Property 1 is checked with fast-check (100 runs). The others are example-based tests.*

### Property 1: The opponent shown is the opponent fought

*For any* chapters cleared from 0 to 20, party size from 2 to 3, and selected index within the party, the opponent in `battle.cpuCard` has the same `id`, name, element, HP, ATK, DEF, SPD, and skill as the `pendingCpuCard` that was set when the party select screen was entered, and `pendingCpuCard` is `null` after the battle starts.

**Validates: Requirements 3.1, 3.2, 3.3, 7.3**

### Property 2: Actions that do not select a partner keep the opponent

While the scene is `PARTY_SELECT`, `SET_LOADING`, `SET_ERROR`, an unknown action, and a selection with an index outside the party leave `pendingCpuCard` unchanged, and the later battle still uses it.

**Validates: Requirements 3.5**

### Property 3: One member goes straight to battle

For a party of one member, `CHOOSE_OPTION` at the battle point gives `scene === 'BATTLE'`, a `battle.cpuCard`, and `pendingCpuCard === null`.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 4: A new chapter draws a new opponent

`START_CHAPTER` sets `pendingCpuCard` to `null`, and the next party select draws again.

**Validates: Requirements 3.4, 1.3**

## Error Handling

| Situation | Behavior |
|---|---|
| `PartySelectScene` is shown with `pendingCpuCard === null` | The Opponent_Panel is not rendered. `SELECT_BATTLE_MEMBER` still works, because `startBattle` draws an opponent in that case. |
| Selection with an invalid index | The reducer returns the state unchanged. |
| Save is loaded | `pendingCpuCard` starts as `null`. |

## Testing Strategy

- `src/systems/gameState.test.js` has 6 tests for this feature: the same opponent for each selectable partner, clearing after the selection, state-neutral actions, the one-member path, the reset at `START_CHAPTER`, and the property test.
- The tag in the code for the property test is `Property 8`, from the numbering of the `english-localization` spec. In this spec it is Property 1.
- Layout at 768 px and 1280 px was checked manually in the browser on 2026-11-24, together with the rest of the English localization. 360 px is not covered (see task 21 of `english-localization`).

## Design Decisions

| Decision | Reason | Alternative |
|---|---|---|
| Draw in the reducer and store the card in state | The scene and `startBattle` must share one object | Draw in the scene with local state, which could not be handed to the reducer safely |
| Reuse `startBattle` with `pendingCpuCard ?? pickCpuCard(...)` | Keeps the one-member path unchanged | A second battle-start function |
| Do not save `pendingCpuCard` | A save is only written at the town and at chapter departure, never on the party select screen | Save the field, which would need a `VERSION` change |
| Show the element as text in the hint | Prepares for element advantages without implementing them | Add the advantage calculation now (out of scope) |
