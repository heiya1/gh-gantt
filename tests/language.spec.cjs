const { test, expect, addGroup } = require('./fixture.cjs')

const chooser = (page) => page.getByRole('combobox', { name: '表示言語 / Language' })
const trigger = (page) => page.locator('.gc-range-trigger')
const dates = (page) => page.locator('.gc-range-date')
const storage = (page) => page.evaluate(() => localStorage.getItem('gh-gantt:language'))

test('表示言語を変えても指定期間とスクロール位置を保ち、元のバーの表記にも戻せる', async ({ page }) => {
  await expect(chooser(page)).toHaveValue('auto', { timeout: 1200 })
  await expect(trigger(page)).toHaveText('全期間')
  expect(await storage(page)).toBeNull()
  await page.setViewportSize({ width: 650, height: 720 })
  await page.evaluate(() => {
    const tip = document.createElement('span')
    tip.className = 'roadmapPillTooltipBubble__test'
    tip.textContent = 'Fri, Dec 18, 2026 - Wed, Dec 23, 2026'
    document.querySelector('.bar').append(tip)
  })
  const tip = page.locator('.roadmapPillTooltipBubble__test')
  await expect(tip).toHaveText('12/18(金) – 12/23(水)')
  await trigger(page).click()
  await page.getByLabel('開始日', { exact: true }).fill('2026/12/18')
  await page.getByLabel('終了日', { exact: true }).fill('2027/01/25')
  await page.locator('.gc-range-apply').click()
  const main = page.locator('main')
  const position = () => main.evaluate((s) => [s.scrollLeft, s.scrollTop])
  await main.evaluate((s) => {
    s.scrollLeft += 100
  })
  const before = await position()
  await chooser(page).selectOption('en')
  await expect(trigger(page)).toHaveText('Custom')
  await expect(dates(page)).toHaveText(['2026-12-18', '2027-01-25'])
  await expect(page.locator('.gc-range-duration')).toHaveText('39 days')
  await expect(page.locator('.gc-range-label')).toHaveText(['Start date', 'End date'])
  await expect(page.locator('.gc-month-label')).toHaveText(['Dec', 'Jan', 'Feb'])
  await expect(page.locator('.gc-year-cell')).toHaveText(['2026', '2027'])
  await expect(page.locator('.gc-dow-cell').nth(31)).toHaveText('Fr')
  await expect(tip).toHaveText('Fri, Dec 18, 2026 - Wed, Dec 23, 2026')
  expect(await position()).toEqual(before)
  expect(await storage(page)).toBe('en')
  await chooser(page).selectOption('auto')
  await expect(trigger(page)).toHaveText('期間指定')
  await expect(dates(page)).toHaveText(['2026/12/18', '2027/01/25'])
  await expect(page.locator('.gc-month-label')).toHaveText(['12月', '1月', '2月'])
  await expect(tip).toHaveText('12/18(金) – 12/23(水)')
  expect(await storage(page)).toBeNull()
  expect(await position()).toEqual(before)
})

