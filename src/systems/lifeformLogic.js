// AI生命体のパラメータ計算ロジック

export const CHOICE_EFFECTS = {
  brave:    { power: +8,  speed: +3,  wisdom: -2,  bond: +2,  trait: '勇敢'   },
  wise:     { power: -2,  speed: -2,  wisdom: +10, bond: +3,  trait: '知恵者' },
  swift:    { power: +2,  speed: +10, wisdom: -2,  bond: -2,  trait: '俊敏'   },
  bond:     { power: -2,  speed: +2,  wisdom: +3,  bond: +10, trait: '絆持ち' },
  cautious: { power: -3,  speed: -3,  wisdom: +5,  bond: +5,  trait: '慎重'   },
  wild:     { power: +10, speed: +5,  wisdom: -5,  bond: -3,  trait: '野生'   },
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
  if (power >= 70 && speed >= 70) return '炎'
  if (wisdom >= 70 && bond >= 70)  return '闇'

  // 最も高いパラメータで決定
  const scores = { power, speed, wisdom, bond }
  const dominant = Object.entries(scores).sort(([, a], [, b]) => b - a)[0][0]
  const map = { power: '炎', speed: '風', wisdom: '光', bond: '水' }

  // パラメータ合計が低い場合は '土'
  const total = power + speed + wisdom + bond
  if (total < 200) return '土'

  return map[dominant]
}

/** 冒険サマリー文字列を生成（Bedrockプロンプト用） */
export function buildAdventureSummary(adventureLog) {
  if (!adventureLog?.scenes) return '冒険の記録なし'
  return adventureLog.scenes
    .map((s, i) => `シーン${i + 1}「${s.title}」: ${s.chosenText || s.chosenId}を選択`)
    .join('、')
}
