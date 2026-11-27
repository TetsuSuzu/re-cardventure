import { useGame } from '../App'
import CardViewer from '../components/CardViewer'
import ElementRelation from '../components/ElementRelation'
import { getDisplayName } from '../systems/displayNames.js'
import './PartySelectScene.css'

/** Choose the partner to send into the battle on the road (when the party has 2 or more partners) */
export default function PartySelectScene() {
  const { state, dispatch } = useGame()
  const { party, activeIndex, pendingCpuCard } = state

  return (
    <div className="party-select-scene">
      <div className="party-select-scene__inner">
        <p className="party-select-scene__kicker">Battle on the Road</p>
        <h1 className="party-select-scene__title">Who will fight?</h1>

        {pendingCpuCard && (
          <div className="party-select-scene__opponent">
            <p className="party-select-scene__opponent-label">Opponent</p>
            <CardViewer card={pendingCpuCard} size="sm" />
            <p className="party-select-scene__opponent-hint">
              Its element is {getDisplayName('element', pendingCpuCard.element)}. Choose your fighter.
            </p>
          </div>
        )}

        <div className="party-select-scene__list">
          {party.map((m, i) => (
            <button
              key={m.card.id}
              className={`party-select-scene__member ${i === activeIndex ? 'party-select-scene__member--last' : ''}`}
              onClick={() => dispatch({ type: 'SELECT_BATTLE_MEMBER', payload: { index: i } })}
            >
              <CardViewer card={m.card} size="sm" />
              {pendingCpuCard && <ElementRelation attackerElement={m.card.element} defenderElement={pendingCpuCard.element} />}
              <span className="party-select-scene__name">{m.card.name}</span>
              <span className="party-select-scene__stats">HP {m.card.hp} · ATK {m.card.atk} · SPD {m.card.spd}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
