import { useEffect, useRef } from 'react'
import './LifeformPanel.css'

const ELEMENT_ICONS = {
  '炎': '🔥', '水': '💧', '風': '🌀', '土': '🪨', '光': '✨', '闇': '🌑',
}

const STAT_LABELS = { power: '力', speed: '速さ', wisdom: '知恵', bond: '絆' }
const STAT_COLORS = { power: 'power', speed: 'speed', wisdom: 'wisdom', bond: 'bond' }

export default function LifeformPanel({ lifeform }) {
  const prevStats = useRef(null)

  useEffect(() => {
    prevStats.current = lifeform?.stats ?? null
  }, [lifeform])

  if (!lifeform) {
    return (
      <div className="lifeform-panel lifeform-panel--empty">
        <div className="lifeform-panel__placeholder">AI生命体を召喚中…</div>
      </div>
    )
  }

  return (
    <div className="lifeform-panel">
      {/* アバター */}
      <div className="lifeform-panel__avatar">
        {lifeform.avatarUrl ? (
          <img src={lifeform.avatarUrl} alt={lifeform.name} />
        ) : (
          <div className="lifeform-panel__avatar-placeholder">
            <span className="lifeform-panel__avatar-icon">
              {ELEMENT_ICONS[lifeform.element] ?? '🌟'}
            </span>
          </div>
        )}
      </div>

      {/* 名前・属性 */}
      <div className="lifeform-panel__name">{lifeform.name}</div>
      {lifeform.element && (
        <div className="lifeform-panel__element" data-element={lifeform.element}>
          {ELEMENT_ICONS[lifeform.element]} {lifeform.element}属性
        </div>
      )}

      {/* トレイツ */}
      {lifeform.traits.length > 0 && (
        <div className="lifeform-panel__traits">
          {lifeform.traits.map(t => (
            <span key={t} className="lifeform-panel__trait">{t}</span>
          ))}
        </div>
      )}

      {/* パラメータゲージ */}
      <div className="lifeform-panel__stats">
        {Object.entries(lifeform.stats).map(([key, val]) => (
          <div key={key} className="lifeform-panel__stat">
            <span className="lifeform-panel__stat-label">{STAT_LABELS[key]}</span>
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
