import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../scripts/simulate-win-rate.mjs')

/** Run the simulation script with a few adventures. Returns the output, or the error with the exit code and the message */
function run(env = {}) {
  const base = { ...process.env }
  for (const name of ['RUNS', 'SEED', 'CPU_SCALE_BASE', 'CPU_SCALE_STEP', 'CPU_SCALE_CAP', 'RARITY_SR_MUL', 'RARITY_SSR_MUL', 'ELEMENT_STRONG_MUL', 'ELEMENT_WEAK_MUL']) delete base[name]
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT], { env: { ...base, RUNS: '40', SEED: '3', ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { status: 0, stdout, stderr: '' }
  } catch (error) {
    return { status: error.status, stdout: error.stdout?.toString() ?? '', stderr: error.stderr?.toString() ?? '' }
  }
}

/** The number of wins of chapter 1 in the first table (the best choice player) */
const chapter1Wins = (output) => Number(output.match(/^\s+1\s+\d+\s+(\d+)\s/m)[1])

describe('win rate simulation script', () => {
  it('prints the tables for both player types', () => {
    const { status, stdout } = run()
    expect(status).toBe(0)
    expect(stdout).toContain('Best choice')
    expect(stdout).toContain('Random choice')
    expect(stdout.match(/Chapter  Battles    Wins  Win rate/g)).toHaveLength(2)
    expect(stdout.match(/Average of chapters 2 to 10/g)).toHaveLength(2)
    for (const heading of ['By skill of the partner', 'By opponent card', 'By rarity of the partner card', 'By element relation', 'By growth stage of the partner sent into battle']) {
      expect(stdout.match(new RegExp(heading, 'g')), heading).toHaveLength(2)
    }
    // 40 adventures, one battle in each chapter: every chapter has 40 battles
    expect(stdout).toMatch(/^\s+10\s+40\s/m)
  })

  it('gives the same output for the same seed and a different output for another seed', () => {
    const a = run({ SEED: '5' })
    const b = run({ SEED: '5' })
    const c = run({ SEED: '6' })
    expect(a.stdout).toBe(b.stdout)
    expect(c.stdout).not.toBe(a.stdout)
  })

  it('stops with a message for a bad value', () => {
    for (const [name, value] of [['RUNS', 'abc'], ['RUNS', '0'], ['SEED', '1.5'], ['CPU_SCALE_BASE', '-1']]) {
      const { status, stderr } = run({ [name]: value })
      expect(status, `${name}=${value}`).toBe(1)
      expect(stderr).toContain(`Invalid value for ${name}`)
    }
  })

  it('applies the tuning overrides without changing the game files', () => {
    const easy = run({ RUNS: '200', CPU_SCALE_BASE: '0.2' })
    const hard = run({ RUNS: '200', CPU_SCALE_BASE: '3' })
    expect(easy.stdout).toContain('base 0.2')
    expect(hard.stdout).toContain('base 3')
    expect(chapter1Wins(easy.stdout)).toBeGreaterThan(chapter1Wins(hard.stdout))
    expect(run().stdout).toContain('base 0.94, step 0.1, cap 2') // The default numbers are the numbers of the game
    expect(run().stdout).toContain('Rarity multipliers: R 1, SR 1.25, SSR 1.6')
    expect(run().stdout).toContain('Element multipliers: strong 1.3, weak 0.8')
    expect(run({ ELEMENT_STRONG_MUL: '1.2', ELEMENT_WEAK_MUL: '0.85' }).stdout).toContain('Element multipliers: strong 1.2, weak 0.85')
  })
})
