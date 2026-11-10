import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime'

const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION ?? 'ap-northeast-1' })

/** Claude 3.x でテキスト生成 */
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

/** Titan Image Generator v2 で画像生成 */
export async function invokeImage(prompt) {
  const body = JSON.stringify({
    taskType: 'TEXT_IMAGE',
    textToImageParams: { text: prompt },
    imageGenerationConfig: {
      width: 512,
      height: 512,
      numberOfImages: 1,
      quality: 'standard',
    },
  })
  const command = new InvokeModelCommand({
    modelId: process.env.BEDROCK_IMAGE_MODEL ?? 'amazon.titan-image-generator-v2:0',
    body,
    contentType: 'application/json',
    accept: 'application/json',
  })
  const response = await client.send(command)
  const parsed = JSON.parse(Buffer.from(response.body).toString())
  return `data:image/png;base64,${parsed.images[0]}`
}

/** AIレスポンスからJSONブロックを抽出 */
export function extractJson(text) {
  const match = text.match(/```json\s*([\s\S]*?)```/) ?? text.match(/\{[\s\S]*\}/)
  return match ? (match[1] ?? match[0]).trim() : text.trim()
}
