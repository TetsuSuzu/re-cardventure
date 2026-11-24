import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import './BattleScene.css'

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
  const [cpuWaiting, setCpuWaiting] = useState(false)
  const logRef = useRef(null)

  useEffect(() => {
    // ログエリアを常に最下部にスクロール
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

  if (!battle) return null

  const { playerCard, cpuCard, isPlayerTurn, log, skillUsed, status } = battle

  const handleAction = (action) => {
    if (!isPlayerTurn || cpuWaiting || status !== 'ongoing') return
    setCpuWaiting(true)
    dispatch({ type: 'BATTLE_ACTION', payload: action })
    setTimeout(() => setCpuWaiting(false), 1200)
  }

  return (
    <div className="battle-scene">
      <header className="battle-scene__header">
        <span className="battle-scene__logo">Re:Cardventure — BATTLE</span>
        <span className="battle-scene__turn">
          {status === 'ongoing'
            ? (isPlayerTurn ? '⚔️ Your Turn' : "⏳ Opponent's Turn")
            : (status === 'playerWin' ? '🎉 Victory!' : '💀 Defeat')}
        </span>
      </header>

      <div className="battle-scene__body">
        {/* CPU側 */}
        <div className="battle-scene__side battle-scene__side--cpu">
          <div className="battle-scene__card-wrap">
            <CardViewer card={cpuCard} size="sm" />
          </div>
          <HpBar current={cpuCard.currentHp} max={cpuCard.hp} color="var(--color-power)" />
        </div>

        {/* バトルログ */}
        <div className="battle-scene__log" ref={logRef}>
          {log.slice(-6).map((entry, i) => (
            <div key={i} className="battle-scene__log-entry" style={{ animationDelay: `${i * 0.04}s` }}>
              {entry}
            </div>
          ))}
        </div>

        {/* プレイヤー側 */}
        <div className="battle-scene__side battle-scene__side--player">
          <div className="battle-scene__card-wrap">
            <CardViewer card={playerCard} size="sm" />
          </div>
          <HpBar current={playerCard.currentHp} max={playerCard.hp} color="var(--color-bond)" />
        </div>

        {/* アクションボタン */}
        <div className="battle-scene__actions">
          <button
            className="btn battle-scene__action-btn"
            onClick={() => handleAction('attack')}
            disabled={!isPlayerTurn || cpuWaiting || status !== 'ongoing'}
          >
            ⚔️ Attack
          </button>
          <button
            className="btn battle-scene__action-btn battle-scene__action-btn--skill"
            onClick={() => handleAction('skill')}
            disabled={!isPlayerTurn || cpuWaiting || skillUsed.player >= 2 || status !== 'ongoing'}
          >
            ✨ Skill
            <span className="battle-scene__skill-count">{2 - skillUsed.player} left</span>
          </button>
        </div>
      </div>
    </div>
  )
}
