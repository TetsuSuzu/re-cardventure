import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime'
import { DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_REGION, buildImageRequest, parseImageResponse } from './stableImage.js'

const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION ?? 'ap-northeast-1' })

let imageClient = null

/**
 * 画像生成用のクライアント(テキスト生成とは別リージョン)。
 * index.js の dotenv 読み込みより先にこのファイルが評価されるため、環境変数は初回の呼び出し時に読む。
 */
function getImageClient() {
  imageClient ??= new BedrockRuntimeClient({ region: process.env.BEDROCK_IMAGE_REGION ?? DEFAULT_IMAGE_REGION })
  return imageClient
}

/** テキスト生成(既定は Claude Haiku 4.5。BEDROCK_TEXT_MODEL で変更可) */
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

/** Stable Image Core で画像生成(data URL を返す。失敗時は例外) */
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

/** AIレスポンスからJSONブロックを抽出 */
export function extractJson(text) {
  const match = text.match(/```json\s*([\s\S]*?)```/) ?? text.match(/\{[\s\S]*\}/)
  return match ? (match[1] ?? match[0]).trim() : text.trim()
}
