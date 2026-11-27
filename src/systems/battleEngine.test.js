import { describe, it, expect, afterEach, vi } from 'vitest'
import fc from 'fast-check'
import { initBattle, beginBattle, startRound, finishRound, calcDamage } from './battleEngine.js'
import { getRelation } from './elements.js'
import { ELEMENT_IDS } from './lifeformLogic.js'
import * as legacy from './fixtures/legacyBattleEngine.js'

/** A battle card with fixed numbers (spd decides who acts first in every round) */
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

/** The player is slower, so the CPU acts first in every round */
const cpuFirst = () => initBattle(hero({ spd: 40 }), foe({ spd: 90 }))
/** The player is faster, so the player acts first in every round */
const playerFirst = () => initBattle(hero({ spd: 90 }), foe({ spd: 40 }))

/** With Math.random at 0.99 the CPU uses a normal attack. Hero takes round(40 * 100 / 120) = 33, Foe takes round(30 * 100 / 110) = 27 */
const NO_CPU_SKILL = 0.99

const withHp = (battle, { playerHp, cpuHp }) => ({
  ...battle,
  playerCard: { ...battle.playerCard, currentHp: playerHp ?? battle.playerCard.currentHp },
  cpuCard: { ...battle.cpuCard, currentHp: cpuHp ?? battle.cpuCard.currentHp },
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('initBattle and beginBattle: nobody acts', () => {
  it.each([
    ['the CPU acts first', cpuFirst, false, 'Foe moves first!'],
    ['the player acts first', playerFirst, true, 'You move first!'],
  ])('when %s, the battle is ready but nobody has acted', (_label, make, playerGoesFirst, message) => {
    const random = vi.spyOn(Math, 'random')
    const ready = make()
    expect(ready.started).toBe(false)
    expect(ready.isPlayerTurn).toBe(false)
    expect(ready.playerFirst).toBe(playerGoesFirst)
    expect(ready.round).toBeNull()
    expect(ready.status).toBe('ongoing')
    expect(ready.playerCard.currentHp).toBe(ready.playerCard.hp)
    expect(ready.cpuCard.currentHp).toBe(ready.cpuCard.hp)
    expect(ready.skillUsed).toEqual({ player: 0, cpu: 0 })
    expect(ready.log).toEqual([message])

    const begun = beginBattle(ready)
    expect(begun.started).toBe(true)
    expect(begun.isPlayerTurn).toBe(true) // The player can choose the action of the first round
    expect(begun.round).toBeNull()
    expect(begun.turn).toBe(1)
    expect(begun.playerCard.currentHp).toBe(begun.playerCard.hp)
    expect(begun.cpuCard.currentHp).toBe(begun.cpuCard.hp)
    expect(begun.skillUsed).toEqual({ player: 0, cpu: 0 })
    expect(begun.log).toEqual([message])
    expect(random).not.toHaveBeenCalled()
  })

  it('returns the same battle when beginBattle is called again', () => {
    const begun = beginBattle(cpuFirst())
    expect(beginBattle(begun)).toBe(begun)
  })

  it('ignores rounds before the battle begins', () => {
    for (const make of [cpuFirst, playerFirst]) {
      const ready = make()
      expect(startRound(ready, 'attack')).toBe(ready)
      expect(startRound(ready, 'skill')).toBe(ready)
      expect(finishRound(ready)).toBe(ready)
    }
  })
})

describe('one round', () => {
  it('CPU first: the CPU acts, then the player acts, and then the player chooses again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = beginBattle(cpuFirst())

    const middle = startRound(begun, 'attack')
    expect(middle.log).toEqual(['Foe moves first!', 'Foe attacks! Hero takes 33 damage!'])
    expect(middle.playerCard.currentHp).toBe(100 - 33)
    expect(middle.cpuCard.currentHp).toBe(120) // The player has not acted yet
    expect(middle.round).toEqual({ action: 'attack', next: 'player' })
    expect(middle.isPlayerTurn).toBe(false)

    const end = finishRound(middle)
    expect(end.log).toEqual(['Foe moves first!', 'Foe attacks! Hero takes 33 damage!', 'Hero attacks! Foe takes 27 damage!'])
    expect(end.playerCard.currentHp).toBe(100 - 33)
    expect(end.cpuCard.currentHp).toBe(120 - 27)
    expect(end.round).toBeNull()
    expect(end.isPlayerTurn).toBe(true)
    expect(end.turn).toBe(2)
    expect(end.status).toBe('ongoing')
  })

  it('player first: the player acts, then the CPU acts, and then the player chooses again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = beginBattle(playerFirst())

    const middle = startRound(begun, 'attack')
    expect(middle.log).toEqual(['You move first!', 'Hero attacks! Foe takes 27 damage!'])
    expect(middle.cpuCard.currentHp).toBe(120 - 27)
    expect(middle.playerCard.currentHp).toBe(100) // The CPU has not acted yet
    expect(middle.round).toEqual({ action: 'attack', next: 'cpu' })
    expect(middle.isPlayerTurn).toBe(false)

    const end = finishRound(middle)
    expect(end.log).toEqual(['You move first!', 'Hero attacks! Foe takes 27 damage!', 'Foe attacks! Hero takes 33 damage!'])
    expect(end.playerCard.currentHp).toBe(100 - 33)
    expect(end.cpuCard.currentHp).toBe(120 - 27)
    expect(end.round).toBeNull()
    expect(end.isPlayerTurn).toBe(true)
    expect(end.turn).toBe(2)
  })

  it('uses the chosen skill and counts it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const end = finishRound(startRound(beginBattle(playerFirst()), 'skill'))
    // power_strike: round(30 * 1.3 * 100 / (100 + 10 / 2)) = 37
    expect(end.log).toContain('Hero uses Blazing Strike! Foe takes 37 damage!')
    expect(end.cpuCard.currentHp).toBe(120 - 37)
    expect(end.skillUsed.player).toBe(1)
  })

  it('does not start a round when the skill has no uses left', () => {
    const begun = beginBattle(playerFirst())
    const spent = { ...begun, skillUsed: { player: 2, cpu: 0 } }
    const after = startRound(spent, 'skill')
    expect(after.log).toEqual(['You move first!', 'No skill uses left!'])
    expect(after.round).toBeNull()
    expect(after.isPlayerTurn).toBe(true)
    expect(after.playerCard.currentHp).toBe(100)
    expect(after.cpuCard.currentHp).toBe(120)
  })

  it('never processes an action twice when a step arrives again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    for (const make of [cpuFirst, playerFirst]) {
      const middle = startRound(beginBattle(make()), 'attack')
      // A second start while the round is open is ignored
      expect(startRound(middle, 'attack')).toBe(middle)
      expect(startRound(middle, 'skill')).toBe(middle)
      const end = finishRound(middle)
      // A second finish after the round ended is ignored
      expect(finishRound(end)).toBe(end)
      expect(end.log).toHaveLength(3)
      expect(end.skillUsed).toEqual({ player: 0, cpu: 0 })
    }
  })
})

