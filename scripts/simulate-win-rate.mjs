// Win rate simulation.
//
// It plays whole adventures with the game's own reducer (gameReducer) and engine, so that the numbers always follow the current rules:
// round-based battles, a lost battle does not end the adventure, the party gains one partner in each town (up to three),
// element advantages, and the partner is chosen on the party select screen when the party has two or more partners.
//
// Run:        node scripts/simulate-win-rate.mjs
// PowerShell: $env:RUNS = 50000; $env:SEED = 7; node scripts/simulate-win-rate.mjs
//
// Environment variables:
//   RUNS  number of adventures for each player type (default 20000)
//   SEED  seed of the random number generator (default 1). The same RUNS and SEED give the same output.
// For tuning only (they overwrite the numbers in memory; the game files are not changed):
//   CPU_SCALE_BASE, CPU_SCALE_STEP, CPU_SCALE_CAP, RARITY_SR_MUL, RARITY_SSR_MUL, ELEMENT_STRONG_MUL, ELEMENT_WEAK_MUL
//
// Simplifications of the simulated player:
// - The choice of each scene is drawn at random from the six choice types (CHOICE_EFFECTS).
// - In a battle, the skill is used whenever one is left, otherwise Attack.
// - The first partner is one of the three mock lifeforms in turn, and every partner met in town is a random mock lifeform.
// - Two player types choose the partner for the battle: "best" (by the element relation to the opponent) and "random".

import { gameReducer, initialState, CPU_SCALE, TOTAL_SCENES, MAX_PARTY } from '../src/systems/gameState.js'
import { RARITIES, STAGES } from '../src/systems/cardGenerator.js'
import { CHOICE_EFFECTS } from '../src/systems/lifeformLogic.js'
import { MOCK_LIFEFORMS } from '../src/systems/mockData.js'
import { getRelation, isClash, EFFECTIVENESS } from '../src/systems/elements.js'

const MAX_CHAPTERS = 10
/** A battle that has not ended after this many rounds is counted as a loss (this only guards against a bug that would loop forever) */
const ROUND_GUARD = 200
const CHOICE_TYPES = Object.keys(CHOICE_EFFECTS)

// ---------- environment ----------

/** Read a number from an environment variable, or stop with a clear message */
function numberFromEnv(name, fallback, { integer = false, min = -Infinity } = {}) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isFinite(value) || (integer && !Number.isInteger(value)) || value < min) {
    console.error(`Invalid value for ${name}: "${raw}" (expected ${integer ? 'an integer' : 'a number'}${min > -Infinity ? ` of at least ${min}` : ''}).`)
    process.exit(1)
  }
  return value
}

const RUNS = numberFromEnv('RUNS', 20000, { integer: true, min: 1 })
const SEED = numberFromEnv('SEED', 1, { integer: true })

// Overrides for tuning
CPU_SCALE.base = numberFromEnv('CPU_SCALE_BASE', CPU_SCALE.base, { min: 0 })
CPU_SCALE.step = numberFromEnv('CPU_SCALE_STEP', CPU_SCALE.step, { min: 0 })
CPU_SCALE.cap  = numberFromEnv('CPU_SCALE_CAP', CPU_SCALE.cap, { min: 0 })
RARITIES.SR.mul  = numberFromEnv('RARITY_SR_MUL', RARITIES.SR.mul, { min: 0 })
RARITIES.SSR.mul = numberFromEnv('RARITY_SSR_MUL', RARITIES.SSR.mul, { min: 0 })
EFFECTIVENESS.strong = numberFromEnv('ELEMENT_STRONG_MUL', EFFECTIVENESS.strong, { min: 0 })
EFFECTIVENESS.weak   = numberFromEnv('ELEMENT_WEAK_MUL', EFFECTIVENESS.weak, { min: 0 })

// ---------- random numbers ----------

/** A small seeded random number generator (mulberry32) */
function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)]

// ---------- player types ----------

/** The rank of a partner against the opponent: Strong 2, Neutral 1, Weak 0 */
const RELATION_RANK = { strong: 2, neutral: 1, weak: 0 }

