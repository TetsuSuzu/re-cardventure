// Building the request body for Stable Image Core and reading the response (pure functions that do not depend on the AWS SDK)
// Specification: https://docs.aws.amazon.com/bedrock/latest/userguide/model-parameters-diffusion-stable-image-core-text-image-request-response.html

/** Default model for image generation (LEGACY. Available until 2027-05-09) */
export const DEFAULT_IMAGE_MODEL = 'stability.stable-image-core-v1:1'

/** Default region for image generation (this model is not available in Tokyo) */
export const DEFAULT_IMAGE_REGION = 'us-west-2'

/** Maximum number of characters of the prompt (specification: 10,000 characters) */
export const MAX_PROMPT_LENGTH = 10000

/**
 * Build the request body for Stable Image Core.
 * The output is JPEG. 1:1 is about 1MP, and a PNG would be 1 to 2MB per image in base64 and would quickly overflow localStorage (about 5MB).
 */
export function buildImageRequest(prompt) {
  if (typeof prompt !== 'string' || prompt.trim() === '') {
    throw new TypeError('Image prompt must be a non-empty string')
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new RangeError(`Image prompt must be at most ${MAX_PROMPT_LENGTH} characters`)
  }
  return { prompt, aspect_ratio: '1:1', output_format: 'jpeg' }
}

/**
 * Take the image out of the response body (JSON already parsed) and return it as a data URL.
 * If finish_reasons[0] is null, it succeeded. Throws an exception on a filter or an inference error.
 */
export function parseImageResponse(parsed) {
  const reason = parsed?.finish_reasons?.[0]
  if (reason) {
    throw new Error(`Image generation was not completed: ${reason}`)
  }
  const image = parsed?.images?.[0]
  if (typeof image !== 'string' || image.length === 0) {
    throw new Error('Image response contains no image data')
  }
  return `data:image/jpeg;base64,${image}`
}
