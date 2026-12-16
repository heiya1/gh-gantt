// 候補の値はログに出さず、ファイル名と行番号だけを報告する。
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { createHash } = require('node:crypto')

// 架空データで撮影し、目視で確認した見本だけを許可する。画像を差し替えたら再確認する。
const exampleHashes = new Map([
  ['docs/calendar-en.png', 'a95859e826ab1309c9015ed7bc994186a28dd0b7e071ee232c101e28d01eaa18'],
  ['docs/roadmap-en.png', 'bd9552ff3ecb9b833fb5fd01da4512c24988ced6fc2e9214847cd7d4c1a05e1d'],
  ['docs/calendar.png', '200dd1307b1a8a4535f815c32ddc64af2be2108d3bffb4c74f2469970f3bdf35'],
  ['docs/roadmap.png', '488ecd92f08e5a037b216e4acc9d4a0b31c610601c78eae2e0a53824100a1a59'],
  ['docs/period.png', '12b438212ba50bc08ee42eda11a2701c977a8c463300926c7a1d8575d1b75b32'],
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
