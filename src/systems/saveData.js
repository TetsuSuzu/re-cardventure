// セーブデータ (ブラウザの localStorage)。将来 DynamoDB 等に差し替える場合も、この3関数だけ置き換えればよい。

const KEY = 're-cardventure:save:v1'
const VERSION = 2

/** stateからセーブ対象だけを取り出す */
function toSaveData(state, { withImage = true } = {}) {
  const party = state.party.map(m => ({
    lifeform: m.lifeform,
    card: withImage ? m.card : { ...m.card, imageUrl: null },
  }))
  return {
    version: VERSION,
    savedAt: new Date().toISOString(),
    party,
    activeIndex: state.activeIndex,
    chaptersCleared: state.chaptersCleared,
    wins: state.wins,
    score: state.score,
  }
}

/** 保存する。容量オーバー等は握りつぶし、画像が大きすぎる場合は画像なしで再試行する */
export function saveGame(state) {
  if (!state?.card || !state?.lifeform || !state.party?.length) return false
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

/** v1 (手持ち1枚) のセーブを v2 の形に読み替える */
function migrateV1(data) {
  if (!data.lifeform?.stats || !data.card) return null
  return {
    version: VERSION,
    party: [{ lifeform: data.lifeform, card: data.card }],
    activeIndex: 0,
    chaptersCleared: data.chaptersCleared,
    wins: data.wins,
    score: data.score,
  }
}

/** 読み込む。無い・壊れている場合は null (v1 は読み替える) */
export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data?.version === 1) return migrateV1(data)
    if (data?.version !== VERSION) return null
    const valid = Array.isArray(data.party) && data.party.length > 0
      && data.party.every(m => m?.lifeform?.stats && m?.card)
    return valid ? data : null
  } catch {
    return null
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY) } catch { /* 無視 */ }
}
