// Save data (the browser's localStorage). Even when it is replaced with DynamoDB or the like in the future, only these 3 functions need to be replaced.

const KEY = 're-cardventure:save:v1'
const VERSION = 3

/** Extract only what is to be saved from the state */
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

/** Save. Swallows errors such as exceeding the capacity, and retries without images if the image is too large */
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

/** Load. Returns null when there is none, it is broken, or the version does not match (old data is discarded without being converted) */
export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data?.version !== VERSION) return null
    const valid = Array.isArray(data.party) && data.party.length > 0
      && data.party.every(m => m?.lifeform?.stats && m?.card)
    return valid ? data : null
  } catch {
    return null
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}
