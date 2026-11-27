/** Internal identifiers of elements (same as ELEMENT_IDS in src/systems/lifeformLogic.js) */
export const ELEMENT_IDS = ['fire', 'water', 'wind', 'earth', 'light', 'dark']

/** Internal identifiers of traits (same as TRAIT_IDS in src/systems/lifeformLogic.js) */
export const TRAIT_IDS = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

/** Internal identifiers of choice types */
export const CHOICE_TYPES = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

/** Default value of the choice type */
export const DEFAULT_CHOICE_TYPE = 'brave'

/** Default value of the element */
export const DEFAULT_ELEMENT = 'light'

/** If a string, trim the surrounding whitespace and lowercase it; otherwise return null */
function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : null
}

/** Correct a choice type: return the default if it is not in the allow list */
export function sanitizeChoiceType(value) {
  const v = normalize(value)
  return CHOICE_TYPES.includes(v) ? v : DEFAULT_CHOICE_TYPE
}

/** Correct an element: return the default if it is not in the allow list */
export function sanitizeElement(value) {
  const v = normalize(value)
  return ELEMENT_IDS.includes(v) ? v : DEFAULT_ELEMENT
}

/** Correct a trait: return null if it is not in the allow list */
export function sanitizeTrait(value) {
  const v = normalize(value)
  return TRAIT_IDS.includes(v) ? v : null
}
