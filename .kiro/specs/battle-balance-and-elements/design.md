# Design Document

## Overview

This design adds element advantages to the battle, makes the three broken skill buffs work, adds opponents of the missing elements, tunes the difficulty with numbers, and adds a simulation script that measures the win rate with the Game's own functions.

The design keeps the structure that was just built. The rules stay in `src/systems/battleEngine.js`, the waiting stays in `BattleScene.jsx`, and the round-based flow (`initBattle` → `beginBattle` → `startRound` → `finishRound`) does not change. New rules are added as small pure modules and as changes inside the engine's two action functions, so that every change can be tested without a screen.

Decisions that were confirmed with the requirements:

- `speed_boost` works by deciding the order of a Round again at its start, only while a speed buff is active.
- A Skill_Buff is counted in the actions of its owner.
- `light` and `dark` are Strong against each other (×1.3 for both sides).
- The opponent of chapter 1 is never Strong against the first Partner.
- The tuning may change only the CPU `scale` and the rarity multipliers. If that is not enough, the work stops and reports.

## Architecture

```mermaid
flowchart TB
    subgraph Systems["src/systems (rules, no UI)"]
        EL["elements.js (new)<br/>ELEMENT_CHART, getRelation,<br/>getEffectiveness"]
        BE["battleEngine.js<br/>round steps, buffs counted in actions,<br/>damage with advantages"]
        GS["gameState.js<br/>pickCpuCard(chapters, partnerElements),<br/>CPU_SCALE"]
        CG["cardGenerator.js<br/>RARITIES"]
        MD["mockData.js<br/>MOCK_CPU_CARDS (6 elements)"]
    end
    subgraph UI["src/scenes, src/components"]
        ER["ElementRelation.jsx (new)<br/>Strong / Weak badge"]
        PS["PartySelectScene.jsx"]
        BS["BattleScene.jsx (no change)"]
    end
    subgraph Tools["scripts"]
        SIM["simulate-win-rate.mjs (new)"]
    end
    SRV["server/mockData.js<br/>(copy of the opponents)"]

    BE --> EL
    GS --> EL
    GS --> MD
    PS --> ER
    ER --> EL
    SIM --> GS
    SIM --> BE
    SIM --> EL
    SIM --> CG
    MD -. "kept in step" .- SRV
```

- `elements.js` depends on nothing. The engine, the opponent draw, the party select badge, and the simulation all use it, so the chart exists in one place.
- The UI only reads the relation. It never computes damage.
- The simulation imports the real reducer and engine. It has no copy of any rule.

## Components and Interfaces

### 1. `src/systems/elements.js` (new)

```js
/** Which Elements each Element is Strong against */
export const ELEMENT_CHART = {
  water: ['fire'],
  fire:  ['wind'],
  wind:  ['earth'],
  earth: ['water'],
  light: ['dark'],
  dark:  ['light'],
}

export const STRONG_MULTIPLIER = 1.3
export const WEAK_MULTIPLIER = 0.8

/** 'strong' | 'weak' | 'neutral' of an attacker's Element against a defender's Element */
export function getRelation(attackerElement, defenderElement) {
  if (ELEMENT_CHART[attackerElement]?.includes(defenderElement)) return 'strong'
  if (ELEMENT_CHART[defenderElement]?.includes(attackerElement)) return 'weak'
  return 'neutral'
}

/** 1.3, 0.8, or 1.0 */
export function getEffectiveness(attackerElement, defenderElement) { /* from getRelation */ }

/** true when each Element is Strong against the other (only `light` and `dark`): both sides deal ×1.3 to each other */
export function isClash(a, b) { return getRelation(a, b) === 'strong' && getRelation(b, a) === 'strong' }
```

