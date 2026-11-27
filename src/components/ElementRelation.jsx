import { getRelation, isClash } from '../systems/elements.js'
import './ElementRelation.css'

const TEXTS = { strong: 'Strong', weak: 'Weak', clash: 'Clash' }
const TITLES = {
  strong: "Your element is strong against the opponent's element",
  weak: "Your element is weak against the opponent's element",
  clash: 'Both sides deal extra damage',
}

/**
 * Badge for the relation of a partner's element against the opponent's element: Strong, Weak, or Clash (light against dark,
 * where the opponent's attacks are also stronger). Nothing is shown for a neutral relation.
 */
export default function ElementRelation({ attackerElement, defenderElement }) {
  const relation = isClash(attackerElement, defenderElement) ? 'clash' : getRelation(attackerElement, defenderElement)
  if (relation === 'neutral') return null
  return (
    <span className={`element-relation element-relation--${relation}`} title={TITLES[relation]}>
      {TEXTS[relation]}
    </span>
  )
}
