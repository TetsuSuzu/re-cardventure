import { createContext, useContext, useReducer } from 'react'
import { gameReducer, initialState } from './systems/gameState'
import TitleScene     from './scenes/TitleScene'
import EncounterScene from './scenes/EncounterScene'
import AdventureScene from './scenes/AdventureScene'
import CardRevealScene from './scenes/CardRevealScene'
import BattleScene    from './scenes/BattleScene'
import ResultScene    from './scenes/ResultScene'

export const GameContext = createContext(null)
export const useGame = () => useContext(GameContext)

const SCENES = {
  TITLE:       TitleScene,
  ENCOUNTER:   EncounterScene,
  ADVENTURE:   AdventureScene,
  CARD_REVEAL: CardRevealScene,
  BATTLE:      BattleScene,
  RESULT:      ResultScene,
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState)
  const SceneComponent = SCENES[state.scene] ?? TitleScene

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <div className="app">
        <SceneComponent />
        {state.error && (
          <div className="error-toast">
            ⚠️ {state.error}
            <button onClick={() => dispatch({ type: 'SET_ERROR', payload: null })}>✕</button>
          </div>
        )}
      </div>
    </GameContext.Provider>
  )
}
