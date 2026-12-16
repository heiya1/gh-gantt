// 実際の GitHub やローカルサーバーに接続せず、検証用の HTML と配布版をブラウザに返す。
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const origin = 'http://127.0.0.1'
const preview = origin + '/views/1'

async function openPreview(page) {
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00+09:00'))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.href === preview) {
      const html = fs.readFileSync(path.join(root, 'tests/roadmap.html'), 'utf8')
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: html.replace('<!-- userscript -->', '<script src="/gantt.js"></script>')
          .replace('<!-- corner-preview -->', '<script src="/preview-corner.js"></script>'),
      })
    }
    if (url.pathname === '/gantt.js') return route.fulfill({
      contentType: 'text/javascript', path: path.join(root, 'gh-projects-gantt-grid.user.js'),
    })
    if (url.pathname === '/preview-corner.js') return route.fulfill({
      contentType:'text/javascript', path: path.join(__dirname, 'preview-corner.js'),
    })
    if (url.pathname === '/favicon.ico') return route.fulfill({status:204})
    const item = url.pathname.match(/^\/fixture\/example\/(milestone|issues)\/(\d+)$/)
    if (!item) return route.abort()
    const text = item[1] === 'milestone' ? '公開前に期限と進捗を確認するサンプルです。' : '画面表示を確認するための架空の課題です。'
    const data = {number:Number(item[2]), description:text, body:text, bodyHTML:'<p>' + text + '</p>'}
    return route.fulfill({
      contentType:'text/html; charset=utf-8',
      body:'<script type="application/json" data-target="react-app.embeddedData">' + JSON.stringify(data) + '</script>',
    })
  })
  await page.goto(preview)
  await page.locator('.gc-ms-more').first().waitFor({ state:'visible', timeout:10000 })
}

async function main() {
  const { chromium } = require('playwright')
  const browser = await chromium.launch({
    channel:'chromium', headless:false, chromiumSandbox:true,
    args:['--window-size=1340,870'],
  })
  try {
    const page = await browser.newPage({ viewport:null, timezoneId:'Asia/Tokyo', locale:'ja-JP', serviceWorkers:'block' })
    await openPreview(page)
    console.log('架空データのプレビューを開きました。確認後はウィンドウを閉じてください。')
    if (!page.isClosed()) await page.waitForEvent('close', { timeout:0 })
  } finally {
    await browser.close()
  }
}

module.exports = { openPreview }
if (require.main === module) main().catch(error => {
  console.error(error.message.split('\n')[0])
  process.exitCode = 1
})