- `getRelation` checks Strong first, so `light` against `dark` (and the reverse) is `'strong'` for both sides, as required. The damage code uses only `getRelation` and `getEffectiveness`; `isClash` exists for the party select badge, which must say that the damage goes both ways.
- An unknown or missing element (`undefined`, `null`) gives `'neutral'`, because both lookups fail. Old data and AI cards with a wrong element cannot break a battle.
- The chart is data, not code. A new element is one more key.

### 2. `src/systems/battleEngine.js`

#### 2.1 Buffs counted in the owner's actions

The stored multipliers (`atkMul`, `defMul`, `spdMul`) and the `tickBuffs` that advanced both sides after every action are removed. Each side keeps only the number of its own actions that its buffs still cover:

```js
// buffs[side]
{ barrierTurns: 0 | 1, surgeTurns: 0 | 1, boostTurns: 0 | 1 | 2 }

const atkMul = (b) => (b.surgeTurns > 0 ? 1.2 : 1)
const defMul = (b) => (b.surgeTurns > 0 ? 1.2 : 1)
const spdMul = (b) => (b.boostTurns > 0 ? 1.5 : b.surgeTurns > 0 ? 1.2 : 1) // speed_boost wins over bond_surge, as before
```

One action of side S against side T is processed in this order:

1. Read `own = buffs[S]` and `other = buffs[T]` as they are before the action.
2. Compute the damage with `own` (attack multiplier) and `other` (defense multiplier and barrier), and with the Effectiveness_Multiplier. The skill that is being used has not added its buff yet, so its own damage is not changed by its own buff (Requirement 1.3).
3. After the action: `own` loses one from each counter that is above zero (the buffs that were active during this action have now covered it). Only then does a skill add its buff, with `barrierTurns = 1`, `surgeTurns = 1`, or `boostTurns = 2`. Using the same skill again while it is active restarts the counter (it does not stack).
4. `other` is not changed. Its counters change only when T acts.

This gives the durations of Requirement 1 in both orders of a Round:

| Order | Skill used by S | Opponent action that is covered | S's own action that is covered |
|---|---|---|---|
| S acts first | Round k, first | the opponent's action of Round k, right after | the first action of Round k+1 (then it ends) |
| S acts second | Round k, second | the opponent's action of Round k+1 (first of that Round) | the second action of Round k+1 (then it ends) |

- `wisdom_barrier` (1 action): the one opponent action in the table is halved, for normal attacks and for skills (the barrier factor is moved into the shared damage function; before, it was missing from the skill branch).
- `bond_surge` (1 action): that opponent action sees the defense × 1.2, S's next action uses the attack × 1.2, and the order check at the start of the next Round uses the speed × 1.2.
- `speed_boost` (2 actions): the order checks at the start of the next two Rounds use the speed × 1.5.

#### 2.2 Order of a Round

`startRound` decides the order at the start of the Round and stores it in `battle.playerFirst` (the field that `initBattle` sets for the first message):

```js
const playerSpeed = battle.playerCard.spd * spdMul(battle.buffs.player)
const cpuSpeed    = battle.cpuCard.spd    * spdMul(battle.buffs.cpu)
const playerFirst = playerSpeed >= cpuSpeed   // same comparison as today, the player wins a tie
```

With no speed buff both multipliers are 1, so `playerFirst` is the same as the value computed in `initBattle` for the whole battle. A battle without a speed buff plays exactly as before (Requirement 6.3). `round.next` is derived from this value as now. `initBattle` still decides the first message and `playerFirst` from the plain speeds.

#### 2.3 Damage with advantages

`calcDamage` is exported (the tests call it) and gets the Effectiveness_Multiplier:

```js
export function calcDamage(attacker, defender, isSkill, attackerBuffs, defenderBuffs) {
  const atkVal = attacker.atk * atkMul(attackerBuffs)
  const defVal = defender.def * defMul(defenderBuffs)
  const barrier = defenderBuffs.barrierTurns > 0 ? 0.5 : 1
  const effect = getEffectiveness(attacker.element, defender.element)
  if (isSkill) {
    switch (attacker.skill.effect) {
      case 'power_strike': return Math.max(1, Math.round(atkVal * 1.3 * mitigation(defVal / 2) * barrier * effect))
      case 'heal':         return 0
      default:             return Math.max(1, Math.round(atkVal * mitigation(defVal) * barrier * effect))
    }
  }
  return Math.max(1, Math.round(atkVal * mitigation(defVal) * barrier * effect))
}
```

