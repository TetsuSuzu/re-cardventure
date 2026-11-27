import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Japanese_Text ranges (written with \u escapes so this file never matches itself) */
const JAPANESE_RE = /[\u3040-\u30FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** Extensions of the text files that are checked (Dockerfile and .env.example are matched by name) */
const TEXT_EXT = new Set(['.js', '.jsx', '.mjs', '.css', '.md', '.json', '.yaml', '.html', '.sh'])
/** Directories that are never checked (also used by the fallback walk when git is not available) */
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git'])
/** Files that are never checked: Kiro's execution record and the lock file */
const SKIP_FILES = new Set(['.kiro/specs/english-localization/tasks.meta.json'])
const SKIP_NAMES = new Set(['package-lock.json'])

/** Whether a repository-relative path (with "/" separators) is a checked text file */
export function isCheckedFile(rel) {
  const parts = rel.split('/')
  const name = parts[parts.length - 1]
  if (parts.slice(0, -1).some((dir) => SKIP_DIRS.has(dir))) return false
  if (SKIP_FILES.has(rel) || SKIP_NAMES.has(name)) return false
  if (name === 'Dockerfile' || name.endsWith('.env.example')) return true
  return TEXT_EXT.has(path.extname(name))
}

/** Recursive walk used only when the files cannot be listed with git (for example in a ZIP download) */
function walk(dir, base = '') {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) files.push(...walk(path.join(dir, entry.name), `${base}${entry.name}/`))
    } else {
      files.push(`${base}${entry.name}`)
    }
  }
  return files
}

/** Repository-relative paths of the files tracked by git (the file system is walked if git is not available) */
function listRepositoryFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
    return out.split('\0').filter(Boolean)
  } catch {
    return walk(ROOT)
  }
}

/** Lines of text that contain Japanese_Text, as "file:line: text" */
function findViolations(rel, text) {
  const violations = []
  text.split(/\r?\n/).forEach((line, idx) => {
    if (JAPANESE_RE.test(line)) violations.push(`${rel}:${idx + 1}: ${line.trim()}`)
  })
  return violations
}

describe('which files are checked', () => {
  it('includes source, documents, config and infrastructure files', () => {
    for (const rel of ['README.md', 'package.json', 'index.html', 'src/App.jsx', 'src/index.css', 'server/index.js', 'server/Dockerfile',
      'server/.env.example', '.env.example', 'infra/template.yaml', 'infra/deploy.sh', '.kiro/hooks/check-gitignore.mjs', '.kiro/steering/tech.md']) {
      expect(isCheckedFile(rel), rel).toBe(true)
    }
  })

  it('excludes the Kiro execution record, the lock file and generated folders', () => {
    for (const rel of ['.kiro/specs/english-localization/tasks.meta.json', 'package-lock.json', 'server/package-lock.json',
      'node_modules/pkg/index.js', 'dist/assets/index.js', 'LICENSE']) {
      expect(isCheckedFile(rel), rel).toBe(false)
    }
  })

  it('finds a Japanese character in a comment line and reports the line number', () => {
    const jp = '\u3042'
    expect(findViolations('a.js', `const a = 1 // ${jp}\nconst b = 2`)).toEqual([`a.js:1: const a = 1 // ${jp}`])
    expect(findViolations('a.js', 'const a = 1\n// plain English')).toEqual([])
  })
})

describe('no Japanese text remains in the repository', () => {
  it('has no Japanese in any checked text file, comments included', () => {
    const files = listRepositoryFiles().filter(isCheckedFile)
    expect(files.length).toBeGreaterThan(0)
    const violations = files.flatMap((rel) => {
      const file = path.join(ROOT, rel)
      return fs.existsSync(file) ? findViolations(rel, fs.readFileSync(file, 'utf8')) : []
    })
    expect(violations, `Japanese text found:\n${violations.join('\n')}`).toEqual([])
  })
})
