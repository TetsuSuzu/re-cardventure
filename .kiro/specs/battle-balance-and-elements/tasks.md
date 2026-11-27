# Implementation Plan: Battle Balance and Elements

## Overview

The implementation language is JavaScript (`.js` / `.jsx`), the same as the existing code. Each top-level task is one commit.

Rules for every task:

- Run `npm test` and `npm run build` before the commit, and make sure both pass.
- Commit with a message in English that ends with "Co-Authored-By: Kiro". Do not push.
- Comments and all text on the screen are in English (`noJapanese.test.js` must pass).
- Do not change the things the requirements keep (Requirement 6): the round-based flow, who acts first without a speed buff, the encounter message and Start Battle, the party select flow, and the save data.
- When an existing test expectation has to change, change only that expectation and write down which one and why. The final report lists them (Requirement 8.5).
- Task 9 (tuning) changes only the CPU `scale` and the rarity multipliers. If the targets cannot be reached with only these numbers, stop and report (Requirement 5.6).

The order is: the element table (1), the engine rules (2 and 3), the opponents and their draw (4 and 5), the screen (6), the simulation (7), the numbers (8 and 9), the documents (10), and the final check (11).

## Tasks

- [ ] 1. Add the element chart and the effectiveness multiplier
  - [ ] 1.1 Create `src/systems/elements.js`
    - Define `ELEMENT_CHART`, `STRONG_MULTIPLIER` (1.3), `WEAK_MULTIPLIER` (0.8), `getRelation`, `getEffectiveness`, and `isClash` as in the design. An unknown or missing element gives `'neutral'`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ] 1.2 Write `src/systems/elements.test.js`
    - **Property 1: The effectiveness multiplier is always 1.3, 1.0, or 0.8**
    - **Property 2: Light and dark are Strong against each other** (and `isClash` is true for exactly those two ordered pairs)
    - **Property 3: Each element of the cycle is Strong against exactly one element and Weak against exactly one element**
    - **Property 4: Within the cycle, Strong for one side is Weak for the other**
    - Use fast-check with `numRuns` of 100 or more, plus concrete rows of the chart (water → fire → wind → earth → water, light ↔ dark, same element is neutral, unknown element is neutral).
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 8.1**
  - Commit message: `feat: add the element chart and the effectiveness multiplier`

- [ ] 2. Make the skill buffs work and count them in the owner's actions
  - [ ] 2.1 Change the buffs in `src/systems/battleEngine.js`
    - Replace the stored multipliers and `tickBuffs` with the counters `barrierTurns`, `surgeTurns`, and `boostTurns` per side, and derive `atkMul`, `defMul`, and `spdMul` from them (design section 2.1). In every action: compute with the buffs as they are, then lower the owner's counters, then add the buff of the skill that was used (the same skill again restarts the counter).
    - Move the barrier factor into the shared damage function so that it also halves skill damage.
    - In `startRound`, decide `playerFirst` from `spd × spdMul` of each side (design section 2.2). The first message of `initBattle` keeps using the plain speeds.
    - Do not change `initBattle`, `beginBattle`, `finishRound`, the guards, the skill limit, the skill formulas, or the CPU's choice of action.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 6.1, 6.3_

  - [ ] 2.2 Update and add tests in `src/systems/battleEngine.test.js`
    - Change only the expectations that read the removed fields (`atkMul`, `defMul`, `spdMul`, and the old `...Turns` meaning), and list them in the report.
    - Add the buff examples of Requirement 8.2, each for both orders of play: the barrier (next damage halved, for a normal attack and for a skill, second damage not halved, ends at the owner's next action), the speed boost (the order of the next two Rounds changes only when the boosted speed is higher, and returns in the third), the bond surge (defense ×1.2 for the next opponent action, attack ×1.2 on the next own action, speed ×1.2 for one order check, the skill's own damage unchanged), restarting the same skill, and all counters at zero in a new battle.
    - **Property 6: Without a speed buff, the order of every Round is the order of the plain speeds**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.5, 1.7, 6.3, 8.2**

  - [ ] 2.3 Narrow the old-engine equivalence property
    - In the existing property, draw the skill effect only from `power_strike` and `heal` (no buff), because the buffs now change the result on purpose. Write in a comment which cases are excluded and why.
    - **Property 8 (part 1): With no buffs, the new engine plays like the old engine**
    - **Validates: Requirements 6.1, 8.6**
  - Commit message: `fix: make the skill buffs work and count them in the owner's actions`

