import { applyChoice, determineElement } from './lifeformLogic.js'
import { initBattle, beginBattle, startRound, finishRound } from './battleEngine.js'
import { MOCK_CPU_CARDS } from './mockData.js'
import { createPartnerCard, refreshCard, evolveCard, MAX_STAGE } from './cardGenerator.js'
import { getRelation } from './elements.js'

/** Number of scenes per chapter */
export const TOTAL_SCENES = 4
/** The battle on the road starts when this many scenes are done */
export const BATTLE_AT_SCENE = 2
/** Upper limit of cards in the party */
export const MAX_PARTY = 3

/**
 * Flow of screens:
 *   TITLE → ENCOUNTER (meet the first partner) → ADVENTURE ⇄ PARTY_SELECT/BATTLE/RESULT (on the road) → EVOLUTION (arrive in town, evolve)
 *   → TOWN (town. Add or release partners) → ADVENTURE (next chapter) …
 *
 * The party (party) is an array of { lifeform, card }.
 * state.card / state.lifeform are a mirror of "the partner sent into battle (activeIndex)",
 * and are written back to the party side by syncActive at the end of gameReducer.
 */
export const initialState = {
  scene: 'TITLE',
  party: [],               // the partners in the party [{ lifeform, card }] (at most MAX_PARTY)
  activeIndex: 0,          // position in party of the partner sent into battle
  lifeform: null,          // = party[activeIndex].lifeform (mirror)
  card: null,              // = party[activeIndex].card (mirror; this is the one card that evolves)
  candidate: null,         // companion candidate during an encounter { lifeform, card }
  recruiting: false,       // whether it is an encounter in town (if false, the first encounter)
  recruitAvailable: false, // whether you can meet someone in the current town (once each time you arrive in town)
  adventureLog: null,      // adventure log of the current chapter
  currentSceneIndex: 0,
  currentSceneData: null,
  isLoading: false,
  error: null,
  battle: null,
  pendingCpuCard: null,    // opponent of the battle on the road shown first on the party select screen (used and cleared when the battle starts)
  battleDone: false,       // whether the battle on the road of the current chapter is done
  chaptersCleared: 0,      // number of chapters cleared (used for difficulty and display)
  destination: null,       // current destination
  wins: 0,                 // total wins
  chapterWins: 0,          // wins in the current chapter
  score: 0,
  evolution: null,         // evolution and chapter-clear info at the time of arriving in town
}

/**
 * How strong the CPU is in each chapter: scale = min(cap, base + step * chaptersCleared).
 * The scale multiplies hp, atk and def of the opponent. An exported object, so that the win rate simulation can try other numbers.
 * Tuned with scripts/simulate-win-rate.mjs (see .kiro/specs/battle-balance-and-elements/balance-results.md). The cap does not bind
 * in the first 10 chapters (the scale of chapter 10 is 1.84); it keeps later chapters from growing without limit.
 */
export const CPU_SCALE = { base: 0.94, step: 0.10, cap: 2.0 }

/**
 * Draw the opponent of the battle on the road. The further the chapters progress, the stronger the CPU gets (CPU_SCALE).
 * In chapter 1 (chaptersCleared = 0), an opponent whose element is Strong against the element of a partner is not drawn,
 * so that the first battle is not lost by the choice of the opponent alone. After that, every opponent can be drawn.
 */
export function pickCpuCard(chaptersCleared, partnerElements = []) {
  let pool = MOCK_CPU_CARDS
  if (chaptersCleared === 0) {
    const safe = MOCK_CPU_CARDS.filter((card) => !partnerElements.some((element) => getRelation(card.element, element) === 'strong'))
    if (safe.length > 0) pool = safe
  }
  const base = pool[Math.floor(Math.random() * pool.length)]
  const scale = Math.min(CPU_SCALE.cap, CPU_SCALE.base + CPU_SCALE.step * chaptersCleared)
  return {
    ...base,
    hp:  Math.round(base.hp  * scale),
    atk: Math.round(base.atk * scale),
    def: Math.round(base.def * scale),
  }
}

/** The elements of the cards in the party (used to draw the opponent) */
const partyElements = (party) => party.map((member) => member.card.element)

const newAdventureLog = () => ({ id: crypto.randomUUID(), startedAt: new Date().toISOString(), scenes: [] })

/** Copy the partner at activeIndex into state.card / state.lifeform */
function mirrorActive(state, index) {
  const member = state.party[index]
  if (!member) return state
  return { ...state, activeIndex: index, card: member.card, lifeform: member.lifeform }
}

