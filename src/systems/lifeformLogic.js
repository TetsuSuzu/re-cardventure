// AI生命体のパラメータ計算ロジック

/** 属性の内部識別子 */
export const ELEMENT_IDS = ['fire', 'water', 'wind', 'earth', 'light', 'dark']

/** trait の内部識別子 */
export const TRAIT_IDS = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

export const CHOICE_EFFECTS = {
  brave:    { power: +14, speed: +5,  wisdom: -4,  bond: +3,  trait: 'brave'    },
  wise:     { power: -4,  speed: -4,  wisdom: +16, bond: +5,  trait: 'wise'     },
  swift:    { power: +3,  speed: +16, wisdom: -4,  bond: -3,  trait: 'swift'    },
  bond:     { power: -4,  speed: +3,  wisdom: +5,  bond: +16, trait: 'bond'     },
  cautious: { power: -5,  speed: -5,  wisdom: +8,  bond: +8,  trait: 'cautious' },
  wild:     { power: +16, speed: +8,  wisdom: -8,  bond: -5,  trait: 'wild'     },
}

/** 選択肢を適用してlifeformを更新 */
export function applyChoice(lifeform, choiceType) {
  const delta = CHOICE_EFFECTS[choiceType]
  if (!delta) return lifeform

  const newStats = {}
  for (const key of Object.keys(lifeform.stats)) {
    newStats[key] = Math.min(100, Math.max(10, lifeform.stats[key] + (delta[key] || 0)))
  }

  const newTraits = [...new Set([...lifeform.traits, delta.trait])].slice(0, 5)

  return { ...lifeform, stats: newStats, traits: newTraits }
}

/** パラメータから属性を決定 */
export function determineElement(lifeform) {
  const { power, speed, wisdom, bond } = lifeform.stats

  // 2つのパラメータが共に高い場合の複合属性
  if (power >= 70 && speed >= 70) return 'fire'
  if (wisdom >= 70 && bond >= 70)  return 'dark'

  // 最も高いパラメータで決定
  const scores = { power, speed, wisdom, bond }
  const dominant = Object.entries(scores).sort(([, a], [, b]) => b - a)[0][0]
  const map = { power: 'fire', speed: 'wind', wisdom: 'light', bond: 'water' }

  // パラメータ合計が低い場合は 'earth'
  const total = power + speed + wisdom + bond
  if (total < 200) return 'earth'

  return map[dominant]
}

/** 冒険サマリー文字列を生成（Bedrockプロンプト用） */
export function buildAdventureSummary(adventureLog) {
  if (!adventureLog?.scenes) return 'No adventure record'
  return adventureLog.scenes
    .map((s, i) => `Scene ${i + 1} "${s.title}": chose "${s.chosenText || s.chosenId}"`)
    .join(', ')
}
