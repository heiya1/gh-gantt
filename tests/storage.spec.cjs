const { test, expect } = require('./fixture.cjs')

test.use({ launchOptions: { args: ['--disable-local-storage'] } })

test('サイトデータを保存できなくても言語を切り替えられ、再読み込みで自動設定に戻る', async ({ page }) => {
  const trigger = page.locator('.gc-range-trigger')
  const chooser = page.getByRole('combobox', { name: '表示言語 / Language' })
  expect(
    await page.evaluate(() => {
      try {
        return !!window.localStorage
      } catch {
        return false
      }
    })
  ).toBe(false)
  await expect(trigger).toHaveText('全期間')
  await chooser.selectOption('en')
  await expect(trigger).toHaveText('All dates')
  await page.reload()
  await expect(chooser).toHaveValue('auto')
  await expect(trigger).toHaveText('全期間')
})