/** Best choice: a Strong partner, else a Neutral one, else a Weak one. Ties go to the largest hp x atk */
function chooseBest(state) {
  const opponentElement = state.pendingCpuCard.element
  let best = 0
  let bestKey = null
  state.party.forEach((member, index) => {
    const key = [RELATION_RANK[getRelation(member.card.element, opponentElement)], member.card.hp * member.card.atk]
    if (bestKey === null || key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) {
      best = index
      bestKey = key
    }
  })
  return best
}

/** Random choice: any partner with the same probability */
const chooseRandom = (state) => Math.floor(Math.random() * state.party.length)

const PLAYERS = [
  { id: 'best', label: 'Best choice (chooses the partner by the element relation to the opponent)', choose: chooseBest },
  { id: 'random', label: 'Random choice (chooses the partner at random)', choose: chooseRandom },
]

// ---------- results ----------

/** battles and wins, by chapter and by a key */
const newTally = () => ({ battles: 0, wins: 0 })

function newResults() {
  return {
    chapters: Array.from({ length: MAX_CHAPTERS + 1 }, newTally),
    late: { skill: new Map(), opponent: new Map(), rarity: new Map(), relation: new Map(), stage: new Map() },   // chapters 2 to 10
    all:  { skill: new Map(), opponent: new Map(), rarity: new Map(), relation: new Map(), stage: new Map() },   // chapters 1 to 10
    stuck: 0,
  }
}

function add(tally, win) {
  tally.battles += 1
  if (win) tally.wins += 1
}

function addToMap(map, key, win) {
  if (!map.has(key)) map.set(key, newTally())
  add(map.get(key), win)
}

/** What the battle looked like when it started */
function describeBattle(battle) {
  const { playerCard, cpuCard } = battle
  const relation = isClash(playerCard.element, cpuCard.element) ? 'clash' : getRelation(playerCard.element, cpuCard.element)
  // The growth stage of the partner sent into battle, as '<index> <id>' so that the rows sort in order
  const stage = `${playerCard.stage} ${STAGES[playerCard.stage]?.id ?? 'unknown'}`
  return { skill: playerCard.skill.effect, opponent: cpuCard.name, rarity: playerCard.rarity, relation, stage }
}

function record(results, chapter, info, win) {
  add(results.chapters[chapter], win)
  for (const group of ['skill', 'opponent', 'rarity', 'relation', 'stage']) {
    addToMap(results.all[group], info[group], win)
    if (chapter >= 2) addToMap(results.late[group], info[group], win)
  }
}

// ---------- one adventure ----------

const dispatch = (state, type, payload) => gameReducer(state, { type, payload })

/** Meet a partner (the first partner, or one in town) and add it to the party */
function recruit(state, lifeform) {
  return dispatch(dispatch(state, 'SET_CANDIDATE', structuredClone(lifeform)), 'ADD_MEMBER')
}

/** Fight the battle on the road to the end. Returns the state and whether the player won */
function fight(state, results) {
  state = dispatch(state, 'START_BATTLE')
  for (let round = 0; state.battle.status === 'ongoing'; round++) {
    if (round >= ROUND_GUARD) {
      results.stuck += 1
      return { state, win: false }
    }
    const action = state.battle.skillUsed.player < 2 ? 'skill' : 'attack'
    state = dispatch(dispatch(state, 'BATTLE_ACTION', action), 'FINISH_ROUND')
  }
  return { state, win: state.battle.status === 'playerWin' }
}

