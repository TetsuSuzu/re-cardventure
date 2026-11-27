import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { determineElement, applyChoice, ELEMENT_IDS, TRAIT_IDS, CHOICE_EFFECTS } from './lifeformLogic.js'

/** Each stats value (an integer from 10 to 100) */
const statArb = fc.integer({ min: 10, max: 100 })

/** Build a lifeform from stats */
const toLifeform = (power, speed, wisdom, bond) => ({ stats: { power, speed, wisdom, bond } })

/**
 * Reference implementation that maps the decision rules before the change (the version that returned Japanese, git HEAD) 1:1 onto English identifiers.
 * The Japanese words for fire, water, wind, earth, light, and dark map to fire, water, wind, earth, light, and dark.
 * When the maximum values tie, take the first one by a stable sort that keeps the order of Object.entries (power, speed, wisdom, bond).
 */
function referenceElement({ power, speed, wisdom, bond }) {
  if (power >= 70 && speed >= 70) return 'fire'
  if (wisdom >= 70 && bond >= 70) return 'dark'
  const scores = { power, speed, wisdom, bond }
  const dominant = Object.entries(scores).sort(([, a], [, b]) => b - a)[0][0]
  const map = { power: 'fire', speed: 'wind', wisdom: 'light', bond: 'water' }
  const total = power + speed + wisdom + bond
  if (total < 200) return 'earth'
  return map[dominant]
}

describe('determineElement', () => {
  // Feature: english-localization, Property 1: For any stats combination (power, speed, wisdom, bond integers 10-100), determineElement returns one of fire/water/wind/earth/light/dark
  // Validates: Requirements 4.1, 4.5
  it('always returns a valid Element_Id', () => {
    fc.assert(
      fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
        return ELEMENT_IDS.includes(determineElement(toLifeform(power, speed, wisdom, bond)))
      }),
      { numRuns: 100 },
    )
  })

  // Feature: english-localization, Property 2: For any stats combination, determineElement matches the pre-change decision order mapped 1:1 to English identifiers
  // Validates: Requirements 4.5, 4.6, 14.5
  it('matches the pre-change reference implementation decision order', () => {
    fc.assert(
      fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
        const stats = { power, speed, wisdom, bond }
        return determineElement({ stats }) === referenceElement(stats)
      }),
      { numRuns: 200 },
    )
  })

  // Concrete examples of boundary values
  describe('boundary values', () => {
    const cases = [
      ['power and speed both 70 -> fire', [70, 70, 10, 10], 'fire'],
      ['power 70 and speed 69 is not the fire rule (max stat power -> fire, total >= 200)', [70, 69, 40, 40], 'fire'],
      ['only speed >= 70 (power 69) -> wind', [69, 70, 40, 40], 'wind'],
      ['wisdom and bond both 70 -> dark', [10, 10, 70, 70], 'dark'],
      ['wisdom 70 and bond 69 -> light', [40, 40, 70, 69], 'light'],
      ['fire takes priority when all stats are >= 70', [70, 70, 70, 70], 'fire'],
      ['total 199 -> earth', [50, 50, 50, 49], 'earth'],
      ['total 200 is not earth (ties prefer power -> fire)', [50, 50, 50, 50], 'fire'],
      ['power is max -> fire', [60, 50, 40, 50], 'fire'],
      ['speed is max -> wind', [50, 60, 40, 50], 'wind'],
      ['wisdom is max -> light', [50, 40, 60, 50], 'light'],
      ['bond is max -> water', [50, 40, 50, 60], 'water'],
    ]
    it.each(cases)('%s', (_label, [power, speed, wisdom, bond], expected) => {
      expect(determineElement(toLifeform(power, speed, wisdom, bond))).toBe(expected)
      expect(referenceElement({ power, speed, wisdom, bond })).toBe(expected)
    })
  })
})

/** For applyChoice: a lifeform with a choiceType and existing traits (no duplicates, 0 to 5) */
const choiceTypeArb = fc.constantFrom(...Object.keys(CHOICE_EFFECTS))
const traitsArb = fc.shuffledSubarray(TRAIT_IDS, { minLength: 0, maxLength: 5 })
const lifeformArb = fc.record({
  stats: fc.record({ power: statArb, speed: statArb, wisdom: statArb, bond: statArb }),
  traits: traitsArb,
})

describe('applyChoice', () => {
  // Feature: english-localization, Property 3: For any lifeform and choiceType, applyChoice adds at most one new Trait_Id from TRAIT_IDS, with no duplicates and at most 5 traits
  // Validates: Requirements 4.3
  it('adds at most one trait from TRAIT_IDS, keeping no duplicates and at most 5', () => {
    fc.assert(
      fc.property(lifeformArb, choiceTypeArb, (lifeform, choiceType) => {
        const { traits } = applyChoice(lifeform, choiceType)
        const added = traits.filter((t) => !lifeform.traits.includes(t))
        return (
          added.length <= 1 &&
          added.every((t) => TRAIT_IDS.includes(t)) &&
          lifeform.traits.every((t) => traits.includes(t)) &&
          traits.length <= 5 &&
          new Set(traits).size === traits.length
        )
      }),
      { numRuns: 100 },
    )
  })

  const baseLifeform = () => ({ stats: { power: 50, speed: 50, wisdom: 50, bond: 50 }, traits: [] })

  it.each(['brave', 'wise', 'swift', 'bond', 'cautious', 'wild'])('applying %s adds the matching Trait_Id once', (choiceType) => {
    expect(applyChoice(baseLifeform(), choiceType).traits).toEqual([choiceType])
  })

  it('does not add a trait when there are already 5', () => {
    const lifeform = { ...baseLifeform(), traits: ['brave', 'wise', 'swift', 'bond', 'cautious'] }
    expect(applyChoice(lifeform, 'wild').traits).toEqual(lifeform.traits)
  })

  it('does not duplicate an existing trait', () => {
    const lifeform = { ...baseLifeform(), traits: ['brave'] }
    expect(applyChoice(lifeform, 'brave').traits).toEqual(['brave'])
  })
})
