import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Japanese_Text ranges (written with \u escapes so this file never matches itself) */
const JAPANESE_RE = /[\u3040-\u30FF\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SKIP_DIRS = new Set(['node_modules', 'dist'])
const SOURCE_EXT = new Set(['.js', '.jsx'])
const KEYWORDS_BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do'])

/** Recursively collect .js/.jsx files, skipping node_modules and dist */
function collectSourceFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) files.push(...collectSourceFiles(path.join(dir, entry.name)))
    } else if (SOURCE_EXT.has(path.extname(entry.name))) {
      files.push(path.join(dir, entry.name))
    }
  }
  return files
}

/**
 * Replace comments (// and block comments, including JSX {/* *\/}) with spaces, keeping line breaks.
 * Strings, template literals and regex literals are tracked so that "//" inside them is not treated as a comment.
 * Quoted strings end at a line break, so a stray apostrophe in JSX text cannot swallow the rest of the file.
 */
export function stripComments(src) {
  let out = ''
  let i = 0
  const n = src.length
  const templateStack = [] // brace depth at which each active ${ } started
  let braceDepth = 0
  let prevSig = '' // last significant (non-space) code character
  let prevWord = '' // identifier immediately before, if any

  const blank = (s) => s.replace(/[^\r\n]/g, ' ')

  const readTemplateBody = () => {
    // Reads template literal text until closing backtick or "${". i is just after the opener.
    while (i < n) {
      const c = src[i]
      if (c === '\\') { out += src.slice(i, i + 2); i += 2; continue }
      if (c === '`') { out += c; i++; prevSig = '`'; prevWord = ''; return }
      if (c === '$' && src[i + 1] === '{') {
        out += '${'; i += 2
        templateStack.push(braceDepth)
        braceDepth++
        prevSig = '{'; prevWord = ''
        return
      }
      out += c; i++
    }
  }

  while (i < n) {
    const c = src[i]
    const d = src[i + 1]

    if (c === '/' && d === '/') {
      let j = i
      while (j < n && src[j] !== '\n' && src[j] !== '\r') j++
      out += blank(src.slice(i, j)); i = j
      continue
    }
    if (c === '/' && d === '*') {
      let j = src.indexOf('*/', i + 2)
      j = j === -1 ? n : j + 2
      out += blank(src.slice(i, j)); i = j
      continue
    }
    if (c === '"' || c === '\'') {
      let j = i + 1
      while (j < n && src[j] !== c && src[j] !== '\n' && src[j] !== '\r') {
        if (src[j] === '\\') j++
        j++
      }
      if (j < n && src[j] === c) j++
      out += src.slice(i, j); i = j
      prevSig = c; prevWord = ''
      continue
    }
    if (c === '`') {
      out += c; i++
      readTemplateBody()
      continue
    }
    if (c === '/') {
      const isRegex = prevSig === '' || (!/[)\]}\w$'"`]/.test(prevSig)) || KEYWORDS_BEFORE_REGEX.has(prevWord)
      if (isRegex) {
        let j = i + 1
        let inClass = false
        while (j < n && src[j] !== '\n' && src[j] !== '\r') {
          if (src[j] === '\\') { j += 2; continue }
          if (src[j] === '[') inClass = true
          else if (src[j] === ']') inClass = false
          else if (src[j] === '/' && !inClass) break
          j++
        }
        if (j < n && src[j] === '/') {
          j++
          while (j < n && /[a-z]/i.test(src[j])) j++
          out += src.slice(i, j); i = j
          prevSig = '/'; prevWord = ''
          continue
        }
      }
    }
    if (c === '{') braceDepth++
    if (c === '}') {
      braceDepth--
      if (templateStack.length && templateStack[templateStack.length - 1] === braceDepth) {
        templateStack.pop()
        out += c; i++
        readTemplateBody()
        continue
      }
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i
      while (j < n && /[\w$]/.test(src[j])) j++
      prevWord = src.slice(i, j)
      out += prevWord; i = j
      prevSig = 'a'
      continue
    }
    if (!/\s/.test(c)) { prevSig = c; prevWord = '' }
    out += c; i++
  }
  return out
}

/** Remove HTML comments, keeping line breaks */
function stripHtmlComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\r\n]/g, ' '))
}

/** Lines of text that contain Japanese_Text, as "file:line: text" */
function findViolations(file, text) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/')
  const violations = []
  text.split(/\r?\n/).forEach((line, idx) => {
    if (JAPANESE_RE.test(line)) violations.push(`${rel}:${idx + 1}: ${line.trim()}`)
  })
  return violations
}

describe('stripComments', () => {
  it('removes line, block and JSX comments but keeps strings with comment-like text', () => {
    const src = [
      'const url = \'http://example.com/*x*/\' // trailing',
      '/* block',
      'comment */ const b = "a"',
      'const re = /\'\\/\\/[//]/g',
      'const t = `x ${ \'//y\' } // z`',
      '<p>{/* jsx */}text</p>',
    ].join('\n')
    const out = stripComments(src)
    expect(out).toContain('\'http://example.com/*x*/\'')
    expect(out).not.toContain('trailing')
    expect(out).not.toContain('block')
    expect(out).toContain('const b = "a"')
    expect(out).toContain('/\'\\/\\/[//]/g')
    expect(out).toContain('`x ${ \'//y\' } // z`')
    expect(out).not.toContain('jsx')
    expect(out).toContain('text</p>')
    expect(out.split('\n')).toHaveLength(src.split('\n').length)
  })

  it('detects Japanese in strings and JSX text but not in comments', () => {
    const jp = '\u3042'
    expect(findViolations(ROOT, stripComments(`// ${jp}\nconst a = 1`))).toEqual([])
    expect(findViolations(ROOT, stripComments(`const a = '${jp}'`))).toHaveLength(1)
    expect(findViolations(ROOT, stripComments(`<p>${jp}</p>`))).toHaveLength(1)
    expect(findViolations(ROOT, stripComments(`const a = \`\${x} ${jp}\``))).toHaveLength(1)
  })
})

describe('no Japanese text remains in player-facing source', () => {
  it('has no Japanese in string literals or JSX text under src/ and server/', () => {
    const files = [...collectSourceFiles(path.join(ROOT, 'src')), ...collectSourceFiles(path.join(ROOT, 'server'))]
    expect(files.length).toBeGreaterThan(0)
    const violations = files.flatMap((file) => findViolations(file, stripComments(fs.readFileSync(file, 'utf8'))))
    expect(violations, `Japanese text found:\n${violations.join('\n')}`).toEqual([])
  })

  it('has no Japanese in the visible text or attribute values of index.html', () => {
    const file = path.join(ROOT, 'index.html')
    const violations = findViolations(file, stripHtmlComments(fs.readFileSync(file, 'utf8')))
    expect(violations, `Japanese text found:\n${violations.join('\n')}`).toEqual([])
  })
})
