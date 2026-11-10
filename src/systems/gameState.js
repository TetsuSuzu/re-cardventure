import { applyChoice, determineElement } from './lifeformLogic.js'
import { initBattle, applyPlayerAction, cpuTurn } from './battleEngine.js'
import { MOCK_CPU_CARDS } from './mockData.js'

export const TOTAL_SCENES = 4

export const initialState = {
  scene: 'TITLE',
  lifeform: null,
  adventureLog: null,
  currentSceneIndex: 0,
  currentSceneData: null,
  isLoading: false,
  error: null,
  card: null,
  battle: null,
}

export function gameReducer(state, action) {
  switch (action.type) {

    case 'SET_SCENE':
      return { ...state, scene: action.payload }

    case 'SET_LIFEFORM':
      return {
        ...state,
        lifeform: action.payload,
        adventureLog: { id: crypto.randomUUID(), startedAt: new Date().toISOString(), scenes: [] },
      }

    case 'SET_SCENE_DATA':
      return { ...state, currentSceneData: action.payload }

    case 'CHOOSE_OPTION': {
      const { choiceId, choiceType, choiceText } = action.payload
      const updatedLifeform = applyChoice(state.lifeform, choiceType)

      // 冒険ログに記録
      const sceneEntry = {
        sceneId:    state.currentSceneIndex,
        title:      state.currentSceneData?.title ?? '',
        chosenId:   choiceId,
        chosenText: choiceText,
        choiceType,
        illustrationUrl: null,
      }
      const updatedLog = {
        ...state.adventureLog,
        scenes: [...(state.adventureLog?.scenes ?? []), sceneEntry],
      }

      const nextIndex = state.currentSceneIndex + 1
      const isLastScene = nextIndex >= TOTAL_SCENES

      // 最終シーンなら属性を確定
      const finalLifeform = isLastScene
        ? { ...updatedLifeform, element: determineElement(updatedLifeform) }
        : updatedLifeform

      return {
        ...state,
        lifeform: finalLifeform,
        adventureLog: updatedLog,
        currentSceneIndex: nextIndex,
        currentSceneData: null,
        scene: isLastScene ? 'CARD_REVEAL' : 'ADVENTURE',
      }
    }

    case 'SET_ILLUSTRATION': {
      const scenes = [...(state.adventureLog?.scenes ?? [])]
      const lastIdx = scenes.length - 1
      if (lastIdx >= 0) {
        scenes[lastIdx] = { ...scenes[lastIdx], illustrationUrl: action.payload }
      }
      return { ...state, adventureLog: { ...state.adventureLog, scenes } }
    }

    case 'SET_CARD':
      return { ...state, card: action.payload }

    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }

    case 'SET_ERROR':
      return { ...state, error: action.payload }

    case 'INIT_BATTLE': {
      const cpuCard = MOCK_CPU_CARDS[Math.floor(Math.random() * MOCK_CPU_CARDS.length)]
      let battle = initBattle(state.card, cpuCard)
      // CPU が先攻の場合は、CPU の行動を先に実行しないとプレイヤーの番が来ず、操作できなくなる
      if (!battle.isPlayerTurn) battle = cpuTurn(battle)
      return { ...state, battle, scene: 'BATTLE' }
    }

    case 'BATTLE_ACTION': {
      if (!state.battle) return state
      const newBattle = applyPlayerAction(state.battle, action.payload)
      return { ...state, battle: newBattle }
    }

    case 'RESET_GAME':
      return { ...initialState }

    default:
      return state
  }
}