describe('a defeat inside a round', () => {
  it('player first: if the player defeats the CPU, the battle ends and the CPU does not act', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = withHp(beginBattle(playerFirst()), { cpuHp: 20 })
    const after = startRound(begun, 'attack')
    expect(after.status).toBe('playerWin')
    expect(after.cpuCard.currentHp).toBe(0)
    expect(after.playerCard.currentHp).toBe(100)
    expect(after.round).toBeNull()
    expect(after.log.at(-1)).toBe('Foe is defeated!')
    expect(after.log.filter((entry) => entry.startsWith('Foe attacks'))).toEqual([])
    expect(finishRound(after)).toBe(after)
  })

  it('CPU first: if the CPU defeats the player, the battle ends and the player does not act', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = withHp(beginBattle(cpuFirst()), { playerHp: 30 })
    const after = startRound(begun, 'attack')
    expect(after.status).toBe('cpuWin')
    expect(after.playerCard.currentHp).toBe(0)
    expect(after.cpuCard.currentHp).toBe(120)
    expect(after.round).toBeNull()
    expect(after.log.at(-1)).toBe('Hero is defeated...')
    expect(after.log.filter((entry) => entry.startsWith('Hero attacks'))).toEqual([])
    expect(finishRound(after)).toBe(after)
    expect(startRound(after, 'attack')).toBe(after)
  })

  it('CPU first: the player can defeat the CPU with the second action of the round', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = withHp(beginBattle(cpuFirst()), { cpuHp: 20 })
    const end = finishRound(startRound(begun, 'attack'))
    expect(end.status).toBe('playerWin')
    expect(end.log.slice(-2)).toEqual(['Hero attacks! Foe takes 27 damage!', 'Foe is defeated!'])
  })

  it('player first: the CPU can defeat the player with the second action of the round', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const begun = withHp(beginBattle(playerFirst()), { playerHp: 30 })
    const end = finishRound(startRound(begun, 'attack'))
    expect(end.status).toBe('cpuWin')
    expect(end.log.slice(-2)).toEqual(['Foe attacks! Hero takes 33 damage!', 'Hero is defeated...'])
  })
})