- All factors are multiplied before the single rounding, and the minimum is 1 (Requirement 2.6 and 2.7).
- `heal` returns 0 and has no multiplier.
- With a neutral relation and no barrier the formula is the old one, digit for digit.

#### 2.4 Log lines

In `playerAct` and `cpuAct`, right after the line that reports the damage and before the defeat line:

```js
const relation = getRelation(attacker.element, defender.element)
if (relation === 'strong') log.push("It's super effective!")
if (relation === 'weak')   log.push("It's not very effective...")
```

Nothing is added for `neutral`, and nothing for `heal`.

#### 2.5 What does not change

`initBattle`, `beginBattle`, the two steps `startRound` and `finishRound`, their guards (a round is never started twice or finished twice), the skill limit message, the skill formulas, the CPU's choice of action (`canUseSkill`, `hpRatio < 0.35`, `Math.random() < 0.3`), and the win check.

### 3. `src/systems/gameState.js`

```js
/** CPU strength by chapter: scale = min(cap, base + step * chaptersCleared) */
export const CPU_SCALE = { base: 0.88, step: 0.12, cap: 1.6 }   // starting values; the tuning task changes them

export function pickCpuCard(chaptersCleared, partnerElements = []) { /* ... */ }
```

- The pool is `MOCK_CPU_CARDS`. When `chaptersCleared === 0`, cards whose element is Strong against any element in `partnerElements` are removed from the pool before the random pick. For a single Partner this is exactly Requirement 4.5. If the pool were ever empty (it cannot be, since an element has at most one Strong attacker), the full list is used.
- After chapter 1 the pool is the whole list with equal probability, as now.
- `CPU_SCALE` is an exported object, so the simulation can try other values from environment variables without editing the game code (Section 6). The game itself never writes to it.
- Both call sites pass the elements of the party: `CHOOSE_OPTION` (`next.party.map(m => m.card.element)`) and `startBattle` (the same list from `state.party`). The party select flow, `pendingCpuCard`, and the rule "fight the opponent that was shown" are unchanged.

### 4. `src/systems/cardGenerator.js`

Only the numbers `RARITIES.SR.mul` and `RARITIES.SSR.mul` may change in the tuning task. `weight`, `STAGES`, and `refreshCard` stay. The object stays mutable-export so that the simulation can override the multipliers (Section 6).

### 5. Opponents (`src/systems/mockData.js` and `server/mockData.js`)

Three cards are added after the existing three. The first values (the tuning task may not change them, so they are chosen near the average of the existing three: HP 130, ATK 61, DEF 47, SPD 60):

| id | Name | Element | Rarity | HP | ATK | DEF | SPD | Skill (effect) |
|---|---|---|---|---|---|---|---|---|
| `cpu-4` | Tidecaller Naiad | `water` | SR | 140 | 58 | 50 | 55 | Rising Tide (`bond_surge`) |
| `cpu-5` | Dawnbringer Seraph | `light` | SR | 120 | 64 | 42 | 75 | Radiant Verdict (`power_strike`) |
| `cpu-6` | Umbral Warden | `dark` | R | 135 | 62 | 55 | 50 | Veil of Night (`wisdom_barrier`) |

Each also gets an English skill description and an English flavor text, in the style of the existing cards (a quoted sentence), `imageUrl: null`. The two mock files keep the same content, and a new test compares them (Section 7).

### 6. Simulation script `scripts/simulate-win-rate.mjs` (new)

