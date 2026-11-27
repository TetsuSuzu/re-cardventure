import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime'
import { DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_REGION, buildImageRequest, parseImageResponse } from './stableImage.js'

const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION ?? 'ap-northeast-1' })

let imageClient = null

/**
 * Client for image generation (a region separate from text generation).
 * This file is evaluated before the dotenv load in index.js, so the environment variable is read at the first call.
 */
function getImageClient() {
  imageClient ??= new BedrockRuntimeClient({ region: process.env.BEDROCK_IMAGE_REGION ?? DEFAULT_IMAGE_REGION })
  return imageClient
}

/** Text generation (the default is Claude Haiku 4.5. Changeable with BEDROCK_TEXT_MODEL) */
export async function invokeText(prompt) {
  const body = JSON.stringify({
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })
  const command = new InvokeModelCommand({
    modelId: process.env.BEDROCK_TEXT_MODEL ?? 'jp.anthropic.claude-haiku-4-5-20251001-v1:0',
    body,
    contentType: 'application/json',
    accept: 'application/json',
  })
  const response = await client.send(command)
  const parsed = JSON.parse(Buffer.from(response.body).toString())
  return parsed.content[0].text
}

/** Generate an image with Stable Image Core (returns a data URL. Throws on failure) */
export async function invokeImage(prompt) {
  const command = new InvokeModelCommand({
    modelId: process.env.BEDROCK_IMAGE_MODEL ?? DEFAULT_IMAGE_MODEL,
    body: JSON.stringify(buildImageRequest(prompt)),
    contentType: 'application/json',
    accept: 'application/json',
  })
  const response = await getImageClient().send(command)
  const parsed = JSON.parse(Buffer.from(response.body).toString())
  return parseImageResponse(parsed)
}

/** Extract the JSON block from the AI response */
export function extractJson(text) {
  const match = text.match(/```json\s*([\s\S]*?)```/) ?? text.match(/\{[\s\S]*\}/)
  return match ? (match[1] ?? match[0]).trim() : text.trim()
}
