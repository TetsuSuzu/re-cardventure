import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import { fetchCardAssets } from '../systems/cardService'
import { buildAdventureSummary } from '../systems/lifeformLogic'
import CardViewer from '../components/CardViewer'
import { getDisplayName } from '../systems/displayNames'
import './EvolutionScene.css'

/** 章の終わり: 街に到着し、パートナーが進化する。区切りとして点数も表示する */
export default function EvolutionScene() {
  const { state, dispatch } = useGame()
  const { card, evolution, adventureLog, lifeform, score } = state
  const [showAfter, setShowAfter] = useState(false)
  const assetsRequestedFor = useRef(null)

  // 進化前のカードを見せてから、進化後のカードを登場させる
  useEffect(() => {
    const t = setTimeout(() => setShowAfter(true), 1400)
    return () => clearTimeout(t)
  }, [])

  // API モード: 進化後の名前・イラストを生成して差し替える
  useEffect(() => {
    if (!card || !evolution || assetsRequestedFor.current === card.id + card.stage) return
    assetsRequestedFor.current = card.id + card.stage
    fetchCardAssets(card, lifeform, buildAdventureSummary(adventureLog)).then(payload => {
      if (payload) dispatch({ type: 'UPDATE_CARD', payload })
    })
  }, [card?.id, card?.stage]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!card || !evolution) return null
  const { before, evolved, summary } = evolution

  return (
    <div className="evolution-scene">
      <div className="evolution-scene__inner">
        <p className="evolution-scene__kicker">Chapter {summary.chapter} Cleared</p>
        <h1 className="evolution-scene__title">🏘️ Arrived in Town!</h1>

        <div className="evolution-scene__main">
        <div className="evolution-scene__cards">
          <div className={`evolution-scene__before ${showAfter ? 'evolution-scene__before--faded' : ''}`}>
            <CardViewer card={before} size="sm" />
          </div>
          <div className="evolution-scene__arrow" aria-hidden="true">▶</div>
          <div className="evolution-scene__after">
            {showAfter
              ? <CardViewer card={card} animated size="md" />
              : <div className="evolution-scene__after-placeholder">✦</div>}
          </div>
        </div>

        <div className="evolution-scene__side">
        <p className="evolution-scene__message">
          {showAfter && (evolved
            ? `${card.lifeform.name} evolved! ${getDisplayName('stage', before.stage)} → ${getDisplayName('stage', card.stage)}`
            : `${card.lifeform.name} grew even stronger!`)}
          {!showAfter && '...Your partner begins to glow.'}
        </p>

        <div className="evolution-scene__summary">
          <div><span>Wins this chapter</span><strong>{summary.wins}</strong></div>
          <div><span>Chapter score</span><strong>+{summary.chapterScore}</strong></div>
          <div><span>Total score</span><strong>{score}</strong></div>
        </div>

        <button
          className="btn btn--primary evolution-scene__btn"
          onClick={() => dispatch({ type: 'SET_SCENE', payload: 'TOWN' })}
          disabled={!showAfter}
        >
          Go to Town
        </button>
        </div>
        </div>
      </div>
    </div>
  )
}