function playAdventure(player, firstLifeformIndex, results) {
  let state = dispatch(initialState, 'START_NEW_GAME')
  state = recruit(state, MOCK_LIFEFORMS[firstLifeformIndex])

  for (let chapter = 1; chapter <= MAX_CHAPTERS; chapter++) {
    state = dispatch(state, 'START_CHAPTER', { destination: 'Misty Forest' })
    for (let scene = 0; scene < TOTAL_SCENES; scene++) {
      state = dispatch(state, 'CHOOSE_OPTION', { choiceId: 'a', choiceType: pickRandom(CHOICE_TYPES), choiceText: 'A choice' })
      if (state.scene === 'PARTY_SELECT') state = dispatch(state, 'SELECT_BATTLE_MEMBER', { index: player.choose(state) })
      if (state.scene === 'BATTLE') {
        const info = describeBattle(state.battle)
        const fought = fight(state, results)
        record(results, chapter, info, fought.win)
        state = dispatch(fought.state, 'SET_SCENE', 'ADVENTURE') // The result screen goes back to the adventure
      }
    }
    // The chapter has ended (EVOLUTION), and the player goes to the town and may meet a partner
    state = dispatch(state, 'SET_SCENE', 'TOWN')
    if (state.party.length < MAX_PARTY) {
      state = dispatch(state, 'START_RECRUIT')
      state = recruit(state, pickRandom(MOCK_LIFEFORMS))
    }
  }
}

// ---------- output ----------

const pct = (wins, battles) => (battles === 0 ? '   -  ' : `${((wins / battles) * 100).toFixed(1)}%`.padStart(6))

function printChapters(results) {
  console.log('Chapter  Battles    Wins  Win rate')
  for (let chapter = 1; chapter <= MAX_CHAPTERS; chapter++) {
    const t = results.chapters[chapter]
    console.log(`${String(chapter).padStart(7)}  ${String(t.battles).padStart(7)}  ${String(t.wins).padStart(6)}  ${pct(t.wins, t.battles)}`)
  }
  const late = results.chapters.slice(2).reduce((sum, t) => ({ battles: sum.battles + t.battles, wins: sum.wins + t.wins }), { battles: 0, wins: 0 })
  console.log(`Average of chapters 2 to 10: ${pct(late.wins, late.battles).trim()} (${late.wins} wins in ${late.battles} battles)`)
  if (results.stuck > 0) console.log(`WARNING: ${results.stuck} battles did not end within ${ROUND_GUARD} rounds and were counted as losses.`)
}

function printBreakdown(title, all, late) {
  console.log(`\n${title}`)
  const keys = [...all.keys()].sort()
  const width = Math.max(...keys.map((key) => key.length), 8)
  const totalAll = [...all.values()].reduce((sum, t) => sum + t.battles, 0)
  const totalLate = [...late.values()].reduce((sum, t) => sum + t.battles, 0)
  console.log(`${'Group'.padEnd(width)}  Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate`)
  for (const key of keys) {
    const a = all.get(key)
    const l = late.get(key) ?? newTally()
    console.log(`${key.padEnd(width)}  ${String(a.battles).padStart(7)}  ${pct(a.battles, totalAll)}  ${pct(a.wins, a.battles)}  ${String(l.battles).padStart(24)}  ${pct(l.battles, totalLate)}  ${pct(l.wins, l.battles)}`)
  }
}

// ---------- main ----------

console.log(`Win rate simulation: ${RUNS} adventures for each player type, ${MAX_CHAPTERS} chapters, seed ${SEED}`)
console.log(`CPU scale: base ${CPU_SCALE.base}, step ${CPU_SCALE.step}, cap ${CPU_SCALE.cap}`)
console.log(`Rarity multipliers: R ${RARITIES.R.mul}, SR ${RARITIES.SR.mul}, SSR ${RARITIES.SSR.mul}`)
console.log(`Element multipliers: strong ${EFFECTIVENESS.strong}, weak ${EFFECTIVENESS.weak}`)

for (const player of PLAYERS) {
  Math.random = seededRandom(SEED) // Every player type starts from the same seed
  const results = newResults()
  for (let run = 0; run < RUNS; run++) playAdventure(player, run % MOCK_LIFEFORMS.length, results)

  console.log(`\n=== ${player.label}`)
  printChapters(results)
  printBreakdown('By skill of the partner (effect)', results.all.skill, results.late.skill)
  printBreakdown('By opponent card', results.all.opponent, results.late.opponent)
  printBreakdown('By rarity of the partner card', results.all.rarity, results.late.rarity)
  printBreakdown('By element relation of the partner to the opponent (clash = light and dark)', results.all.relation, results.late.relation)
  printBreakdown('By growth stage of the partner sent into battle (the share is the distribution of the stages)', results.all.stage, results.late.stage)
}
