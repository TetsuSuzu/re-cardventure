# Requirements Document

## Introduction

During a chapter, the Game starts a road battle after the second scene. When the party has two or more members, the player first chooses which partner fights, on the party select screen. Before this feature, the opponent (a CPU card) was drawn only after the player chose a partner. The player therefore chose without knowing the opponent, and the choice had no meaning.

This feature draws the opponent when the party select screen is entered and shows it on that screen. The player then fights exactly the opponent that was shown. It prepares the game for element advantages, which are planned for the battle and are not part of this feature: the player should see the opponent's element before choosing a partner.

> **How this document was written.** This feature was implemented first, through chat with Kiro (vibe coding), inside the work of the `english-localization` spec, where it is recorded only as tasks 20.1 and 20.2. This specification was written afterwards, on 2026-11-26, from the commit history and the code. Implementation commits: `363c708` (feature) and `630d7eb` (test), merged by PR #8 (`49ccbd7`).

Out of scope: the calculation of element advantages (`battleEngine.js` has no element effects), the battle rules and damage calculation, and the CPU strength formula (`pickCpuCard` scale).

## Glossary

- **Game**: The Re:Cardventure frontend application (React app in `src/`).
- **Party**: The list of the player's partners (`state.party`, at most `MAX_PARTY = 3`). Each member has a lifeform and a card.
- **Road_Battle**: The battle that starts after the second scene of a chapter (`BATTLE_AT_SCENE = 2`).
- **Party_Select_Screen**: The scene `PARTY_SELECT`, where the player chooses the partner for the Road_Battle.
- **Opponent**: The CPU card drawn by `pickCpuCard(chaptersCleared)`.
- **Pending_Opponent**: The Opponent stored in `state.pendingCpuCard` between the draw and the start of the battle.
- **Opponent_Panel**: The part of the Party_Select_Screen that shows the Pending_Opponent.
- **Test_Suite**: The automated tests run by `npm test` (Vitest and fast-check).

## Requirements

### Requirement 1: Draw the opponent when entering the party select screen

**User Story:** As a player, I want the opponent to be decided before I choose my partner, so that I can use what I see to choose.

#### Acceptance Criteria

1. WHEN the player's choice completes the scene before the Road_Battle, AND the Road_Battle of the chapter has not been fought, AND the Party has two or more members, THE Game SHALL draw an Opponent with `pickCpuCard(chaptersCleared)` and store it as the Pending_Opponent.
2. WHEN the Pending_Opponent is stored, THE Game SHALL move to the Party_Select_Screen.
3. THE Game SHALL draw the Opponent only once for each Road_Battle.

### Requirement 2: Show the opponent on the party select screen

**User Story:** As a player, I want to see the opponent's card, element, and stats, so that I know what I am up against.

#### Acceptance Criteria

1. WHILE a Pending_Opponent exists, THE Party_Select_Screen SHALL show the Opponent_Panel above the list of partners.
2. THE Opponent_Panel SHALL show the label "Opponent", the Opponent's card (name, element, HP, ATK, DEF, and SPD) in the small card size, and the text "Its element is <Element>. Choose your fighter." with the element's English display name.
3. THE Game SHALL get the display name of the element from the display name table and SHALL NOT use the internal identifier.
4. THE Party_Select_Screen SHALL keep showing the Party list and the selection buttons as before.

### Requirement 3: Fight the opponent that was shown

**User Story:** As a player, I want to fight the opponent I was shown, so that my choice is not wasted.

#### Acceptance Criteria

1. WHEN the player selects a partner, THE Game SHALL start the battle with the Pending_Opponent as the opponent card, with the same `id`, name, element, HP, ATK, DEF, SPD, and skill.
2. THE Game SHALL give the same result for every partner the player can select.
3. WHEN the battle starts, THE Game SHALL set the Pending_Opponent to `null`.
4. WHEN a new chapter starts, THE Game SHALL set the Pending_Opponent to `null`, so that the next Road_Battle draws a new Opponent.
5. WHILE the Party_Select_Screen is shown, THE Game SHALL keep the Pending_Opponent unchanged when it handles actions that do not select a partner, including `SET_LOADING`, `SET_ERROR`, an unknown action, and a selection with an invalid index.

### Requirement 4: One-member party behaves as before

**User Story:** As a player with one partner, I want the battle to start directly, as it always did.

#### Acceptance Criteria

1. WHEN the Party has exactly one member and the Road_Battle is due, THE Game SHALL start the battle directly without the Party_Select_Screen.
2. WHEN the Game starts a battle without a Pending_Opponent, THE Game SHALL draw the Opponent at that moment.
3. WHEN a battle starts from a one-member Party, THE Game SHALL leave the Pending_Opponent as `null`.

### Requirement 5: Nothing else changes

**User Story:** As the maintainer, I want this feature not to change the difficulty or the saved data.

#### Acceptance Criteria

1. THE Game SHALL use the same `pickCpuCard` function and scale formula as before.
2. THE Game SHALL NOT change the battle rules or the damage calculation.
3. THE Game SHALL NOT save the Pending_Opponent in the save data, and the `VERSION` of the save data SHALL stay unchanged.
4. WHEN the Game loads a save, THE Game SHALL start with the Pending_Opponent set to `null`.

### Requirement 6: English text and layout

**User Story:** As a judge who does not read Japanese, I want the new text to be in English and the screen to fit my display.

#### Acceptance Criteria

1. THE Game SHALL show every new string of the Opponent_Panel in English, and the test that detects Japanese text in the source (`noJapanese.test.js`) SHALL pass.
2. WHEN the screen width is 768 px or 1280 px, THE Party_Select_Screen SHALL show no horizontal scroll bar and no clipped content.

### Requirement 7: Automated tests

**User Story:** As a developer, I want a test that guarantees that the shown opponent is the opponent in the battle.

#### Acceptance Criteria

1. THE Test_Suite SHALL verify with the reducer that the Opponent in the battle equals the Pending_Opponent for each selectable partner.
2. THE Test_Suite SHALL verify the clearing of the Pending_Opponent, the state-neutral actions, the one-member path, and the reset at the start of a chapter.
3. THE Test_Suite SHALL include a property test over chapters cleared (0 to 20), party sizes (2 to 3), and selected indexes, with at least 100 runs.
