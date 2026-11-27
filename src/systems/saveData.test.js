// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import fc from 'fast-check'
import { saveGame, loadGame } from './saveData.js'
import { createPartnerCard } from './cardGenerator.js'
import { determineElement } from './lifeformLogic.js'

const KEY = 're-cardventure:save:v1'
const CURRENT_VERSION = 3

const statArb = fc.integer({ min: 10, max: 100 })
const traitArb = fc.constantFrom('brave', 'wise', 'swift', 'bond', 'cautious', 'wild')

/** Generate a lifeform that matches the real shape and make the card with createPartnerCard */
const memberArb = fc.record({
  name: fc.string({ minLength: 1, maxLength: 12 }),
  appearance: fc.string({ maxLength: 30 }),
  stats: fc.record({ power: statArb, speed: statArb, wisdom: statArb, bond: statArb }),
  traits: fc.uniqueArray(traitArb, { maxLength: 5 }),
}).map(base => {
  const lifeform = { ...base, element: determineElement(base) }
  return { lifeform, card: createPartnerCard(lifeform) }
})

/** A game state with party (1 to 3), activeIndex, and the counters */
const stateArb = fc.array(memberArb, { minLength: 1, maxLength: 3 }).chain(party =>
  fc.record({
    party: fc.constant(party),
    activeIndex: fc.integer({ min: 0, max: party.length - 1 }),
    chaptersCleared: fc.nat({ max: 1000 }),
    wins: fc.nat({ max: 1000 }),
    score: fc.nat({ max: 1000000 }),
  }).map(s => ({ ...s, lifeform: s.party[s.activeIndex].lifeform, card: s.party[s.activeIndex].card })),
)

beforeEach(() => {
  localStorage.clear()
})

describe('saveData', () => {
  // Feature: english-localization, Property 5: For any valid game state (party of 1-3 members with valid lifeform/card), loadGame after saveGame returns equal party/activeIndex/chaptersCleared/wins/score
  // Validates: Requirements 6.7, 14.3
  it('round-trips game state through saveGame and loadGame', () => {
    fc.assert(
      fc.property(stateArb, (state) => {
        localStorage.clear()
        expect(saveGame(state)).toBe(true)
        const loaded = loadGame()
        expect(loaded).not.toBeNull()
        expect(loaded.party).toEqual(JSON.parse(JSON.stringify(state.party)))
        expect(loaded.activeIndex).toBe(state.activeIndex)
        expect(loaded.chaptersCleared).toBe(state.chaptersCleared)
        expect(loaded.wins).toBe(state.wins)
        expect(loaded.score).toBe(state.score)
      }),
      { numRuns: 100 },
    )
  })

  // Feature: english-localization, Property 6: For any corrupted string or well-formed JSON with a version different from VERSION, loadGame returns null without throwing
  // Validates: Requirements 6.2, 6.3, 14.7
  it('returns null for corrupted data or a different version', () => {
    const notJsonArb = fc.string().filter((s) => {
      try { JSON.parse(s); return false } catch { return true }
    })
    const otherVersionArb = fc.anything({ values: [fc.integer(), fc.string(), fc.constant(null)] })
      .filter(v => v !== CURRENT_VERSION)
      .map(version => JSON.stringify({
        version,
        party: [{ lifeform: { stats: {} }, card: {} }],
        activeIndex: 0,
        chaptersCleared: 0,
        wins: 0,
        score: 0,
      }))
    fc.assert(
      fc.property(fc.oneof(notJsonArb, otherVersionArb), (raw) => {
        localStorage.clear()
        localStorage.setItem(KEY, raw)
        expect(() => loadGame()).not.toThrow()
        expect(loadGame()).toBeNull()
      }),
      { numRuns: 100 },
    )
  })

  it('discards version 1 save data', () => {
    localStorage.setItem(KEY, JSON.stringify({
      version: 1,
      card: { name: 'old' },
      lifeform: { stats: { power: 50, speed: 50, wisdom: 50, bond: 50 } },
    }))
    expect(loadGame()).toBeNull()
  })

  it('discards version 2 save data', () => {
    localStorage.setItem(KEY, JSON.stringify({
      version: 2,
      party: [{ lifeform: { stats: { power: 50, speed: 50, wisdom: 50, bond: 50 } }, card: { name: 'old' } }],
      activeIndex: 0,
      chaptersCleared: 0,
      wins: 0,
      score: 0,
    }))
    expect(loadGame()).toBeNull()
  })
})
