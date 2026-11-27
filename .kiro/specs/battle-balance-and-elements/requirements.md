# Requirements Document

## Introduction

The Road_Battle is the only fight of a chapter, and today the choice of the partner has no effect on it. The party select screen shows the opponent first, but nothing in the battle rules gives the player a reason to pick one partner over another. Three of the four skills also do not work as described (a known defect recorded in `.kiro/steering/product.md`), and the difficulty was tuned only for chapter 1, before the rarity and the stage multipliers and the later chapters were looked at together.

This feature does three things:

1. **Element advantages.** Each element is strong against some elements and weak against others. The player can read the opponent's element on the party select screen and choose the partner that fights best against it.
2. **Working skills.** The barrier, the speed boost, and the bond surge do what their descriptions say.
3. **A tuned difficulty.** The CPU strength and the rarity multipliers are adjusted so that the win rate stays in a target range in every chapter, and a simulation script shows the win rate before and after.

Out of scope: the round-based flow of the battle, the rule that decides who acts first, the encounter message and the Start Battle button, the party select flow that shows the opponent first, the format of the save data, the AI generation of cards and the server API, and the unused `heal` effect.

## Glossary

- **Game**: The Re:Cardventure frontend application (React app in `src/`).
- **Partner**: A member of the party (`state.party`, at most `MAX_PARTY = 3`). Each Partner has a lifeform and a card.
- **Opponent**: The CPU card of the Road_Battle (`pickCpuCard`).
- **Road_Battle**: The battle that starts after the second scene of a chapter.
- **Round**: One step of the battle in which the player chooses Attack or Skill and both sides act once (`startRound` and `finishRound` in `battleEngine.js`).
- **Element**: One of `fire`, `water`, `wind`, `earth`, `light`, `dark`.
- **Element_Chart**: The table that says which Element is strong against which Element.
- **Strong**: A relation of an attacker's Element against a defender's Element. The attacker is Strong when the Element_Chart says so.
- **Weak**: A relation of an attacker's Element against a defender's Element. The attacker is Weak when the defender's Element is Strong against the attacker's Element and the attacker is not Strong against the defender's Element.
- **Neutral**: Neither Strong nor Weak.
- **Clash**: The relation of two Elements that are Strong against each other (`light` and `dark`). Both sides deal ×1.3 damage to each other.
- **Effectiveness_Multiplier**: The factor applied to the damage because of the relation of the two Elements: 1.3 (Strong), 0.8 (Weak), or 1.0 (Neutral).
- **Skill_Buff**: The effect that a skill adds to its user: `wisdom_barrier` (Sage's Ward), `speed_boost` (Gale Step), and `bond_surge` (Bond Surge).
- **Own_Turn**: One action of the owner of a Skill_Buff. A Skill_Buff that lasts N turns lasts for N actions of its owner (see Requirement 1).
- **Chapters_Cleared**: `state.chaptersCleared`. The chapter that is being played is `Chapters_Cleared + 1`.
- **Win_Rate**: The share of the Road_Battles of a chapter that the player wins.
- **Simulation**: The script in `scripts/` that plays many adventures with the Game's own functions and reports the Win_Rate.
- **Best_Choice_Player**: A simulated player who chooses the Partner by the relation to the Opponent's Element (Requirement 7).
- **Random_Choice_Player**: A simulated player who chooses the Partner at random.
- **Test_Suite**: The automated tests run by `npm test` (Vitest and fast-check).

## Requirements

### Requirement 1: Skill buffs work as their descriptions say

**User Story:** As a player, I want a skill to have the effect that its description promises, so that using skills is a real choice.

The meaning of "1 turn" and "2 turns" in the descriptions is fixed here as follows. A Skill_Buff starts right after the action of the skill that adds it. It lasts until the end of the N-th next action of its owner (N = 1 or 2) and then ends. With the round-based order, this means:

- the opponent's action that comes between the skill and the owner's next action is covered, in both orders;
- the owner's own next action is covered.

#### Acceptance Criteria

1. WHEN a side uses `wisdom_barrier`, THE Game SHALL halve the damage that this side takes from the opponent's next action, and SHALL end the effect at the end of the owner's next action. The halving SHALL apply to a normal attack and to a skill alike, and SHALL be applied once (the effect does not stack when it is used again while it is active, it only restarts).
2. WHEN a side uses `speed_boost`, THE Game SHALL multiply the speed of this side by 1.5 for its next two actions, as defined above.
3. WHEN a side uses `bond_surge`, THE Game SHALL multiply the attack, the defense, and the speed of this side by 1.2 for its next action, as defined above. The skill's own damage is not changed by this buff.
4. THE Game SHALL keep the damage formula of each skill (`power_strike` at 1.3 times the attack and half of the defense pierced, the other skills at the same formula as a normal attack), and SHALL keep the limit of two skill uses per battle for each side.
5. THE Game SHALL end every Skill_Buff when the battle ends and SHALL NOT carry it to the next battle.
6. THE Game SHALL NOT change `startRound` and `finishRound` as steps, the round flow in `BattleScene`, or the wait between the two actions of a round.

#### Decision on the order of actions (confirmed)

`speed_boost` raises the speed, but the order of actions is decided by the speed. If the order stayed fixed for the whole battle, the boost could never have an effect. It was therefore decided that the order is decided again at the start of each Round while a speed buff is active:

7. WHERE a speed buff is active, THE Game SHALL decide who acts first in a Round at the start of the Round with the same comparison as today (the player acts first when the player's speed is greater than or equal to the CPU's), using the speed multiplied by the active speed multiplier (1.5 for `speed_boost`, 1.2 for `bond_surge`). WHERE no speed buff is active, the order SHALL be the same as today, so a battle without a speed buff plays exactly as it does now.

The following were also confirmed together with this decision: a Skill_Buff is counted in the owner's actions (the definition above), the restriction of the chapter 1 opponent (Requirement 4.5), the tolerance and the minimum difference of the win rates (Requirement 5.3 and 5.4), the multiplier 1.3 for both sides of `light` and `dark` (Requirement 2.5), and the limit of the comparison with the old engine to battles without advantages and buffs (Requirement 8.6).

### Requirement 2: Element advantages

**User Story:** As a player, I want to know which element is strong against which, so that choosing a partner by the opponent's element helps me win.

#### Acceptance Criteria

1. THE Game SHALL define the Element_Chart as follows: `water` is Strong against `fire`, `fire` against `wind`, `wind` against `earth`, and `earth` against `water`; `light` is Strong against `dark`, and `dark` against `light`.
2. WHEN an attacker's Element is Strong against the defender's Element, THE Game SHALL use the Effectiveness_Multiplier 1.3.
3. WHEN the attacker's Element is Weak against the defender's Element, THE Game SHALL use the Effectiveness_Multiplier 0.8.
4. WHEN the two Elements are in neither relation, THE Game SHALL use the Effectiveness_Multiplier 1.0. This includes two cards of the same Element, an Element of the cycle against `light` or `dark`, and `light` or `dark` against an Element of the cycle.
5. WHEN two Elements are `light` and `dark`, THE Game SHALL treat each as Strong against the other, so both sides use the multiplier 1.3 against each other.
6. THE Game SHALL multiply the damage of every damaging action by the Effectiveness_Multiplier, for the player and for the CPU alike, for a normal attack and for a damaging skill alike, and SHALL keep the minimum damage at 1. The multiplier SHALL NOT apply to the recovery of the `heal` effect.
7. THE Game SHALL combine the Effectiveness_Multiplier with the existing damage formula (the defense mitigation, the buffs, and the barrier) by multiplication before the damage is rounded.
8. THE Game SHALL decide the Element of each side from the `element` of its card.

### Requirement 3: Show the element relation to the player

**User Story:** As a player, I want the game to tell me the relation, so that I do not have to remember the chart.

#### Acceptance Criteria

1. WHILE the party select screen shows an Opponent, THE Game SHALL show, for each Partner, the relation of the Partner's Element against the Opponent's Element: the text "Strong" when it is Strong, the text "Weak" when it is Weak, and nothing when it is Neutral. WHEN the two Elements are `light` and `dark` (a Clash), THE Game SHALL show the text "Clash" instead of "Strong", because the Opponent's attacks on that Partner are also multiplied by 1.3. The badge of a Clash SHALL have a `title` that reads "Both sides deal extra damage".
2. THE Game SHALL show the relation on or next to the Partner's button, in a place that is readable at a screen width of 360 px, 768 px, and 1280 px, and SHALL NOT change the card size.
3. WHEN a damaging action is Strong, THE Game SHALL add the line "It's super effective!" to the battle log right after the line that reports the damage.
4. WHEN a damaging action is Weak, THE Game SHALL add the line "It's not very effective..." to the battle log right after the line that reports the damage.
5. WHEN the action is Neutral, THE Game SHALL add no extra line.
6. THE Game SHALL show every new string in English, and the test that detects Japanese text in the repository (`noJapanese.test.js`) SHALL pass.

### Requirement 4: More opponents

**User Story:** As a player, I want to meet opponents of every element, so that the chart matters in every chapter.

#### Acceptance Criteria

1. THE Game SHALL add three cards to `MOCK_CPU_CARDS` in `src/systems/mockData.js`, one of the element `water`, one of `light`, and one of `dark`, so that all six Elements appear among the opponents.
2. THE Game SHALL give each new card an English name, an English skill name, an English skill description, an English flavor text, an `id`, a rarity, the stats `hp`, `atk`, `def`, and `spd`, and a skill effect of the existing four (`power_strike`, `speed_boost`, `wisdom_barrier`, `bond_surge`).
3. THE Game SHALL keep `server/mockData.js` in step with `src/systems/mockData.js`, because the two files hold the same data.
4. THE Game SHALL give the new cards base stats of the same order as the existing three cards, so that the tuned difficulty (Requirement 5) is reachable.
5. WHEN the Game draws the Opponent in chapter 1 (`Chapters_Cleared` is 0), THE Game SHALL draw only from the cards whose Element is not Strong against the Element of the first Partner. WHEN the Opponent's Element is `light` or `dark`, this includes the rule that `dark` is excluded for a `light` Partner and `light` for a `dark` Partner.
6. WHEN the Game draws the Opponent in a chapter after chapter 1, THE Game SHALL draw from all cards with equal probability, and SHALL keep drawing once per Road_Battle, as today.
7. THE Game SHALL keep the party select flow as it is: when the party has two or more Partners, the Opponent is drawn when the screen is entered and the Partner fights exactly the Opponent that was shown.

### Requirement 5: A tuned difficulty

**User Story:** As a player, I want each chapter to be winnable but not trivial, and I want my choices to matter.

#### Acceptance Criteria

1. THE Game SHALL adjust the CPU strength formula in `pickCpuCard` (the `scale` that multiplies `hp`, `atk`, and `def`) and the rarity multipliers in `RARITIES`, and SHALL NOT change the rarity weights, the stage multipliers, the stat formulas of the cards, or the form of the save data.
2. THE Game SHALL reach, in the Simulation of Requirement 7 with at least 20,000 adventures for each player type, the following Win_Rate with the mock Partners, with scene choices made at random, and with a player who uses a skill whenever one is left:
   - chapter 1: between 75% and 85% (the target is about 80%);
   - from chapter 2 on, for the Best_Choice_Player: between 75% and 86%;
   - from chapter 2 on, for the Random_Choice_Player: between 58% and 70%.

   These two ranges were relaxed from 75–85% and 60–70% after the first tuning. With only the CPU strength and the rarity multipliers, the best and the random choice could not be inside the first ranges with both seeds: the two win rates move together, and the random choice stays about 24 points below the best choice. The simulation showed that most of this difference comes from the growth stage of the partner sent into battle (only that partner evolves, and a partner met in town starts at the first stage), which is outside the numbers that this feature may change.
3. THE Game SHALL meet the ranges of criterion 2 as the average over chapters 2 to 10, and no single chapter from 2 to 10 SHALL be more than 5 points outside its range.
4. THE Game SHALL keep the difference between the Best_Choice_Player and the Random_Choice_Player at least 5 points in every chapter from 2 to 10, so that the choice of the Partner has a visible effect.
5. THE Game SHALL record the Win_Rate before and after the tuning, and the values chosen, in the final report of this feature.
6. IF the targets of criteria 2 to 4 cannot be reached by changing only the `scale` of `pickCpuCard` and the multipliers in `RARITIES`, THEN THE work SHALL stop without changing any other number (the stat formulas of the cards, the stage multipliers, the base stats of the opponents, the rarity weights, or the damage formula) and SHALL report the chapters that miss the target, their Win_Rate, and the likely causes.

### Requirement 6: Existing behavior stays

**User Story:** As the maintainer, I want the changes of this feature not to break the flows that were just fixed.

#### Acceptance Criteria

1. THE Game SHALL keep the round-based battle: Start Battle does not make anyone act, a Round is the player's choice followed by one action of each side, a side that is defeated ends the battle, and `startRound` and `finishRound` never process an action twice.
2. THE Game SHALL keep the encounter message ("Chapter N · Encounter" and "<opponent> Appears!"), the Start Battle button, and the flow from `CHOOSE_OPTION` and `SELECT_BATTLE_MEMBER` into the battle screen.
3. THE Game SHALL keep who acts first as it is today for every battle in which no speed buff is active (Requirement 1.7).
4. THE Game SHALL NOT change the save data, and the `VERSION` of the save data SHALL stay unchanged.
5. THE Game SHALL NOT change the display of the Opponent on the party select screen, except for the relation text of Requirement 3.1.

### Requirement 7: A simulation of the win rate

**User Story:** As a developer, I want to measure the win rate, so that I can tune the difficulty with numbers and check it again later.

#### Acceptance Criteria

1. THE Simulation SHALL be a script in `scripts/` (based on the untracked `scripts/simulate-battle.mjs`) that is tracked by git, has comments and output in English, and runs with `node scripts/<name>.mjs` without a server or an AWS account.
2. THE Simulation SHALL play whole adventures with the Game's own reducer and engine functions (`gameReducer`, the actions of the battle, `pickCpuCard`, and the card functions), and SHALL NOT keep a copy of the rules.
3. THE Simulation SHALL follow the current rules: round-based battles, an adventure that continues after a loss, a party that gains one Partner in town after each chapter up to three, element advantages, and a Partner chosen on the party select screen when the party has two or more Partners.
4. THE Simulation SHALL play the scene choices at random, SHALL use a skill whenever one is left, SHALL use the three mock lifeforms for the Partners, and SHALL draw the rarity and the individual variance of each card as the Game does.
5. THE Simulation SHALL run each of two player types: the Best_Choice_Player, who chooses the Partner whose Element is Strong against the Opponent's Element, otherwise a Neutral one, otherwise a Weak one (ties are broken by the highest `hp × atk`), and the Random_Choice_Player, who chooses a Partner at random.
6. THE Simulation SHALL print, for each player type, the Win_Rate of every chapter, and a breakdown of the Win_Rate by skill of the Partner, by Opponent card, and by rarity of the Partner's card.
7. THE Simulation SHALL accept the number of adventures and a random seed through environment variables, and SHALL give the same output for the same seed.
8. THE Game SHALL describe how to run the Simulation in `README.md` and in the steering documents (`tech.md` for the command and `structure.md` for the file).

### Requirement 8: Automated tests

**User Story:** As a developer, I want tests that keep the chart, the multipliers, and the buffs from changing by accident.

#### Acceptance Criteria

1. THE Test_Suite SHALL verify the Element_Chart and the Effectiveness_Multiplier with fast-check property tests of at least 100 runs, including: for every pair of Elements the multiplier is 1.3, 1.0, or 0.8; `light` and `dark` are Strong against each other; each of the four Elements of the cycle is Strong against exactly one Element and Weak against exactly one Element; a Strong relation of one side is a Weak relation of the other side within the cycle; the damage is at least 1 for any stats, any Elements, and any buffs.
2. THE Test_Suite SHALL verify each Skill_Buff with concrete examples: the barrier halves the next damage taken and ends at the owner's next action, the speed boost changes the order of a Round only while it is active and for two actions, the bond surge raises attack, defense, and speed for one action, and each effect ends when the battle ends.
3. THE Test_Suite SHALL verify the log lines of Requirement 3 for a Strong, a Weak, and a Neutral action, and the relation text of the party select screen (Strong, Weak, Clash with its `title`, and nothing).
4. THE Test_Suite SHALL verify that the Opponent of chapter 1 is never Strong against the first Partner's Element, for every Element of the Partner and every draw.
5. THE Test_Suite SHALL keep the existing tests, and SHALL change an expected value only where the element advantages or the buff fixes change the result. THE final report of each task SHALL list each changed expectation and the reason.
6. THE Test_Suite SHALL check that the engine plays the same actions in the same order as the engine before the round-based change in every battle in which both cards have the same Element or a Neutral relation and no skill buff is used, and SHALL state in a comment which cases are excluded because the buffs or the advantages change the result on purpose.

### Requirement 9: English text and layout

**User Story:** As a judge who does not read Japanese, I want all text to be in English and the screens to fit my display.

#### Acceptance Criteria

1. THE Game SHALL write every new string on a screen and every new comment in English.
2. WHEN the screen width is 360 px, 768 px, or 1280 px, THE party select screen and THE battle screen SHALL show no horizontal scroll bar and no clipped content, and the action buttons of the battle screen SHALL stay visible on a 360 × 640 screen.
3. THE Game SHALL describe the element chart, the buff durations, the chapter 1 opponent rule, and the Simulation in `.kiro/steering/product.md` and `.kiro/steering/structure.md`, and SHALL keep the existing sections correct.

### Requirement 10: Work in small, checked steps

**User Story:** As the maintainer, I want each step to be small enough to review, and the numbers to be reported.

#### Acceptance Criteria

1. THE work SHALL be split into tasks, and each task SHALL end with `npm test` and `npm run build` passing and with one commit whose message is in English and ends with "Co-Authored-By: Kiro". Nothing SHALL be pushed.
2. THE tuning task SHALL report the Simulation results before and after the tuning, for both player types, by chapter.
