import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import { MOCK_LIFEFORMS } from '../systems/mockData'
import { apiUrl } from '../systems/apiClient'
import { fetchCardAssets } from '../systems/cardService'
import { MAX_PARTY } from '../systems/gameState'
import CardViewer from '../components/CardViewer'
import './EncounterScene.css'

const API_MODE = import.meta.env.VITE_USE_MOCK === 'false'

/**
 * 相棒との出会い。
 *   - 最初の出会い (冒険の始まり): 仲間にして、そのまま出発する
 *   - 街での出会い (recruiting): 仲間にして街に戻る。手持ちが上限なら、手放す相棒を選ぶ
 */
export default function EncounterScene() {
  const { state, dispatch } = useGame()
  const { candidate, party, recruiting } = state
  const [loading, setLoading] = useState(true)
  const assetsRequestedFor = useRef(null)

  // 仲間候補を生成する
  const load = async (isCancelled = () => false) => {
    setLoading(true)
    try {
      let data
      if (!API_MODE) {
        await new Promise(r => setTimeout(r, 800)) // 演出用待機
        data = MOCK_LIFEFORMS[Math.floor(Math.random() * MOCK_LIFEFORMS.length)]
      } else {
        const res = await fetch(apiUrl('/api/story/lifeform'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        data = await res.json()
      }
      if (!isCancelled()) dispatch({ type: 'SET_CANDIDATE', payload: data })
    } catch (e) {
      if (!isCancelled()) {
        dispatch({ type: 'SET_CANDIDATE', payload: MOCK_LIFEFORMS[0] })
        dispatch({ type: 'SET_ERROR', payload: 'Failed to generate the AI lifeform. Using sample data instead.' })
      }
    } finally {
      if (!isCancelled()) setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    load(() => cancelled)
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // API モード: カードの名前・イラストを生成して差し替える (仲間にした後も裏で続く)
  useEffect(() => {
    if (!candidate || assetsRequestedFor.current === candidate.card.id) return
    assetsRequestedFor.current = candidate.card.id
    fetchCardAssets(candidate.card, candidate.lifeform, '').then(payload => {
      if (payload) dispatch({ type: 'UPDATE_CARD', payload })
    })
  }, [candidate?.card.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // 最初の出会い: 仲間にして、そのまま冒険に出発する
  const handleStart = () => {
    dispatch({ type: 'ADD_MEMBER' })
    dispatch({ type: 'START_CHAPTER', payload: { destination: null } })
  }

  // 街での出会い: 仲間にして街に戻る (replaceIndex は手持ちが上限のときだけ)
  const handleRecruit = (replaceIndex) => {
    dispatch({ type: 'ADD_MEMBER', payload: { replaceIndex } })
    dispatch({ type: 'SET_SCENE', payload: 'TOWN' })
  }

  const handleCancel = () => dispatch({ type: 'CANCEL_RECRUIT' })

  const isFull = party.length >= MAX_PARTY

  return (
    <div className="encounter-scene">
      <div className="encounter-scene__inner">
        {loading || !candidate ? (
          <div className="encounter-scene__loading">
            <div className="spinner" />
            <span>Summoning your partner…</span>
          </div>
        ) : (
          <div className="encounter-scene__card">
            <p className="encounter-scene__kicker">
              {recruiting ? 'A New Companion Appears' : 'Meet Your Partner'}
            </p>
            <div className="encounter-scene__main">
              <CardViewer card={candidate.card} animated size="md" />
              <div className="encounter-scene__side">
                <div className="encounter-scene__name">{candidate.lifeform.name}</div>
                <p className="encounter-scene__appearance">{candidate.lifeform.appearance}</p>
                <p className="encounter-scene__hint">
                  Only the partner you send into battle evolves each time you reach a town (Hatchling → Juvenile → Adult → Perfect → Ultimate). Rarity is set when you meet and never changes.
                </p>
                {API_MODE && !candidate.card.imageUrl && (
                  <p className="encounter-scene__hint">🎨 Generating artwork… (continues even after you recruit)</p>
                )}

                {!recruiting && (
                  <button className="btn btn--primary encounter-scene__start-btn" onClick={handleStart}>
                    ✦ Set Out
                  </button>
                )}

                {recruiting && !isFull && (
                  <button className="btn btn--primary encounter-scene__start-btn" onClick={() => handleRecruit(undefined)}>
                    🤝 Recruit ({party.length + 1}/{MAX_PARTY})
                  </button>
                )}

                {recruiting && isFull && (
                  <div className="encounter-scene__replace">
                    <p className="encounter-scene__hint">Your party is full. Choose a partner to release.</p>
                    {party.map((m, i) => (
                      <button key={m.card.id} className="btn encounter-scene__replace-btn" onClick={() => handleRecruit(i)}>
                        Release {m.card.name} and recruit
                      </button>
                    ))}
                  </div>
                )}

                {recruiting && (
                  <button className="btn encounter-scene__cancel-btn" onClick={handleCancel}>
                    Back to Town
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
