import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  CHOICE_TYPES,
  ELEMENT_IDS,
  TRAIT_IDS,
  DEFAULT_ELEMENT,
  sanitizeChoiceType,
  sanitizeElement,
  sanitizeTrait
} from './validators.js'

/** Any input (a string, an empty string, undefined, null, a number, an object) */
const arbAnyInput = fc.oneof(
  fc.string(),
  fc.constant(''),
  fc.constant(undefined),
  fc.constant(null),
  fc.double({ noNaN: false }),
  fc.integer(),
  fc.object(),
  fc.array(fc.string())
)

/** A value in the allow list with differences in case and surrounding whitespace added */
const arbVariant = (list) =>
  fc.tuple(
    fc.constantFrom(...list),
    fc.boolean(),
    fc.stringMatching(/^[ \t\n]{0,3}$/),
    fc.stringMatching(/^[ \t\n]{0,3}$/)
  ).map(([id, upper, pre, post]) => ({
    id,
    input: pre + (upper ? id.toUpperCase() : id) + post
  }))

describe('validators', () => {
  it('Property 7: sanitizeChoiceType always returns a value in CHOICE_TYPES', () => {
    // Feature: english-localization, Property 7: For any input, sanitizeChoiceType returns one of CHOICE_TYPES
    // Validates: Requirements 8.6, 14.9
    fc.assert(
      fc.property(arbAnyInput, (input) => {
        expect(CHOICE_TYPES).toContain(sanitizeChoiceType(input))
      }),
      { numRuns: 100 }
    )
  })

  it('Property 7: sanitizeChoiceType keeps allowed values regardless of case and surrounding whitespace', () => {
    // Feature: english-localization, Property 7: Allowed choice types are preserved
    // Validates: Requirements 8.6, 14.9
    fc.assert(
      fc.property(arbVariant(CHOICE_TYPES), ({ id, input }) => {
        expect(sanitizeChoiceType(input)).toBe(id)
      }),
      { numRuns: 100 }
    )
  })

  it('sanitizeElement returns an element id or the default', () => {
    // Feature: english-localization, Property 7: sanitizeElement stays within ELEMENT_IDS
    // Validates: Requirements 8.6, 14.9
    fc.assert(
      fc.property(arbAnyInput, (input) => {
        expect(ELEMENT_IDS).toContain(sanitizeElement(input))
      }),
      { numRuns: 100 }
    )
    expect(sanitizeElement('nope')).toBe(DEFAULT_ELEMENT)
    expect(sanitizeElement(' FIRE ')).toBe('fire')
  })

  it('sanitizeTrait returns a trait id or null', () => {
    // Feature: english-localization, Property 7: sanitizeTrait stays within TRAIT_IDS or null
    // Validates: Requirements 8.6, 14.9
    fc.assert(
      fc.property(arbAnyInput, (input) => {
        const result = sanitizeTrait(input)
        expect(result === null || TRAIT_IDS.includes(result)).toBe(true)
      }),
      { numRuns: 100 }
    )
    expect(sanitizeTrait('nope')).toBeNull()
    expect(sanitizeTrait(' Wise ')).toBe('wise')
  })
})
