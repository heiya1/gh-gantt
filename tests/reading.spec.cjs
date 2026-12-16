const { test, expect } = require('./fixture.cjs')

test('カードを開くまでは本文を取りに行かず、展開後も外部画像は自動で読み込まない', async ({ page }) => {
  const reads = []
  await page.route('https://github.com/fixture/example/issues/1', (route) => {
    reads.push(route.request().method())
    const data = {
      number: 1,
      body: '架空の課題本文',
      bodyHTML:
        '<h3>確認点</h3><ul><li><input type="checkbox" checked>表示</li></ul>' +
        '<p><a href="https://example.org/docs">参考資料</a>' +
        '<img src="https://example.org/chart.png" alt="配布図"></p>' +
        '<p style="background-image:url(https://example.org/bg.png)">補足</p>',
    }
    return route.fulfill({
      contentType: 'text/html',
      body:
        '<script type="application/json" data-target="react-app.embeddedData">' +
        JSON.stringify(data) +
        '</script>',
    })
  })
  await page.getByRole('link', { name: '仕様の確認' }).hover()
  const card = page.locator('.gc-card')
  const toggle = card.getByRole('button', { name: '内容' })
  await expect(toggle).toBeVisible()
  expect(reads).toEqual([])
  await toggle.click()
  await expect(card.locator('h3')).toHaveText('確認点')
  await expect(card.getByRole('checkbox')).toBeDisabled()
  await expect(card.getByRole('checkbox')).toBeChecked()
  await expect(card.getByRole('link', { name: '参考資料' })).toHaveAttribute('rel', 'noopener noreferrer')
  await expect(card.locator('img')).toHaveCount(0)
  await expect(card).toContainText('配布図')
  await toggle.click()
  await toggle.click()
  expect(reads).toEqual(['GET'])
})

test('同じサイト以外にあるデータ取得先は使わない', async ({ page }) => {
  await page.evaluate(() => {
    const api = document.createElement('script')
    api.type = 'application/json'
    api.id = 'memex-paginated-items-get-api-data'
    api.textContent = JSON.stringify({ url: 'https://example.org/fixture/items' })
    document.head.append(api)
  })
  await page.getByRole('link', { name: 'リリース' }).click()
  await expect(page.locator('.gc-card')).toContainText('1 / 2 完了')
  await page.keyboard.press('Escape')
})

test('読み込んだページの項目が少ない場合も、埋め込みにある項目を欠落させない', async ({ page }) => {
  const endpoint = 'https://github.com/fixture/items'
  const list = await page.evaluate(() => nodes)
  const calls = []
  await page.route(endpoint + '**', (route) => {
    calls.push(route.request().method())
    return route.fulfill({ json: { nodes: list.slice(0, 1), pageInfo: { hasNextPage: true } } })
  })
  await page.evaluate((endpoint) => {
    const api = document.createElement('script')
    api.type = 'application/json'
    api.id = 'memex-paginated-items-get-api-data'
    api.textContent = JSON.stringify({ url: endpoint })
    document.head.append(api)
  }, endpoint)
  await expect.poll(() => calls).toEqual(['GET'])
  await page.getByRole('link', { name: 'リリース' }).click()
  await expect(page.locator('.gc-card')).toContainText('1 / 2 完了')
  await expect(page.locator('.gc-card')).toContainText('読み込んだ分')
})
