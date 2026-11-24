import { applyChoice, determineElement } from './lifeformLogic.js'
import { initBattle, applyPlayerAction } from './battleEngine.js'
import { MOCK_CPU_CARDS } from './mockData.js'
import { createPartnerCard, refreshCard, evolveCard, MAX_STAGE } from './cardGenerator.js'

/** 1章あたりのシーン数 */
export const TOTAL_SCENES = 4
/** このシーン数をこなした時点で、道中のバトルが始まる */
export const BATTLE_AT_SCENE = 2
/** 手持ちカードの上限 */
export const MAX_PARTY = 3

/**
 * 画面の流れ:
 *   TITLE → ENCOUNTER(最初の相棒と出会う) → ADVENTURE ⇄ PARTY_SELECT/BATTLE/RESULT(道中) → EVOLUTION(街に到着・進化)
 *   → TOWN(街。仲間を増やす・手放す) → ADVENTURE (次の章) …
 *
 * 手持ち (party) は { lifeform, card } の配列。
 * state.card / state.lifeform は「バトルに出す相棒 (activeIndex)」のミラーで、
 * gameReducer の最後に syncActive で party 側へ書き戻す。
 */
export const initialState = {
  scene: 'TITLE',
  party: [],               // 手持ちの相棒 [{ lifeform, card }] (最大 MAX_PARTY)
  activeIndex: 0,          // バトルに出す相棒の party 上の位置
  lifeform: null,          // = party[activeIndex].lifeform (ミラー)
  card: null,              // = party[activeIndex].card (ミラー・進化するのはこの1枚)
  candidate: null,         // 出会い中の仲間候補 { lifeform, card }
  recruiting: false,       // 街での出会いか (false なら最初の出会い)
  recruitAvailable: false, // 今の街で出会えるか (街に着くたびに1回)
  adventureLog: null,      // 現在の章の冒険ログ
  currentSceneIndex: 0,
  currentSceneData: null,
  isLoading: false,
  error: null,
  battle: null,
  pendingCpuCard: null,    // パーティ選択画面で先に見せる道中バトルの相手 (バトル開始時に使ってクリア)
  battleDone: false,       // 今の章の道中バトルを済ませたか
  chaptersCleared: 0,      // クリア済みの章の数 (難易度・表示に使う)
  destination: null,       // 今の冒険先
  wins: 0,                 // 通算勝利数
  chapterWins: 0,          // 今の章での勝利数
  score: 0,
  evolution: null,         // 街に到着した時の進化・章クリア情報
}

/** 章が進むほど CPU が強くなる (第1章の道中バトルの勝率が約65%になる強さ) */
export function pickCpuCard(chaptersCleared) {
  const base = MOCK_CPU_CARDS[Math.floor(Math.random() * MOCK_CPU_CARDS.length)]
  const scale = Math.min(1.6, 0.88 + 0.12 * chaptersCleared)
  return {
    ...base,
    hp:  Math.round(base.hp  * scale),
    atk: Math.round(base.atk * scale),
    def: Math.round(base.def * scale),
  }
}

const newAdventureLog = () => ({ id: crypto.randomUUID(), startedAt: new Date().toISOString(), scenes: [] })

/** activeIndex の相棒を、state.card / state.lifeform に写す */
function mirrorActive(state, index) {
  const member = state.party[index]
  if (!member) return state
  return { ...state, activeIndex: index, card: member.card, lifeform: member.lifeform }
}

/** state.card / state.lifeform の変化を party 側へ書き戻す */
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

/** 道中のバトルを始める (出すパートナーは state.card) */
function startBattle(state) {
  const card = refreshCard(state.card, state.lifeform)
  // 先に抽選済みの相手があればそれを使い、無ければここで抽選する
  const cpuCard = state.pendingCpuCard ?? pickCpuCard(state.chaptersCleared)
  return {
    ...state,
    card,
    pendingCpuCard: null,
    battle: initBattle(card, cpuCard),
    battleDone: true,
    scene: 'BATTLE',
  }
}

