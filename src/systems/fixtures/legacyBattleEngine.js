// Frozen copy of the battle engine before the round-based change (git 6039c75).
// It is used only as a reference by battleEngine.test.js, to check that the new engine plays the same actions in the same order.
// Do not import it from the app, and do not change it.
// Battle engine: damage calculation and battle state management

/**
 * Initialize the battle state. Nobody acts yet: both sides are at full HP and only the first-move message is in the log.
 * The battle begins when beginBattle is called (the CPU's opening move happens there when the CPU moves first).
 */
export function initBattle(playerCard, cpuCard) {
  const playerFirst = playerCard.spd >= cpuCard.spd
  const battle = {
    playerCard:   { ...playerCard, currentHp: playerCard.hp },
    cpuCard:      { ...cpuCard,    currentHp: cpuCard.hp    },
    isPlayerTurn: playerFirst,
    turn: 1,
    log: [playerFirst ? 'You move first!' : `${cpuCard.name} moves first!`],
    skillUsed: { player: 0, cpu: 0 },
    buffs: {
      player: { atkMul: 1, defMul: 1, spdMul: 1, barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
      cpu:    { atkMul: 1, defMul: 1, spdMul: 1, barrierTurns: 0, surgeTurns: 0, boostTurns: 0 },
    },
    status: 'ongoing', // 'ongoing' | 'playerWin' | 'cpuWin'
    started: false,    // becomes true in beginBattle
  }
  return battle
}

/**
 * Begin the battle: if the CPU moves first, run its opening move once. If the player moves first, nothing else happens.
 * Calling it again on a battle that has already begun returns the same battle, so the opening move is never processed twice.
 */
export function beginBattle(battle) {
  if (!battle || battle.started) return battle
  const begun = { ...battle, started: true }
  return begun.isPlayerTurn ? begun : cpuTurn(begun)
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

/** Apply the player action and update the battle state */
export function applyPlayerAction(battle, action) {
  // Ignore actions until the battle has begun
  if (!battle || battle.status !== 'ongoing' || !battle.started) return battle

  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  const isSkill = action === 'skill'
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newBuffs      = { ...buffs, player: { ...buffs.player }, cpu: { ...buffs.cpu } }
  let newSkillUsed  = { ...skillUsed }

  // Check the skill use limit
  if (isSkill && skillUsed.player >= 2) {
    return { ...battle, log: [...log, 'No skill uses left!'] }
  }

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
  if (newCpuCard.currentHp <= 0) {
    newCpuCard.currentHp = 0
    newLog.push(`${cpuCard.name} is defeated!`)
    return {
      ...battle,
      playerCard: newPlayerCard,
      cpuCard: newCpuCard,
      buffs: newBuffs,
      skillUsed: newSkillUsed,
      log: newLog,
      status: 'playerWin',
    }
  }

  // Go to the CPU turn
  return cpuTurn({
    ...battle,
    playerCard: newPlayerCard,
    cpuCard: newCpuCard,
    buffs: newBuffs,
    skillUsed: newSkillUsed,
    log: newLog,
    isPlayerTurn: false,
    turn: battle.turn + 1,
  })
}

/** Decide and apply the CPU action */
export function cpuTurn(battle) {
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

  if (newPlayerCard.currentHp <= 0) {
    newPlayerCard.currentHp = 0
    newLog.push(`${playerCard.name} is defeated...`)
    return {
      ...battle,
      playerCard: newPlayerCard,
      cpuCard: newCpuCard,
      buffs: newBuffs,
      skillUsed: newSkillUsed,
      log: newLog,
      status: 'cpuWin',
    }
  }

  return {
    ...battle,
    playerCard: newPlayerCard,
    cpuCard: newCpuCard,
    buffs: newBuffs,
    skillUsed: newSkillUsed,
    log: newLog,
    isPlayerTurn: true,
  }
}
