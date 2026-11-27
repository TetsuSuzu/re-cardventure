import { useEffect, useRef } from 'react'
import { ELEMENT_ICONS, getDisplayName } from '../systems/displayNames.js'
import './LifeformPanel.css'

const STAT_LABELS = { power: 'Power', speed: 'Speed', wisdom: 'Wisdom', bond: 'Bond' }
const STAT_COLORS = { power: 'power', speed: 'speed', wisdom: 'wisdom', bond: 'bond' }

/** Panel of the partner sent into the next battle. The image is the card image (the element icon if there is none) */
function LifeformCard({ lifeform, image, heading }) {
  const prevStats = useRef(null)

  useEffect(() => {
    prevStats.current = lifeform?.stats ?? null
  }, [lifeform])

  if (!lifeform) {
    return (
      <div className="lifeform-panel lifeform-panel--empty">
        <div className="lifeform-panel__placeholder">Summoning your companion...</div>
      </div>
    )
  }

  return (
    <div className="lifeform-panel">
      {/* Heading: makes it clear that this panel shows the partner sent into the next battle */}
      {heading && <div className="lifeform-panel__heading">{heading}</div>}

      {/* Avatar */}
      <div className="lifeform-panel__avatar">
        {image ? (
          <img src={image} alt={lifeform.name} />
        ) : (
          <div className="lifeform-panel__avatar-placeholder">
            <span className="lifeform-panel__avatar-icon">
              {ELEMENT_ICONS[lifeform.element] ?? '🌟'}
            </span>
          </div>
        )}
      </div>

      {/* Name and element */}
      <div className="lifeform-panel__name">{lifeform.name}</div>
      {lifeform.element && (
        <div className="lifeform-panel__element" data-element={lifeform.element}>
          {ELEMENT_ICONS[lifeform.element]} {getDisplayName('element', lifeform.element)}
        </div>
      )}

      {/* Traits */}
      {lifeform.traits.length > 0 && (
        <div className="lifeform-panel__traits">
          {lifeform.traits.map(t => (
            <span key={t} className="lifeform-panel__trait">{getDisplayName('trait', t)}</span>
          ))}
        </div>
      )}

      {/* Parameter gauges */}
      <div className="lifeform-panel__stats">
        {Object.entries(lifeform.stats).map(([key, val]) => (
          <div key={key} className="lifeform-panel__stat">
            <span className="lifeform-panel__stat-label">{STAT_LABELS[key] ?? key}</span>
            <div className="lifeform-panel__stat-bar-bg">
              <div
                className={`lifeform-panel__stat-bar lifeform-panel__stat-bar--${STAT_COLORS[key]}`}
                style={{ width: `${val}%` }}
              />
            </div>
            <span className="lifeform-panel__stat-value">{val}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** A small list of the other partners in the party (name and element icon) */
function PartyList({ members }) {
  if (members.length === 0) return null
  return (
    <div className="lifeform-party">
      <div className="lifeform-party__heading">Also in your party</div>
      <ul className="lifeform-party__list">
        {members.map((m, i) => {
          const element = m.card?.element ?? m.lifeform?.element
          return (
            <li key={m.card?.id ?? i} className="lifeform-party__item">
              <span className="lifeform-party__icon">{ELEMENT_ICONS[element] ?? '🌟'}</span>
              <span className="lifeform-party__name">{m.card?.name ?? m.lifeform?.name}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * Right-hand panel. Shows the partner sent into battle (the image of card.imageUrl) and the list of the other partners in the party.
 * If party and activeIndex are missing, the list is not shown.
 */
export default function LifeformPanel({ lifeform, card, party, activeIndex, heading }) {
  const others = (party ?? []).filter((_, i) => i !== activeIndex)
  return (
    <>
      <LifeformCard lifeform={lifeform} image={card?.imageUrl ?? null} heading={heading} />
      <PartyList members={others} />
    </>
  )
}