The old `scripts/simulate-battle.mjs` stays untouched and untracked: it has Japanese comments and calls `applyPlayerAction`, which no longer exists, so it cannot run. The new script is a new file with a new name, so nothing of yours is overwritten.

```mermaid
flowchart TD
    A["gameReducer: START_NEW_GAME<br/>SET_CANDIDATE, ADD_MEMBER (mock lifeform)"] --> B["START_CHAPTER"]
    B --> C["CHOOSE_OPTION x2 (random choice type)"]
    C --> D{"party has 2 or more?"}
    D -->|Yes| E["PARTY_SELECT: choose by player type<br/>SELECT_BATTLE_MEMBER"]
    D -->|No| F["BATTLE (opponent drawn in CHOOSE_OPTION)"]
    E --> F
    F --> G["START_BATTLE<br/>then BATTLE_ACTION + FINISH_ROUND until the battle ends"]
    G --> H["record the result, SET_SCENE ADVENTURE"]
    H --> I["CHOOSE_OPTION x2 (the chapter ends: EVOLUTION)"]
    I --> J["SET_SCENE TOWN<br/>START_RECRUIT, SET_CANDIDATE, ADD_MEMBER while the party has fewer than 3"]
    J --> B
```

- **Rules come from the game.** The script dispatches the real actions to `gameReducer` and reads the state. It does not know any formula. It does the same thing that `ResultScene`, `TownScene`, and `EncounterScene` do (`SET_SCENE`, `START_RECRUIT`, `ADD_MEMBER`, `START_CHAPTER`).
- **Adventure.** 10 chapters; the adventure continues after a loss; the first Partner is one of the three mock lifeforms in turn; each town adds one more Partner (a random mock lifeform) until the party has three. Scene choices are drawn at random from the six choice types. The player uses the skill whenever the skill count is below two, otherwise attacks.
- **Player types.**
  - Best choice: for each Partner, `getRelation(partnerElement, opponentElement)`; pick `strong`, else `neutral`, else `weak`; ties go to the largest `hp × atk` of the Partner's card.
  - Random choice: a uniform pick of the party.
  - With one Partner there is no choice, and both types play the same way.
- **Randomness.** `Math.random` is replaced by a small seeded generator (`SEED`, default 1). The order of draws is fixed, so the same seed and the same `RUNS` give the same output. `crypto.randomUUID` is left as it is, because ids do not affect the result.
- **Output** (English, plain text), for each player type:
  - Win_Rate by chapter 1 to 10 (battles, wins, rate);
  - the average over chapters 2 to 10;
  - breakdowns for the same battles: by the Partner's skill effect, by Opponent card name, by the Partner's rarity, and by relation (Strong / Neutral / Weak), each with battles and Win_Rate. The relation table is not required; it is added because it shows directly whether the advantage matters.
- **Environment variables.** `RUNS` (default 20000), `SEED` (default 1). For tuning only: `CPU_SCALE_BASE`, `CPU_SCALE_STEP`, `CPU_SCALE_CAP`, `RARITY_SR_MUL`, `RARITY_SSR_MUL`, which overwrite `CPU_SCALE` and `RARITIES` in memory before the run. The game files are not changed by them.
- **Run:** `node scripts/simulate-win-rate.mjs`, with `RUNS=50000 SEED=7 node ...` in PowerShell written as `$env:RUNS=50000; node ...`.

Run time: 20,000 adventures × 2 player types × 10 chapters is about 400,000 battles of about 20 reducer calls each. This is expected to take about a minute. If it is much slower, the number of runs is the lever; the design does not add shortcuts that would copy rules.

### 7. UI

#### 7.1 `src/components/ElementRelation.jsx` and `.css` (new)

