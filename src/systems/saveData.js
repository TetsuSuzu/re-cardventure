// セーブデータ (ブラウザの localStorage)。将来 DynamoDB 等に差し替える場合も、この3関数だけ置き換えればよい。

const KEY = 're-cardventure:save:v1'
const VERSION = 1

/** stateからセーブ対象だけを取り出す */
function toSaveData(state, { withImage = true } = {}) {
  const card = withImage ? state.card : { ...state.card, imageUrl: null }
  return {
    version: VERSION,
    savedAt: new Date().toISOString(),
    lifeform: state.lifeform,
    card,
    chaptersCleared: state.chaptersCleared,
    wins: state.wins,
    score: state.score,
  }
}

/** 保存する。容量オーバー等は握りつぶし、画像が大きすぎる場合は画像なしで再試行する */
export function saveGame(state) {
  if (!state?.card || !state?.lifeform) return false
  try {
    localStorage.setItem(KEY, JSON.stringify(toSaveData(state)))
    return true
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify(toSaveData(state, { withImage: false })))
      return true
    } catch {
      return false
    }
  }
}

/** 読み込む。無い・壊れている・バージョン違いの場合は null */
export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data?.version !== VERSION || !data.lifeform?.stats || !data.card) return null
    return data
  } catch {
    return null
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY) } catch { /* 無視 */ }
}
