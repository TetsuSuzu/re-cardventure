import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ElementRelation from './ElementRelation.jsx'
import { ELEMENT_IDS } from '../systems/lifeformLogic.js'
import { getRelation } from '../systems/elements.js'

const render = (attackerElement, defenderElement) =>
  renderToStaticMarkup(createElement(ElementRelation, { attackerElement, defenderElement }))

describe('ElementRelation', () => {
  it('shows Strong for a Strong relation of the cycle', () => {
    const html = render('water', 'fire')
    expect(html).toContain('>Strong<')
    expect(html).toContain('element-relation--strong')
    expect(html).not.toContain('Clash')
  })

  it('shows Weak for a Weak relation', () => {
    const html = render('fire', 'water')
    expect(html).toContain('>Weak<')
    expect(html).toContain('element-relation--weak')
  })

  it('shows Clash, with its title, for light against dark and for dark against light', () => {
    for (const [a, d] of [['light', 'dark'], ['dark', 'light']]) {
      const html = render(a, d)
      expect(html).toContain('>Clash<')
      expect(html).toContain('element-relation--clash')
      expect(html).toContain('title="Both sides deal extra damage"')
      expect(html).not.toContain('Strong')
    }
  })

  it('shows nothing for a Neutral relation, the same element, and an unknown element', () => {
    expect(render('fire', 'fire')).toBe('')
    expect(render('water', 'wind')).toBe('')
    expect(render('light', 'fire')).toBe('')
    expect(render('fire', 'dark')).toBe('')
    expect(render('unknown', 'fire')).toBe('')
    expect(render(undefined, undefined)).toBe('')
  })

  it('shows exactly one of Strong, Weak, Clash, or nothing for every pair of elements', () => {
    for (const a of ELEMENT_IDS) {
      for (const d of ELEMENT_IDS) {
        const html = render(a, d)
        const texts = ['Strong', 'Weak', 'Clash'].filter((text) => html.includes(`>${text}<`))
        const relation = getRelation(a, d)
        if (relation === 'neutral') expect(html).toBe('')
        else expect(texts).toHaveLength(1)
      }
    }
  })
})