```jsx
/** Strong / Weak / Clash badge of a Partner's element against the Opponent's element. Nothing for a neutral relation */
export default function ElementRelation({ attackerElement, defenderElement }) {
  const relation = isClash(attackerElement, defenderElement) ? 'clash' : getRelation(attackerElement, defenderElement)
  if (relation === 'neutral') return null
  const text = { strong: 'Strong', weak: 'Weak', clash: 'Clash' }[relation]
  const title = {
    strong: "Your element is strong against the opponent's element",
    weak: "Your element is weak against the opponent's element",
    clash: 'Both sides deal extra damage',
  }[relation]
  return <span className={`element-relation element-relation--${relation}`} title={title}>{text}</span>
}
```

- A small pill: green (`--color-bond`) for Strong, red (`--color-power`) for Weak, and yellow (`--color-wisdom`) for Clash, with a text label so that color is not the only signal.
- A `title` explains each one. The Clash badge reads "Both sides deal extra damage".

#### 7.2 `PartySelectScene.jsx`

Inside each Partner button, between the card and the name, `<ElementRelation attackerElement={m.card.element} defenderElement={pendingCpuCard.element} />` (only while `pendingCpuCard` exists). The card size and the grid do not change. The extra line is one small pill, so the button grows by about 24 px; the list already wraps (`auto-fit, minmax(180px, 1fr)`), so there is no horizontal scroll at 360 px.

`light` against `dark` (and `dark` against `light`) shows "Clash" instead of "Strong", because the opponent's attacks on that Partner are also ×1.3. Every other Strong relation is one-way (the cycle), so "Strong" is true for the Partner only.

#### 7.3 `BattleScene.jsx`

No change. The new log lines are in `battle.log`, which the screen already shows (the last six lines). The longest line, "It's not very effective...", fits the log box.

## Data Models

### Battle state (`state.battle`)

Existing fields stay (`playerCard`, `cpuCard`, `playerFirst`, `isPlayerTurn`, `round`, `turn`, `log`, `skillUsed`, `status`, `started`). Only `buffs` changes shape:

```
buffs: {
  player: { barrierTurns: 0..1, surgeTurns: 0..1, boostTurns: 0..2 },
  cpu:    { barrierTurns: 0..1, surgeTurns: 0..1, boostTurns: 0..2 },
}
```

`playerFirst` is now updated at the start of every Round (it was fixed at creation). The battle is not saved, so this does not touch the save data. The multipliers are computed from the counters when they are needed.

### Save data

Unchanged. `VERSION` stays 3. The card's `element` is already saved. Changing `RARITIES` changes the stats that `refreshCard` calculates, and `refreshCard` runs again right before every battle, so an old save is not wrong.

### Opponent cards

Same shape as the existing three (`id`, `name`, `element`, `rarity`, `hp`, `atk`, `def`, `spd`, `skill { name, effect, description }`, `flavorText`, `imageUrl`).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The effectiveness multiplier is always 1.3, 1.0, or 0.8

*For any* two elements (the six elements and values outside the list), `getEffectiveness` returns 1.3, 1.0, or 0.8, and it returns 1.3 exactly when `getRelation` is `'strong'`, 0.8 exactly when it is `'weak'`.

**Validates: Requirements 2.2, 2.3, 2.4, 8.1**

### Property 2: Light and dark are Strong against each other

`getRelation('light', 'dark')` and `getRelation('dark', 'light')` are both `'strong'`, and neither `light` nor `dark` is Weak against any element, and no element of the cycle is related to them (neutral both ways). `isClash` is true for exactly these two ordered pairs and false for every other pair of the six elements.

**Validates: Requirements 2.4, 2.5**

### Property 3: Each element of the cycle is Strong against exactly one element and Weak against exactly one element

*For any* `e` in `water, fire, wind, earth`, among the six defenders there is exactly one for which `getRelation(e, defender)` is `'strong'` and exactly one for which it is `'weak'`.

**Validates: Requirements 2.1, 8.1**

### Property 4: Within the cycle, Strong for one side is Weak for the other

*For any* two elements `a` and `d` of the cycle, `getRelation(a, d) === 'strong'` if and only if `getRelation(d, a) === 'weak'`.

