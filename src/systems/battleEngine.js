// バトルエンジン: ダメージ計算・バトル状態管理

/** バトル状態の初期化 */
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
  }
  return playerFirst ? battle : cpuTurn(battle)
}

/** 防御による軽減率: def が大きいほど頭打ちで効く (def=100 で半減) */
function mitigation(def) {
  return 100 / (100 + def)
}

/** ダメージ計算 */
function calcDamage(attacker, defender, isSkill, attackerBuffs, defenderBuffs) {
  const atkVal = attacker.atk * attackerBuffs.atkMul
  const defVal = defender.def * defenderBuffs.defMul
  if (isSkill) {
    switch (attacker.skill.effect) {
      case 'power_strike':
        // 防御を半分貫通する強力な一撃 (通常攻撃の約1.5〜1.7倍)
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

/** バフのターン経過処理 */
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

/** スキル発動時のバフ適用 */
function applySkillBuff(buffs, skillEffect) {
  switch (skillEffect) {
    case 'speed_boost':    return { ...buffs, boostTurns: 2 }
    case 'wisdom_barrier': return { ...buffs, barrierTurns: 1 }
    case 'bond_surge':     return { ...buffs, surgeTurns: 1 }
    default:               return buffs
  }
}

/** プレイヤーアクションを適用してバトル状態を更新 */
export function applyPlayerAction(battle, action) {
  if (!battle || battle.status !== 'ongoing') return battle

  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  const isSkill = action === 'skill'
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newBuffs      = { ...buffs, player: { ...buffs.player }, cpu: { ...buffs.cpu } }
  let newSkillUsed  = { ...skillUsed }

  // スキル使用制限チェック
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

  // バフのターン経過
  newBuffs.player = tickBuffs(newBuffs.player)
  newBuffs.cpu    = tickBuffs(newBuffs.cpu)

  // 勝敗チェック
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

  // CPUターンへ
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

/** CPUのアクションを決定・適用 */
export function cpuTurn(battle) {
  const { playerCard, cpuCard, buffs, log, skillUsed } = battle
  let newLog = [...log]
  let newPlayerCard = { ...playerCard }
  let newCpuCard    = { ...cpuCard }
  let newBuffs      = { ...buffs, player: { ...buffs.player }, cpu: { ...buffs.cpu } }
  let newSkillUsed  = { ...skillUsed }

  // CPUのスキル判断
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
