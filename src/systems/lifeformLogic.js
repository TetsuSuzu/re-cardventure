// Parameter calculation logic of the AI lifeform

/** Internal identifiers of elements */
export const ELEMENT_IDS = ['fire', 'water', 'wind', 'earth', 'light', 'dark']

/** Internal identifiers of traits */
export const TRAIT_IDS = ['brave', 'wise', 'swift', 'bond', 'cautious', 'wild']

export const CHOICE_EFFECTS = {
  brave:    { power: +14, speed: +5,  wisdom: -4,  bond: +3,  trait: 'brave'    },
  wise:     { power: -4,  speed: -4,  wisdom: +16, bond: +5,  trait: 'wise'     },
  swift:    { power: +3,  speed: +16, wisdom: -4,  bond: -3,  trait: 'swift'    },
  bond:     { power: -4,  speed: +3,  wisdom: +5,  bond: +16, trait: 'bond'     },
  cautious: { power: -5,  speed: -5,  wisdom: +8,  bond: +8,  trait: 'cautious' },
  wild:     { power: +16, speed: +8,  wisdom: -8,  bond: -5,  trait: 'wild'     },
}

/** Apply a choice and update the lifeform */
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

/** Decide the element from the parameters */
export function determineElement(lifeform) {
  const { power, speed, wisdom, bond } = lifeform.stats

  // Compound element when two parameters are both high
  if (power >= 70 && speed >= 70) return 'fire'
  if (wisdom >= 70 && bond >= 70)  return 'dark'

  // Decide by the highest parameter
  const scores = { power, speed, wisdom, bond }
  const dominant = Object.entries(scores).sort(([, a], [, b]) => b - a)[0][0]
  const map = { power: 'fire', speed: 'wind', wisdom: 'light', bond: 'water' }

  // When the parameter total is low, 'earth'
  const total = power + speed + wisdom + bond
  if (total < 200) return 'earth'

  return map[dominant]
}

/** Generate the adventure summary string (for the Bedrock prompt) */
export function buildAdventureSummary(adventureLog) {
  if (!adventureLog?.scenes) return 'No adventure record'
  return adventureLog.scenes
    .map((s, i) => `Scene ${i + 1} "${s.title}": chose "${s.chosenText || s.chosenId}"`)
    .join(', ')
}
