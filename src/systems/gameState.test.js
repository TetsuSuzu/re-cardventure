import { describe, it, expect, afterEach, vi } from 'vitest'
import fc from 'fast-check'
import { gameReducer, initialState, BATTLE_AT_SCENE } from './gameState.js'
import { createPartnerCard } from './cardGenerator.js'
import { determineElement } from './lifeformLogic.js'
import { MOCK_CPU_CARDS } from './mockData.js'

/** Build one partner with the real functions */
function makeMember(name) {
  const base = {
    name,
    traits: [],
    stats: { power: 50, speed: 50, wisdom: 50, bond: 50 },
  }
  const lifeform = { ...base, element: determineElement(base) }
  return { lifeform, card: createPartnerCard(lifeform) }
}

/** Build the state right before pressing CHOOSE_OPTION (the scene one before the battle on the road) */
function makeStateBeforeBattle(partySize, chaptersCleared = 0) {
  const party = Array.from({ length: partySize }, (_, i) => makeMember(`Partner${i}`))
  return {
    ...initialState,
    scene: 'ADVENTURE',
    party,
    activeIndex: 0,
    lifeform: party[0].lifeform,
    card: party[0].card,
    chaptersCleared,
    currentSceneIndex: BATTLE_AT_SCENE - 1,
    currentSceneData: { title: 'Scene', text: 'Text', choices: [] },
    adventureLog: { id: 'log', startedAt: '2024-01-01T00:00:00.000Z', scenes: [] },
    battleDone: false,
  }
}

const choose = (state) => gameReducer(state, {
  type: 'CHOOSE_OPTION',
  payload: { choiceId: 'c1', choiceType: 'brave', choiceText: 'Go forward' },
})

const select = (state, index) => gameReducer(state, { type: 'SELECT_BATTLE_MEMBER', payload: { index } })

/** Fields to compare (excluding the battle-only additions such as currentHp) */
const pickFields = ({ id, name, element, hp, atk, def, spd, skill }) => ({ id, name, element, hp, atk, def, spd, skill })

describe('pending CPU card on party select', () => {
  it('fights the same opponent that was shown on the party select screen', () => {
    for (const index of [0, 1]) {
      const picking = choose(makeStateBeforeBattle(2))
      expect(picking.scene).toBe('PARTY_SELECT')
      expect(picking.pendingCpuCard).toBeTruthy()
      const shown = pickFields(picking.pendingCpuCard)

      const battling = select(picking, index)
      expect(battling.scene).toBe('BATTLE')
      expect(pickFields(battling.battle.cpuCard)).toEqual(shown)
    }
  })

  it('clears pendingCpuCard after a member is selected', () => {
    const battling = select(choose(makeStateBeforeBattle(3)), 2)
    expect(battling.pendingCpuCard).toBeNull()
  })

  it('keeps the opponent unchanged across state-neutral actions', () => {
    const picking = choose(makeStateBeforeBattle(2))
    const shown = picking.pendingCpuCard
    let state = picking
    state = gameReducer(state, { type: 'SET_LOADING', payload: true })
    state = gameReducer(state, { type: 'SET_ERROR', payload: null })
    state = gameReducer(state, { type: 'UNKNOWN_ACTION' })
    state = gameReducer(state, { type: 'SELECT_BATTLE_MEMBER', payload: { index: 99 } })
    expect(state.scene).toBe('PARTY_SELECT')
    expect(state.pendingCpuCard).toEqual(shown)
    expect(pickFields(select(state, 1).battle.cpuCard)).toEqual(pickFields(shown))
  })

  it('goes straight to battle with a single party member and no pending card', () => {
    const battling = choose(makeStateBeforeBattle(1))
    expect(battling.scene).toBe('BATTLE')
    expect(battling.battle.cpuCard).toBeTruthy()
    expect(battling.pendingCpuCard).toBeNull()
  })

  it('resets pendingCpuCard on START_CHAPTER so the next chapter draws a new opponent', () => {
    const picking = choose(makeStateBeforeBattle(2))
    expect(picking.pendingCpuCard).toBeTruthy()
    const next = gameReducer(picking, { type: 'START_CHAPTER', payload: { destination: 'forest' } })
    expect(next.pendingCpuCard).toBeNull()
    expect(next.scene).toBe('ADVENTURE')

    // In the party select of the next chapter, an opponent is drawn again
    const again = choose({ ...next, currentSceneIndex: BATTLE_AT_SCENE - 1, battleDone: false })
    expect(again.scene).toBe('PARTY_SELECT')
    expect(again.pendingCpuCard).toBeTruthy()
  })

  // Feature: english-localization, Property 8: The opponent shown and the opponent fought are the same
  it('Property 8: the opponent shown equals the opponent fought', () => {
    // **Validates: Requirements 14.1, 14.4**
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20 }),
        fc.integer({ min: 2, max: 3 }),
        fc.nat({ max: 2 }),
        (chaptersCleared, partySize, rawIndex) => {
          const index = rawIndex % partySize
          const picking = choose(makeStateBeforeBattle(partySize, chaptersCleared))
          const shown = pickFields(picking.pendingCpuCard)
          const battling = select(picking, index)
          expect(pickFields(battling.battle.cpuCard)).toEqual(shown)
          expect(battling.pendingCpuCard).toBeNull()
        },
      ),
      { numRuns: 100 },
    )
  })
})