- [ ] 3. Apply the element advantages to the damage and the battle log
  - [ ] 3.1 Change the damage in `src/systems/battleEngine.js`
    - Export `calcDamage` and multiply the Effectiveness_Multiplier together with the other factors before the single rounding (design section 2.3). `heal` stays 0 and has no multiplier. The minimum damage is 1.
    - In `playerAct` and `cpuAct`, add "It's super effective!" after the damage line of a Strong action and "It's not very effective..." after the damage line of a Weak action, before the defeat line. Add nothing for a Neutral action or for `heal`.
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 3.3, 3.4, 3.5_

  - [ ] 3.2 Add tests in `src/systems/battleEngine.test.js`
    - **Property 5: Damage is at least 1 and follows the relation** (any stats, any elements, any skill effect other than `heal`, any buff counters; Strong ≥ Neutral ≥ Weak)
    - Examples for the log: Strong, Weak, Neutral, `heal`, the line order with a defeat, and the same for an attack by the CPU. Examples for the numbers (for example 33 × 1.3 and 33 × 0.8 with the cards of the existing tests).
    - The existing concrete tests use cards of the same element, so their numbers stay. Report any expectation that does change.
    - **Validates: Requirements 2.6, 2.7, 3.3, 3.4, 3.5, 8.1, 8.3**

  - [ ] 3.3 Narrow the equivalence property to neutral relations
    - Draw the two elements so that their relation is Neutral, and keep the buff-free skills. State in the comment that the cases with an advantage or a buff are excluded on purpose.
    - **Property 8 (part 2): With neutral advantages and no buffs, the new engine plays like the old engine**
    - **Validates: Requirements 6.1, 8.6**
  - Commit message: `feat: apply element advantages to the damage and the battle log`

- [ ] 4. Add the water, light, and dark opponents
  - [ ] 4.1 Add three cards to `MOCK_CPU_CARDS`
    - Add `cpu-4` Tidecaller Naiad (`water`), `cpu-5` Dawnbringer Seraph (`light`), and `cpu-6` Umbral Warden (`dark`) with the first values of the design (section 5), English skill names, descriptions, and flavor texts, to both `src/systems/mockData.js` and `server/mockData.js` with the same content.
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [ ] 4.2 Add tests
    - `src/systems/mockData.test.js`: all six elements are present among the opponents, every card has all fields, the ids are unique, and the skill effect is one of the four.
    - `server/mockData.test.js`: the opponents of `server/mockData.js` equal those of `src/systems/mockData.js`.
    - The existing tests that pick Ironwall Golem or Windblade Sylph by name stay valid.
    - **Validates: Requirements 4.1, 4.2, 4.3**
  - Commit message: `feat: add water, light and dark opponents`

- [ ] 5. Never draw an opponent that is strong against the first partner in chapter 1
  - [ ] 5.1 Change `pickCpuCard` in `src/systems/gameState.js`
    - Export `CPU_SCALE` with the current numbers (`base` 0.88, `step` 0.12, `cap` 1.6) and use it in `pickCpuCard`. The numbers do not change in this task.
    - Add the argument `partnerElements`. When `chaptersCleared` is 0, remove the cards whose element is Strong against any of them from the pool. After chapter 1 the pool is the whole list.
    - Pass the elements of the party at both call sites (`CHOOSE_OPTION` and `startBattle`). Do not change the party select flow or `pendingCpuCard`.
    - _Requirements: 4.5, 4.6, 4.7, 6.2_

  - [ ] 5.2 Add tests in `src/systems/gameState.test.js`
    - **Property 7: The opponent of chapter 1 is never Strong against the first Partner** (every element, many draws)
    - After chapter 1, every one of the six cards can be drawn (control `Math.random` to walk through the list). The elements of the party are passed from `CHOOSE_OPTION` and from the direct start with one Partner. The existing tests of the party select stay.
    - **Validates: Requirements 4.5, 4.6, 8.4**
  - Commit message: `feat: never draw an opponent that is strong against the first partner in chapter 1`

