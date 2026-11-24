/** 属性の内部識別子(src/systems/lifeformLogic.js の ELEMENT_IDS と同じ) */
export const ELEMENT_IDS = ['fire', 'water', 'wind', 'earth', 'light', 'dark']

/** trait の内部識別子(src/systems/lifeformLogic.js の TRAIT_IDS と同じ) */
export const TRAIT_IDS = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

/** 選択肢タイプの内部識別子 */
export const CHOICE_TYPES = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

/** 選択肢タイプの既定値 */
export const DEFAULT_CHOICE_TYPE = 'brave'

/** 属性の既定値 */
export const DEFAULT_ELEMENT = 'light'

/** 文字列なら前後の空白を除いて小文字化し、それ以外は null を返す */
function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : null
}

/** 許可リストに含まれなければ既定値を返す選択肢タイプの補正 */
export function sanitizeChoiceType(value) {
  const v = normalize(value)
  return CHOICE_TYPES.includes(v) ? v : DEFAULT_CHOICE_TYPE
}

/** 許可リストに含まれなければ既定値を返す属性の補正 */
export function sanitizeElement(value) {
  const v = normalize(value)
  return ELEMENT_IDS.includes(v) ? v : DEFAULT_ELEMENT
}

/** 許可リストに含まれなければ null を返す trait の補正 */
export function sanitizeTrait(value) {
  const v = normalize(value)
  return TRAIT_IDS.includes(v) ? v : null
}