describe('scene illustration in the adventure log', () => {
  const chooseWith = (state, extra) => gameReducer(state, {
    type: 'CHOOSE_OPTION',
    payload: { choiceId: 'c1', choiceType: 'brave', choiceText: 'Go forward', ...extra },
  })

  it('records the illustration that was shown in the scene being left', () => {
    const next = chooseWith(makeStateBeforeBattle(1), { illustrationUrl: 'data:image/jpeg;base64,QUJD' })
    const entry = next.adventureLog.scenes.at(-1)
    expect(entry.sceneId).toBe(BATTLE_AT_SCENE - 1)
    expect(entry.illustrationUrl).toBe('data:image/jpeg;base64,QUJD')
  })

  it('records null when no illustration arrived', () => {
    expect(chooseWith(makeStateBeforeBattle(1), {}).adventureLog.scenes.at(-1).illustrationUrl).toBeNull()
    expect(chooseWith(makeStateBeforeBattle(1), { illustrationUrl: null }).adventureLog.scenes.at(-1).illustrationUrl).toBeNull()
  })
})

describe('start of the battle on the road', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  /** The party select state against a chosen opponent (the opponent drawn at random is replaced to fix who acts first) */
  const prepare = (opponentName) => {
    const picking = choose(makeStateBeforeBattle(2))
    return { ...picking, pendingCpuCard: MOCK_CPU_CARDS.find((card) => card.name === opponentName) }
  }

  /** Enter the battle screen against a chosen opponent */
  const enterBattle = (opponentName) => select(prepare(opponentName), 0)

  const act = (state, type, payload) => gameReducer(state, { type, payload })

  /** The log lines that report an action (an advantage adds one more line, so the length of the log is not the number of actions) */
  const actionLines = (battle) => battle.log.filter((entry) => /( attacks!| uses )/.test(entry))

  // Ironwall Golem is slower than any partner (spd 20), and Windblade Sylph is faster (spd 95)
  const cases = [
    ['the player acts first', 'Ironwall Golem', true],
    ['the CPU acts first', 'Windblade Sylph', false],
  ]

  it.each(cases)('enters the battle screen without anyone acting when %s', (_label, opponentName, playerGoesFirst) => {
    const picking = prepare(opponentName)
    const random = vi.spyOn(Math, 'random')
    const battling = select(picking, 0)
    const { battle } = battling
    expect(battling.scene).toBe('BATTLE')
    expect(battle.started).toBe(false)
    expect(battle.playerFirst).toBe(playerGoesFirst)
    expect(battle.playerCard.currentHp).toBe(battle.playerCard.hp)
    expect(battle.cpuCard.currentHp).toBe(battle.cpuCard.hp)
    expect(battle.log).toHaveLength(1)
    expect(battle.skillUsed).toEqual({ player: 0, cpu: 0 })
    expect(random).not.toHaveBeenCalled()
  })

  it.each(cases)('START_BATTLE lets the player choose without anyone acting when %s', (_label, opponentName) => {
    const battling = enterBattle(opponentName)
    const random = vi.spyOn(Math, 'random')
    const begun = act(battling, 'START_BATTLE')
    const { battle } = begun
    expect(battle.started).toBe(true)
    expect(battle.isPlayerTurn).toBe(true)
    expect(battle.playerCard.currentHp).toBe(battle.playerCard.hp)
    expect(battle.cpuCard.currentHp).toBe(battle.cpuCard.hp)
    expect(battle.log).toHaveLength(1)
    expect(random).not.toHaveBeenCalled()
    // A second START_BATTLE changes nothing
    expect(act(begun, 'START_BATTLE')).toBe(begun)
  })

  it.each(cases)('plays one round with exactly one action from each side when %s', (_label, opponentName, playerGoesFirst) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const begun = act(enterBattle(opponentName), 'START_BATTLE')

    const middle = act(begun, 'BATTLE_ACTION', 'attack')
    expect(actionLines(middle.battle)).toHaveLength(1) // Only the side that acts first has acted
    expect(middle.battle.isPlayerTurn).toBe(false)
    expect(middle.battle.round.next).toBe(playerGoesFirst ? 'cpu' : 'player')
    if (playerGoesFirst) {
      expect(middle.battle.cpuCard.currentHp).toBeLessThan(middle.battle.cpuCard.hp)
      expect(middle.battle.playerCard.currentHp).toBe(middle.battle.playerCard.hp)
    } else {
      expect(middle.battle.playerCard.currentHp).toBeLessThan(middle.battle.playerCard.hp)
      expect(middle.battle.cpuCard.currentHp).toBe(middle.battle.cpuCard.hp)
    }
    // Choosing again while the round is open does nothing
    expect(act(middle, 'BATTLE_ACTION', 'skill').battle).toBe(middle.battle)

    const end = act(middle, 'FINISH_ROUND')
    expect(actionLines(end.battle)).toHaveLength(2)
    expect(end.battle.playerCard.currentHp).toBeLessThan(end.battle.playerCard.hp)
    expect(end.battle.cpuCard.currentHp).toBeLessThan(end.battle.cpuCard.hp)
    expect(end.battle.isPlayerTurn).toBe(true)
    // A second FINISH_ROUND changes nothing, so the action is not processed twice
    expect(act(end, 'FINISH_ROUND')).toBe(end)
  })

  it('ignores BATTLE_ACTION and FINISH_ROUND before the battle begins', () => {
    for (const [, opponentName] of cases) {
      const battling = enterBattle(opponentName)
      expect(act(battling, 'BATTLE_ACTION', 'attack')).toBe(battling)
      expect(act(battling, 'FINISH_ROUND')).toBe(battling)
    }
  })

  it('counts a win once, whether the player defeats the CPU in the first or the second action of the round', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    for (const [, opponentName, playerGoesFirst] of cases) {
      const begun = act(enterBattle(opponentName), 'START_BATTLE')
      const weak = { ...begun, battle: { ...begun.battle, cpuCard: { ...begun.battle.cpuCard, currentHp: 1 } } }

      let after = act(weak, 'BATTLE_ACTION', 'attack')
      if (!playerGoesFirst) {
        expect(after.battle.status).toBe('ongoing') // The CPU acted first; the player has not acted yet
        expect(after.wins).toBe(weak.wins)
        after = act(after, 'FINISH_ROUND')
      }
      expect(after.battle.status).toBe('playerWin')
      expect(after.wins).toBe(weak.wins + 1)
      expect(after.chapterWins).toBe(weak.chapterWins + 1)

      // Nothing more happens after the battle ended
      expect(act(after, 'FINISH_ROUND')).toBe(after)
      expect(act(after, 'BATTLE_ACTION', 'attack')).toBe(after)
    }
  })

  it('does not count a win when the CPU defeats the player', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const begun = act(enterBattle('Windblade Sylph'), 'START_BATTLE')
    const weak = { ...begun, battle: { ...begun.battle, playerCard: { ...begun.battle.playerCard, currentHp: 1 } } }
    const after = act(weak, 'BATTLE_ACTION', 'attack')
    expect(after.battle.status).toBe('cpuWin')
    expect(after.wins).toBe(weak.wins)
  })

  it('ignores START_BATTLE, BATTLE_ACTION and FINISH_ROUND when there is no battle', () => {
    for (const type of ['START_BATTLE', 'BATTLE_ACTION', 'FINISH_ROUND']) {
      expect(gameReducer(initialState, { type, payload: 'attack' })).toEqual(initialState)
    }
  })
})