**Validates: Requirements 2.1, 2.3, 8.1**

### Property 5: Damage is at least 1 and follows the relation

*For any* attacker and defender stats, any elements, any skill effect other than `heal`, and any buff counters, `calcDamage` is an integer of at least 1. For the same stats and buffs, the damage of a Strong attack is at least the damage of a Neutral one, which is at least the damage of a Weak one.

**Validates: Requirements 2.6, 2.7, 8.1**

### Property 6: Without a speed buff, the order of every Round is the order of the plain speeds

*For any* two cards and any list of actions, in a battle where no side has used `speed_boost` or `bond_surge`, `playerFirst` after every `startRound` equals `playerCard.spd >= cpuCard.spd`.

**Validates: Requirements 1.7, 6.3**

### Property 7: The opponent of chapter 1 is never Strong against the first Partner

*For any* element of the Partner and any random draw, `pickCpuCard(0, [element])` returns a card whose element is not Strong against that element. After chapter 1 every card can be drawn.

**Validates: Requirements 4.5, 4.6, 8.4**

### Property 8: With neutral advantages and no buffs, the new engine plays like the old engine

*For any* cards whose elements are in a Neutral relation, whose skills are `power_strike` or `heal` (no buff), and any actions and rolls, the new engine gives the same log, HP, skill counts, and status as the frozen old engine, for both orders of play. (This is the existing equivalence property with its input narrowed as agreed.)

**Validates: Requirements 6.1, 8.6**

#### Property reflection

- Properties 1 to 4 all read the same small table, but each one catches a different mistake (a wrong value, a missing light/dark rule, a broken cycle, an asymmetry), so they stay separate tests.
- Property 5 includes the monotonic claim (Strong ≥ Neutral ≥ Weak) because rounding could break it if the multiplier were applied before a rounding step.
- The buffs are not given random properties: their rules are about exact timing, which is clearer as concrete examples (Section Testing Strategy).

## Error Handling

- An unknown element gives a neutral relation, so a battle never throws because of an element.
- A card without `skill.effect` is not a case that exists today (cards always have a skill); the engine keeps its current assumptions.
- `finishRound`, `startRound`, and `beginBattle` keep their guards, so repeated steps do nothing.
- The simulation stops a battle after 200 steps and counts it as a loss with a warning in the output, so a bug in the engine cannot make it loop forever.
- The simulation fails with a clear message when an environment variable is not a number.

## Testing Strategy

All tests are in the existing style (Vitest, fast-check with `numRuns` of 100 or more, comments in English) and need no server or AWS.

| Test file | Content |
|---|---|
| `src/systems/elements.test.js` (new) | Properties 1 to 4, `isClash`, and concrete rows of the chart |
| `src/systems/battleEngine.test.js` | Property 5, Property 6, Property 8 (the old equivalence property, narrowed); buff examples; log lines; the order change |
| `src/systems/gameState.test.js` | Property 7; `pickCpuCard` pool after chapter 1; `CHOOSE_OPTION` passes the party's elements |
| `src/components/ElementRelation.test.js` (new) | Strong, Weak, Clash (with its `title`), and nothing, with `renderToStaticMarkup` |
| `src/systems/mockData.test.js` (new) | All six elements among the opponents; each new card is complete |
| `server/mockData.test.js` (new) | The opponents in `server/mockData.js` equal those in `src/systems/mockData.js` |

Buff examples (Requirement 8.2), each for both orders of play:

- Barrier: the next damage the user takes is half; the second one is not; the user's own damage is not changed; with a skill the damage is also halved; it ends at the user's next action.
- Speed boost: with the CPU first by plain speed and a user speed that becomes higher with ×1.5, the next Round starts with the user; the Round after that too; the third Round returns to the CPU first. With the user already first by plain speed, the order does not change.
- Bond surge: the next opponent action is reduced by the defense ×1.2, the user's next attack is ×1.2, the order check uses ×1.2; the skill's own damage is the same as without the buff; nothing is left after the user's next action.
- Using the same skill twice in a row restarts the counter and does not stack.
- A new battle starts with all counters at zero.