- [ ] 6. Show Strong, Weak, and Clash on the party select screen
  - [ ] 6.1 Add the badge and use it
    - Create `src/components/ElementRelation.jsx` and `ElementRelation.css` (design section 7.1: Strong green, Weak red, Clash yellow, nothing for Neutral, each with a `title`; the Clash `title` is "Both sides deal extra damage").
    - Use it in `PartySelectScene.jsx` between the card and the name of each Partner, only while an Opponent is shown. Do not change the card size or the grid.
    - _Requirements: 3.1, 3.2, 3.6, 6.5, 9.1_

  - [ ] 6.2 Write `src/components/ElementRelation.test.js`
    - With `renderToStaticMarkup`: the text and the class for Strong, Weak, and Clash, the `title` of Clash, nothing for Neutral, the same element, and an unknown element.
    - **Validates: Requirements 3.1, 8.3**

  - [ ] 6.3 Check the layout
    - Render the real `PartySelectScene` with a party of three and an Opponent of each relation, and measure it at 360 px, 768 px, and 1280 px (no horizontal scroll bar, nothing clipped). Report the widths that were checked.
    - **Validates: Requirements 3.2, 9.2**
  - Commit message: `feat: show Strong, Weak and Clash on the party select screen`

- [ ] 7. Add the win rate simulation
  - [ ] 7.1 Create `scripts/simulate-win-rate.mjs`
    - Follow the design (section 6): the real `gameReducer` actions, 10 chapters, continue after a loss, one more Partner in each town up to three, scene choices at random, the skill whenever one is left, the two player types, a seeded random generator, the output tables (by chapter, the average of chapters 2 to 10, by skill, by opponent, by rarity, by relation), `RUNS` and `SEED`, the tuning overrides, the 200-step guard, and a clear message for a bad environment variable.
    - Comments and output in English. Leave the old untracked `scripts/simulate-battle.mjs` alone.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 9.1_

  - [ ] 7.2 Add a smoke test `src/systems/simulateWinRate.test.js`
    - Run the script with a small `RUNS` in a child process: the output has the expected headings for both player types, the same `SEED` gives the same output, and a bad value of `RUNS` exits with a message.
    - **Validates: Requirements 7.6, 7.7**

  - [ ] 7.3 Describe how to run it
    - Add a short section to `README.md`, the command and the environment variables to `.kiro/steering/tech.md`, and the file to `.kiro/steering/structure.md`.
    - _Requirements: 7.8, 9.3_
  - Commit message: `feat: add a win rate simulation script`

- [ ] 8. Record the win rates before the tuning
  - [ ] 8.1 Measure and write down the baseline
    - Run the simulation with the numbers as they are (the new rules and the six opponents, `CPU_SCALE` and `RARITIES` unchanged), with at least 20,000 adventures and two seeds. Create `.kiro/specs/battle-balance-and-elements/balance-results.md` with the "before" tables for both player types by chapter, and the breakdowns.
    - Say in the file that the baseline uses the new rules, because the old script cannot run on the current engine.
    - No game code changes in this task.
    - _Requirements: 5.5, 10.2_
  - Commit message: `docs: record the win rates before the tuning`

