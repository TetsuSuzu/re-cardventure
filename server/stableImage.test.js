import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_IMAGE_REGION,
  MAX_PROMPT_LENGTH,
  buildImageRequest,
  parseImageResponse
} from './stableImage.js'

// Bedrock is not called. Only the building of the request body and the reading of the response are verified.

/** A prompt that is not only whitespace */
const arbPrompt = fc.string({ minLength: 1, maxLength: 300 }).filter((s) => s.trim() !== '')

describe('defaults', () => {
  it('uses Stable Image Core in us-west-2', () => {
    expect(DEFAULT_IMAGE_MODEL).toBe('stability.stable-image-core-v1:1')
    expect(DEFAULT_IMAGE_REGION).toBe('us-west-2')
  })
})

describe('buildImageRequest', () => {
  it('builds the documented request body', () => {
    expect(buildImageRequest('A small fox in a misty forest')).toEqual({
      prompt: 'A small fox in a misty forest',
      aspect_ratio: '1:1',
      output_format: 'jpeg'
    })
  })

  it('has exactly the three expected keys and survives JSON serialization', () => {
    fc.assert(
      fc.property(arbPrompt, (prompt) => {
        const body = buildImageRequest(prompt)
        expect(Object.keys(body).sort()).toEqual(['aspect_ratio', 'output_format', 'prompt'])
        expect(JSON.parse(JSON.stringify(body))).toEqual(body)
        expect(body.prompt).toBe(prompt)
      }),
      { numRuns: 100 }
    )
  })

  it('accepts a prompt of exactly the maximum length', () => {
    const prompt = 'a'.repeat(MAX_PROMPT_LENGTH)
    expect(buildImageRequest(prompt).prompt).toBe(prompt)
  })

  it('rejects a prompt longer than the maximum length', () => {
    expect(() => buildImageRequest('a'.repeat(MAX_PROMPT_LENGTH + 1))).toThrow(RangeError)
  })

  it('rejects empty, blank and non-string prompts', () => {
    for (const bad of ['', '   ', '\n\t', undefined, null, 123, {}, ['x']]) {
      expect(() => buildImageRequest(bad)).toThrow(TypeError)
    }
  })
})

describe('parseImageResponse', () => {
  it('returns a JPEG data URL for a successful response', () => {
    const parsed = { seeds: [2130420379], finish_reasons: [null], images: ['QUJD'] }
    expect(parseImageResponse(parsed)).toBe('data:image/jpeg;base64,QUJD')
  })

  it('uses the first image and works without seeds or finish_reasons', () => {
    expect(parseImageResponse({ images: ['AAAA', 'BBBB'] })).toBe('data:image/jpeg;base64,AAAA')
  })

  it('wraps any non-empty base64 string as a JPEG data URL', () => {
    fc.assert(
      fc.property(fc.base64String({ minLength: 4 }), (image) => {
        expect(parseImageResponse({ finish_reasons: [null], images: [image] })).toBe(
          `data:image/jpeg;base64,${image}`
        )
      }),
      { numRuns: 100 }
    )
  })

  it('throws for every documented finish reason', () => {
    const reasons = [
      'Filter reason: prompt',
      'Filter reason: output image',
      'Filter reason: input image',
      'Inference error'
    ]
    for (const reason of reasons) {
      expect(() => parseImageResponse({ finish_reasons: [reason], images: ['QUJD'] })).toThrow(reason)
    }
  })

  it('throws when the image is missing or not a non-empty string', () => {
    const bad = [
      undefined,
      null,
      {},
      { images: [] },
      { images: [''] },
      { images: [null] },
      { images: [123] },
      { finish_reasons: [null], images: undefined }
    ]
    for (const parsed of bad) {
      expect(() => parseImageResponse(parsed)).toThrow('no image data')
    }
  })
})
