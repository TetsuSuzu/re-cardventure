import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { ELEMENT_CHART, getRelation, getEffectiveness, isClash } from './elements.js'
import { ELEMENT_IDS } from './lifeformLogic.js'

const CYCLE = ['water', 'fire', 'wind', 'earth']

/** The six elements, and values that are not elements */
const elementArb = fc.oneof(
  fc.constantFrom(...ELEMENT_IDS),
  fc.constantFrom(undefined, null, '', 'unknown', 'Fire'),
  fc.string(),
)

describe('element chart', () => {
  it('has the cycle water > fire > wind > earth > water and light <-> dark', () => {
    expect(ELEMENT_CHART).toEqual({
      water: ['fire'],
      fire: ['wind'],
      wind: ['earth'],
      earth: ['water'],
      light: ['dark'],
      dark: ['light'],
    })
    expect(getRelation('water', 'fire')).toBe('strong')
    expect(getRelation('fire', 'wind')).toBe('strong')
    expect(getRelation('wind', 'earth')).toBe('strong')
    expect(getRelation('earth', 'water')).toBe('strong')
    expect(getRelation('fire', 'water')).toBe('weak')
    expect(getRelation('wind', 'fire')).toBe('weak')
    expect(getRelation('earth', 'wind')).toBe('weak')
    expect(getRelation('water', 'earth')).toBe('weak')
  })

  it('is neutral for the same element, across the cycle, and for light or dark against the cycle', () => {
    for (const element of ELEMENT_IDS) expect(getRelation(element, element)).toBe('neutral')
    expect(getRelation('water', 'wind')).toBe('neutral') // Two steps apart in the cycle
    expect(getRelation('fire', 'earth')).toBe('neutral')
    for (const element of CYCLE) {
      expect(getRelation(element, 'light')).toBe('neutral')
      expect(getRelation('light', element)).toBe('neutral')
      expect(getRelation(element, 'dark')).toBe('neutral')
      expect(getRelation('dark', element)).toBe('neutral')
    }
  })

  it('is neutral for an unknown or missing element', () => {
    expect(getRelation(undefined, 'fire')).toBe('neutral')
    expect(getRelation('fire', null)).toBe('neutral')
    expect(getRelation('unknown', 'unknown')).toBe('neutral')
    // Names that exist on every object must not be taken for elements
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(getRelation(name, 'fire')).toBe('neutral')
      expect(getRelation('fire', name)).toBe('neutral')
    }
    expect(getEffectiveness(undefined, undefined)).toBe(1)
  })
})

describe('element properties', () => {
  // Feature: battle-balance-and-elements, Property 1: The effectiveness multiplier is always 1.3, 1.0, or 0.8
  it('Property 1: the multiplier is 1.3, 1.0, or 0.8, and matches the relation', () => {
    // **Validates: Requirements 2.2, 2.3, 2.4, 8.1**
    fc.assert(
      fc.property(elementArb, elementArb, (attacker, defender) => {
        const multiplier = getEffectiveness(attacker, defender)
        const relation = getRelation(attacker, defender)
        expect([1.3, 1.0, 0.8]).toContain(multiplier)
        expect(multiplier === 1.3).toBe(relation === 'strong')
        expect(multiplier === 0.8).toBe(relation === 'weak')
        expect(multiplier === 1.0).toBe(relation === 'neutral')
      }),
      { numRuns: 200 },
    )
  })

  // Feature: battle-balance-and-elements, Property 2: Light and dark are Strong against each other
  it('Property 2: light and dark are Strong against each other, and isClash is true for exactly those pairs', () => {
    // **Validates: Requirements 2.4, 2.5**
    expect(getRelation('light', 'dark')).toBe('strong')
    expect(getRelation('dark', 'light')).toBe('strong')
    expect(getEffectiveness('light', 'dark')).toBe(1.3)
    expect(getEffectiveness('dark', 'light')).toBe(1.3)
    fc.assert(
      fc.property(fc.constantFrom(...ELEMENT_IDS), fc.constantFrom(...ELEMENT_IDS), (a, b) => {
        const lightDark = (a === 'light' && b === 'dark') || (a === 'dark' && b === 'light')
        expect(isClash(a, b)).toBe(lightDark)
        if (a === 'light' || a === 'dark') expect(getRelation(a, b)).not.toBe('weak') // Light and dark are Weak against nothing
        if (lightDark) return
        // No element of the cycle is related to light or dark
        if ((a === 'light' || a === 'dark') !== (b === 'light' || b === 'dark')) expect(getRelation(a, b)).toBe('neutral')
      }),
      { numRuns: 100 },
    )
  })

  // Feature: battle-balance-and-elements, Property 3: Each element of the cycle is Strong against exactly one element and Weak against exactly one element
  it('Property 3: each element of the cycle is Strong against exactly one element and Weak against exactly one element', () => {
    // **Validates: Requirements 2.1, 8.1**
    fc.assert(
      fc.property(fc.constantFrom(...CYCLE), (element) => {
        const strong = ELEMENT_IDS.filter((defender) => getRelation(element, defender) === 'strong')
        const weak = ELEMENT_IDS.filter((defender) => getRelation(element, defender) === 'weak')
        expect(strong).toHaveLength(1)
        expect(weak).toHaveLength(1)
      }),
      { numRuns: 100 },
    )
  })

  // Feature: battle-balance-and-elements, Property 4: Within the cycle, Strong for one side is Weak for the other
  it('Property 4: within the cycle, a is Strong against d if and only if d is Weak against a', () => {
    // **Validates: Requirements 2.1, 2.3, 8.1**
    fc.assert(
      fc.property(fc.constantFrom(...CYCLE), fc.constantFrom(...CYCLE), (a, d) => {
        expect(getRelation(a, d) === 'strong').toBe(getRelation(d, a) === 'weak')
        expect(getRelation(a, d) === 'weak').toBe(getRelation(d, a) === 'strong')
      }),
      { numRuns: 100 },
    )
  })
})
