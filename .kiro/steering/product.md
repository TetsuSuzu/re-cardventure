# Product overview (Re:Cardventure)

A browser game that combines a text adventure with card battles. The player takes an AI lifeform "partner" on chapter-by-chapter adventures, grows its stats through choices, and the partner evolves each time the party reaches a town. There is no clear condition or ending; the player repeats chapters endlessly to raise the score.

> The source of truth for the specification is the code in `src/systems/` and `server/`. `README.md` and `docs/` still contain old descriptions (the CARD_REVEAL scene, card generation at the end of an adventure, CSS Modules, the text model still being Claude 3.5 Sonnet, and so on). When they differ, the code takes priority.

## Game flow

Values of `state.scene`: `TITLE / ENCOUNTER / ADVENTURE / PARTY_SELECT / BATTLE / RESULT / EVOLUTION / TOWN` (`SCENES` in `src/App.jsx`)

```
TITLE → ENCOUNTER (meet the first partner) → ADVENTURE
  ADVENTURE: 1 chapter = 4 scenes (TOTAL_SCENES). Battle on the road once 2 scenes are done (BATTLE_AT_SCENE)
    2 or more partners in the party → PARTY_SELECT (show the opponent first) → BATTLE → RESULT → ADVENTURE
    1 partner in the party          → BATTLE → RESULT → ADVENTURE
  After 4 scenes → EVOLUTION (arrive in town, evolve) → TOWN
TOWN: pick a destination and go to the next chapter / meet a companion (ENCOUNTER, recruiting) / back to the title
```

- There is no game over even after a loss, and the adventure continues. The score never decreases. In a chapter that is lost, only the 300 points per win are not added.
- `App.jsx` passes through three gates before rendering: API health check (MaintenanceScene) → login (LoginScene) → each scene.
- When the party has 2 or more partners, at the point the 2nd scene is chosen (`CHOOSE_OPTION`), the opponent for the battle on the road (a CPU card) is drawn first and held in `state.pendingCpuCard`, and `PARTY_SELECT` shows it as "Opponent". When a partner is chosen, `startBattle` fights with the same card (same id and same stats) and resets `pendingCpuCard` to `null` (`START_CHAPTER` also resets it to `null`). When the party has 1 partner, `startBattle` draws the opponent on the spot.

## Partners (lifeform + card)

- The party `party` is an array of `{ lifeform, card }`. The limit is `MAX_PARTY = 3`. The last remaining partner cannot be released.
- `state.card` / `state.lifeform` mirror `party[activeIndex]`. `syncActive` at the end of the reducer writes them back to the party.
- Only the partner that was sent into battle in that chapter (the one at `activeIndex`) evolves.
- The right panel of the adventure screen (`LifeformPanel`) shows the card image of the partner that will fight (`card.imageUrl`; the element icon if there is none) and the heading "Next Battle Partner". When there are other partners, it lines up their names and element icons in small size below the panel as "Also in your party".

### Lifeform stats and choices
- stats: `power / speed / wisdom / bond` (clamped to 10–100). The initial values are 50 for all four in API mode (`server/routes/story.js`). In mock mode they differ per lifeform (in the order power / speed / wisdom / bond, Aurelis is 50 / 50 / 50 / 50, Mirelle is 40 / 60 / 60 / 40, and Brannoch is 70 / 30 / 40 / 60).
- Each adventure choice type (`brave / wise / swift / bond / cautious / wild`) changes the stats and traits (`CHOICE_EFFECTS` in `lifeformLogic.js`). Traits have no duplicates and there are at most 5 (a 6th and later are not added).

  | Choice type | power | speed | wisdom | bond | Trait added |
  |---|---|---|---|---|---|
  | `brave` | +14 | +5 | -4 | +3 | `brave` |
  | `wise` | -4 | -4 | +16 | +5 | `wise` |
  | `swift` | +3 | +16 | -4 | -3 | `swift` |
  | `bond` | -4 | +3 | +5 | +16 | `bond` |
  | `cautious` | -5 | -5 | +8 | +8 | `cautious` |
  | `wild` | +16 | +8 | -8 | -5 | `wild` |

- Traits are held as internal identifiers (Trait_Id), and the display name is looked up in `TRAIT_NAMES` in `displayNames.js`.

  | Identifier | Display name |
  |---|---|
  | `brave` | Brave |
  | `wise` | Sage |
  | `swift` | Swift |
  | `bond` | Bonded |
  | `cautious` | Cautious |
  | `wild` | Wild |
  | `lone` | Lone (the default when there is no trait. Used only as a prefix of the card name) |

- Elements are internal identifiers (Element_Id) `fire / water / wind / earth / light / dark` (display names Fire / Water / Wind / Earth / Light / Dark). `determineElement` decides the element. Order of judgment: power and speed ≥70 → `fire`, wisdom and bond ≥70 → `dark`, total <200 → `earth`, otherwise the stat with the highest value (power→`fire`, speed→`wind`, wisdom→`light`, bond→`water`).
- Display names, element icons, and element colors come from the tables in `src/systems/displayNames.js` (`getDisplayName(category, id)`). The logic layer handles only identifiers.

