import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import './ResultScene.css'

export default function ResultScene() {
  const { state, dispatch } = useGame()
  const { battle } = state

  if (!battle) return null

  const isWin = battle.status === 'playerWin'
  const { playerCard, cpuCard } = battle

  // バトル統計
  const dealtDmg    = cpuCard.hp - Math.max(0, cpuCard.currentHp)
  const receivedDmg = playerCard.hp - Math.max(0, playerCard.currentHp)
  const skillCount  = battle.skillUsed?.player ?? 0

  return (
    <div className="result-scene">
      <div className="result-scene__inner">
        {/* 勝敗 */}
        <div className={`result-scene__verdict result-scene__verdict--${isWin ? 'win' : 'lose'}`}>
          {isWin ? '🎉 勝利！' : '💀 敗北…'}
        </div>

        <p className="result-scene__sub">
          {isWin
            ? `${playerCard.name}は${cpuCard.name}を下した。`
            : `${playerCard.name}は${cpuCard.name}に敗れた。——それでも、冒険は続く。`}
        </p>

        {/* カード表示 */}
        <div className="result-scene__card-wrap">
          <CardViewer card={playerCard} size="md" />
        </div>

        {/* 統計 */}
        <div className="result-scene__stats">
          <div className="result-scene__stat">
            <span>与えたダメージ</span>
            <strong>{dealtDmg}</strong>
          </div>
          <div className="result-scene__stat">
            <span>受けたダメージ</span>
            <strong>{receivedDmg}</strong>
          </div>
          <div className="result-scene__stat">
            <span>スキル使用回数</span>
            <strong>{skillCount}回</strong>
          </div>
        </div>

        {/* ボタン */}
        <div className="result-scene__actions">
          <button
            className="btn btn--primary"
            onClick={() => dispatch({ type: 'SET_SCENE', payload: 'ADVENTURE' })}
          >
            ✦ 冒険を続ける
          </button>
        </div>
      </div>
    </div>
  )
}
