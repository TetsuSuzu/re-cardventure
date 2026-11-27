import { useEffect, useRef } from 'react'
import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import './BattleScene.css'

/** Pause between the two actions of a round (the side that moves first acts, then the other side acts after this delay) */
const CPU_DELAY_MS = 1200

function HpBar({ current, max, color }) {
  const pct = Math.max(0, Math.round((current / max) * 100))
  const cls  = pct <= 25 ? 'danger' : pct <= 50 ? 'warning' : 'ok'
  return (
    <div className="hp-bar">
      <div className={`hp-bar__fill hp-bar__fill--${cls}`} style={{ width: `${pct}%`, background: color }} />
      <span className="hp-bar__label">{Math.max(0, current)} / {max}</span>
    </div>
  )
}

export default function BattleScene() {
  const { state, dispatch } = useGame()
  const { battle } = state
  const logRef = useRef(null)

  useEffect(() => {
    // Always scroll the log area to the bottom
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [battle?.log])

  useEffect(() => {
    if (!battle) return
    if (battle.status !== 'ongoing') {
      setTimeout(() => dispatch({ type: 'SET_SCENE', payload: 'RESULT' }), 1800)
    }
  }, [battle?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // The first side has acted: wait a moment, then let the other side act and end the round
    if (!battle?.round || battle.status !== 'ongoing') return undefined
    const timer = setTimeout(() => dispatch({ type: 'FINISH_ROUND' }), CPU_DELAY_MS)
    return () => clearTimeout(timer)
  }, [battle?.round, battle?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!battle) return null

  const { playerCard, cpuCard, isPlayerTurn, log, skillUsed, status, started, round } = battle

  const handleStart = () => {
    if (started) return
    dispatch({ type: 'START_BATTLE' })
  }

  const handleAction = (action) => {
    if (!started || !isPlayerTurn || status !== 'ongoing') return
    dispatch({ type: 'BATTLE_ACTION', payload: action })
  }

  /** Text on the right side of the header: whose action is up (the buttons are enabled only on "Your Turn") */
  const turnLabel = () => {
    if (status !== 'ongoing') return status === 'playerWin' ? '🎉 Victory!' : '💀 Defeat'
    if (!started) return '⚔️ Get Ready'
    if (round) return round.next === 'cpu' ? "⏳ Opponent's Turn" : '⚔️ Your Move'
    return '⚔️ Your Turn'
  }

  return (
    <div className="battle-scene">
      <header className="battle-scene__header">
        <span className="battle-scene__logo">Re:Cardventure — BATTLE</span>
        <span className="battle-scene__turn">{turnLabel()}</span>
      </header>

      {/* Encounter message: makes it clear that a battle has started */}
      <section className="battle-scene__intro">
        <p className="battle-scene__kicker">Chapter {state.chaptersCleared + 1} · Encounter</p>
        <h1 className="battle-scene__title">⚔️ {cpuCard.name} Appears!</h1>
      </section>

      <div className="battle-scene__body">
        {/* CPU side */}
        <div className="battle-scene__side battle-scene__side--cpu">
          <div className="battle-scene__card-wrap">
            <CardViewer card={cpuCard} size="sm" />
          </div>
          <HpBar current={cpuCard.currentHp} max={cpuCard.hp} color="var(--color-power)" />
        </div>

        {/* Battle log */}
        <div className="battle-scene__log" ref={logRef}>
          {log.slice(-6).map((entry, i) => (
            <div key={i} className="battle-scene__log-entry" style={{ animationDelay: `${i * 0.04}s` }}>
              {entry}
            </div>
          ))}
        </div>

        {/* Player side */}
        <div className="battle-scene__side battle-scene__side--player">
          <div className="battle-scene__card-wrap">
            <CardViewer card={playerCard} size="sm" />
          </div>
          <HpBar current={playerCard.currentHp} max={playerCard.hp} color="var(--color-bond)" />
        </div>

        {/* Action buttons */}
        <div className="battle-scene__actions">
          {started ? (
            <>
              <button
                className="btn btn--primary battle-scene__action-btn"
                onClick={() => handleAction('attack')}
                disabled={!isPlayerTurn || status !== 'ongoing'}
              >
                ⚔️ Attack
              </button>
              {/* The number of skill uses left is part of the label (×0 when none is left, and the button is disabled) */}
              <button
                className="btn battle-scene__action-btn battle-scene__action-btn--skill"
                onClick={() => handleAction('skill')}
                disabled={!isPlayerTurn || skillUsed.player >= 2 || status !== 'ongoing'}
                aria-label={`Skill, ${2 - skillUsed.player} left`}
              >
                ✨ Skill <span className="battle-scene__skill-count">×{2 - skillUsed.player}</span>
              </button>
            </>
          ) : (
            <button
              className="btn btn--primary battle-scene__action-btn battle-scene__start-btn"
              onClick={handleStart}
            >
              ⚔️ Start Battle
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