test.describe('英語環境', () => {
  test.use({ locale: 'en-US', projectUrl: 'https://github.com/orgs/fixture/projects/1/views/1' })

  test('英語で開き、キーボードで日本語にした後の再読み込みと自動設定への復帰', async ({ page }) => {
    const select = chooser(page)
    await expect(trigger(page)).toHaveText('All dates')
    await expect(select).toHaveValue('auto')
    await expect(page.locator('.gc-corner')).toHaveAttribute('lang', 'en')
    await select.focus()
    await page.keyboard.press('ArrowDown')
    await expect(select).toHaveValue('ja')
    await expect(select).toBeFocused()
    await expect(trigger(page)).toHaveText('全期間')
    expect(await storage(page)).toBe('ja')
    await page.reload()
    await expect(select).toHaveValue('ja')
    await expect(trigger(page)).toHaveText('全期間')
    await select.selectOption('auto')
    await expect(trigger(page)).toHaveText('All dates')
    expect(await storage(page)).toBeNull()
    await page.evaluate(() => render(48))
    await expect(page.locator('.gc-dow-cell').nth(31)).toHaveText('Fri')
    await expect(select).toHaveCount(1)
  })

  test('英語のカレンダーで入力エラー、1日だけの指定と全期間への復帰', async ({ page }) => {
    await trigger(page).click()
    const dialog = page.getByRole('dialog', { name: 'Date range' })
    await expect(dialog.getByText('December 2026')).toBeVisible()
    await expect(dialog.locator('.gc-range-grid > span')).toHaveText([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ])
    await expect(dialog.getByRole('group', { name: 'Calendar' })).toHaveAccessibleDescription('Select start date')
    await expect(dialog.getByRole('button', { name: 'Fri, Dec 18, 2026' })).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByRole('button', { name: 'Next month' }).click()
    await expect(dialog.getByText('January 2027')).toBeVisible()
    await dialog.getByRole('button', { name: 'Previous month' }).click()
    const start = dialog.getByLabel('Start date', { exact: true })
    const end = dialog.getByLabel('End date', { exact: true })
    await expect(start).toHaveValue('2026-12-18')
    await end.fill('2026-12-17')
    const apply = dialog.getByRole('button', { name: 'Apply' })
    await apply.click()
    await expect(dialog.getByRole('alert')).toHaveText('End date must be on or after the start date.')
    await end.fill('20261218')
    await expect(dialog.getByRole('status')).toHaveText('1 day')
    await apply.click()
    await expect(trigger(page)).toHaveText('Custom')
    await expect(dates(page)).toHaveText(['2026-12-18', '2026-12-18'])
    await trigger(page).click()
    await dialog.getByRole('button', { name: 'This week' }).click()
    await expect(dialog.getByRole('status')).toHaveText('7 days')
    await dialog.getByRole('button', { name: 'All dates' }).click()
    await expect(trigger(page)).toHaveText('All dates')
  })

  test('カードでは拡張の見出しと日付だけを翻訳し、課題名やマイルストーン名は維持する', async ({ page }) => {
    const card = page.locator('.gc-card')
    await page.getByRole('link', { name: '仕様の確認' }).hover()
    await expect(card.locator('.gc-card-title')).toHaveText('仕様の確認')
    for (const text of ['Closed', 'Dates', 'Fri, Dec 18', '6 days', 'Milestone', 'リリース', 'Open in new tab'])
      await expect(card).toContainText(text)
    await page.keyboard.press('Escape')
    const release = page.getByRole('link', { name: 'リリース', exact: true })
    await release.focus()
    await page.keyboard.press('Enter')
    for (const text of ['Milestone', 'Due', '1 / 2 complete', '2 issues', 'Progress'])
      await expect(card).toContainText(text)
    await page.keyboard.press('Escape')
    await addGroup(page)
    await page.locator('.GroupHeaderLabel__test').hover()
    await expect(card.locator('.gc-card-title')).toHaveText('Todo')
    await expect(card).toContainText('8 items')
    await page.keyboard.press('Escape')
    await chooser(page).selectOption('ja')
    await page.getByRole('link', { name: '仕様の確認' }).hover()
    await expect(card).toContainText('クローズ')
  })
})

test('保存値が不正ならブラウザ言語を使い、指定した値だけを書き換える', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('gh-gantt:language', 'unknown')
    localStorage.setItem('unrelated', 'fixture')
  })
  await page.reload()
  await expect(chooser(page)).toHaveValue('auto')
  await expect(trigger(page)).toHaveText('全期間')
  await chooser(page).selectOption('ja')
  expect(await storage(page)).toBe('ja')
  await chooser(page).selectOption('auto')
  expect(await storage(page)).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('unrelated'))).toBe('fixture')
})

test('「今日」と言語選択が両方あるとき、日英ともに細い固定列でも操作できる', async ({ page }) => {
  await page.evaluate(() => {
    const today = document.createElement('button')
    today.textContent = 'Today'
    document.querySelector('.controlsToolbar__test').append(today)
    document.documentElement.dataset.colorMode = 'dark'
  })
  await trigger(page).click()
  const inputs = page.locator('.gc-range-menu input')
  const date = await page.evaluate(() =>
    new Date().toLocaleDateString('sv-SE') === '2027-01-03' ? '2027-01-04' : '2027-01-03'
  )
  await inputs.first().fill(date)
  await inputs.last().fill(date)
  await page.locator('.gc-range-apply').click()
  await expect(page.locator('.gc-range-today')).toBeVisible()
  for (const width of [110, 122, 154, 218, 224, 320, 468]) {
    await page.evaluate((w) => document.documentElement.style.setProperty('--column', w + 'px'), width)
    await expect(page.locator('.gc-corner')).toHaveCSS('width', width + 'px')
    for (const language of ['en', 'ja']) {
      await chooser(page).selectOption(language)
      const state = await page.locator('.gc-corner-panel').evaluate((panel) => {
        const box = panel.getBoundingClientRect()
        const problems = []
        for (const el of panel.querySelectorAll('button, select, .gc-range-date,.gc-range-value')) {
          const r = el.getBoundingClientRect()
          if (!r.width || r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1)
            problems.push(el.className || el.tagName)
          if (
            el.matches('button,select') &&
            !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
            problems.push(el.className + ' covered')
        }
        return problems
      })
      expect(state, language + ' ' + width).toEqual([])
    }
  }
})
