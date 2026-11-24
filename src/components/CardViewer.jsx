import { useEffect, useState } from 'react'
import { ELEMENT_ICONS, ELEMENT_COLORS, getDisplayName } from '../systems/displayNames.js'
import './CardViewer.css'

const RARITY_STARS = { R: 1, SR: 2, SSR: 3 }

export default function CardViewer({ card, animated = false, size = 'md' }) {
  const [visible, setVisible] = useState(!animated)
  const [flipped, setFlipped]   = useState(!animated)
  const [glowing, setGlowing]   = useState(false)

  useEffect(() => {
    if (!animated) return
    const t1 = setTimeout(() => setVisible(true), 300)
    const t2 = setTimeout(() => setFlipped(true),  600)
    const t3 = setTimeout(() => setGlowing(true), 1200)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [animated])

  if (!card) return null

  const rarityClass = `card--${card.rarity?.toLowerCase() ?? 'r'}`
  const sizeClass   = `card--${size}`
  const elemColor   = ELEMENT_COLORS[card.element] ?? '#7c6aff'
  const rarity      = card.rarity ?? 'R'
  const stars       = RARITY_STARS[rarity] ?? 1

  return (
    <div
      className={[
        'card',
        rarityClass,
        sizeClass,
        visible ? 'card--visible' : '',
        flipped  ? 'card--flipped'  : '',
        glowing  ? 'card--glowing'  : '',
      ].join(' ')}
      style={{ '--elem-color': elemColor }}
    >
      <div className="card__inner">
        {/* 名前・レアリティ */}
        <div className="card__top">
          <div className="card__title">
            <div className="card__name">{card.name}</div>
            {card.stage != null && <div className="card__stage">{getDisplayName('stage', card.stage)}</div>}
          </div>
          <div
            className="card__rarity"
            title={`Rarity: ${getDisplayName('rarityLabel', rarity)} (${getDisplayName('rarityDescription', rarity)}) (R < SR < SSR)`}
          >
            <span className="card__rarity-label">{getDisplayName('rarityLabel', rarity)}</span>
            <span className="card__rarity-stars">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</span>
          </div>
        </div>

        {/* イラスト (カードの主役) */}
        <div className="card__image">
          {card.imageUrl ? (
            <img src={card.imageUrl} alt={card.name} />
          ) : (
            <div className="card__image-placeholder">
              <span className="card__image-icon">
                {ELEMENT_ICONS[card.element] ?? '🌟'}
              </span>
              <span className="card__image-name">{card.lifeform?.name ?? ''}</span>
            </div>
          )}
          {card.element && (
            <div className="card__element">
              {ELEMENT_ICONS[card.element]} {getDisplayName('element', card.element)}
            </div>
          )}
        </div>

        {/* ステータス */}
        <div className="card__stats">
          <div className="card__stat"><span>❤️ HP</span><strong>{card.hp}</strong></div>
          <div className="card__stat"><span>⚔️ ATK</span><strong>{card.atk}</strong></div>
          <div className="card__stat"><span>🛡️ DEF</span><strong>{card.def}</strong></div>
          <div className="card__stat"><span>💨 SPD</span><strong>{card.spd}</strong></div>
        </div>

        {/* スキル */}
        {card.skill && (
          <div className="card__skill">
            <div className="card__skill-name">✦ {card.skill.name}</div>
            <div className="card__skill-desc">{card.skill.description}</div>
          </div>
        )}

        {/* フレーバーテキスト */}
        {card.flavorText && (
          <div className="card__flavor">{card.flavorText}</div>
        )}
      </div>
    </div>
  )
}
