import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import './TownScene.css'

/** 次の冒険先。選んだ冒険先は物語の生成にも渡される */
const DESTINATIONS = [
  { id: 'forest', name: '霧深き森',   icon: '🌲', desc: '迷いの霧が立ちこめる古い森' },
  { id: 'desert', name: '灼熱の砂漠', icon: '🏜️', desc: '蜃気楼の向こうに遺跡が眠る' },
  { id: 'peak',   name: '凍てつく峠', icon: '🏔️', desc: '吹雪の山道。その先に何かが待つ' },
]

/** 冒険の拠点。冒険はここから始まり、ここへ戻ってくる */
export default function TownScene() {
  const { state, dispatch } = useGame()
  const { card, chaptersCleared, wins, score } = state

  if (!card) return null

  return (
    <div className="town-scene">
      <div className="town-scene__inner">
        <header className="town-scene__header">
          <h1>🏘️ 街</h1>
          <span className="town-scene__saved">✓ 自動セーブ済み</span>
        </header>

        <div className="town-scene__main">
          <div className="town-scene__card">
            <CardViewer card={card} size="md" />
          </div>

          <div className="town-scene__side">
            <div className="town-scene__stats">
              <div><span>クリアした章</span><strong>{chaptersCleared}</strong></div>
              <div><span>通算勝利</span><strong>{wins}</strong></div>
              <div><span>スコア</span><strong>{score}</strong></div>
            </div>

            <h2 className="town-scene__heading">次の冒険先</h2>
            <div className="town-scene__destinations">
              {DESTINATIONS.map(d => (
                <button
                  key={d.id}
                  className="town-scene__destination"
                  onClick={() => dispatch({ type: 'START_CHAPTER', payload: { destination: d.name } })}
                >
                  <span className="town-scene__destination-icon">{d.icon}</span>
                  <span>
                    <strong>{d.name}</strong>
                    <small>{d.desc}</small>
                  </span>
                </button>
              ))}
              <div className="town-scene__destination town-scene__destination--locked">
                <span className="town-scene__destination-icon">❔</span>
                <span>
                  <strong>？？？</strong>
                  <small>まだ見ぬ土地…… To Be Continued</small>
                </span>
              </div>
            </div>

            <button className="btn town-scene__title-btn" onClick={() => dispatch({ type: 'RESET_GAME' })}>
              タイトルへ戻る
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
