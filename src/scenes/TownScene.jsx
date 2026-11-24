import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import { MAX_PARTY } from '../systems/gameState'
import './TownScene.css'

/** 次の冒険先。選んだ冒険先は物語の生成にも渡される */
const DESTINATIONS = [
  { id: 'forest', name: '霧深き森',   icon: '🌲', desc: '迷いの霧が立ちこめる古い森' },
  { id: 'desert', name: '灼熱の砂漠', icon: '🏜️', desc: '蜃気楼の向こうに遺跡が眠る' },
  { id: 'peak',   name: '凍てつく峠', icon: '🏔️', desc: '吹雪の山道。その先に何かが待つ' },
]

/** 冒険の拠点。上=手持ちの相棒、下=次の冒険先・仲間との出会い */
export default function TownScene() {
  const { state, dispatch } = useGame()
  const { party, activeIndex, chaptersCleared, wins, score, recruitAvailable } = state

  if (!party.length) return null

  const handleDiscard = (index) => {
    const name = party[index].card.name
    if (!window.confirm(`${name}を手放しますか？ 手放した相棒は戻りません。`)) return
    dispatch({ type: 'DISCARD_MEMBER', payload: { index } })
  }

  return (
    <div className="town-scene">
      <div className="town-scene__inner">
        <header className="town-scene__header">
          <h1>🏘️ 街</h1>
          <span className="town-scene__saved">✓ 自動セーブ済み</span>
        </header>

        {/* 上: 手持ちの相棒 */}
        <section className="town-scene__party">
          <h2 className="town-scene__heading">手持ちの相棒 ({party.length}/{MAX_PARTY})</h2>
          <div className="town-scene__party-list">
            {party.map((m, i) => (
              <div key={m.card.id} className={`town-scene__member ${i === activeIndex ? 'town-scene__member--active' : ''}`}>
                <CardViewer card={m.card} size="sm" />
                <div className="town-scene__member-name">{m.card.name}</div>
                {party.length > 1 && (
                  <button className="town-scene__discard-btn" onClick={() => handleDiscard(i)}>
                    手放す
                  </button>
                )}
              </div>
            ))}
            {Array.from({ length: MAX_PARTY - party.length }).map((_, i) => (
              <div key={`empty-${i}`} className="town-scene__member town-scene__member--empty">空き</div>
            ))}
          </div>
        </section>

        {/* 下: 統計・冒険先・仲間との出会い */}
        <div className="town-scene__main">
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

            <button
              className="btn town-scene__recruit-btn"
              onClick={() => dispatch({ type: 'START_RECRUIT' })}
              disabled={!recruitAvailable}
            >
              🤝 {recruitAvailable ? '街で新しい仲間と出会う' : 'この街での出会いは済みました'}
            </button>

            <button className="btn town-scene__title-btn" onClick={() => dispatch({ type: 'RESET_GAME' })}>
              タイトルへ戻る
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