### Cards
- Growth stage (grows through adventures): `hatchling` (Hatchling) ×1.0 → `juvenile` (Juvenile) ×1.12 → `adult` (Adult) ×1.25 → `perfect` (Perfect) ×1.4 → `ultimate` (Ultimate) ×1.6 (`STAGES`, `MAX_STAGE = 4`). `card.stage` is an index from 0 to 4. It goes up by one stage each time the party arrives in town.
- Rarity (a gacha at birth, never changes for life): R ×1.0 (weight 60) / SR ×1.08 (30) / SSR ×1.16 (10). The descriptions shown in the display are R = Common, SR = Rare, SSR = Super Rare (`RARITY_NAMES`).
- Individual variance `variance`: hp/atk/def/spd are each decided at birth within 0.92–1.08.
- Stats are recalculated in `refreshCard` (`mul = stage.mul × rarity.mul`):
  - hp = (70 + bond×1.4) × variance × mul
  - atk = (10 + power×0.8) × variance × mul
  - def = (5 + wisdom×0.5) × variance × mul
  - spd = (10 + speed×0.7) × variance × mul
- The skill is decided by the highest stat (on a tie, the earlier one in the order power → speed → wisdom → bond): power=Blazing Strike (`power_strike`) / speed=Gale Step (`speed_boost`) / wisdom=Sage’s Ward (`wisdom_barrier`) / bond=Bond Surge (`bond_surge`). The default names and descriptions are in `SKILL_DEFAULTS` in `displayNames.js`. The AI-generated skill name and description are used only while the effect is the same.

## Battle (`battleEngine.js`)

- Round-based 1 vs 1. In one round the player chooses "Attack" or "Skill", and then both sides act once. The order inside a round is fixed when the battle is created: the player acts first if `playerCard.spd >= cpuCard.spd`, otherwise the CPU acts first. So a CPU that acts first plays CPU → player → CPU → player → … Each side can use a skill up to 2 times per battle. If a side is defeated inside a round, the battle ends there and the other side does not act.
- The battle does not start by itself, and a round is played in steps (rules in `battleEngine.js`, waiting in `BattleScene.jsx`). The battle screen shows an encounter message ("Chapter N · Encounter" and "⚔️ <opponent name> Appears!"), both sides at full HP, and who acts first. `initBattle` creates this state (`started: false`). The player presses "Start Battle", which dispatches `START_BATTLE` and runs `beginBattle`; nobody acts, and the header shows "⚔️ Your Turn". When the player chooses an action, `BATTLE_ACTION` runs `startRound`, and the side that acts first acts. After `CPU_DELAY_MS` (1.2 seconds) in `BattleScene`, `FINISH_ROUND` runs `finishRound`, the other side acts, and the round ends ("⚔️ Your Turn" again). While the round is open the buttons are disabled and the header shows who is up next ("⏳ Opponent's Turn" or "⚔️ Your Move"). `startRound` is ignored while a round is open, and `finishRound` is ignored when no round is open, so no action is processed twice.
- Mitigation rate `100 / (100 + def)`. A normal attack deals `atk × mitigation rate` (halved under a barrier, minimum 1). `power_strike` deals `atk × 1.3` and pierces half of def.
- Skills other than `power_strike` (`speed_boost` / `wisdom_barrier` / `bond_surge`) deal damage with the same formula as a normal attack (a barrier does not apply) and apply a buff at the same time.
- Skill buffs (see "Buff intent and current behavior" below for the intent and the current behavior).
- The CPU uses a skill when it has skills left and either its HP ratio is <0.35 or a 30% chance hits.
- The CPU card is drawn from the 3 cards in `mockData.js`, and `scale = min(1.6, 0.88 + 0.12 × chapters cleared)` is multiplied into hp/atk/def (not into spd or the skill. Tuned to aim at a win rate of about 65% in chapter 1). The table below shows the base values before multiplying by `scale`.

  | Card | Element | Rarity | HP | ATK | DEF | SPD | Skill (effect) |
  |---|---|---|---|---|---|---|---|
  | Ironwall Golem | `earth` | R | 150 | 58 | 70 | 20 | Bedrock Guard (`wisdom_barrier`) |
  | Windblade Sylph | `wind` | SR | 110 | 66 | 30 | 95 | Gale Flurry (`speed_boost`) |
  | Freya, the Flame Empress | `fire` | SR | 130 | 58 | 40 | 65 | Inferno Surge (`power_strike`) |

- Currently unused: the `heal` effect branch (there is no heal skill in `SKILL_MAP` in `cardGenerator.js`).

### Buff intent and current behavior (known defect)

