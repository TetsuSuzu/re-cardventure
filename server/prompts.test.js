import { describe, it, expect } from 'vitest'
import { buildIllustrationPrompt } from './prompts.js'

const input = {
  sceneTitle: 'The Misty Forest',
  narrative: 'Fog curls between the old trees and a soft light waits ahead.',
  lifeformAppearance: 'A small fox made of starlight',
  element: 'light',
}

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
})
