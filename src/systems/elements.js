// Element advantages: which element is strong against which, and the damage multiplier that follows

/**
 * Which elements each element is Strong against.
 * water > fire > wind > earth > water is a cycle, and light and dark are Strong against each other.
 */
export const ELEMENT_CHART = {
  water: ['fire'],
  fire:  ['wind'],
  wind:  ['earth'],
  earth: ['water'],
  light: ['dark'],
  dark:  ['light'],
}

/** Damage multiplier of a Strong attack */
export const STRONG_MULTIPLIER = 1.3
/** Damage multiplier of a Weak attack */
export const WEAK_MULTIPLIER = 0.8

/**
 * The multipliers that the damage uses. The game never changes them; the win rate simulation overwrites them in memory
 * to try other numbers (ELEMENT_STRONG_MUL and ELEMENT_WEAK_MUL), the same way as CPU_SCALE.
 */
export const EFFECTIVENESS = { strong: STRONG_MULTIPLIER, weak: WEAK_MULTIPLIER }

/**
 * The relation of an attacker's element against a defender's element: 'strong', 'weak', or 'neutral'.
 * Strong is checked first, so light against dark (and dark against light) is 'strong' on both sides.
 * An unknown or missing element is 'neutral'.
 */
export function getRelation(attackerElement, defenderElement) {
  if (strongAgainst(attackerElement).includes(defenderElement)) return 'strong'
  if (strongAgainst(defenderElement).includes(attackerElement)) return 'weak'
  return 'neutral'
}

/** The elements that an element is Strong against ([] for anything that is not an element, such as 'constructor') */
function strongAgainst(element) {
  return Object.hasOwn(ELEMENT_CHART, element) ? ELEMENT_CHART[element] : []
}

/** The damage multiplier of an attacker's element against a defender's element: 1.3, 0.8, or 1.0 */
export function getEffectiveness(attackerElement, defenderElement) {
  const relation = getRelation(attackerElement, defenderElement)
  if (relation === 'strong') return EFFECTIVENESS.strong
  if (relation === 'weak') return EFFECTIVENESS.weak
  return 1
}

/** true when each element is Strong against the other (only light and dark): both sides deal extra damage to each other */
export function isClash(elementA, elementB) {
  return getRelation(elementA, elementB) === 'strong' && getRelation(elementB, elementA) === 'strong'
}