The cause is that `playerAct` / `cpuAct` call `tickBuffs` for both sides on every single action. In addition, `tickBuffs` computes `atkMul` / `defMul` / `spdMul` from the value before the turn count is decremented. A 1-turn buff expires right after the action that used the skill. `atkMul` is updated after the damage calculation at the time the skill is used. The following is the behavior as read from `battleEngine.js` and has not been verified on a real machine. The same applies when the CPU side uses a skill.

- `wisdom_barrier` (Sage’s Ward)
  - Intent: halves the damage taken by the user for 1 turn.
  - Current: has no effect. `tickBuffs` right after `barrierTurns = 1` is set returns it to 0, so `barrierTurns > 0` does not hold when the opponent attacks.
  - Note: even if it did remain, the halving applies only to normal attacks (there is no barrier handling in the skill branch of `calcDamage`).
- `speed_boost` (Gale Step)
  - Intent: raises speed greatly for 2 turns.
  - Current: has no effect. `boostTurns` and `spdMul` (×1.5) are updated, but `spdMul` is not referenced anywhere other than the initialization and the update in `tickBuffs`. The decision of who acts first only compares the plain card `spd` in `initBattle`.
- `bond_surge` (Bond Surge)
  - Intent: raises all parameters for 1 turn (atk, def, and spd ×1.2).
  - Current: only partly works.
    - atk: has no effect. `atkMul` becomes 1.2 after the skill's damage calculation, and returns to 1 at the opponent's next action (`tickBuffs` is applied to both sides). So it is not used for the user's own attack damage.
    - def: works. `defMul` ×1.2 applies to the opponent's one attack right after, and it expires at `tickBuffs` of that action.
    - spd: has no effect (`spdMul` is not referenced).
- `power_strike` (Blazing Strike) is not a buff but a single hit of damage (`atk × 1.3`, piercing half of def), and works as intended.
- The skill descriptions, including AI-generated ones, describe the effects as intended above. Note that they differ from the actual effects.

## Town and score

- Each time the party arrives in town, there is one encounter with a companion (`recruitAvailable`). In the town right after resuming from a save, one encounter is also possible (`LOAD_GAME` sets it to `true`). When the party is full, the player must choose a partner to release.
- There are 3 destinations (Misty Forest / Scorching Desert / Frozen Pass. `DESTINATIONS` in `TownScene.jsx`, with ids `forest` / `desert` / `peak`). When one is chosen, the display name (such as `Misty Forest`, not the id) is passed as `destination` of `START_CHAPTER`. In mock mode, the scene content does not differ by destination.
- Chapter score = `chapterWins × 300 + 500 + stage after evolution × 200` (added to `score` on arrival in town. Never subtracted).
  - +300 per win. There is one battle on the road per chapter, so a win gives +300 and a loss gives +0. The base +500 and the addition for the stage after evolution are added regardless of win or loss.

## Save, authentication, and maintenance

- Save: localStorage key `re-cardventure:save:v1`, data `version: 3`. Old data whose `version` does not match (including v1 and v2) is not loaded but discarded, and a new game starts (there is no migration). Autosaved on arrival in town and at the start of a chapter. Resuming always starts from a town. When the storage capacity is exceeded, image URLs are dropped and the save is retried.
- Login: if `VITE_LOGIN_PASSWORD` is not set, there is no password. The check is done on the client side and is only a simple gate included in the build output (the authenticated flag is sessionStorage `rcv_auth`).
- Maintenance: in API mode, when `/api/health` fails, MaintenanceScene is shown. The screen shows only a generic message "The game is temporarily unavailable. Please try again later." and a retry button (Retry), and does not show business hours or the time zone. On the infrastructure side, EventBridge runs ECS only on weekdays (excluding holidays) from 9:00 to 21:00 JST (`infra/schedule.yaml`).

## AI generation

- All UI text is in English. The prompts to the AI (`server/prompts.js`) are also in English, and the AI output (lifeform names, scenes, card text) is in English. The mock data (`src/systems/mockData.js`, `server/mockData.js`) is also in English. The AI is made to return the element and the choice type as internal identifiers, and the server side (`sanitizeElement` / `sanitizeChoiceType` in `server/validators.js`) corrects them against an allow list.
- Generation targets: lifeforms, adventure scenes (title, body, 3 choices), card name / flavor / skill text, card images, and illustrations.
- Adventure scene illustrations (API mode only): right after the body text arrives, one request is made per scene from that scene's title and body (`illustrationService.js`). If the response arrives while the player is still in that scene, it is shown; a response that arrives after the scene has changed is discarded. While it is being generated, "Generating illustration…" is shown. The illustration that was shown is kept in the adventure log as `illustrationUrl` through the payload of `CHOOSE_OPTION` when a choice is made.
- In mock mode (`VITE_USE_MOCK` is anything other than `'false'`), the AI is not used and the game runs on the fixed data in `src/systems/mockData.js`. When the API fails, both the server and the frontend fall back to the mock.
