// Battle engine: damage calculation and battle state management
//
// The battle is played in rounds. In one round the player chooses Attack or Skill, and then both sides act once.
// The order inside a round is decided at the start of the round: the player acts first if the player's speed is greater than
// or equal to the CPU's speed. The speed of a card is multiplied by its active speed buff (1.0 when there is none).
// A round is split in two steps so that the screen can pause between the two actions:
//   startRound  - the side that moves first acts
//   finishRound - the side that moves second acts, and the round ends
// If a side is defeated in the first step, the battle ends there and the other side does not act.
//
// Skill buffs are counted in the actions of their owner. A buff starts right after the action of the skill that adds it,
// and it lasts until the end of the owner's N-th next action:
//   wisdom_barrier (1): halves the damage that the owner takes from the opponent's next action
//   speed_boost    (2): the owner's speed x 1.5 in the order check of the next two rounds
//   bond_surge     (1): the owner's attack, defense and speed x 1.2
//
// Element advantages: every damaging action is multiplied by 1.3 (Strong), 0.8 (Weak) or 1.0 (see elements.js).
// The battle log gets one more line after the damage line of a Strong or a Weak action.

import { getRelation, getEffectiveness } from './elements.js'

/**
 * Initialize the battle state. Nobody acts yet: both sides are at full HP and only the first-move message is in the log.
 * The battle begins when beginBattle is called, and the first round starts when the player chooses an action.
 */