/** Write the changes of state.card / state.lifeform back to the party side */
function syncActive(state) {
  const { party, activeIndex, card, lifeform } = state
  if (!party?.length || !card || !lifeform) return state
  const current = party[activeIndex]
  if (!current || (current.card === card && current.lifeform === lifeform)) return state
  return {
    ...state,
    party: party.map((m, i) => (i === activeIndex ? { lifeform, card } : m)),
  }
}

/** Start the battle on the road (the partner sent out is state.card) */
function startBattle(state) {
  const card = refreshCard(state.card, state.lifeform)
  // If there is an opponent drawn in advance, use it; otherwise draw it here
  const cpuCard = state.pendingCpuCard ?? pickCpuCard(state.chaptersCleared, partyElements(state.party))
  return {
    ...state,
    card,
    pendingCpuCard: null,
    battle: initBattle(card, cpuCard),
    battleDone: true,
    scene: 'BATTLE',
  }
}

/** Store the battle after a step, and count the win once when the player has just won */
function withBattle(state, battle) {
  if (battle === state.battle) return state
  const justWon = state.battle.status === 'ongoing' && battle.status === 'playerWin'
  return {
    ...state,
    battle,
    wins:        state.wins + (justWon ? 1 : 0),
    chapterWins: state.chapterWins + (justWon ? 1 : 0),
  }
}

/** End of a chapter: arrive in town, and the partner sent into battle evolves */
function arriveAtTown(state) {
  const before = refreshCard(state.card, state.lifeform)
  const evolved = before.stage < MAX_STAGE
  const after = evolveCard(before, state.lifeform)
  const chapter = state.chaptersCleared + 1
  const chapterScore = state.chapterWins * 300 + 500 + after.stage * 200

  return {
    ...state,
    lifeform: { ...state.lifeform, element: after.element },
    card: after,
    chaptersCleared: chapter,
    score: state.score + chapterScore,
    recruitAvailable: true,
    evolution: {
      before,
      evolved,
      summary: { chapter, wins: state.chapterWins, chapterScore, destination: state.destination },
    },
    scene: 'EVOLUTION',
  }
}

