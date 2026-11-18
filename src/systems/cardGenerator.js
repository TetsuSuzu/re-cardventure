import { determineElement } from './lifeformLogic.js'

/**
 * パートナーカード。
 * 最初から1枚持っていて、冒険で能力値が育ち、街に到着するたびに進化する (R → SR → SSR)。
 * レアリティ = 進化段階 (stage)。
 */

/** 進化段階ごとの設定 (mul: 能力値の倍率) */
export const STAGES = [
  { rarity: 'R',   mul: 1.0  },
  { rarity: 'SR',  mul: 1.15 },
  { rarity: 'SSR', mul: 1.3  },
]
export const MAX_STAGE = STAGES.length - 1

const SKILL_MAP = {
  power:  { name: '烈火の一撃', effect: 'power_strike',   description: '防御を半分貫く強烈な一撃を放つ。' },
  speed:  { name: '疾風の加速', effect: 'speed_boost',    description: '素早さが2ターン大幅にアップする。' },
  wisdom: { name: '賢者の盾',   effect: 'wisdom_barrier', description: '被ダメージを1ターン半減する。' },
  bond:   { name: '絆の鼓動',   effect: 'bond_surge',     description: '全パラメータが1ターン上昇する。' },
}

/** 同じ冒険でも毎回少し違う個体になるよう、誕生時に±8%の個体差を決める */
const jitter = () => 0.92 + Math.random() * 0.16

/** 最初のパートナーカードを作る (R) */
export function createPartnerCard(lifeform) {
  const base = {
    id: crypto.randomUUID(),
    stage: 0,
    variance: { hp: jitter(), atk: jitter(), def: jitter(), spd: jitter() },
    element: determineElement(lifeform),
    imageUrl: null,
    nameOverride: null,
    skillText: null,
    flavorText: `「${lifeform.name}の冒険は、いま始まった。」`,
    createdAt: new Date().toISOString(),
  }
  return refreshCard(base, lifeform)
}

/**
 * 現在の lifeform の能力値・進化段階から、カードの表示値とバトル用の値を計算し直す。
 * (冒険の選択で lifeform の能力値が変わるので、バトルや進化の直前に呼ぶ)
 */
export function refreshCard(card, lifeform) {
  const { stats } = lifeform
  const { mul, rarity } = STAGES[card.stage]
  const v = card.variance

  const hp  = Math.round((70 + stats.bond   * 1.4) * v.hp  * mul)
  const atk = Math.round((10 + stats.power  * 0.8) * v.atk * mul)
  const def = Math.round((5  + stats.wisdom * 0.5) * v.def * mul)
  const spd = Math.round((10 + stats.speed  * 0.7) * v.spd * mul)

  // 最も高いパラメータでスキルを決定
  const dominantStat = Object.entries(stats).sort(([, a], [, b]) => b - a)[0][0]
  const baseSkill = SKILL_MAP[dominantStat]
  // AI が付けたスキル名・説明は、効果が同じ間だけ使う
  const t = card.skillText
  const skill = t && t.effect === baseSkill.effect
    ? { ...baseSkill, name: t.name ?? baseSkill.name, description: t.description ?? baseSkill.description }
    : baseSkill

  const traitPrefix = lifeform.traits?.length > 0 ? lifeform.traits[0] : '孤高'

  return {
    ...card,
    name: card.nameOverride ?? `${traitPrefix}の${lifeform.name}`,
    lifeform: { ...lifeform, element: card.element },
    rarity,
    hp, atk, def, spd,
    skill,
  }
}

/** 1段階進化させる (最終段階ならそのまま能力値だけ更新) */
export function evolveCard(card, lifeform) {
  const stage = Math.min(card.stage + 1, MAX_STAGE)
  return refreshCard({ ...card, stage, element: determineElement(lifeform) }, lifeform)
}
