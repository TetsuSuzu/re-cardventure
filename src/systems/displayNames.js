/** 表示名テーブル: 内部識別子 → 画面表示用の文字列。UI だけが参照し、ロジック層は依存しない */

/** 属性の表示名 (キーは Element_Id) */
export const ELEMENT_NAMES = { fire: 'Fire', water: 'Water', wind: 'Wind', earth: 'Earth', light: 'Light', dark: 'Dark' }

/** 属性アイコン (CardViewer / LifeformPanel から移設) */
export const ELEMENT_ICONS = { fire: '🔥', water: '💧', wind: '🌀', earth: '🪨', light: '✨', dark: '🌑' }

/** 属性カラー (CardViewer から移設) */
export const ELEMENT_COLORS = {
  fire: '#ff6b35', water: '#4a9eff', wind: '#7ae582',
  earth: '#c9a84c', light: '#ffd84a', dark: '#9c27b0',
}

/** 成長ステージの表示名 (STAGES と同じ並び順・添字でアクセスする) */
export const STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate']

/** trait の表示名 (キーは Trait_Id。lone は trait が無い場合の既定値) */
export const TRAIT_NAMES = {
  brave: 'Brave', wise: 'Sage', swift: 'Swift', bond: 'Bonded',
  cautious: 'Cautious', wild: 'Wild', lone: 'Lone',
}

/** レアリティの表示名 (キーは R / SR / SSR) */
export const RARITY_NAMES = {
  R:   { label: 'R',   description: 'Common' },
  SR:  { label: 'SR',  description: 'Rare' },
  SSR: { label: 'SSR', description: 'Super Rare' },
}

/** スキルの既定名・説明 (キーは effect) */
export const SKILL_DEFAULTS = {
  power_strike:   { name: 'Blazing Strike',  description: 'A fierce blow that pierces half the target\u2019s defense.' },
  speed_boost:    { name: 'Gale Step',       description: 'Greatly boosts speed for 2 turns.' },
  wisdom_barrier: { name: 'Sage\u2019s Ward', description: 'Halves damage taken for 1 turn.' },
  bond_surge:     { name: 'Bond Surge',      description: 'Raises all stats for 1 turn.' },
}

/** 既定の言語 */
export const DEFAULT_LOCALE = 'en'

/**
 * 言語ごとのテーブル。第二言語は同じ形の並列テーブルを追加すれば足せる
 * (例: ja: { element: ELEMENT_NAMES_JA, ... })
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

/** id を例外なく文字列化する (Symbol などでも落とさない) */
function stringifyId(id) {
  try {
    return String(id)
  } catch {
    return ''
  }
}

/**
 * 表示名を返す。
 * category: 'element' | 'stage' | 'trait' | 'rarityLabel' | 'rarityDescription' | 'skillName' | 'skillDescription'
 * 未知の id・null・undefined・不正なカテゴリでは例外を投げず、id を文字列化して返す。
 * stage は添字 (数値、または '2' のような数値文字列) で引く。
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
