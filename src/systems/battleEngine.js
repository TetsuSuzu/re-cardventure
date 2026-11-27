// Battle engine: damage calculation and battle state management
//
// The battle is played in rounds. In one round the player chooses Attack or Skill, and then both sides act once.
// The order inside a round is decided once, when the battle is created: the player acts first if playerCard.spd >= cpuCard.spd.
// A round is split in two steps so that the screen can pause between the two actions:
//   startRound  - the side that moves first acts
//   finishRound - the side that moves second acts, and the round ends
// If a side is defeated in the first step, the battle ends there and the other side does not act.

/**
 * Initialize the battle state. Nobody acts yet: both sides are at full HP and only the first-move message is in the log.
 * The battle begins when beginBattle is called, and the first round starts when the player chooses an action.
 */
export function initBattle(playerCard, cpuCard) {
  const playerFirst = playerCard.spd >= cpuCard.spd
  return {
    playerCard:   { ...playerCard, currentHp: playerCard.hp },
    cpuCard:      { ...cpuCard,    currentHp: cpuCard.hp    },
    playerFirst,          // Who acts first in every round
    isPlayerTurn: false,  // true while the player is choosing an action (after beginBattle, between rounds)
    round: null,          // While a round is in progress: { action, next }. next is the side that has not acted yet ('player' | 'cpu')
    turn: 1,              // The number of the current round
    log: [playerFirst ? 'You move first!' : `${cpuCard.name} moves first!`],
    skillUsed: { player: 0, cpu: 0 },
    buffs: {
      player: { atkMul: 1, defMul: 1, spdMul: 1, barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
      cpu:    { atkMul: 1, defMul: 1, spdMul: 1, barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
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

/** Mitigation rate by defense: the larger def is, the more it saturates (def=100 halves the damage) */
function mitigation(def) {
  return 100 / (100 + def)
}

/** Damage calculation */
function calcDamage(attacker, defender, isSkill, attackerBuffs, defenderBuffs) {
  const atkVal = attacker.atk * attackerBuffs.atkMul
  const defVal = defender.def * defenderBuffs.defMul
  if (isSkill) {
    switch (attacker.skill.effect) {
      case 'power_strike':
        // A powerful blow that pierces half of the defense (about 1.5 to 1.7 times a normal attack)
        return Math.max(1, Math.round(atkVal * 1.3 * mitigation(defVal / 2)))
      case 'heal':
        return 0
      default:
        return Math.max(1, Math.round(atkVal * mitigation(defVal)))
    }
  }
  const barrier = defenderBuffs.barrierTurns > 0 ? 0.5 : 1
  return Math.max(1, Math.round(atkVal * mitigation(defVal) * barrier))
}

/** Advance the turns of buffs */
function tickBuffs(buffs) {
  return {
    ...buffs,
    atkMul:       buffs.surgeTurns > 0 ? 1.2 : 1,
    defMul:       buffs.surgeTurns > 0 ? 1.2 : 1,
    spdMul:       buffs.boostTurns > 0 ? 1.5 : (buffs.surgeTurns > 0 ? 1.2 : 1),
    barrierTurns: Math.max(0, buffs.barrierTurns - 1),
    surgeTurns:   Math.max(0, buffs.surgeTurns   - 1),
    boostTurns:   Math.max(0, buffs.boostTurns   - 1),
  }
}

/** Apply the buff when a skill is used */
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
  let newBuffs      = { ...buffs, player: { ...buffs.player }, cpu: { ...buffs.cpu } }
  let newSkillUsed  = { ...skillUsed }

  if (isSkill) {
    newSkillUsed.player += 1
    const effect = playerCard.skill.effect

    if (effect === 'heal') {
      const healAmt = Math.round(playerCard.hp * 0.2)
      newPlayerCard.currentHp = Math.min(playerCard.hp, playerCard.currentHp + healAmt)
      newLog.push(`${playerCard.name} uses ${playerCard.skill.name}! Recovers ${healAmt} HP!`)
    } else {
      newBuffs.player = applySkillBuff(newBuffs.player, effect)
      const dmg = calcDamage(playerCard, cpuCard, true, newBuffs.player, newBuffs.cpu)
      newCpuCard.currentHp -= dmg
      newLog.push(`${playerCard.name} uses ${playerCard.skill.name}! ${cpuCard.name} takes ${dmg} damage!`)
    }
  } else {
    const dmg = calcDamage(playerCard, cpuCard, false, newBuffs.player, newBuffs.cpu)
    newCpuCard.currentHp -= dmg
    newLog.push(`${playerCard.name} attacks! ${cpuCard.name} takes ${dmg} damage!`)
  }

  // Advance the buff turns
  newBuffs.player = tickBuffs(newBuffs.player)
  newBuffs.cpu    = tickBuffs(newBuffs.cpu)

  // Win/loss check
  let status = battle.status
  if (newCpuCard.currentHp <= 0) {
    newCpuCard.currentHp = 0
    newLog.push(`${cpuCard.name} is defeated!`)
    status = 'playerWin'
  }
  return { ...battle, playerCard: newPlayerCard, cpuCard: newCpuCard, buffs: newBuffs, skillUsed: newSkillUsed, log: newLog, status }
}

/** The CPU decides and applies one action. Sets the status to 'cpuWin' if the player is defeated */
function cpuAct(battle) {
  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newBuffs      = { ...buffs, player: { ...buffs.player }, cpu: { ...buffs.cpu } }
  let newSkillUsed  = { ...skillUsed }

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
      newBuffs.cpu = applySkillBuff(newBuffs.cpu, effect)
      const dmg = calcDamage(cpuCard, playerCard, true, newBuffs.cpu, newBuffs.player)
      newPlayerCard.currentHp -= dmg
      newLog.push(`${cpuCard.name} uses ${cpuCard.skill.name}! ${playerCard.name} takes ${dmg} damage!`)
    }
  } else {
    const dmg = calcDamage(cpuCard, playerCard, false, newBuffs.cpu, newBuffs.player)
    newPlayerCard.currentHp -= dmg
    newLog.push(`${cpuCard.name} attacks! ${playerCard.name} takes ${dmg} damage!`)
  }

  newBuffs.player = tickBuffs(newBuffs.player)
  newBuffs.cpu    = tickBuffs(newBuffs.cpu)

  let status = battle.status
  if (newPlayerCard.currentHp <= 0) {
    newPlayerCard.currentHp = 0
    newLog.push(`${playerCard.name} is defeated...`)
    status = 'cpuWin'
  }
  return { ...battle, playerCard: newPlayerCard, cpuCard: newCpuCard, buffs: newBuffs, skillUsed: newSkillUsed, log: newLog, status }
}

/**
 * Start a round: the player has chosen an action ('attack' | 'skill'), and the side that moves first acts.
 * If nobody is defeated, the round stays open (round.next is the side that has not acted yet) until finishRound is called.
 * It is ignored before the battle begins, after it has ended, and while a round is already in progress.
 */
export function startRound(battle, action) {
  if (!battle || battle.status !== 'ongoing' || !battle.started || battle.round) return battle

  // Check the skill use limit (the round does not start)
  if (action === 'skill' && battle.skillUsed.player >= 2) {
    return { ...battle, log: [...battle.log, 'No skill uses left!'] }
  }

  const open = { ...battle, isPlayerTurn: false }
  const acted = battle.playerFirst ? playerAct(open, action) : cpuAct(open)
  if (acted.status !== 'ongoing') return { ...acted, round: null }
  return { ...acted, round: { action, next: battle.playerFirst ? 'cpu' : 'player' } }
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
