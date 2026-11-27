import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { gameReducer, initialState, BATTLE_AT_SCENE } from './gameState.js'
import { createPartnerCard } from './cardGenerator.js'
import { determineElement } from './lifeformLogic.js'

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