describe('the same actions as the engine before the round-based change', () => {
  // Only skills without a buff. The buffs now work (and are counted in the owner's actions), so a battle with a buff plays differently from the old engine on purpose.
  const effects = ['power_strike', 'heal']
  const cardArb = (name) => fc.record({
    hp: fc.integer({ min: 20, max: 200 }),
    atk: fc.integer({ min: 5, max: 90 }),
    def: fc.integer({ min: 0, max: 100 }),
    spd: fc.integer({ min: 1, max: 200 }),
    effect: fc.constantFrom(...effects),
  }).map(({ effect, ...stats }) => makeCard(name, { ...stats, skill: { name: 'Skill', description: '', effect } }))

  /** Two elements that are in a Neutral relation both ways (the same element, or elements that are not related) */
  const neutralPairArb = fc.tuple(fc.constantFrom(...ELEMENT_IDS), fc.constantFrom(...ELEMENT_IDS))
    .filter(([a, b]) => getRelation(a, b) === 'neutral' && getRelation(b, a) === 'neutral')

  /** Each skill can be used twice, so a third Skill is replaced by an Attack (the old engine and the new one handle the limit message the same way) */
  const actionsArb = fc.array(fc.constantFrom('attack', 'skill'), { minLength: 1, maxLength: 10 }).map((actions) => {
    let skills = 0
    return actions.map((action) => (action === 'skill' && ++skills > 2 ? 'attack' : action))
  })

  /** What the comparison looks at: who did what, and the HP, skill counts and status that result (the buff fields have a new shape, and no buff is used here) */
  const view = (battle) => ({
    log: battle.log,
    playerHp: battle.playerCard.currentHp,
    cpuHp: battle.cpuCard.currentHp,
    skillUsed: battle.skillUsed,
    status: battle.status,
  })

  /** Play the actions with the old engine: every player action is followed by the CPU's action in the same call */
  function playOld(player, cpu, actions, nextRoll) {
    vi.spyOn(Math, 'random').mockImplementation(nextRoll)
    let battle = legacy.beginBattle(legacy.initBattle(player, cpu))
    const views = [view(battle)]
    for (const action of actions) {
      if (battle.status !== 'ongoing') break
      battle = legacy.applyPlayerAction(battle, action)
      views.push(view(battle))
    }
    return views
  }

  /**
   * Play the actions with the new engine, one round per action.
   * The old engine ran the CPU's action right after the player's action, and the new one runs it at the start of the next round,
   * so when the CPU acts first, the view includes the CPU action that the next round starts with.
   */
  function playNew(player, cpu, actions, nextRoll, counter) {
    vi.spyOn(Math, 'random').mockImplementation(nextRoll)
    let battle = beginBattle(initBattle(player, cpu))
    const upTo = (b) => {
      if (b.playerFirst || b.status !== 'ongoing' || b.round) return b
      const before = counter.index
      const peek = startRound(b, 'attack') // Only the CPU acts in this step
      counter.index = before // The roll is used again by the real next round
      return peek
    }
    const views = [view(upTo(battle))]
    for (const action of actions) {
      if (upTo(battle).status !== 'ongoing') break
      battle = startRound(battle, action)
      battle = finishRound(battle)
      views.push(view(upTo(battle)))
    }
    return views
  }

  it('plays the same actions in the same order with the same damage, for any speeds, skills, rolls and actions', () => {
    fc.assert(
      fc.property(
        cardArb('Hero'),
        cardArb('Foe'),
        neutralPairArb,
        actionsArb,
        fc.array(fc.double({ min: 0, max: 0.9999, noNaN: true }), { minLength: 20, maxLength: 40 }),
        (heroCard, foeCard, [heroElement, foeElement], actions, rolls) => {
          // Cases with an advantage or a buff are left out on purpose: they change the result of the battle, as the requirements say
          const player = { ...heroCard, element: heroElement }
          const cpu = { ...foeCard, element: foeElement }
          const counter = { index: 0 }
          const nextRoll = () => rolls[counter.index++ % rolls.length]
          const oldViews = playOld(player, cpu, actions, nextRoll)
          vi.restoreAllMocks()
          counter.index = 0
          const newViews = playNew(player, cpu, actions, nextRoll, counter)
          vi.restoreAllMocks()
          expect(newViews).toEqual(oldViews)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('plays a concrete CPU-first game in the old order: CPU, player, CPU, player', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    let battle = beginBattle(cpuFirst())
    for (let i = 0; i < 2; i++) battle = finishRound(startRound(battle, 'attack'))
    expect(battle.log).toEqual([
      'Foe moves first!',
      'Foe attacks! Hero takes 33 damage!',
      'Hero attacks! Foe takes 27 damage!',
      'Foe attacks! Hero takes 33 damage!',
      'Hero attacks! Foe takes 27 damage!',
    ])
    expect(battle.turn).toBe(3)
  })
})

describe("skill buffs are counted in the owner's actions", () => {
  const skillOf = (effect) => ({ name: 'Skill', description: '', effect })
  const noBuffs = { barrierTurns: 0, surgeTurns: 0, boostTurns: 0 }

  /** Play a Round: the player chooses the action, and both sides act */
  const round = (battle, action = 'attack') => finishRound(startRound(battle, action))

  /** Set the buff counters of one side */
  const withBuffs = (battle, side, buffs) => ({ ...battle, buffs: { ...battle.buffs, [side]: { ...noBuffs, ...buffs } } })

  /** The last log line that reports damage to the given name, as a number */
  const damageTo = (battle, name) => {
    const lines = battle.log.filter((entry) => entry.includes(`${name} takes `))
    return Number(lines.at(-1).match(/takes (\d+) damage/)[1])
  }

  /** CPU acts first / player acts first, with a hero skill of the given effect. Foe uses only normal attacks (Math.random at 0.99) */
  const setup = (playerGoesFirst, heroEffect, overrides = {}) => beginBattle(initBattle(
    hero({ spd: playerGoesFirst ? 90 : 40, hp: 1000, skill: skillOf(heroEffect), ...overrides }),
    foe({ spd: playerGoesFirst ? 40 : 90 }),
  ))

  it('starts every battle with no buff', () => {
    expect(initBattle(hero(), foe()).buffs).toEqual({ player: noBuffs, cpu: noBuffs })
  })

  describe('wisdom_barrier', () => {
    it.each([[true], [false]])('halves the damage of the opponent next action only, and ends at the owner next action (player first: %s)', (playerGoesFirst) => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = setup(playerGoesFirst, 'wisdom_barrier')
      // Round 1: the hero uses the skill. Its own damage is the damage of a normal attack
      battle = round(battle, 'skill')
      expect(battle.log).toContain('Hero uses Skill! Foe takes 27 damage!')
      expect(battle.buffs.player.barrierTurns).toBe(1)
      // The Foe action that comes after the skill: halved (player first: Round 1, CPU first: Round 2, which starts with the Foe)
      if (playerGoesFirst) {
        expect(damageTo(battle, 'Hero')).toBe(17) // round(40 * 100 / 120 * 0.5) = 17
        expect(battle.playerCard.currentHp).toBe(1000 - 17)
        expect(battle.buffs.player.barrierTurns).toBe(1) // It ends at the end of the hero's next action, and the Foe's actions do not count
      } else {
        expect(damageTo(battle, 'Hero')).toBe(33) // The Foe acted before the skill in Round 1
        battle = startRound(battle, 'attack')
        expect(damageTo(battle, 'Hero')).toBe(17) // The Foe acts first in Round 2, and its action is halved
        battle = finishRound(battle)
        expect(battle.buffs.player.barrierTurns).toBe(0) // The hero's own action ended it
      }
      const hpBefore = battle.playerCard.currentHp
      battle = round(battle) // The next Foe action is not covered any more
      expect(battle.buffs.player.barrierTurns).toBe(0)
      expect(damageTo(battle, 'Hero')).toBe(33)
      expect(battle.playerCard.currentHp).toBe(hpBefore - 33)
    })

    it('halves the damage of a skill too', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.1) // The CPU uses its skill
      const strong = beginBattle(initBattle(hero({ spd: 40 }), foe({ spd: 90 })))
      const guarded = withBuffs(strong, 'player', { barrierTurns: 1 })
      const plain = startRound(strong, 'attack')
      const halved = startRound(guarded, 'attack')
      // power_strike: round(40 * 1.3 * 100 / 110) = 47, and halved: round(47.27 * 0.5) = 24
      expect(damageTo(plain, 'Hero')).toBe(47)
      expect(damageTo(halved, 'Hero')).toBe(24)
    })

    it('does not stack when it is used again: the count restarts', () => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = setup(true, 'wisdom_barrier')
      battle = round(battle, 'skill')
      battle = round(battle, 'skill')
      expect(battle.buffs.player.barrierTurns).toBe(1)
      expect(damageTo(battle, 'Hero')).toBe(17) // Halved once, not quartered
    })
  })

  describe('speed_boost', () => {
    it('lets a slower owner act first for the next two rounds, and no longer after that (the CPU acts first by plain speed)', () => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = beginBattle(initBattle(hero({ spd: 60, hp: 1000, skill: skillOf('speed_boost') }), foe({ spd: 70 })))
      battle = startRound(battle, 'skill')
      expect(battle.playerFirst).toBe(false) // 60 < 70 in Round 1
      battle = finishRound(battle)
      expect(battle.buffs.player.boostTurns).toBe(2)
      const order = []
      for (let i = 0; i < 3; i++) {
        battle = startRound(battle, 'attack')
        order.push(battle.playerFirst)
        battle = finishRound(battle)
      }
      expect(order).toEqual([true, true, false]) // 60 x 1.5 = 90 >= 70 for two rounds, then 60 < 70 again
      expect(battle.buffs.player.boostTurns).toBe(0)
    })

    it('lets a slower CPU act first for the next two rounds (the player acts first by plain speed)', () => {
      vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValue(NO_CPU_SKILL) // The CPU uses its skill once, in Round 1
      let battle = beginBattle(initBattle(hero({ spd: 60, hp: 1000 }), foe({ spd: 50, skill: skillOf('speed_boost') })))
      const order = []
      for (let i = 0; i < 4; i++) {
        battle = startRound(battle, 'attack')
        order.push(battle.playerFirst)
        battle = finishRound(battle)
      }
      expect(order).toEqual([true, false, false, true]) // 50 x 1.5 = 75 > 60 for two rounds, then 50 < 60 again
    })

    it('does not change the order when the owner is already first', () => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = setup(true, 'speed_boost')
      const order = []
      for (let i = 0; i < 4; i++) {
        battle = startRound(battle, i === 0 ? 'skill' : 'attack')
        order.push(battle.playerFirst)
        battle = finishRound(battle)
      }
      expect(order).toEqual([true, true, true, true])
    })
  })

  describe('bond_surge', () => {
    it.each([[true], [false]])('raises defense for the opponent next action, attack for the own next action, and then ends (player first: %s)', (playerGoesFirst) => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = setup(playerGoesFirst, 'bond_surge')
      battle = round(battle, 'skill')
      // The skill's own damage is not changed by its buff: the same as a normal attack
      expect(battle.log).toContain('Hero uses Skill! Foe takes 27 damage!')
      expect(battle.buffs.player.surgeTurns).toBe(1)
      if (playerGoesFirst) {
        expect(damageTo(battle, 'Hero')).toBe(32) // Defense 20 x 1.2 = 24: round(40 * 100 / 124) = 32
      } else {
        battle = startRound(battle, 'attack') // The Foe acts first in Round 2
        expect(damageTo(battle, 'Hero')).toBe(32)
        battle = finishRound(battle) // The hero's attack with attack x 1.2 = 36: round(36 * 100 / 110) = 33
        expect(damageTo(battle, 'Foe')).toBe(33)
        expect(battle.buffs.player.surgeTurns).toBe(0)
      }
      if (playerGoesFirst) {
        battle = round(battle) // Round 2: the hero's attack uses attack x 1.2, and the buff ends after it
        expect(damageTo(battle, 'Foe')).toBe(33)
        expect(battle.buffs.player.surgeTurns).toBe(0)
        expect(damageTo(battle, 'Hero')).toBe(33) // The Foe's action after that is not covered any more
      } else {
        battle = round(battle) // Round 3: nothing is left
        expect(damageTo(battle, 'Hero')).toBe(33)
        expect(damageTo(battle, 'Foe')).toBe(27)
      }
    })

    it('raises the speed by 1.2 for one order check', () => {
      vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
      let battle = beginBattle(initBattle(hero({ spd: 58, hp: 1000, skill: skillOf('bond_surge') }), foe({ spd: 60 })))
      battle = round(battle, 'skill') // Round 1: 58 < 60, the Foe acts first, then the hero uses the skill
      const order = []
      for (let i = 0; i < 2; i++) {
        battle = startRound(battle, 'attack')
        order.push(battle.playerFirst)
        battle = finishRound(battle)
      }
      expect(order).toEqual([true, false]) // 58 x 1.2 = 69.6 >= 60 once, then 58 < 60 again
    })
  })
})

