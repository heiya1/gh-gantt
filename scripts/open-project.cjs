// 検証用のプロファイルは Chromium を閉じると破棄される。
const path = require('node:path')
const { chromium } = require('playwright')
const { roadmapUrl } = require('./setup-project.cjs')

async function openProject() {
  const url = new URL(roadmapUrl())
  const byMilestone = process.argv.includes('--milestones')
  if (byMilestone) url.searchParams.set('groupedBy[columnId]', 'Milestone')
  console.log('検証先', url.href)
  if (process.argv.includes('--url-only')) return

  const extension = path.resolve(__dirname, '../extension')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: false,
    chromiumSandbox: true,
    viewport: null,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  const page = context.pages()[0] ?? await context.newPage()
  try {
    const signIn = new URL('/login', url.origin)
    signIn.searchParams.set('return_to', url.pathname + url.search)
    console.log('ブラウザで GitHub にログインしてください。確認が終わったら検証タブを閉じてください。')
    await page.goto(signIn.href, { waitUntil: 'domcontentloaded' })
    // 認証画面の内容、Cookie、スクリーンショットは取得しない。
    await page.waitForURL(u => u.origin === url.origin && u.pathname === url.pathname, { timeout: 0 })
    // 認証後のリダイレクトでクエリが落ちた場合も、保存済みのビューを変えずに開く。
    if (byMilestone && new URL(page.url()).searchParams.get('groupedBy[columnId]') !== 'Milestone') {
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    }
    const applied = await page.locator('.gc-tier-year').first()
      .waitFor({ state: 'visible', timeout: 20000 }).then(() => true, () => false)
    if (page.isClosed()) return
    console.log(applied ? '拡張の年ヘッダーを確認しました。' : '年ヘッダーが見つかりません。ビューと拡張の動作を確認してください。')
    await page.waitForEvent('close', { timeout: 0 })
  } catch (error) {
    if (!page.isClosed()) throw error
  } finally {
    await context.close()
  }
}

openProject().catch(error => {
  console.error(error.message.split('\n')[0])
  process.exitCode = 1
})
