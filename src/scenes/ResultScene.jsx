import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import './ResultScene.css'

export default function ResultScene() {
  const { state, dispatch } = useGame()
  const { battle } = state

  if (!battle) return null

  const isWin = battle.status === 'playerWin'
  const { playerCard, cpuCard } = battle

  // Battle stats
  const dealtDmg    = cpuCard.hp - Math.max(0, cpuCard.currentHp)
  const receivedDmg = playerCard.hp - Math.max(0, playerCard.currentHp)
  const skillCount  = battle.skillUsed?.player ?? 0

  return (
    <div className="result-scene">
      <div className="result-scene__inner">
        {/* Win or loss */}
        <div className={`result-scene__verdict result-scene__verdict--${isWin ? 'win' : 'lose'}`}>
          {isWin ? '🎉 Victory!' : '💀 Defeat'}
        </div>

        <p className="result-scene__sub">
          {isWin
            ? `${playerCard.name} defeated ${cpuCard.name}.`
            : `${playerCard.name} fell to ${cpuCard.name}. Better luck next time. The adventure goes on.`}
        </p>

        {/* Card display */}
        <div className="result-scene__card-wrap">
          <CardViewer card={playerCard} size="md" />
        </div>

        {/* Stats */}
        <div className="result-scene__stats">
          <div className="result-scene__stat">
            <span>Damage Dealt</span>
            <strong>{dealtDmg}</strong>
          </div>
          <div className="result-scene__stat">
            <span>Damage Taken</span>
            <strong>{receivedDmg}</strong>
          </div>
          <div className="result-scene__stat">
            <span>Skills Used</span>
            <strong>{skillCount}</strong>
          </div>
        </div>

        {/* Buttons */}
        <div className="result-scene__actions">
          <button
            className="btn btn--primary"
            onClick={() => dispatch({ type: 'SET_SCENE', payload: 'ADVENTURE' })}
          >
            ✦ Continue the Adventure
          </button>
        </div>
      </div>
    </div>
  )
}
