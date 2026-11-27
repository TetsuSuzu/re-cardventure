import { determineElement } from './lifeformLogic.js'
import { SKILL_DEFAULTS, getDisplayName } from './displayNames.js'

/**
 * Partner card.
 * You have one from the start, its stats grow through adventures, and its growth stage goes up by one each time you arrive in town.
 *   Growth stage (stage): hatchling → juvenile → adult → perfect → ultimate  (grows through adventures. Display names are in displayNames.js)
 *   Rarity (rarity):  R / SR / SSR                                  (decided by a gacha at birth and never changes)
 */

/** Settings per growth stage (id: Stage_Id, mul: stat multiplier) */
export const STAGES = [
  { id: 'hatchling', mul: 1.0  },
  { id: 'juvenile', mul: 1.12 },
  { id: 'adult', mul: 1.25 },
  { id: 'perfect', mul: 1.4  },
  { id: 'ultimate', mul: 1.6  },
]
export const MAX_STAGE = STAGES.length - 1

/** Rarity (a gacha at birth). mul: stat multiplier (tuned with the win rate simulation), weight: how likely it is to appear */
export const RARITIES = {
  R:   { mul: 1.0,  weight: 60 },
  SR:  { mul: 1.25, weight: 30 },
  SSR: { mul: 1.6,  weight: 10 },
}

/** Decide the rarity by gacha */
export function rollRarity() {
  const total = Object.values(RARITIES).reduce((sum, r) => sum + r.weight, 0)
  let n = Math.random() * total
  for (const [rarity, { weight }] of Object.entries(RARITIES)) {
    if ((n -= weight) < 0) return rarity
  }
  return 'R'
}

/** Highest stat → skill effect correspondence table (names and descriptions are SKILL_DEFAULTS in displayNames.js) */
const SKILL_MAP = {
  power:  'power_strike',
  speed:  'speed_boost',
  wisdom: 'wisdom_barrier',
  bond:   'bond_surge',
}

/** Decide an individual variance of +-8% at birth so that even the same adventure gives a slightly different individual each time */
const jitter = () => 0.92 + Math.random() * 0.16

/** Create the first partner card (hatchling; the rarity is by gacha) */
export function createPartnerCard(lifeform) {
  const base = {
    id: crypto.randomUUID(),
    stage: 0,
    rarity: rollRarity(),
    variance: { hp: jitter(), atk: jitter(), def: jitter(), spd: jitter() },
    element: determineElement(lifeform),
    imageUrl: null,
    nameOverride: null,
    skillText: null,
    flavorText: `${lifeform.name}’s adventure has just begun.`,
    createdAt: new Date().toISOString(),
  }
  return refreshCard(base, lifeform)
}

/**
 * Recalculate the display values and the battle values of the card from the current lifeform stats and evolution stage.
 * (The lifeform stats change with adventure choices, so call it right before a battle or an evolution)
 */
export function refreshCard(card, lifeform) {
  const { stats } = lifeform
  const stageInfo = STAGES[card.stage]
  const rarity = RARITIES[card.rarity] ? card.rarity : 'R'
  const mul = stageInfo.mul * RARITIES[rarity].mul
  const v = card.variance

  const hp  = Math.round((70 + stats.bond   * 1.4) * v.hp  * mul)
  const atk = Math.round((10 + stats.power  * 0.8) * v.atk * mul)
  const def = Math.round((5  + stats.wisdom * 0.5) * v.def * mul)
  const spd = Math.round((10 + stats.speed  * 0.7) * v.spd * mul)

  // Decide the skill from the highest parameter
  const dominantStat = Object.entries(stats).sort(([, a], [, b]) => b - a)[0][0]
  const effect = SKILL_MAP[dominantStat]
  const baseSkill = { effect, ...SKILL_DEFAULTS[effect] }
  // The skill name and description attached by the AI are used only while the effect is the same
  const t = card.skillText
  const skill = t && t.effect === effect
    ? { ...baseSkill, name: t.name ?? baseSkill.name, description: t.description ?? baseSkill.description }
    : baseSkill

  // Build the display name of the trait in English word order (adjective + name)
  const traitPrefix = lifeform.traits?.length > 0 ? lifeform.traits[0] : 'lone'

  return {
    ...card,
    name: card.nameOverride ?? `${getDisplayName('trait', traitPrefix)} ${lifeform.name}`,
    lifeform: { ...lifeform, element: card.element },
    rarity,
    hp, atk, def, spd,
    skill,
  }
}

/** Advance the growth stage by one (if ultimate, only the stats are updated) */
export function evolveCard(card, lifeform) {
  const stage = Math.min(card.stage + 1, MAX_STAGE)
  return refreshCard({ ...card, stage, element: determineElement(lifeform) }, lifeform)
}
