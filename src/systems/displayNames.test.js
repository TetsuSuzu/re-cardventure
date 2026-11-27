import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  ELEMENT_NAMES, STAGE_NAMES, TRAIT_NAMES, RARITY_NAMES, SKILL_DEFAULTS, getDisplayName,
} from './displayNames.js'

/** Detection of Japanese characters (hiragana, katakana, CJK unified ideographs, fullwidth punctuation) */
const JAPANESE_RE = /[\u3040-\u30FF\u4E00-\u9FFF\u3000-\u303F]/

/** All defined (category, id) pairs across every category */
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
  it('returns a non-empty English name without Japanese characters for defined identifiers', () => {
    fc.assert(
      fc.property(fc.constantFrom(...KNOWN_PAIRS), ([category, id]) => {
        const result = getDisplayName(category, id)
        return typeof result === 'string' && result.length > 0 && !JAPANESE_RE.test(result)
      }),
      { numRuns: 100 },
    )
  })

  // Feature: english-localization, Property 4: For any unknown string id, getDisplayName returns the id itself (non-empty, no Japanese)
  it('returns the identifier itself for unknown identifiers', () => {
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

  describe('examples', () => {
    it('element', () => {
      expect(getDisplayName('element', 'fire')).toBe('Fire')
      expect(getDisplayName('element', 'dark')).toBe('Dark')
    })
    it('stage (index and numeric string)', () => {
      expect(getDisplayName('stage', 0)).toBe('Hatchling')
      expect(getDisplayName('stage', '4')).toBe('Ultimate')
    })
    it('trait', () => {
      expect(getDisplayName('trait', 'wise')).toBe('Sage')
      expect(getDisplayName('trait', 'lone')).toBe('Lone')
    })
    it('rarity', () => {
      expect(getDisplayName('rarityLabel', 'SSR')).toBe('SSR')
      expect(getDisplayName('rarityDescription', 'SR')).toBe('Rare')
    })
    it('skill', () => {
      expect(getDisplayName('skillName', 'power_strike')).toBe('Blazing Strike')
      expect(getDisplayName('skillDescription', 'speed_boost')).toBe('Greatly boosts speed for 2 turns.')
    })
    it('returns the id for unknown ids, out-of-range indexes, and unknown categories', () => {
      expect(getDisplayName('element', 'unknown_id')).toBe('unknown_id')
      expect(getDisplayName('stage', 99)).toBe('99')
      expect(getDisplayName('nope', 'fire')).toBe('fire')
    })
    it('returns the id without throwing for Object.prototype key names', () => {
      expect(getDisplayName('element', 'toString')).toBe('toString')
      expect(getDisplayName('trait', '__proto__')).toBe('__proto__')
    })
  })
})
