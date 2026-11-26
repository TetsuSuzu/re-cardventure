// .gitignore に .kiro(またはそのサブフォルダ)が入っていないか確認する。
// Kiroween のルール: /.kiro やそのサブフォルダを .gitignore に入れると、失格になることがある。
// 問題があれば標準エラーに行番号つきで出力して、終了コード 1 で終わる。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const file = join(process.cwd(), '.gitignore')
if (!existsSync(file)) process.exit(0)

// コメント行と、無視を打ち消す(!)行は対象外
const offending = readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((text, index) => ({ text: text.trim(), line: index + 1 }))
  .filter(({ text }) => text !== '' && !text.startsWith('#') && !text.startsWith('!') && /\.kiro/i.test(text))

if (offending.length === 0) process.exit(0)

console.error('The .gitignore must not list .kiro or any of its subfolders (Kiroween rules: this can disqualify a submission).')
for (const { text, line } of offending) console.error(`  line ${line}: ${text}`)
process.exit(1)
