import { describe, it, expect } from 'vitest'
import { MOCK_CPU_CARDS } from './mockData.js'
import { ELEMENT_IDS } from './lifeformLogic.js'

const SKILL_EFFECTS = ['power_strike', 'speed_boost', 'wisdom_barrier', 'bond_surge']

describe('MOCK_CPU_CARDS', () => {
  it('has an opponent of every element', () => {
    expect([...new Set(MOCK_CPU_CARDS.map((card) => card.element))].sort()).toEqual([...ELEMENT_IDS].sort())
  })

  it('has unique ids and names', () => {
    expect(new Set(MOCK_CPU_CARDS.map((card) => card.id)).size).toBe(MOCK_CPU_CARDS.length)
    expect(new Set(MOCK_CPU_CARDS.map((card) => card.name)).size).toBe(MOCK_CPU_CARDS.length)
  })

  it.each(MOCK_CPU_CARDS.map((card) => [card.name, card]))('%s is a complete card', (_name, card) => {
    expect(card.id).toMatch(/^cpu-\d+$/)
    expect(['R', 'SR', 'SSR']).toContain(card.rarity)
    for (const stat of ['hp', 'atk', 'def', 'spd']) {
      expect(Number.isInteger(card[stat]), stat).toBe(true)
      expect(card[stat], stat).toBeGreaterThan(0)
    }
    expect(SKILL_EFFECTS).toContain(card.skill.effect)
    for (const text of [card.name, card.skill.name, card.skill.description, card.flavorText]) {
      expect(typeof text).toBe('string')
      expect(text.length).toBeGreaterThan(0)
    }
    expect(card.imageUrl).toBeNull()
  })

  it('keeps the new opponents near the strength of the first three (same order of magnitude)', () => {
    for (const card of MOCK_CPU_CARDS) {
      expect(card.hp).toBeGreaterThanOrEqual(100)
      expect(card.hp).toBeLessThanOrEqual(160)
      expect(card.atk).toBeGreaterThanOrEqual(55)
      expect(card.atk).toBeLessThanOrEqual(70)
    }
  })
})
