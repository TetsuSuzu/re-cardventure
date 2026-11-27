import { createContext, useCallback, useContext, useEffect, useReducer, useState } from 'react'
import { gameReducer, initialState } from './systems/gameState'
import { apiUrl } from './systems/apiClient'
import { saveGame } from './systems/saveData'
import MaintenanceScene from './scenes/MaintenanceScene'
import LoginScene, { needsLogin } from './scenes/LoginScene'
import TitleScene     from './scenes/TitleScene'
import EncounterScene from './scenes/EncounterScene'
import AdventureScene from './scenes/AdventureScene'
import EvolutionScene from './scenes/EvolutionScene'
import TownScene      from './scenes/TownScene'
import BattleScene    from './scenes/BattleScene'
import ResultScene    from './scenes/ResultScene'
import PartySelectScene from './scenes/PartySelectScene'

export const GameContext = createContext(null)
export const useGame = () => useContext(GameContext)

const SCENES = {
  TITLE:       TitleScene,
  ENCOUNTER:   EncounterScene,
  ADVENTURE:   AdventureScene,
  PARTY_SELECT: PartySelectScene,
  BATTLE:      BattleScene,
  RESULT:      ResultScene,
  EVOLUTION:   EvolutionScene,
  TOWN:        TownScene,
}

const HEALTH_TIMEOUT_MS = 8000

/** API health check. false while the API cannot be reached (the maintenance screen is shown) */
async function checkApiAvailable() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
  try {
    const res = await fetch(apiUrl('/api/health'), { signal: controller.signal, cache: 'no-store' })
    if (!res.ok) return false
    const data = await res.json()
    return data?.status === 'ok'
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState)
  const useMock = import.meta.env.VITE_USE_MOCK !== 'false'
  const [apiStatus, setApiStatus] = useState(useMock ? 'up' : 'checking') // 'checking' | 'up' | 'down'
  const [loggedIn, setLoggedIn]   = useState(() => !needsLogin())
  const [justLoggedIn, setJustLoggedIn] = useState(false)

  const recheck = useCallback(async () => {
    setApiStatus('checking')
    const ok = await checkApiAvailable()
    setApiStatus(ok ? 'up' : 'down')
  }, [])

  useEffect(() => {
    if (!useMock) recheck()
  }, [useMock, recheck])

  // Autosave: on arrival in town and at the start of an adventure (also updated when an AI-generated illustration arrives)
  useEffect(() => {
    const atTown = state.scene === 'TOWN'
    const atDeparture = state.scene === 'ADVENTURE' && state.currentSceneIndex === 0
    if (atTown || atDeparture) saveGame(state)
  }, [state.scene, state.card?.imageUrl]) // eslint-disable-line react-hooks/exhaustive-deps

  if (apiStatus !== 'up') {
    return (
      <div className="app">
        {apiStatus === 'checking'
          ? <div className="maintenance-loading">Loading…</div>
          : <MaintenanceScene onRetry={recheck} checking={false} />}
      </div>
    )
  }

  if (!loggedIn) {
    return (
      <div className="app">
        <LoginScene onLogin={() => { setLoggedIn(true); setJustLoggedIn(true) }} />
      </div>
    )
  }

  const SceneComponent = SCENES[state.scene] ?? TitleScene

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <div className="app">
        <SceneComponent justLoggedIn={justLoggedIn} />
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
