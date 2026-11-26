import { apiUrl } from './apiClient'

/**
 * 冒険シーンの挿絵の依頼本文を作る。
 * シーンのタイトルと本文(narrative)をもとにする。選んだ選択肢は使わない(選ぶ前に頼むため)。
 */
export function buildIllustrationBody(scene, lifeform) {
  return {
    sceneTitle: scene?.title ?? '',
    narrative: scene?.narrative ?? '',
    lifeformAppearance: lifeform?.appearance,
    element: lifeform?.element,
  }
}

const defaultPost = (path, body) => fetch(apiUrl(path), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}).then(r => r.json())

/**
 * API モード用: シーンの挿絵を 1 枚だけ頼む。1 回の呼び出しで依頼は 1 回(画像 1 枚ごとに費用がかかる)。
 * 失敗しても例外は投げず null を返す。
 * isStale() が true のとき(シーンが変わった後に届いた応答)は、画像を捨てて null を返す。
 * post は差し替え用(テストで使う)。
 */
export async function fetchSceneIllustration(scene, lifeform, isStale = () => false, post = defaultPost) {
  try {
    const res = await post('/api/image/illustration', buildIllustrationBody(scene, lifeform))
    if (isStale()) return null
    const image = res?.imageBase64
    return typeof image === 'string' && image.length > 0 ? image : null
  } catch {
    return null
  }
}
