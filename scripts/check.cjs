const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const userscript = fs.readFileSync('gh-projects-gantt-grid.user.js', 'utf8')
const extension = fs.readFileSync('extension/gantt.js', 'utf8')
const manifest = require('../extension/manifest.json')
const header = userscript.match(/^\/\/ ==UserScript==\r?\n[\s\S]*?^\/\/ ==\/UserScript==\r?\n/m)?.[0]
assert.ok(header && userscript.startsWith(header), 'ユーザースクリプトのヘッダーを確認してください')
assert.ok(
  userscript.slice(header.length) === extension,
  'ユーザースクリプトと extension/gantt.js に差分があります'
)
assert.equal(header.match(/@version\s+(\S+)/)?.[1], manifest.version)
const repo = 'heiya1/gh-gantt'
const home = 'https://github.com/' + repo
const install = 'https://raw.githubusercontent.com/' + repo + '/main/gh-projects-gantt-grid.user.js'
const download = home + '/archive/refs/heads/main.zip'
assert.equal(manifest.homepage_url, home)
for (const [key, expected] of Object.entries({
  namespace: home,
  homepageURL: home,
  supportURL: home + '/issues',
  updateURL: install,
  downloadURL: install,
  grant: 'none',
})) {
  const pattern = new RegExp('@' + key + '\\s+(\\S+)', 'g')
  assert.deepEqual(
    [...header.matchAll(pattern)].map((m) => m[1]),
    [expected],
    key
  )
}
assert.equal(manifest.content_scripts.length, 1)
const [script] = manifest.content_scripts
assert.deepEqual([...script.matches].sort(), [
  'https://github.com/orgs/*/projects/*',
  'https://github.com/users/*/projects/*',
])
assert.deepEqual(script.js, ['gantt.js'])
assert.deepEqual([...header.matchAll(/@match\s+(\S+)/g)].map((m) => m[1]).sort(), [...script.matches].sort())
assert.equal(header.match(/@run-at\s+(\S+)/)?.[1]?.replace('-', '_'), script.run_at)
console.log('配布版の本体・バージョン・対象 URL・起動タイミングが一致しました', manifest.version)

// 公開前にもオフラインで配布 URL とローカルのリンク先を確認する。
const guides = ['README.md', 'docs/quick-start.en.md']
for (const file of [
  'README.md',
  'AGENTS.md',
  ...fs
    .readdirSync('docs')
    .filter((s) => s.endsWith('.md'))
    .map((s) => 'docs/' + s),
]) {
  const doc = fs.readFileSync(file, 'utf8')
  const links = [...doc.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1])
  if (guides.includes(file)) {
    for (const url of [install, download, home + '/issues']) assert.ok(links.includes(url), file + ' ' + url)
  }
  for (const link of links) {
    if (/^https?:/.test(link)) continue
    if (link.startsWith('#')) {
      assert.ok(doc.includes('## ' + link.slice(1) + '\n'), file + ' ' + link)
      continue
    }
    const target = path.resolve(path.dirname(file), link.split('#')[0])
    assert.ok(fs.existsSync(target) && fs.statSync(target).isFile(), file + ' ' + link)
  }
}
console.log('導入ガイドの配布 URL とドキュメントのリンク先を確認しました')

// ヘッダーが正常でも画像データの破損で読み込めないことがある。
const { crc32, inflateSync } = require('node:zlib')
function checkPng(icon, width, height) {
  const png = fs.readFileSync(icon)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', icon)
  assert.equal(png.readUInt32BE(16), width, icon)
  assert.equal(png.readUInt32BE(20), height, icon)
  const data = []
  for (let i = 8; i < png.length;) {
    const end = i + 8 + png.readUInt32BE(i)
    const type = png.toString('ascii', i + 4, i + 8)
    assert.equal(crc32(png.subarray(i + 4, end)), png.readUInt32BE(end), icon + ' ' + type)
    assert.ok(!['eXIf', 'iTXt', 'tEXt', 'zTXt'].includes(type), icon + ' のメタデータを確認してください')
    if (type === 'IDAT') data.push(png.subarray(i + 8, end))
    i = end + 4
  }
  assert.ok(inflateSync(Buffer.concat(data)).length > 0, icon)
}
for (const [size, icon] of Object.entries(manifest.icons))
  checkPng('extension/' + icon, Number(size), Number(size))
checkPng('docs/roadmap.png', 2080, 818)
checkPng('docs/milestones.png', 2080, 490)
checkPng('docs/roadmap-en.png', 2080, 818)
checkPng('docs/calendar-en.png', 1168, 1216)
checkPng('docs/period.png', 1040, 409)
checkPng('docs/calendar.png', 1168, 1216)
console.log('アイコンと表示例の寸法、画像データ、メタデータを確認しました')
