import { applyChoice, determineElement } from './lifeformLogic.js'
import { initBattle, applyPlayerAction } from './battleEngine.js'
import { MOCK_CPU_CARDS } from './mockData.js'
import { createPartnerCard, refreshCard, evolveCard, MAX_STAGE } from './cardGenerator.js'

/** 1章あたりのシーン数 */
export const TOTAL_SCENES = 4
/** このシーン数をこなした時点で、道中のバトルが始まる */
export const BATTLE_AT_SCENE = 2

/**
 * 画面の流れ:
 *   TITLE → ENCOUNTER(パートナーと出会う) → ADVENTURE ⇄ BATTLE/RESULT(道中) → EVOLUTION(街に到着・進化)
 *   → TOWN(街) → ADVENTURE (次の章) …
 */
export const initialState = {
  scene: 'TITLE',
  lifeform: null,
  card: null,              // パートナーカード (進化・成長する1枚)
  adventureLog: null,      // 現在の章の冒険ログ
  currentSceneIndex: 0,
  currentSceneData: null,
  isLoading: false,
  error: null,
  battle: null,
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

/** 道中のバトルを始める */
function startBattle(state) {
  const card = refreshCard(state.card, state.lifeform)
  const cpuCard = pickCpuCard(state.chaptersCleared)
  return {
    ...state,
    card,
    battle: initBattle(card, cpuCard),
    battleDone: true,
    scene: 'BATTLE',
  }
}

/** 章の最後: 街に到着してパートナーが進化する */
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
    evolution: {
      before,
      evolved,
      summary: { chapter, wins: state.chapterWins, chapterScore, destination: state.destination },
    },
    scene: 'EVOLUTION',
  }
}

export function gameReducer(state, action) {
  switch (action.type) {

    case 'SET_SCENE':
      return { ...state, scene: action.payload }

    /** 新しいパートナーと出会う (最初の1枚は誕生時に決まる) */
    case 'SET_LIFEFORM': {
      const lifeform = { ...action.payload, element: determineElement(action.payload) }
      return {
        ...initialState,
        scene: state.scene,
        lifeform,
        card: createPartnerCard(lifeform),
        adventureLog: newAdventureLog(),
      }
    }

    /** セーブデータから再開 (街から始まる) */
    case 'LOAD_GAME': {
      const { lifeform, card, chaptersCleared, wins, score } = action.payload
      return {
        ...initialState,
        lifeform, card, chaptersCleared, wins, score,
        adventureLog: newAdventureLog(),
        scene: 'TOWN',
      }
    }

    /** AI 生成したカードのテキスト・画像を反映する (別の個体向けの遅延結果は無視) */
    case 'UPDATE_CARD': {
      const { cardId, ...patch } = action.payload
      if (!state.card || state.card.id !== cardId) return state
      return { ...state, card: refreshCard({ ...state.card, ...patch }, state.lifeform) }
    }

    /** 章を始める (最初の章・街から次の冒険へ出る時) */
    case 'START_CHAPTER':
      return {
        ...state,
        currentSceneIndex: 0,
        currentSceneData: null,
        adventureLog: newAdventureLog(),
        battle: null,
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
      if (nextIndex === BATTLE_AT_SCENE && !state.battleDone) return startBattle(next)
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
