import { describe, it, expect, afterEach, vi } from 'vitest'
import fc from 'fast-check'
import { initBattle, beginBattle, applyPlayerAction, cpuTurn } from './battleEngine.js'

/** A battle card with fixed numbers (spd decides who moves first) */
function makeCard(name, overrides = {}) {
  return {
    id: name,
    name,
    element: 'fire',
    hp: 100,
    atk: 30,
    def: 20,
    spd: 50,
    skill: { name: 'Blazing Strike', description: 'A fierce blow.', effect: 'power_strike' },
    ...overrides,
  }
}

const hero = (overrides) => makeCard('Hero', { hp: 100, atk: 30, def: 20, ...overrides })
const foe  = (overrides) => makeCard('Foe',  { hp: 120, atk: 40, def: 10, ...overrides })

/** The player is slower, so the CPU moves first */
const cpuFirst = () => initBattle(hero({ spd: 40 }), foe({ spd: 90 }))
/** The player is faster, so the player moves first */
const playerFirst = () => initBattle(hero({ spd: 90 }), foe({ spd: 40 }))

/** The battle without the started flag, to compare with the result of the old initBattle (which also ran the CPU's opening move) */
const withoutStarted = ({ started, ...rest }) => rest

/** The old initBattle: the opening move of a CPU that moves first was run inside initBattle itself */
const legacyInitBattle = (playerCard, cpuCard) => {
  const battle = initBattle(playerCard, cpuCard)
  return battle.isPlayerTurn ? battle : cpuTurn(battle)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('initBattle: before the battle begins', () => {
  it.each([
    ['the CPU moves first', cpuFirst, false, 'Foe moves first!'],
    ['the player moves first', playerFirst, true, 'You move first!'],
  ])('when %s, nobody has acted and both sides are at full HP', (_label, make, playerGoesFirst, message) => {
    const battle = make()
    expect(battle.started).toBe(false)
    expect(battle.status).toBe('ongoing')
    expect(battle.isPlayerTurn).toBe(playerGoesFirst)
    expect(battle.turn).toBe(1)
    expect(battle.playerCard.currentHp).toBe(battle.playerCard.hp)
    expect(battle.cpuCard.currentHp).toBe(battle.cpuCard.hp)
    expect(battle.skillUsed).toEqual({ player: 0, cpu: 0 })
    expect(battle.log).toEqual([message])
  })

  it('does not call Math.random (the CPU makes no decision before the battle begins)', () => {
    const random = vi.spyOn(Math, 'random')
    cpuFirst()
    expect(random).not.toHaveBeenCalled()
  })

  it('ignores player actions until the battle begins', () => {
    for (const make of [cpuFirst, playerFirst]) {
      const battle = make()
      expect(applyPlayerAction(battle, 'attack')).toBe(battle)
      expect(applyPlayerAction(battle, 'skill')).toBe(battle)
    }
  })
})

describe('beginBattle', () => {
  it('runs the CPU opening move when the CPU moves first (concrete numbers)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99) // no skill: a normal attack
    const battle = beginBattle(cpuFirst())
    // round(40 * 100 / (100 + 20)) = 33
    expect(battle.started).toBe(true)
    expect(battle.playerCard.currentHp).toBe(100 - 33)
    expect(battle.cpuCard.currentHp).toBe(120)
    expect(battle.isPlayerTurn).toBe(true)
    expect(battle.turn).toBe(1)
    expect(battle.status).toBe('ongoing')
    expect(battle.log).toEqual(['Foe moves first!', 'Foe attacks! Hero takes 33 damage!'])
  })

  it('only marks the battle as begun when the player moves first', () => {
    const random = vi.spyOn(Math, 'random')
    const before = playerFirst()
    const battle = beginBattle(before)
    expect(battle).toEqual({ ...before, started: true })
    expect(battle.playerCard.currentHp).toBe(100)
    expect(battle.cpuCard.currentHp).toBe(120)
    expect(battle.log).toEqual(['You move first!'])
    expect(random).not.toHaveBeenCalled()
  })

  it('processes the CPU opening move only once, even if it is called again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const once = beginBattle(cpuFirst())
    expect(beginBattle(once)).toBe(once)
    expect(once.log).toHaveLength(2)
    expect(once.skillUsed.cpu).toBe(0)
  })

  it('can use the CPU skill as the opening move (concrete numbers)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1) // below 0.3: use the skill
    const battle = beginBattle(initBattle(hero({ spd: 40 }), foe({ spd: 90 })))
    // power_strike: round(40 * 1.3 * 100 / (100 + 20 / 2)) = round(47.27) = 47
    expect(battle.playerCard.currentHp).toBe(100 - 47)
    expect(battle.skillUsed).toEqual({ player: 0, cpu: 1 })
    expect(battle.log.at(-1)).toBe('Foe uses Blazing Strike! Hero takes 47 damage!')
  })

  it('gives the same state as the old initBattle for any speeds and any CPU decision', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 200 }),
        fc.integer({ min: 1, max: 200 }),
        fc.double({ min: 0, max: 0.999, noNaN: true }),
        (playerSpd, cpuSpd, roll) => {
          const player = hero({ spd: playerSpd })
          const cpu = foe({ spd: cpuSpd })
          vi.spyOn(Math, 'random').mockReturnValue(roll)
          const expected = legacyInitBattle(player, cpu)
          const actual = beginBattle(initBattle(player, cpu))
          vi.restoreAllMocks()
          expect(actual.started).toBe(true)
          expect(withoutStarted(actual)).toEqual(withoutStarted(expected))
        },
      ),
      { numRuns: 100 },
    )
  })
})

describe('after the battle begins', () => {
  it.each([
    ['the CPU moves first', cpuFirst],
    ['the player moves first', playerFirst],
  ])('the player can attack when %s', (_label, make) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const begun = beginBattle(make())
    expect(begun.isPlayerTurn).toBe(true)
    const after = applyPlayerAction(begun, 'attack')
    // round(30 * 100 / (100 + 10)) = 27
    expect(after.cpuCard.currentHp).toBe(120 - 27)
    expect(after.log).toContain('Hero attacks! Foe takes 27 damage!')
    expect(after.skillUsed.player).toBe(0)
  })

  it.each([
    ['the CPU moves first', cpuFirst],
    ['the player moves first', playerFirst],
  ])('the player can use the skill when %s', (_label, make) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const begun = beginBattle(make())
    const after = applyPlayerAction(begun, 'skill')
    // power_strike: round(30 * 1.3 * 100 / (100 + 10 / 2)) = round(37.14) = 37
    expect(after.cpuCard.currentHp).toBe(120 - 37)
    expect(after.log).toContain('Hero uses Blazing Strike! Foe takes 37 damage!')
    expect(after.skillUsed.player).toBe(1)
  })
})
