import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { determineElement, applyChoice, ELEMENT_IDS, TRAIT_IDS, CHOICE_EFFECTS } from './lifeformLogic.js'

/** stats の各値(10〜100 の整数) */
const statArb = fc.integer({ min: 10, max: 100 })

/** stats から lifeform を組み立てる */
const toLifeform = (power, speed, wisdom, bond) => ({ stats: { power, speed, wisdom, bond } })

/**
 * 変更前(日本語を返す版、git HEAD)の判定規則を英語識別子へ 1:1 で対応させたリファレンス実装。
 * 炎→fire, 水→water, 風→wind, 土→earth, 光→light, 闇→dark。
 * 最大値が同値のときは Object.entries の順(power, speed, wisdom, bond)を保つ安定ソートで先頭を選ぶ。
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
  it('常に有効な Element_Id を返す', () => {
    fc.assert(
      fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
        return ELEMENT_IDS.includes(determineElement(toLifeform(power, speed, wisdom, bond)))
      }),
      { numRuns: 100 },
    )
  })

  // Feature: english-localization, Property 2: For any stats combination, determineElement matches the pre-change decision order mapped 1:1 to English identifiers
  // Validates: Requirements 4.5, 4.6, 14.5
  it('判定順序が変更前のリファレンス実装と同値である', () => {
    fc.assert(
      fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
        const stats = { power, speed, wisdom, bond }
        return determineElement({ stats }) === referenceElement(stats)
      }),
      { numRuns: 200 },
    )
  })

  // 境界値の具体例
  describe('境界値', () => {
    const cases = [
      ['power・speed が共に 70 → fire', [70, 70, 10, 10], 'fire'],
      ['power 70・speed 69 は fire にならない(最大値 power → fire、合計 ≥200 の場合)', [70, 69, 40, 40], 'fire'],
      ['speed のみ 70 以上(power 69) → wind', [69, 70, 40, 40], 'wind'],
      ['wisdom・bond が共に 70 → dark', [10, 10, 70, 70], 'dark'],
      ['wisdom 70・bond 69 → light', [40, 40, 70, 69], 'light'],
      ['power・speed と wisdom・bond が全て 70 以上なら fire が優先', [70, 70, 70, 70], 'fire'],
      ['合計 199 → earth', [50, 50, 50, 49], 'earth'],
      ['合計 200 は earth にならない(同値は power 優先 → fire)', [50, 50, 50, 50], 'fire'],
      ['power が最大 → fire', [60, 50, 40, 50], 'fire'],
      ['speed が最大 → wind', [50, 60, 40, 50], 'wind'],
      ['wisdom が最大 → light', [50, 40, 60, 50], 'light'],
      ['bond が最大 → water', [50, 40, 50, 60], 'water'],
    ]
    it.each(cases)('%s', (_label, [power, speed, wisdom, bond], expected) => {
      expect(determineElement(toLifeform(power, speed, wisdom, bond))).toBe(expected)
      expect(referenceElement({ power, speed, wisdom, bond })).toBe(expected)
    })
  })
})

/** applyChoice 用: choiceType と、既存 trait(重複なし・0〜5 件)を持つ lifeform */
const choiceTypeArb = fc.constantFrom(...Object.keys(CHOICE_EFFECTS))
const traitsArb = fc.shuffledSubarray(TRAIT_IDS, { minLength: 0, maxLength: 5 })
const lifeformArb = fc.record({
  stats: fc.record({ power: statArb, speed: statArb, wisdom: statArb, bond: statArb }),
  traits: traitsArb,
})

describe('applyChoice', () => {
  // Feature: english-localization, Property 3: For any lifeform and choiceType, applyChoice adds at most one new Trait_Id from TRAIT_IDS, with no duplicates and at most 5 traits
  // Validates: Requirements 4.3
  it('trait を TRAIT_IDS からのみ高々 1 つ追加し、重複なし・最大 5 件を保つ', () => {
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

  it.each(['brave', 'wise', 'swift', 'bond', 'cautious', 'wild'])('%s を適用すると同名の Trait_Id が 1 つ追加される', (choiceType) => {
    expect(applyChoice(baseLifeform(), choiceType).traits).toEqual([choiceType])
  })

  it('trait が既に 5 件のときは増えない', () => {
    const lifeform = { ...baseLifeform(), traits: ['brave', 'wise', 'swift', 'bond', 'cautious'] }
    expect(applyChoice(lifeform, 'wild').traits).toEqual(lifeform.traits)
  })

  it('同じ trait を持っている場合は重複しない', () => {
    const lifeform = { ...baseLifeform(), traits: ['brave'] }
    expect(applyChoice(lifeform, 'brave').traits).toEqual(['brave'])
  })
})
