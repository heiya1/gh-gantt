// 候補の値はログに出さず、ファイル名と行番号だけを報告する。
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { createHash } = require('node:crypto')

// 架空データで撮影し、目視で確認した見本だけを許可する。画像を差し替えたら再確認する。
const exampleHashes = new Map([
  ['docs/calendar-en.png', 'e39ccb381931f049a12fe47a96e5c7f7918596422f566b9687347cbf6b1da383'],
  ['docs/roadmap-en.png', '6b03e42ec6329c2f4f69f04c59d13bac97a471096520c4dd81b997cdf5fd3121'],
  ['docs/calendar.png', '2616105ede396c8b39a7701246b491c5e2bf1b9905feb7ebe0293cce32d8ecfd'],
  ['docs/roadmap.png', 'ef08f765b2042ef89308b327db0c45feabfec33e64ce8fd0a45e76bfbee14e9b'],
  ['docs/milestones.png', '4af0ed058f3361789b94d37c37cfe36190137dda31ffc4266083156287ecd989'],
  ['docs/period.png', 'ef7cf59fd0de4725b278c2422e152a81131181920a058102194651806be1adc9'],
])

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const checks = [
  ['メール', /\b(?!git@github\.com:)[\w.+-]+@[\w-]+(?:\.[\w-]+)+/i],
  ['電話番号', /(?:^|[^0-9])0\d{1,4}[-ー]\d{1,4}[-ー]\d{4}(?!\d)/],
  ['個人フォルダ', /(?:^|[^\w.])(?:\/(?:Users|home)\/|[a-zA-Z]:\\Users\\)[^\s/\\]+/],
  ['認証情報', /(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{40,}|(?:AKIA|ASIA)[A-Z0-9]{16}|-----BEGIN (?:\w+ )?PRIVATE KEY-----|Bearer\s+[\w.-]{20,}|https?:\/\/[^\s/:]+:[^\s/]+@)/i],
  ['秘密の値', /(?:password|passwd|token|api[_-]?key|client[_-]?secret)["']?\s*[:=]\s*["'][^\s"']{8,}["']/i],
]
const staged = process.argv.includes('--staged')
const files = (staged ? git('ls-files', '-z') : git('ls-files', '-co', '--exclude-standard', '-z')).split('\0').filter(Boolean)
let findings = 0
function flag(file, reason) {
  findings++
  console.error(file, reason)
}

for (const file of files) {
  if (/(?:^|\/)(?:\.env(?:\..*)?|\.auth|\.aws|\.codex|\.gitconfig|\.npmrc|id_rsa|id_ed25519|storageState.*\.json|auth\.json|test-results|playwright-report|screenshots)(?:\/|$)|\.(?:har|pem|key|log|zip)$/i.test(file))
    flag(file, '公開対象を確認')
  if (!staged && !fs.existsSync(file)) continue
  if (!staged && !fs.lstatSync(file).isFile()) {
    flag(file, '通常のファイル以外')
    continue
  }
  const content = staged ? execFileSync('git', ['show', ':' + file], { maxBuffer: 16 * 1024 * 1024 }) : fs.readFileSync(file)
  if (exampleHashes.has(file)) {
    if (createHash('sha256').update(content).digest('hex') !== exampleHashes.get(file)) flag(file, '見本の差し替えを目視確認')
    continue
  }
  if (content.includes(0)) {
    if (!/^extension\/icons\/icon(?:16|48|128)\.png$/.test(file)) flag(file, 'バイナリを目視確認')
    continue
  }
  content.toString().split('\n').forEach((line, i) => {
    for (const [label, regex] of checks) if (regex.test(line)) flag(file + ':' + (i + 1), label)
  })
}
console.log(staged ? 'インデックス' : '作業ツリー', files.length, 'ファイル、要確認', findings, '件')
if (findings) process.exitCode = 1
