import { describe, it, expect, vi } from 'vitest'
import { buildIllustrationBody, fetchSceneIllustration } from './illustrationService.js'

const scene = { title: 'The Misty Forest', narrative: 'Fog curls between the old trees.', choices: [] }
const lifeform = { appearance: 'A small fox made of starlight', element: 'light' }

describe('buildIllustrationBody', () => {
  it('uses the scene title and narrative, not a chosen option', () => {
    expect(buildIllustrationBody(scene, lifeform)).toEqual({
      sceneTitle: 'The Misty Forest',
      narrative: 'Fog curls between the old trees.',
      lifeformAppearance: 'A small fox made of starlight',
      element: 'light',
    })
  })

  it('does not throw when the scene or lifeform is missing', () => {
    const body = buildIllustrationBody(undefined, null)
    expect(body.sceneTitle).toBe('')
    expect(body.narrative).toBe('')
  })
})

describe('fetchSceneIllustration', () => {
  it('requests exactly one image from the illustration endpoint', async () => {
    const post = vi.fn().mockResolvedValue({ imageBase64: 'data:image/jpeg;base64,QUJD' })
    const image = await fetchSceneIllustration(scene, lifeform, () => false, post)
    expect(image).toBe('data:image/jpeg;base64,QUJD')
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/api/image/illustration', buildIllustrationBody(scene, lifeform))
  })

  it('discards a response that arrives after the scene has changed', async () => {
    let sceneChanged = false
    const post = vi.fn().mockImplementation(async () => {
      sceneChanged = true // The scene changed while waiting for the response
      return { imageBase64: 'data:image/jpeg;base64,QUJD' }
    })
    const image = await fetchSceneIllustration(scene, lifeform, () => sceneChanged, post)
    expect(image).toBeNull()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('returns null for the server fallback response', async () => {
    const post = vi.fn().mockResolvedValue({ imageBase64: null, _fallback: true })
    expect(await fetchSceneIllustration(scene, lifeform, () => false, post)).toBeNull()
  })

  it('returns null for empty or non-string images', async () => {
    for (const imageBase64 of ['', undefined, 123, {}]) {
      const post = vi.fn().mockResolvedValue({ imageBase64 })
      expect(await fetchSceneIllustration(scene, lifeform, () => false, post)).toBeNull()
    }
    expect(await fetchSceneIllustration(scene, lifeform, () => false, vi.fn().mockResolvedValue(undefined))).toBeNull()
  })

  it('returns null instead of throwing when the request fails', async () => {
    const post = vi.fn().mockRejectedValue(new Error('network down'))
    await expect(fetchSceneIllustration(scene, lifeform, () => false, post)).resolves.toBeNull()
  })
})
