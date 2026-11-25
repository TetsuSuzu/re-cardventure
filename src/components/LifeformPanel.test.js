import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import LifeformPanel from './LifeformPanel.jsx'
import { ELEMENT_ICONS } from '../systems/displayNames.js'

const stats = { power: 50, speed: 50, wisdom: 50, bond: 50 }
const lifeformOf = (name, element, extra = {}) => ({ name, element, traits: ['brave'], stats, ...extra })

const active = {
  lifeform: lifeformOf('Aurelis', 'fire', { avatarUrl: 'https://example.test/old-avatar.png' }),
  card: { id: 'card-1', name: 'Brave Aurelis', element: 'fire', imageUrl: 'data:image/jpeg;base64,QUJD' },
}
const second = { lifeform: lifeformOf('Mirelle', 'water'), card: { id: 'card-2', name: 'Wise Mirelle', element: 'water', imageUrl: null } }
const third = { lifeform: lifeformOf('Brannoch', 'earth'), card: { id: 'card-3', name: 'Lone Brannoch', element: 'earth', imageUrl: null } }

const render = (props) => renderToStaticMarkup(createElement(LifeformPanel, props))

describe('LifeformPanel image', () => {
  it('shows the battle partner card image instead of lifeform.avatarUrl', () => {
    const html = render({ lifeform: active.lifeform, card: active.card })
    expect(html).toContain('src="data:image/jpeg;base64,QUJD"')
    expect(html).not.toContain('old-avatar.png')
  })

  it('falls back to the element icon when the card has no image', () => {
    const html = render({ lifeform: active.lifeform, card: { ...active.card, imageUrl: null } })
    expect(html).not.toContain('<img')
    expect(html).toContain(ELEMENT_ICONS.fire)
  })

  it('falls back to the element icon when there is no card', () => {
    const html = render({ lifeform: active.lifeform })
    expect(html).not.toContain('<img')
    expect(html).toContain(ELEMENT_ICONS.fire)
  })
})

describe('LifeformPanel heading', () => {
  it('shows the heading when given', () => {
    expect(render({ lifeform: active.lifeform, card: active.card, heading: 'Next Battle Partner' })).toContain('Next Battle Partner')
  })

  it('shows no heading element when not given', () => {
    expect(render({ lifeform: active.lifeform, card: active.card })).not.toContain('lifeform-panel__heading')
  })
})

describe('LifeformPanel party list', () => {
  const party = [active, second, third]

  it('lists the other partners by name, without the battle partner', () => {
    const html = render({ lifeform: active.lifeform, card: active.card, party, activeIndex: 0 })
    expect(html).toContain('Also in your party')
    expect(html).toContain('Wise Mirelle')
    expect(html).toContain('Lone Brannoch')
    expect(html).toContain(ELEMENT_ICONS.water)
    expect(html).toContain(ELEMENT_ICONS.earth)
    expect(html).not.toContain('lifeform-party__name">Brave Aurelis')
  })

  it('leaves out whichever partner is the active one', () => {
    const html = render({ lifeform: second.lifeform, card: second.card, party, activeIndex: 1 })
    expect(html).toContain('Brave Aurelis')
    expect(html).toContain('Lone Brannoch')
    expect(html).not.toContain('lifeform-party__name">Wise Mirelle')
  })

  it('shows no list for a single partner or when the party is not given', () => {
    expect(render({ lifeform: active.lifeform, card: active.card, party: [active], activeIndex: 0 })).not.toContain('lifeform-party')
    expect(render({ lifeform: active.lifeform, card: active.card })).not.toContain('lifeform-party')
  })

  it('falls back to the lifeform name and never prints undefined', () => {
    const bare = { lifeform: lifeformOf('Plain', 'wind'), card: undefined }
    const html = render({ lifeform: active.lifeform, card: active.card, party: [active, bare], activeIndex: 0, heading: 'Next Battle Partner' })
    expect(html).toContain('Plain')
    expect(html).not.toMatch(/undefined|null|NaN/)
  })
})
