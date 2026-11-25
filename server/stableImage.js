// Stable Image Core のリクエスト本文の組み立てと、レスポンスの読み取り(AWS SDK に依存しない純粋な関数)
// 仕様: https://docs.aws.amazon.com/bedrock/latest/userguide/model-parameters-diffusion-stable-image-core-text-image-request-response.html

/** 画像生成の既定モデル(LEGACY。2027-05-09 まで利用可) */
export const DEFAULT_IMAGE_MODEL = 'stability.stable-image-core-v1:1'

/** 画像生成の既定リージョン(東京にはこのモデルがない) */
export const DEFAULT_IMAGE_REGION = 'us-west-2'

/** prompt の最大文字数(仕様: 10,000 文字) */
export const MAX_PROMPT_LENGTH = 10000

/**
 * Stable Image Core のリクエスト本文を組み立てる。
 * 出力は JPEG にする。1:1 は約 1MP で、PNG だと 1 枚が base64 で 1〜2MB になり、localStorage(約 5MB)がすぐ溢れるため。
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
 * レスポンス本文(JSON を解析済み)から画像を取り出し、data URL にして返す。
 * finish_reasons[0] が null なら成功。フィルターや推論エラーのときは例外を投げる。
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
