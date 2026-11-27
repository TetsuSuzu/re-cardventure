import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import { MAX_PARTY } from '../systems/gameState'
import './TownScene.css'

/** The next destination. The chosen destination is also passed to story generation */
const DESTINATIONS = [
  { id: 'forest', name: 'Misty Forest',     icon: '🌲', desc: 'An ancient forest wrapped in bewildering mist' },
  { id: 'desert', name: 'Scorching Desert', icon: '🏜️', desc: 'Ruins lie sleeping beyond the mirages' },
  { id: 'peak',   name: 'Frozen Pass',      icon: '🏔️', desc: 'A blizzard-swept trail. Something waits ahead' },
]

/** The base of the adventure. Top = the partners in the party, bottom = the next destination and encounters with companions */
export default function TownScene() {
  const { state, dispatch } = useGame()
  const { party, activeIndex, chaptersCleared, wins, score, recruitAvailable } = state

  if (!party.length) return null

  const handleDiscard = (index) => {
    const name = party[index].card.name
    if (!window.confirm(`Release ${name}? A released partner cannot come back.`)) return
    dispatch({ type: 'DISCARD_MEMBER', payload: { index } })
  }

  return (
    <div className="town-scene">
      <div className="town-scene__inner">
        <header className="town-scene__header">
          <h1>🏘️ Town</h1>
          <span className="town-scene__saved">✓ Autosaved</span>
        </header>

        {/* Top: the partners in the party */}
        <section className="town-scene__party">
          <h2 className="town-scene__heading">Your Partners ({party.length}/{MAX_PARTY})</h2>
          <div className="town-scene__party-list">
            {party.map((m, i) => (
              <div key={m.card.id} className={`town-scene__member ${i === activeIndex ? 'town-scene__member--active' : ''}`}>
                <CardViewer card={m.card} size="sm" />
                <div className="town-scene__member-name">{m.card.name}</div>
                {party.length > 1 && (
                  <button className="town-scene__discard-btn" onClick={() => handleDiscard(i)}>
                    Release
                  </button>
                )}
              </div>
            ))}
            {Array.from({ length: MAX_PARTY - party.length }).map((_, i) => (
              <div key={`empty-${i}`} className="town-scene__member town-scene__member--empty">Empty</div>
            ))}
          </div>
        </section>

        {/* Bottom: stats, destination, and encounters with companions */}
        <div className="town-scene__main">
          <div className="town-scene__side">
            <div className="town-scene__stats">
              <div><span>Chapters cleared</span><strong>{chaptersCleared}</strong></div>
              <div><span>Total wins</span><strong>{wins}</strong></div>
              <div><span>Score</span><strong>{score}</strong></div>
            </div>

            <h2 className="town-scene__heading">Next Destination</h2>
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
                  <strong>???</strong>
                  <small>Uncharted lands... To Be Continued</small>
                </span>
              </div>
            </div>

            <button
              className="btn town-scene__recruit-btn"
              onClick={() => dispatch({ type: 'START_RECRUIT' })}
              disabled={!recruitAvailable}
            >
              🤝 {recruitAvailable ? 'Meet a new partner in town' : 'You have already met someone in this town'}
            </button>

            <button className="btn town-scene__title-btn" onClick={() => dispatch({ type: 'RESET_GAME' })}>
              Back to Title
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