describe('the order of a round without a speed buff', () => {
  // Feature: battle-balance-and-elements, Property 6: Without a speed buff, the order of every Round is the order of the plain speeds
  it('Property 6: playerFirst is playerCard.spd >= cpuCard.spd in every round', () => {
    // **Validates: Requirements 1.7, 6.3**
    const effects = ['power_strike', 'heal', 'wisdom_barrier'] // No speed_boost and no bond_surge
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 200 }),
        fc.integer({ min: 1, max: 200 }),
        fc.constantFrom(...effects),
        fc.constantFrom(...effects),
        fc.array(fc.constantFrom('attack', 'skill'), { minLength: 1, maxLength: 8 }),
        fc.array(fc.double({ min: 0, max: 0.9999, noNaN: true }), { minLength: 8, maxLength: 20 }),
        (playerSpd, cpuSpd, heroEffect, foeEffect, actions, rolls) => {
          let i = 0
          vi.spyOn(Math, 'random').mockImplementation(() => rolls[i++ % rolls.length])
          let battle = beginBattle(initBattle(
            hero({ spd: playerSpd, hp: 5000, skill: { name: 'S', description: '', effect: heroEffect } }),
            foe({ spd: cpuSpd, hp: 5000, skill: { name: 'S', description: '', effect: foeEffect } }),
          ))
          for (const action of actions) {
            battle = startRound(battle, action)
            expect(battle.playerFirst).toBe(playerSpd >= cpuSpd)
            battle = finishRound(battle)
          }
          vi.restoreAllMocks()
        },
      ),
      { numRuns: 100 },
    )
  })
})