/** 章の最後: 街に到着して、バトルに出した相棒が進化する */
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

    /** 新しい冒険を始める (手持ちをリセットして、最初の相棒との出会いへ) */
    case 'START_NEW_GAME':
      return { ...initialState, scene: 'ENCOUNTER' }

    /** 出会い候補を生成する (最初の出会い・街での出会いの両方) */
    case 'SET_CANDIDATE': {
      const lifeform = { ...action.payload, element: determineElement(action.payload) }
      return { ...state, candidate: { lifeform, card: createPartnerCard(lifeform) } }
    }

    /**
     * 出会い候補を仲間にする。
     * 手持ちが上限のときは payload.replaceIndex の相棒を手放す (手放すのは必ず選択させる)。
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

    /** 街での出会いを始める (街に着いた章で1回だけ) */
    case 'START_RECRUIT':
      return { ...state, recruiting: true, candidate: null, recruitAvailable: false, scene: 'ENCOUNTER' }

    /** 出会いをやめて街に戻る */
    case 'CANCEL_RECRUIT':
      return { ...state, recruiting: false, candidate: null, scene: 'TOWN' }

    /** 手持ちから相棒を手放す (最後の1体は手放せない) */
    case 'DISCARD_MEMBER': {
      const index = action.payload?.index
      if (state.party.length <= 1 || !state.party[index]) return state
      const party = state.party.filter((_, i) => i !== index)
      let activeIndex = state.activeIndex
      if (index === state.activeIndex) activeIndex = 0
      else if (index < state.activeIndex) activeIndex -= 1
      return mirrorActive({ ...state, party }, activeIndex)
    }

    /** バトルに出す相棒を選んで、道中のバトルを始める */
    case 'SELECT_BATTLE_MEMBER': {
      const index = action.payload?.index
      if (!state.party[index]) return state
      return startBattle(mirrorActive({ ...state, battleDone: true }, index))
    }

    /** セーブデータから再開 (街から始まる) */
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

    /** AI 生成したカードのテキスト・画像を反映する (候補・手持ちのどれか。別の個体向けの遅延結果は無視) */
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

    /** 章を始める (最初の章・街から次の冒険へ出る時) */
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
      const { choiceId, choiceType, choiceText } = action.payload
      const lifeform = applyChoice(state.lifeform, choiceType)

      // 冒険ログに記録
      const sceneEntry = {
        sceneId:    state.currentSceneIndex,
        title:      state.currentSceneData?.title ?? '',
        chosenId:   choiceId,
        chosenText: choiceText,
        choiceType,
        illustrationUrl: null,
      }
      const adventureLog = {
        ...state.adventureLog,
        scenes: [...(state.adventureLog?.scenes ?? []), sceneEntry],
      }

      const nextIndex = state.currentSceneIndex + 1
      const next = { ...state, lifeform, adventureLog, currentSceneIndex: nextIndex, currentSceneData: null }

      if (nextIndex >= TOTAL_SCENES) return arriveAtTown(next)
      if (nextIndex === BATTLE_AT_SCENE && !state.battleDone) {
        // 手持ちが複数いるなら、相手を先に抽選して見せたうえで、バトルに出す相棒を選ばせる
        return next.party.length > 1
          ? { ...next, pendingCpuCard: pickCpuCard(state.chaptersCleared), scene: 'PARTY_SELECT' }
          : startBattle({ ...next, battleDone: true })
      }
      return { ...next, scene: 'ADVENTURE' }
    }

    case 'SET_ILLUSTRATION': {
      const scenes = [...(state.adventureLog?.scenes ?? [])]
      const lastIdx = scenes.length - 1
      if (lastIdx >= 0) {
        scenes[lastIdx] = { ...scenes[lastIdx], illustrationUrl: action.payload }
      }
      return { ...state, adventureLog: { ...state.adventureLog, scenes } }
    }

    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }

    case 'SET_ERROR':
      return { ...state, error: action.payload }

    case 'BATTLE_ACTION': {
      if (!state.battle) return state
      const battle = applyPlayerAction(state.battle, action.payload)
      const justWon = state.battle.status === 'ongoing' && battle.status === 'playerWin'
      return {
        ...state,
        battle,
        wins:        state.wins + (justWon ? 1 : 0),
        chapterWins: state.chapterWins + (justWon ? 1 : 0),
      }
    }

    case 'RESET_GAME':
      return { ...initialState }

    default:
      return state
  }
}

export function gameReducer(state, action) {
  return syncActive(reduce(state, action))
}
