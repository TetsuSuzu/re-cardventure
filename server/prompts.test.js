import { describe, it, expect } from 'vitest'
import { buildIllustrationPrompt } from './prompts.js'

const input = {
  sceneTitle: 'The Misty Forest',
  narrative: 'Fog curls between the old trees and a soft light waits ahead.',
  lifeformAppearance: 'A small fox made of starlight',
  element: 'light',
}
/** Fixed art style and composition text appended at the end */
const STYLE_TAIL = 'Fantasy storybook illustration, glowing energy, adventurous atmosphere, gentle and family-friendly, anime style, vibrant colors, detailed background, subject centered so the image can be cropped to a wide frame'

describe('buildIllustrationPrompt', () => {
  it('is built from the scene title and narrative, plus the hero and element', () => {
    const prompt = buildIllustrationPrompt(input)
    expect(prompt).toContain('The Misty Forest')
    expect(prompt).toContain('Fog curls between the old trees')
    expect(prompt).toContain('A small fox made of starlight')
    expect(prompt).toContain('light element magic')
  })

  it('does not depend on a chosen option', () => {
    const prompt = buildIllustrationPrompt({ ...input, chosenText: 'Charge into the fog' })
    expect(prompt).not.toContain('Charge into the fog')
  })

  it('cuts a very long narrative so the prompt stays focused', () => {
    const prompt = buildIllustrationPrompt({ ...input, narrative: 'x'.repeat(5000) })
    expect(prompt.length).toBeLessThan(1500)
  })

  it('does not throw or print undefined when fields are missing', () => {
    for (const arg of [undefined, {}, { sceneTitle: null, narrative: undefined }]) {
      const prompt = buildIllustrationPrompt(arg)
      expect(prompt).toContain('a glowing ethereal being')
      expect(prompt).not.toMatch(/undefined|null/)
    }
  })

  it('keeps the fixed wording free of words that tend to trip content filters', () => {
    const prompt = buildIllustrationPrompt({})
    expect(prompt).not.toMatch(/kill|destroy|defeat|slaughter|blood|weapon/i)
  })

  it('starts with the scene specification, not the art style', () => {
    const prompt = buildIllustrationPrompt(input)
    expect(prompt.startsWith('scene "The Misty Forest", scene description: Fog curls')).toBe(true)
    expect(prompt.startsWith('Fantasy')).toBe(false)
  })

  it('puts the scene description before the hero, then the element, then the style', () => {
    const prompt = buildIllustrationPrompt(input)
    const at = (s) => prompt.indexOf(s)
    expect(at(input.narrative)).toBeGreaterThanOrEqual(0)
    expect(at(input.narrative)).toBeLessThan(at('A small fox made of starlight'))
    expect(at('featuring A small fox made of starlight')).toBeLessThan(at('light element magic'))
    expect(at('light element magic')).toBeLessThan(at('Fantasy storybook illustration'))
  })

  it('builds the documented order exactly', () => {
    expect(buildIllustrationPrompt(input)).toBe(
      'scene "The Misty Forest", scene description: Fog curls between the old trees and a soft light waits ahead., ' +
      `featuring A small fox made of starlight, light element magic, ${STYLE_TAIL}`
    )
  })

  it('leaves out empty pieces without stray commas or empty fragments', () => {
    const hero = 'A small fox made of starlight'
    const cases = [
      { lifeformAppearance: hero, narrative: 'Fog waits', element: 'light' }, // title is missing
      { sceneTitle: 'The Misty Forest', lifeformAppearance: hero, element: 'light' }, // narrative is missing
      { sceneTitle: 'The Misty Forest', narrative: 'Fog waits', lifeformAppearance: hero }, // element is missing
      { sceneTitle: '  ', narrative: '', lifeformAppearance: '', element: '' }, // everything is blank
      {},
    ]
    for (const arg of cases) {
      const prompt = buildIllustrationPrompt(arg)
      expect(prompt).not.toMatch(/,\s*,/)
      expect(prompt).not.toMatch(/^[\s,]|[\s,]$/)
      expect(prompt.split(', ').every((piece) => piece.trim() !== '')).toBe(true)
      expect(prompt).not.toContain('scene ""')
      expect(prompt).not.toMatch(/undefined|null/)
    }
  })

  it('keeps only the fragments that were given, in order', () => {
    expect(buildIllustrationPrompt({ sceneTitle: 'The Misty Forest', lifeformAppearance: 'A small fox made of starlight' })).toBe(
      `scene "The Misty Forest", featuring A small fox made of starlight, ${STYLE_TAIL}`
    )
    expect(buildIllustrationPrompt({})).toBe(`featuring a glowing ethereal being, ${STYLE_TAIL}`)
  })

  it('cuts the narrative at exactly 800 characters', () => {
    const longestRun = (prompt) => Math.max(0, ...(prompt.match(/x+/g) ?? []).map((run) => run.length))
    expect(longestRun(buildIllustrationPrompt({ ...input, narrative: 'x'.repeat(5000) }))).toBe(800)
    expect(longestRun(buildIllustrationPrompt({ ...input, narrative: 'x'.repeat(800) }))).toBe(800)
    expect(longestRun(buildIllustrationPrompt({ ...input, narrative: 'x'.repeat(799) }))).toBe(799)
  })
})
