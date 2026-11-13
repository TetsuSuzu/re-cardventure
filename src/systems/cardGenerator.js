import { determineElement } from './lifeformLogic.js'

const RARITY_SSR = 336
const RARITY_SR  = 309

/** 冒険ログからカードパラメータを生成 */
export function generateFromLog(adventureLog, lifeform) {
  const { stats } = lifeform
  const element = determineElement(lifeform)

  // バトルパラメータ計算 (同じ冒険でも ±8% の個体差が出る)
  const jitter = () => 0.92 + Math.random() * 0.16
  const hp  = Math.round((70 + stats.bond   * 1.4) * jitter())
  const atk = Math.round((10 + stats.power  * 0.8) * jitter())
  const def = Math.round((5  + stats.wisdom * 0.5) * jitter())
  const spd = Math.round((10 + stats.speed  * 0.7) * jitter())

  // レアリティ判定
  const statSum = hp + atk + def + spd
  const rarity  = statSum > RARITY_SSR ? 'SSR' : statSum > RARITY_SR ? 'SR' : 'R'

  // 最も高いパラメータでスキルを決定
  const dominantStat = Object.entries(stats).sort(([, a], [, b]) => b - a)[0][0]
  const skillMap = {
    power:  { name: '烈火の一撃', effect: 'power_strike',   description: '防御を半分貫く強烈な一撃を放つ。' },
    speed:  { name: '疾風の加速', effect: 'speed_boost',    description: '素早さが2ターン大幅にアップする。' },
    wisdom: { name: '賢者の盾',   effect: 'wisdom_barrier', description: '被ダメージを1ターン半減する。' },
    bond:   { name: '絆の鼓動',   effect: 'bond_surge',     description: '全パラメータが1ターン上昇する。' },
  }
  const skill = skillMap[dominantStat]

  // トレイツからカード名を生成（モック時）
  const traitPrefix = lifeform.traits.length > 0 ? lifeform.traits[0] : '孤高'
  const cardName = `${traitPrefix}の${lifeform.name}`

  return {
    id: crypto.randomUUID(),
    name: cardName,
    lifeform: { ...lifeform, element },
    imageUrl: null,
    element,
    rarity,
    hp,
    atk,
    def,
    spd,
    skill,
    flavorText: `「${lifeform.name}の冒険は、永遠に語り継がれる。」`,
    adventureLog,
    createdAt: new Date().toISOString(),
  }
}