export function initBattle(playerCard, cpuCard) {
  const playerFirst = playerCard.spd >= cpuCard.spd
  return {
    playerCard:   { ...playerCard, currentHp: playerCard.hp },
    cpuCard:      { ...cpuCard,    currentHp: cpuCard.hp    },
    playerFirst,          // Who acts first in the current round (decided again at the start of every round)
    isPlayerTurn: false,  // true while the player is choosing an action (after beginBattle, between rounds)
    round: null,          // While a round is in progress: { action, next }. next is the side that has not acted yet ('player' | 'cpu')
    turn: 1,              // The number of the current round
    log: [playerFirst ? 'You move first!' : `${cpuCard.name} moves first!`],
    skillUsed: { player: 0, cpu: 0 },
    buffs: {
      // The number of the owner's own actions that each buff still covers
      player: { barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
      cpu:    { barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
    },
    status: 'ongoing', // 'ongoing' | 'playerWin' | 'cpuWin'
    started: false,    // becomes true in beginBattle
  }
}

/**
 * Begin the battle. Nobody acts: the player can now choose the action of the first round.
 * Calling it again on a battle that has already begun returns the same battle.
 */
export function beginBattle(battle) {
  if (!battle || battle.started) return battle
  return { ...battle, started: true, isPlayerTurn: true }
}

/** Multipliers that follow from the active buffs */
const atkMul = (buffs) => (buffs.surgeTurns > 0 ? 1.2 : 1)
const defMul = (buffs) => (buffs.surgeTurns > 0 ? 1.2 : 1)
const spdMul = (buffs) => (buffs.boostTurns > 0 ? 1.5 : (buffs.surgeTurns > 0 ? 1.2 : 1))

/** Mitigation rate by defense: the larger def is, the more it saturates (def=100 halves the damage) */
function mitigation(def) {
  return 100 / (100 + def)
}

/**
 * Damage calculation. The buffs are the ones that are active during the action.
 * The effectiveness of the two elements, the barrier and the mitigation are multiplied before the single rounding, and the minimum is 1.
 */
export function calcDamage(attacker, defender, isSkill, attackerBuffs, defenderBuffs) {
  const atkVal = attacker.atk * atkMul(attackerBuffs)
  const defVal = defender.def * defMul(defenderBuffs)
  const barrier = defenderBuffs.barrierTurns > 0 ? 0.5 : 1
  const effect = getEffectiveness(attacker.element, defender.element)
  if (isSkill) {
    switch (attacker.skill.effect) {
      case 'power_strike':
        // A powerful blow that pierces half of the defense (about 1.5 to 1.7 times a normal attack)
        return Math.max(1, Math.round(atkVal * 1.3 * mitigation(defVal / 2) * barrier * effect))
      case 'heal':
        return 0
      default:
        return Math.max(1, Math.round(atkVal * mitigation(defVal) * barrier * effect))
    }
  }
  return Math.max(1, Math.round(atkVal * mitigation(defVal) * barrier * effect))
}

/** Add the line that tells the player that an action was Strong or Weak (nothing for a Neutral action) */
function logEffectiveness(log, attacker, defender) {
  const relation = getRelation(attacker.element, defender.element)
  if (relation === 'strong') log.push("It's super effective!")
  if (relation === 'weak') log.push("It's not very effective...")
}

/** The owner has acted once: every buff that covered this action has one action less to cover */
function advanceBuffs(buffs) {
  return {
    barrierTurns: Math.max(0, buffs.barrierTurns - 1),
    surgeTurns:   Math.max(0, buffs.surgeTurns   - 1),
    boostTurns:   Math.max(0, buffs.boostTurns   - 1),
  }
}

/** Add the buff of the skill that was just used (using the same skill again restarts the count, it does not stack) */
function applySkillBuff(buffs, skillEffect) {
  switch (skillEffect) {
    case 'speed_boost':    return { ...buffs, boostTurns: 2 }
    case 'wisdom_barrier': return { ...buffs, barrierTurns: 1 }
    case 'bond_surge':     return { ...buffs, surgeTurns: 1 }
    default:               return buffs
  }
}

/** The player acts once (Attack or Skill). Sets the status to 'playerWin' if the CPU is defeated */
function playerAct(battle, action) {
  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  const isSkill = action === 'skill'
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newSkillUsed  = { ...skillUsed }
  // The buffs that count are the ones that are active before this action. The skill's own buff starts after it
  let ownBuffs = advanceBuffs(buffs.player)

  if (isSkill) {
    newSkillUsed.player += 1
    const effect = playerCard.skill.effect

    if (effect === 'heal') {
      const healAmt = Math.round(playerCard.hp * 0.2)
      newPlayerCard.currentHp = Math.min(playerCard.hp, playerCard.currentHp + healAmt)
      newLog.push(`${playerCard.name} uses ${playerCard.skill.name}! Recovers ${healAmt} HP!`)
    } else {
      const dmg = calcDamage(playerCard, cpuCard, true, buffs.player, buffs.cpu)
      newCpuCard.currentHp -= dmg
      newLog.push(`${playerCard.name} uses ${playerCard.skill.name}! ${cpuCard.name} takes ${dmg} damage!`)
      logEffectiveness(newLog, playerCard, cpuCard)
      ownBuffs = applySkillBuff(ownBuffs, effect)
    }
  } else {
    const dmg = calcDamage(playerCard, cpuCard, false, buffs.player, buffs.cpu)
    newCpuCard.currentHp -= dmg
    newLog.push(`${playerCard.name} attacks! ${cpuCard.name} takes ${dmg} damage!`)
    logEffectiveness(newLog, playerCard, cpuCard)
  }

  // Win/loss check
  let status = battle.status
  if (newCpuCard.currentHp <= 0) {
    newCpuCard.currentHp = 0
    newLog.push(`${cpuCard.name} is defeated!`)
    status = 'playerWin'
  }
  return {
    ...battle,
    playerCard: newPlayerCard,
    cpuCard: newCpuCard,
    buffs: { ...buffs, player: ownBuffs },
    skillUsed: newSkillUsed,
    log: newLog,
    status,
  }
}

/** The CPU decides and applies one action. Sets the status to 'cpuWin' if the player is defeated */
function cpuAct(battle) {
  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newSkillUsed  = { ...skillUsed }
  let ownBuffs = advanceBuffs(buffs.cpu)

  // CPU skill decision
  const canUseSkill = skillUsed.cpu < 2
  const hpRatio     = cpuCard.currentHp / cpuCard.hp
  const useSkill    = canUseSkill && (hpRatio < 0.35 || Math.random() < 0.3)

  if (useSkill) {
    newSkillUsed.cpu += 1
    const effect = cpuCard.skill.effect

    if (effect === 'heal') {
      const healAmt = Math.round(cpuCard.hp * 0.2)
      newCpuCard.currentHp = Math.min(cpuCard.hp, cpuCard.currentHp + healAmt)
      newLog.push(`${cpuCard.name} uses ${cpuCard.skill.name}! Recovers ${healAmt} HP!`)
    } else {
      const dmg = calcDamage(cpuCard, playerCard, true, buffs.cpu, buffs.player)
      newPlayerCard.currentHp -= dmg
      newLog.push(`${cpuCard.name} uses ${cpuCard.skill.name}! ${playerCard.name} takes ${dmg} damage!`)
      logEffectiveness(newLog, cpuCard, playerCard)
      ownBuffs = applySkillBuff(ownBuffs, effect)
    }
  } else {
    const dmg = calcDamage(cpuCard, playerCard, false, buffs.cpu, buffs.player)
    newPlayerCard.currentHp -= dmg
    newLog.push(`${cpuCard.name} attacks! ${playerCard.name} takes ${dmg} damage!`)
    logEffectiveness(newLog, cpuCard, playerCard)
  }

  let status = battle.status
  if (newPlayerCard.currentHp <= 0) {
    newPlayerCard.currentHp = 0
    newLog.push(`${playerCard.name} is defeated...`)
    status = 'cpuWin'
  }
  return {
    ...battle,
    playerCard: newPlayerCard,
    cpuCard: newCpuCard,
    buffs: { ...buffs, cpu: ownBuffs },
    skillUsed: newSkillUsed,
    log: newLog,
    status,
  }
}

/**
 * Start a round: the player has chosen an action ('attack' | 'skill'), and the side that moves first acts.
 * Who moves first is decided here, from each card's speed multiplied by its active speed buff.
 * If nobody is defeated, the round stays open (round.next is the side that has not acted yet) until finishRound is called.
 * It is ignored before the battle begins, after it has ended, and while a round is already in progress.
 */
export function startRound(battle, action) {
  if (!battle || battle.status !== 'ongoing' || !battle.started || battle.round) return battle

  // Check the skill use limit (the round does not start)
  if (action === 'skill' && battle.skillUsed.player >= 2) {
    return { ...battle, log: [...battle.log, 'No skill uses left!'] }
  }

  const playerSpeed = battle.playerCard.spd * spdMul(battle.buffs.player)
  const cpuSpeed    = battle.cpuCard.spd    * spdMul(battle.buffs.cpu)
  const playerFirst = playerSpeed >= cpuSpeed

  const open = { ...battle, playerFirst, isPlayerTurn: false }
  const acted = playerFirst ? playerAct(open, action) : cpuAct(open)
  if (acted.status !== 'ongoing') return { ...acted, round: null }
  return { ...acted, round: { action, next: playerFirst ? 'cpu' : 'player' } }
}

/**
 * Finish the round: the side that has not acted yet acts, and the round ends. The player chooses again afterwards.
 * It does nothing when no round is in progress, so the second action can never be processed twice.
 */
export function finishRound(battle) {
  if (!battle || !battle.round || battle.status !== 'ongoing') return battle

  const { action, next } = battle.round
  const acted = next === 'cpu' ? cpuAct(battle) : playerAct(battle, action)
  return { ...acted, round: null, turn: battle.turn + 1, isPlayerTurn: acted.status === 'ongoing' }
}
