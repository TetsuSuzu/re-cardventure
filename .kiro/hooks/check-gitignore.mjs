// Check that .gitignore does not list .kiro (or any of its subfolders).
// Kiroween rule: listing /.kiro or its subfolders in .gitignore can disqualify a submission.
// If there is a problem, print it to standard error with the line number and exit with code 1.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const file = join(process.cwd(), '.gitignore')
if (!existsSync(file)) process.exit(0)

// Comment lines and negation (!) lines are not checked
const offending = readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((text, index) => ({ text: text.trim(), line: index + 1 }))
  .filter(({ text }) => text !== '' && !text.startsWith('#') && !text.startsWith('!') && /\.kiro/i.test(text))

if (offending.length === 0) process.exit(0)

console.error('The .gitignore must not list .kiro or any of its subfolders (Kiroween rules: this can disqualify a submission).')
for (const { text, line } of offending) console.error(`  line ${line}: ${text}`)
process.exit(1)