- [ ] 9. Tune the CPU strength and the rarity multipliers
  - [ ] 9.1 Search for the numbers
    - Use only the overrides of the simulation (`CPU_SCALE_BASE`, `CPU_SCALE_STEP`, `CPU_SCALE_CAP`, `RARITY_SR_MUL`, `RARITY_SSR_MUL`) and a fixed seed. Fix chapter 1 with `base` first, then the slope and the cap for chapters 2 to 10, then the rarity. If a straight line cannot fit, the shape of the `scale` formula may change.
    - _Requirements: 5.1, 5.2_

  - [ ] 9.2 Put the chosen numbers into the game
    - Change `CPU_SCALE` in `src/systems/gameState.js` and the `mul` of SR and SSR in `RARITIES` in `src/systems/cardGenerator.js`, and the comment above `pickCpuCard`. Change nothing else (not the stat formulas, the stage multipliers, the base stats of the opponents, the rarity weights, or the damage formula).
    - If a test depends on these numbers, change only that expectation and report it.
    - _Requirements: 5.1_

  - [ ] 9.3 Check the targets and record "after"
    - Run with at least 20,000 adventures and two different seeds. Check Requirement 5.2 (chapter 1: 75–85%; from chapter 2, the best choice: 75–86%, the random choice: 58–70%, relaxed from 75–85% and 60–70%), 5.3 (the averages of chapters 2 to 10 are inside, no chapter is more than 5 points outside), and 5.4 (the best choice is at least 5 points above the random choice in every chapter from 2 to 10). Add the "after" tables and the chosen values to `balance-results.md`.
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 10.2_

  - [ ] 9.4 Stop if the targets cannot be reached
    - If the targets cannot be reached with only these numbers, do not change anything else. Commit nothing for the failed search, and report the chapters that miss the target, their Win_Rate, and the likely causes (design section "Known risks"). Wait for your decision before going on.
    - _Requirements: 5.6_
  - Commit message: `balance: tune the CPU strength and the rarity multipliers`

- [ ] 10. Update the documents
  - [ ] 10.1 Update the steering documents and the README
    - `product.md`: the element chart and the multipliers, the log lines, the Clash badge, the buffs counted in actions and the order check with speed buffs (replace the section "Buff intent and current behavior (known defect)" with how the buffs work now), the barrier for skills, the six opponents, the CPU strength formula and the rarity multipliers with the final numbers, the chapter 1 opponent rule.
    - `structure.md`: `elements.js`, `ElementRelation.jsx`, the new tests, the simulation script (if not already complete).
    - `tech.md` and `README.md`: check that the simulation command and the numbers match the final code.
    - _Requirements: 9.3_
  - Commit message: `docs: describe the element advantages, the skill buffs and the tuned difficulty`

- [ ] 11. Final check and report
  - [ ] 11.1 Run everything and check the screens
    - Run `npm test` and `npm run build`. Check the party select screen and the battle screen (with the new log lines and with a long log) at 360 px, 768 px, and 1280 px: no horizontal scroll bar, nothing clipped, and the action buttons visible on a 360 × 640 screen.
    - _Requirements: 9.2, 10.1_

  - [ ] 11.2 Write the final report
    - Report the commits, the simulation results before and after (both player types, by chapter, with the chosen values), every test expectation that was changed and why, what was checked, and what could not be checked.
    - Commit only if something had to be fixed in this task. Do not push.
    - _Requirements: 5.5, 8.5, 10.1, 10.2_

## Notes

- Property 1 to 8 are required by Requirement 8. Each property has one test, and `numRuns` of fast-check is 100 or more.
- Property 8 is the existing equivalence with the frozen old engine (`src/systems/fixtures/legacyBattleEngine.js`), narrowed in two steps (tasks 2.3 and 3.3). The fixture is not changed.
- The check of the screens and the clicking of the real game in a browser are not covered by automated tests. They are reported as not checked, unless they are done by hand.
- The old untracked `scripts/simulate-battle.mjs` is not touched.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3", "4"] },
    { "id": 3, "tasks": ["5"] },
    { "id": 4, "tasks": ["6", "7"] },
    { "id": 5, "tasks": ["8"] },
    { "id": 6, "tasks": ["9"] },
    { "id": 7, "tasks": ["10"] },
    { "id": 8, "tasks": ["11"] }
  ]
}
```