function reduce(state, action) {
  switch (action.type) {

    case 'SET_SCENE':
      return { ...state, scene: action.payload }

    /** Start a new adventure (reset the party and go to the encounter with the first partner) */
    case 'START_NEW_GAME':
      return { ...initialState, scene: 'ENCOUNTER' }

    /** Generate encounter candidates (both the first encounter and the encounter in town) */
    case 'SET_CANDIDATE': {
      const lifeform = { ...action.payload, element: determineElement(action.payload) }
      return { ...state, candidate: { lifeform, card: createPartnerCard(lifeform) } }
    }

    /**
     * Make the encounter candidate a companion.
     * If the party is at the limit, release the partner at payload.replaceIndex (the player must always choose whom to release).
     */
    case 'ADD_MEMBER': {
      const { candidate } = state
      if (!candidate) return state
      const member = { lifeform: candidate.lifeform, card: candidate.card }
      const replaceIndex = action.payload?.replaceIndex
      let party
      if (state.party.length < MAX_PARTY) {
        party = [...state.party, member]
      } else if (Number.isInteger(replaceIndex) && state.party[replaceIndex]) {
        party = state.party.map((m, i) => (i === replaceIndex ? member : m))
      } else {
        return state
      }
      const activeIndex = state.party.length === 0 ? 0 : state.activeIndex
      return mirrorActive({ ...state, party, candidate: null, recruiting: false }, activeIndex)
    }

    /** Start an encounter in town (only once in the chapter where you arrived in town) */
    case 'START_RECRUIT':
      return { ...state, recruiting: true, candidate: null, recruitAvailable: false, scene: 'ENCOUNTER' }

    /** Cancel the encounter and return to town */
    case 'CANCEL_RECRUIT':
      return { ...state, recruiting: false, candidate: null, scene: 'TOWN' }

    /** Release a partner from the party (the last one cannot be released) */
    case 'DISCARD_MEMBER': {
      const index = action.payload?.index
      if (state.party.length <= 1 || !state.party[index]) return state
      const party = state.party.filter((_, i) => i !== index)
      let activeIndex = state.activeIndex
      if (index === state.activeIndex) activeIndex = 0
      else if (index < state.activeIndex) activeIndex -= 1
      return mirrorActive({ ...state, party }, activeIndex)
    }

    /** Choose the partner to send into battle and start the battle on the road */
    case 'SELECT_BATTLE_MEMBER': {
      const index = action.payload?.index
      if (!state.party[index]) return state
      return startBattle(mirrorActive({ ...state, battleDone: true }, index))
    }

    /** Resume from the save data (starts from a town) */
    case 'LOAD_GAME': {
      const { party, activeIndex, chaptersCleared, wins, score } = action.payload
      const index = Math.min(activeIndex ?? 0, party.length - 1)
      return mirrorActive({
        ...initialState,
        party, chaptersCleared, wins, score,
        adventureLog: newAdventureLog(),
        recruitAvailable: true,
        scene: 'TOWN',
      }, index)
    }

    /** Reflect the AI-generated card text and image (for either the candidate or a party member. A delayed result for another individual is ignored) */
    case 'UPDATE_CARD': {
      const { cardId, ...patch } = action.payload
      if (state.card?.id === cardId) {
        return { ...state, card: refreshCard({ ...state.card, ...patch }, state.lifeform) }
      }
      if (state.candidate?.card.id === cardId) {
        const { lifeform, card } = state.candidate
        return { ...state, candidate: { lifeform, card: refreshCard({ ...card, ...patch }, lifeform) } }
      }
      const index = state.party.findIndex(m => m.card.id === cardId)
      if (index < 0) return state
      const { lifeform, card } = state.party[index]
      const party = state.party.map((m, i) =>
        i === index ? { lifeform, card: refreshCard({ ...card, ...patch }, lifeform) } : m)
      return { ...state, party }
    }

    /** Start a chapter (the first chapter, or when leaving town for the next adventure) */
    case 'START_CHAPTER':
      return {
        ...state,
        currentSceneIndex: 0,
        currentSceneData: null,
        adventureLog: newAdventureLog(),
        battle: null,
        pendingCpuCard: null,
        battleDone: false,
        chapterWins: 0,
        evolution: null,
        destination: action.payload?.destination ?? null,
        scene: 'ADVENTURE',
      }

    case 'SET_SCENE_DATA':
      return { ...state, currentSceneData: action.payload }

    case 'CHOOSE_OPTION': {
      const { choiceId, choiceType, choiceText, illustrationUrl } = action.payload
      const lifeform = applyChoice(state.lifeform, choiceType)

      // Record in the adventure log
      const sceneEntry = {
        sceneId:    state.currentSceneIndex,
        title:      state.currentSceneData?.title ?? '',
        chosenId:   choiceId,
        chosenText: choiceText,
        choiceType,
        illustrationUrl: illustrationUrl ?? null, // the illustration shown in that scene (null if it did not arrive)
      }
      const adventureLog = {
        ...state.adventureLog,
        scenes: [...(state.adventureLog?.scenes ?? []), sceneEntry],
      }

      const nextIndex = state.currentSceneIndex + 1
      const next = { ...state, lifeform, adventureLog, currentSceneIndex: nextIndex, currentSceneData: null }

      if (nextIndex >= TOTAL_SCENES) return arriveAtTown(next)
      if (nextIndex === BATTLE_AT_SCENE && !state.battleDone) {
        // If the party has several partners, draw the opponent first and show it, then let the player choose the partner to send into battle
        return next.party.length > 1
          ? { ...next, pendingCpuCard: pickCpuCard(state.chaptersCleared, partyElements(next.party)), scene: 'PARTY_SELECT' }
          : startBattle({ ...next, battleDone: true })
      }
      return { ...next, scene: 'ADVENTURE' }
    }



    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }

    case 'SET_ERROR':
      return { ...state, error: action.payload }

    /** Begin the battle shown on the battle screen. Nobody acts; the player can then choose the action of the first round. Ignored if it already began */
    case 'START_BATTLE': {
      if (!state.battle || state.battle.started) return state
      return { ...state, battle: beginBattle(state.battle) }
    }

    /** The player chose an action: a round starts and the side that moves first acts (the other side acts on FINISH_ROUND) */
    case 'BATTLE_ACTION':
      return state.battle ? withBattle(state, startRound(state.battle, action.payload)) : state

    /** The side that has not acted yet acts and the round ends. Ignored when no round is in progress */
    case 'FINISH_ROUND':
      return state.battle ? withBattle(state, finishRound(state.battle)) : state

    case 'RESET_GAME':
      return { ...initialState }

    default:
      return state
  }
}

export function gameReducer(state, action) {
  return syncActive(reduce(state, action))
}