describe('element advantages', () => {
  const water = (overrides) => hero({ element: 'water', ...overrides })
  const fire  = (overrides) => foe({ element: 'fire', ...overrides })
  const noBuffs = { barrierTurns: 0, surgeTurns: 0, boostTurns: 0 }

  /** The player is faster, so the player acts first; the hero deals 27 and the foe deals 33 with neutral elements */
  const play = (heroCard, foeCard) => finishRound(startRound(beginBattle(initBattle({ ...heroCard, spd: 90 }, { ...foeCard, spd: 40 })), 'attack'))

  it('multiplies the damage of a Strong action by 1.3 and adds the line after the damage line', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const end = play(water(), fire())
    // Hero (water) attacks Foe (fire): round(30 * 100 / 110 * 1.3) = 35. Foe attacks Hero: fire is Weak against water: round(40 * 100 / 120 * 0.8) = 27
    expect(end.log).toEqual([
      'You move first!',
      'Hero attacks! Foe takes 35 damage!',
      "It's super effective!",
      'Foe attacks! Hero takes 27 damage!',
      "It's not very effective...",
    ])
    expect(end.cpuCard.currentHp).toBe(120 - 35)
    expect(end.playerCard.currentHp).toBe(100 - 27)
  })

  it('applies the multiplier to the CPU too, and to a skill', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1) // The CPU uses its skill
    const end = play(hero({ element: 'fire' }), foe({ element: 'water' })) // The foe is water: Strong against the fire hero
    // The foe (water, power_strike) against the hero (fire): round(40 * 1.3 * 100 / 110 * 1.3) = 61
    expect(end.log.slice(-2)).toEqual(['Foe uses Blazing Strike! Hero takes 61 damage!', "It's super effective!"])
  })

  it('adds nothing for a Neutral action or for heal', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const neutral = play(hero({ element: 'fire' }), foe({ element: 'fire' }))
    expect(neutral.log.every((entry) => !entry.includes('effective'))).toBe(true)
    const healer = { name: 'Heal', description: '', effect: 'heal' }
    const healed = finishRound(startRound(beginBattle(initBattle(
      water({ spd: 90, skill: healer, hp: 100 }), fire({ spd: 40 }),
    )), 'skill'))
    expect(healed.log.some((entry) => entry.startsWith('Hero uses Heal'))).toBe(true)
    expect(healed.log.filter((entry) => entry.includes('effective'))).toEqual([expect.stringContaining('not very')]) // Only the Foe's attack, not the heal
  })

  it('puts the line before the defeat line', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const battle = beginBattle(initBattle(water({ spd: 90 }), fire({ spd: 40 })))
    const weak = { ...battle, cpuCard: { ...battle.cpuCard, currentHp: 20 } }
    const after = startRound(weak, 'attack')
    expect(after.log.slice(-3)).toEqual(['Hero attacks! Foe takes 35 damage!', "It's super effective!", 'Foe is defeated!'])
  })

  it('treats light and dark as Strong for both sides (a Clash)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(NO_CPU_SKILL)
    const end = play(hero({ element: 'light' }), foe({ element: 'dark' }))
    expect(end.log.filter((entry) => entry === "It's super effective!")).toHaveLength(2)
    expect(end.cpuCard.currentHp).toBe(120 - 35) // round(30 * 100 / 110 * 1.3)
    expect(end.playerCard.currentHp).toBe(100 - 43) // round(40 * 100 / 120 * 1.3)
  })

  // Feature: battle-balance-and-elements, Property 5: Damage is at least 1 and follows the relation
  it('Property 5: the damage is at least 1, and Strong >= Neutral >= Weak for the same numbers', () => {
    // **Validates: Requirements 2.6, 2.7, 8.1**
    const effects = [null, 'power_strike', 'speed_boost', 'wisdom_barrier', 'bond_surge']
    const buffsArb = fc.record({
      barrierTurns: fc.integer({ min: 0, max: 1 }),
      surgeTurns: fc.integer({ min: 0, max: 1 }),
      boostTurns: fc.integer({ min: 0, max: 2 }),
    })
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 300 }), // atk (0 is allowed: the minimum is still 1)
        fc.integer({ min: 0, max: 300 }), // def
        fc.constantFrom(...effects),
        buffsArb,
        buffsArb,
        fc.constantFrom(...ELEMENT_IDS),
        fc.constantFrom(...ELEMENT_IDS),
        (atk, def, effect, attackerBuffs, defenderBuffs, attackerElement, defenderElement) => {
          const card = (element, stats) => ({ element, ...stats, skill: { name: 'S', description: '', effect: effect ?? 'power_strike' } })
          const damage = (a, d) => calcDamage(card(a, { atk, def: 0 }), card(d, { atk: 0, def }), effect !== null, attackerBuffs, defenderBuffs)
          const any = damage(attackerElement, defenderElement)
          expect(Number.isInteger(any)).toBe(true)
          expect(any).toBeGreaterThanOrEqual(1)
          // The same numbers with a Strong pair (water > fire), a Neutral pair (fire, fire) and a Weak pair (fire, water)
          const strong = damage('water', 'fire')
          const neutral = damage('fire', 'fire')
          const weak = damage('fire', 'water')
          expect(strong).toBeGreaterThanOrEqual(neutral)
          expect(neutral).toBeGreaterThanOrEqual(weak)
          expect(weak).toBeGreaterThanOrEqual(1)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('gives the old damage for a Neutral relation without buffs', () => {
    const a = { element: 'fire', atk: 30, skill: { effect: 'power_strike' } }
    const d = { element: 'fire', def: 10 }
    expect(calcDamage(a, d, false, noBuffs, noBuffs)).toBe(27) // round(30 * 100 / 110)
    expect(calcDamage(a, d, true, noBuffs, noBuffs)).toBe(37)  // round(30 * 1.3 * 100 / 105)
  })
})