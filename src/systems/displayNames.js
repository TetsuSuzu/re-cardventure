/** Display name tables: internal identifier → string for the screen. Only the UI refers to them, and the logic layer does not depend on them */

/** Display names of elements (the keys are Element_Id) */
export const ELEMENT_NAMES = { fire: 'Fire', water: 'Water', wind: 'Wind', earth: 'Earth', light: 'Light', dark: 'Dark' }

/** Element icons (moved from CardViewer / LifeformPanel) */
export const ELEMENT_ICONS = { fire: '🔥', water: '💧', wind: '🌀', earth: '🪨', light: '✨', dark: '🌑' }

/** Element colors (moved from CardViewer) */
export const ELEMENT_COLORS = {
  fire: '#ff6b35', water: '#4a9eff', wind: '#7ae582',
  earth: '#c9a84c', light: '#ffd84a', dark: '#9c27b0',
}

/** Display names of growth stages (accessed with the same order and index as STAGES) */
export const STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate']

/** Display names of traits (the keys are Trait_Id. lone is the default when there is no trait) */
export const TRAIT_NAMES = {
  brave: 'Brave', wise: 'Sage', swift: 'Swift', bond: 'Bonded',
  cautious: 'Cautious', wild: 'Wild', lone: 'Lone',
}

/** Display names of rarities (the keys are R / SR / SSR) */
export const RARITY_NAMES = {
  R:   { label: 'R',   description: 'Common' },
  SR:  { label: 'SR',  description: 'Rare' },
  SSR: { label: 'SSR', description: 'Super Rare' },
}

/** Default names and descriptions of skills (the keys are effect) */
export const SKILL_DEFAULTS = {
  power_strike:   { name: 'Blazing Strike',  description: 'A fierce blow that pierces half the target\u2019s defense.' },
  speed_boost:    { name: 'Gale Step',       description: 'Greatly boosts speed for 2 turns.' },
  wisdom_barrier: { name: 'Sage\u2019s Ward', description: 'Halves damage taken for 1 turn.' },
  bond_surge:     { name: 'Bond Surge',      description: 'Raises all stats for 1 turn.' },
}

/** Default language */
export const DEFAULT_LOCALE = 'en'

/**
 * Tables per language. A second language can be added by adding a parallel table of the same shape
 * (example: ja: { element: ELEMENT_NAMES_JA, ... })
 */
const LOCALE_TABLES = {
  en: {
    element:           ELEMENT_NAMES,
    stage:             STAGE_NAMES,
    trait:             TRAIT_NAMES,
    rarityLabel:       Object.fromEntries(Object.entries(RARITY_NAMES).map(([k, v]) => [k, v.label])),
    rarityDescription: Object.fromEntries(Object.entries(RARITY_NAMES).map(([k, v]) => [k, v.description])),
    skillName:         Object.fromEntries(Object.entries(SKILL_DEFAULTS).map(([k, v]) => [k, v.name])),
    skillDescription:  Object.fromEntries(Object.entries(SKILL_DEFAULTS).map(([k, v]) => [k, v.description])),
  },
}

/** Convert an id to a string without throwing (does not fail even for a Symbol and the like) */
function stringifyId(id) {
  try {
    return String(id)
  } catch {
    return ''
  }
}

/**
 * Return the display name.
 * category: 'element' | 'stage' | 'trait' | 'rarityLabel' | 'rarityDescription' | 'skillName' | 'skillDescription'
 * For an unknown id, null, undefined, or an invalid category, it does not throw and returns the id converted to a string.
 * stage is looked up by index (a number, or a numeric string such as '2').
 */
export function getDisplayName(category, id, locale = DEFAULT_LOCALE) {
  const fallback = stringifyId(id)
  if (id === null || id === undefined) return fallback

  const tables = Object.hasOwn(LOCALE_TABLES, locale) ? LOCALE_TABLES[locale] : LOCALE_TABLES[DEFAULT_LOCALE]
  if (typeof category !== 'string' || !Object.hasOwn(tables, category)) return fallback

  const table = tables[category]
  const key = typeof id === 'symbol' ? null : String(id)
  if (key === null) return fallback

  if (Object.hasOwn(table, key)) {
    const value = table[key]
    if (typeof value === 'string') return value
  }
  return fallback
}