Log examples (Requirement 8.3): a Strong attack adds "It's super effective!" right after the damage line, a Weak attack adds "It's not very effective...", a Neutral attack and a `heal` add nothing; the defeat line comes after the effectiveness line.

Changes to the existing tests (reported per task, Requirement 8.5):

- `battleEngine.test.js`, the concrete numbers use cards with the same element, so they stay valid. The tests that read the buff fields (`buffs.player.atkMul` and so on) are the ones whose expectations change, because the fields are replaced by counters.
- The old-engine equivalence property narrows its inputs (Property 8): the card generator draws elements from a neutral pair and skills from `power_strike` and `heal`. The frozen old engine in `src/systems/fixtures` is not changed.
- `gameState.test.js` keeps its tests. The ones that fix who acts first by choosing Ironwall Golem (spd 20) and Windblade Sylph (spd 95) stay valid, because those speeds do not move.

## Tuning procedure

1. Run the simulation with the starting values (the current game plus the six opponents, advantages, and fixed buffs) and record the result as "before". The very first "before" is of the current `master` rules where possible; where the old script cannot run, the starting values with the new rules are the baseline, and this is stated in the report.
2. Search only `CPU_SCALE` (`base`, `step`, `cap`, and the shape if a straight line cannot fit) and `RARITIES.SR.mul` and `RARITIES.SSR.mul`, with the environment overrides, and a fixed seed so that two runs can be compared. Start from chapter 1 (only `base` matters there), then tune the slope and the cap for chapters 2 to 10, then the rarity.
3. Put the chosen values into `gameState.js` and `cardGenerator.js` and run the simulation with at least 20,000 adventures and two different seeds. Record "after".
4. Check Requirement 5.2 to 5.4 (from chapter 2 on: the best choice 75–86% and the random choice 58–70%, relaxed after the first tuning; chapter 1 75–85%; a difference of at least 5 points). If a target cannot be reached with only these numbers, stop, change nothing else, and report the chapters, the Win_Rate, and the likely cause (Requirement 5.6).

The first tuning with the ranges 75–85% and 60–70% could not be inside with both seeds. The growth stage breakdown of the simulation (`By growth stage of the partner sent into battle`) showed the main cause: in chapters 2 to 10 the best choice sends an ultimate partner into about 46% of the battles and the random choice into about 11%, because only the partner sent into battle evolves and a partner met in town starts at the first stage. The element multipliers had little effect on the difference (1.15 / 0.9 instead of 1.3 / 0.8 lowered it by about 1 point), so the targets were relaxed instead.

Known risks that the report would name if they occur:

- In chapter 2 the party has only two Partners, so the Best_Choice_Player has little to choose from, and the 5-point difference may be hard to reach there.
- From chapter 5 on, the stage multiplier of the Partner (×1.6 at the last stage) and the stats up to 100 grow faster than a capped `scale`. The cap may have to be higher than 1.6.
- A very strong `light` or `dark` opponent is dangerous for a `dark` or `light` Partner (both ×1.3). The base stats of the opponents are fixed by the requirements, so this is balanced only through `scale`.

## Documentation

- `product.md`: the Battle section (the element chart and the multipliers, the order check with speed buffs, the buffs counted in actions, the barrier for skills), the opponent table (six cards), the CPU strength formula with the final numbers, the chapter 1 opponent rule, the rarity multipliers; the section "Buff intent and current behavior (known defect)" is replaced by a section that describes how the buffs work now.
- `structure.md`: `elements.js`, `ElementRelation.jsx`, `scripts/simulate-win-rate.mjs`, and the new tests.
- `tech.md`: the command and the environment variables of the simulation.
- `README.md`: a short "Win rate simulation" section with the command.
