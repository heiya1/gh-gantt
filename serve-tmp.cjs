// インストール用のローカル配信サーバー（開発時のみ）。AGENTS.md の「プレビューとインストールの確認」で使う。
//   node serve-tmp.cjs          → http://127.0.0.1:8765 で、配布物を提供する
//   ブラウザで http://127.0.0.1:8765/gh-projects-gantt-grid.user.js を開くと Tampermonkey が入れる画面を出す
// 127.0.0.1 だけで待ち受け、配布物と README だけを返す。Ctrl-C で止める。
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = __dirname
const PORT = Number(process.env.PORT || 8765)
const TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
}

// Git 設定やテスト用のログ、認証ファイルが同じフォルダにあっても公開しない。
const files = new Set([
  'README.md',
  'gh-projects-gantt-grid.user.js',
  'extension/gantt.js',
  'extension/manifest.json',
  ...Object.values(require('./extension/manifest.json').icons).map(icon => 'extension/' + icon),
])

http.createServer((req, res) => {
  const rel = (req.url || '/').split('?')[0].slice(1) || 'README.md'
  if (!files.has(rel)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    return res.end('404 Not found\n')
  }
  const file = path.join(ROOT, rel)
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404)
      return res.end()
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'content-length': data.length })
    res.end(data)
  })
}).listen(PORT, '127.0.0.1', () => {
  console.log(`配信中: http://127.0.0.1:${PORT}/gh-projects-gantt-grid.user.js （Ctrl-C で止める）`)
})
