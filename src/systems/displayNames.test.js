import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  ELEMENT_NAMES, STAGE_NAMES, TRAIT_NAMES, RARITY_NAMES, SKILL_DEFAULTS, getDisplayName,
} from './displayNames.js'

/** 日本語文字(ひらがな・カタカナ、CJK 統合漢字、全角句読点)の判定 */
const JAPANESE_RE = /[\u3040-\u30FF\u4E00-\u9FFF\u3000-\u303F]/

/** 定義済みの (category, id) の組を全カテゴリ分並べる */
const KNOWN_PAIRS = [
  ...Object.keys(ELEMENT_NAMES).map((id) => ['element', id]),
  ...STAGE_NAMES.map((_, i) => ['stage', i]),
  ...Object.keys(TRAIT_NAMES).map((id) => ['trait', id]),
  ...Object.keys(RARITY_NAMES).flatMap((id) => [['rarityLabel', id], ['rarityDescription', id]]),
  ...Object.keys(SKILL_DEFAULTS).flatMap((id) => [['skillName', id], ['skillDescription', id]]),
]

const CATEGORIES = [...new Set(KNOWN_PAIRS.map(([c]) => c))]

describe('getDisplayName', () => {
  // Feature: english-localization, Property 4: For any defined identifier, getDisplayName returns a non-empty string without Japanese characters
  it('定義済みの識別子では非空で日本語を含まない英語名を返す', () => {
    fc.assert(
      fc.property(fc.constantFrom(...KNOWN_PAIRS), ([category, id]) => {
        const result = getDisplayName(category, id)
        return typeof result === 'string' && result.length > 0 && !JAPANESE_RE.test(result)
      }),
      { numRuns: 100 },
    )
  })

  // Feature: english-localization, Property 4: For any unknown string id, getDisplayName returns the id itself (non-empty, no Japanese)
  it('未知の識別子では識別子そのものを返す', () => {
    const knownIds = new Set(KNOWN_PAIRS.map(([, id]) => String(id)))
    const unknownId = fc
      .string({ minLength: 1 })
      .filter((s) => !knownIds.has(s) && !JAPANESE_RE.test(s))
    fc.assert(
      fc.property(fc.constantFrom(...CATEGORIES), unknownId, (category, id) => {
        const result = getDisplayName(category, id)
        return result === id && result.length > 0 && !JAPANESE_RE.test(result)
      }),
      { numRuns: 100 },
    )
  })

  describe('具体例', () => {
    it('属性', () => {
      expect(getDisplayName('element', 'fire')).toBe('Fire')
      expect(getDisplayName('element', 'dark')).toBe('Dark')
    })
    it('ステージ(添字・数値文字列)', () => {
      expect(getDisplayName('stage', 0)).toBe('Hatchling')
      expect(getDisplayName('stage', '4')).toBe('Ultimate')
    })
    it('trait', () => {
      expect(getDisplayName('trait', 'wise')).toBe('Sage')
      expect(getDisplayName('trait', 'lone')).toBe('Lone')
    })
    it('レアリティ', () => {
      expect(getDisplayName('rarityLabel', 'SSR')).toBe('SSR')
      expect(getDisplayName('rarityDescription', 'SR')).toBe('Rare')
    })
    it('スキル', () => {
      expect(getDisplayName('skillName', 'power_strike')).toBe('Blazing Strike')
      expect(getDisplayName('skillDescription', 'speed_boost')).toBe('Greatly boosts speed for 2 turns.')
    })
    it('未知の ID・範囲外の添字・未知のカテゴリは ID を返す', () => {
      expect(getDisplayName('element', 'unknown_id')).toBe('unknown_id')
      expect(getDisplayName('stage', 99)).toBe('99')
      expect(getDisplayName('nope', 'fire')).toBe('fire')
    })
    it('Object.prototype のキー名でも例外を投げず ID を返す', () => {
      expect(getDisplayName('element', 'toString')).toBe('toString')
      expect(getDisplayName('trait', '__proto__')).toBe('__proto__')
    })
  })
})
