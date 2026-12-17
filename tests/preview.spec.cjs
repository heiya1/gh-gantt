const { test, expect } = require('@playwright/test')
const { openPreview } = require('../scripts/preview.cjs')

test.describe('README の架空データ見本', () => {
  test.use({ viewport: { width: 1088, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
  test('初期表示が全期間で、GitHub に接続しない', async ({ page }, info) => {
    const outside = []
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== 'http://127.0.0.1') outside.push(request.resourceType())
    })
    await openPreview(page)
    await expect(page.locator('.gc-range-trigger')).toHaveText('全期間')
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.roadmapViewContainer__test').screenshot({ path: info.outputPath('roadmap.png') })
    await page.locator('.gc-range-trigger').click()
    const picker = page.getByRole('dialog', { name: '期間を指定' })
    await picker.getByRole('button', { name: '今週' }).click()
    await expect(picker.locator('.gc-range-length')).toHaveText('7日間')
    await page.mouse.move(0, 0)
    // 押したボタンの位置もわかるように、左上とメニューを一緒に写す。
    const box = await page.locator('.roadmapViewContainer__test').boundingBox()
    const clip = { x: box.x - 8, y: Math.floor(box.y) - 6, width: 584, height: 608 }
    await page.screenshot({ path: info.outputPath('calendar.png'), clip, style: '.notice{visibility:hidden}' })
    expect(outside).toEqual([])
  })

  test('同日と近接の期限を3段に分け、あふれた1件をカードに残す', async ({ page }, info) => {
    await openPreview(page)
    await page.getByLabel('マイルストーン', { exact: true }).selectOption('mixed')
    await page.getByRole('button', { name: 'マイルストーンを展開' }).click()
    await expect(page.locator('.markersRow__test')).toHaveCSS('height', '66px')
    const more = page.locator('.gc-ms-more')
    await expect(more).toHaveText('+1')
    await page.mouse.move(0, 0)
    await page.evaluate(() => document.fonts.ready)
    const box = await page.locator('.roadmapViewContainer__test').boundingBox()
    const clip = { x: box.x, y: Math.floor(box.y), width: box.width, height: 245 }
    await page.screenshot({ path: info.outputPath('milestones.png'), clip })
    await more.click()
    await expect(page.locator('.gc-card-ms-name')).toHaveText(['レビュー', '動作確認'])
  })
})

test.describe('英語ガイドの架空データ見本', () => {
  test.use({
    locale: 'en-US',
    viewport: { width: 1088, height: 800 },
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  })
  test('英語環境の初期表示と週指定を確認する', async ({ page }, info) => {
    await openPreview(page)
    // 英語のサンプル Project を用意する。実際の課題名や GitHub 側のボタンは翻訳の対象外。
    await page.evaluate(() => {
      const names = [
        'Review requirements',
        'Design the header',
        'Test across New Year',
        'Start date only',
        'End date only',
        'Check the layout',
        'One-day task',
        'Unscheduled',
      ]
      tasks.forEach((task, i) => {
        task[0] = names[i]
        nodes[i].memexProjectColumnValues[0].value.title = names[i]
      })
      release.title = 'Release'
      document.querySelector('#memex-paginated-items-data').textContent = JSON.stringify({ nodes })
      mode.selectedOptions[0].textContent = '3 milestones'
      theme.textContent = 'Dark mode'
      render(16, false, [
        ['Prototype', 25],
        ['Review', 26],
        ['Release', 41],
      ])
    })
    const trigger = page.locator('.gc-range-trigger')
    await expect(trigger).toHaveText('All dates')
    await expect(page.locator('.gc-month-label').first()).toHaveText('Dec')
    await expect(page.locator('.gc-ms-more')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const view = page.locator('.roadmapViewContainer__test')
    await view.screenshot({ path: info.outputPath('roadmap-en.png') })
    await trigger.click()
    const picker = page.getByRole('dialog', { name: 'Date range' })
    await picker.getByRole('button', { name: 'This week' }).click()
    await expect(picker.locator('.gc-range-length')).toHaveText('7 days')
    await page.mouse.move(0, 0)
    const box = await view.boundingBox()
    const clip = { x: box.x - 8, y: Math.floor(box.y) - 6, width: 584, height: 608 }
    await page.screenshot({ path: info.outputPath('calendar-en.png'), clip, style: '.notice{visibility:hidden}' })
  })
})

test('左上の4案で日付と取っ手をずらさず、期間指定はスクロールで変わらない', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1200, height: 770 })
  await openPreview(page)
  const panel = page.locator('.gc-corner-panel')
  const dates = page.locator('.gc-range-trigger')
  const legend = page.locator('.demo-corner-key')
  const pick = (name) => page.getByRole('radio', { name, exact: true }).check()
  const first = page.locator('.gc-day-cell').first()
  const start = await first.boundingBox()
  await expect(panel).toBeVisible()
  await expect(page.getByRole('radio', { name: '期間指定', exact: true })).toBeChecked()
  await pick('一枚の空白')
  await expect(panel).toBeVisible()
  await expect(dates).toBeHidden()
  await pick('期間指定')
  await expect(legend).toBeHidden()
  await expect(dates).toHaveText('全期間')
  await pick('期間指定と凡例')
  await expect(legend).toBeVisible()
  expect(await first.boundingBox()).toEqual(start)
  await page.getByRole('separator').hover()
  await page.locator('main').evaluate((e) => {
    e.scrollLeft = 16 * 3
  })
  await expect(dates).toHaveText('全期間')
  for (const [width, showKey] of [
    [850, true],
    [600, false],
    [390, false],
    [1200, true],
  ]) {
    await page.setViewportSize({ width, height: 660 })
    await expect
      .poll(() =>
        panel.evaluate((e) => {
          const header = e.closest('header').getBoundingClientRect()
          const list = document.querySelector('[role="rowheader"]').getBoundingClientRect()
          const b = e.getBoundingClientRect()
          return Math.max(
            Math.abs(b.right - list.right),
            Math.abs(b.bottom - header.bottom),
            e.scrollWidth - e.clientWidth,
            e.scrollHeight - e.clientHeight
          )
        })
      )
      .toBeLessThanOrEqual(1)
    await expect(dates).toBeVisible()
    await expect(legend).toBeVisible({ visible: showKey })
    if (showKey) {
      const toggle = panel.locator('.gc-ms-toggle')
      await expect(toggle).toBeVisible()
      const marker = await toggle.boundingBox()
      expect((await legend.boundingBox()).x).toBeGreaterThanOrEqual(marker.x + marker.width)
      const positions = await legend
        .locator('span:visible')
        .evaluateAll((entries) => entries.map((e) => e.getBoundingClientRect().top))
      expect(new Set(positions).size).toBe(1)
    }
  }
  const zoom = page.getByLabel('ズーム')
  await zoom.selectOption('4')
  await expect(dates).toBeVisible()
  await zoom.selectOption('48')
  await expect(dates).toBeVisible()
  await pick('罫線')
  await expect(panel).toBeHidden()
  expect(errors).toEqual([])
})

test('ローカルプレビューの切り替え、説明と課題一覧、再読み込み', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1') errors.push('外部へのリクエスト')
  })
  await openPreview(page)
  await expect(page.locator('.gc-day-cell.gc-today')).toHaveAttribute('data-gc-date', '2026-12-28')
  await page.getByRole('link', { name: 'リリース' }).click()
  await page.getByRole('button', { name: '内容' }).click()
  await expect(page.locator('.gc-card-plain')).toContainText('期限と進捗')
  await page.getByRole('button', { name: '課題 2 件' }).click()
  await expect(page.locator('.gc-card-issue')).toHaveCount(2)
  await page.screenshot({ path: info.outputPath('preview.png') })
  await page.keyboard.press('Escape')
  const mode = page.getByLabel('マイルストーン', { exact: true })
  const zoom = page.getByLabel('ズーム')
  await mode.selectOption('adjacent')
  await expect(page.locator('.gc-ms-more')).toHaveText('+2')
  await page.getByRole('button', { name: 'ダーク表示' }).click()
  await page.getByRole('link', { name: '試作完了' }).click()
  await expect(page.locator('.gc-card-ms-name')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('preview-dark.png') })
  await page.keyboard.press('Escape')
  await mode.selectOption('same')
  await expect(page.locator('.gc-ms-more')).toHaveText('+11')
  await zoom.selectOption('4')
  await expect(page.locator('.gc-tier-day')).toHaveCount(0)
  await expect(page.locator('.gc-month-label').nth(3)).toHaveText('3月')
  await page.screenshot({ path: info.outputPath('preview-year.png') })
  await zoom.selectOption('48')
  await expect(page.locator('.gc-day-cell').first()).toHaveCSS('width', '48px')
  await mode.selectOption('none')
  await expect(page.locator('.markersRow__test, .gc-ms-more')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.gc-ms-more')).toHaveText('+1')
  expect(errors).toEqual([])
})

test('390pxで左上の枠がマイルストーンの選択欄を覆わない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 815 })
  await openPreview(page)
  const control = page.getByLabel('マイルストーン', { exact: true })
  // クリックの透過と見た目の前後関係を別に調べる。検査中だけ前面の枠も当たり判定に含める。
  const blocked = async () =>
    control.evaluate((select) => {
      const cover = document.querySelector('.gc-corner-panel')
      if (cover) cover.style.pointerEvents = 'auto'
      try {
        const r = select.getBoundingClientRect()
        return !select.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      } finally {
        if (cover) cover.style.removeProperty('pointer-events')
      }
    })
  const covered = []
  for (const mode of ['lines', 'blank', 'period', 'legend']) {
    await page.locator('input[value="' + mode + '"]').check()
    if (await blocked()) covered.push(mode)
  }
  expect(covered).toEqual([])
})
test('1920pxで日付の下の月見出しと罫線が途切れない', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 760 })
  await openPreview(page)
  await page.locator('input[value=legend]').check()
  await expect
    .poll(
      () =>
        page.locator('main').evaluate((sc) => {
          const right = sc.getBoundingClientRect().x + sc.clientWidth
          return Math.round(
            right -
              Math.min(
                ...['.months', '.roadmapItemsArea__test'].map(
                  (s) => sc.querySelector(s).getBoundingClientRect().right
                )
              )
          )
        }),
      { timeout: 1500 }
    )
    .toBeLessThanOrEqual(1)
})

test('今週・今月・今四半期は端末の今日を基準にし、適用まで表示を変えない', async ({ page }) => {
  await page.setViewportSize({ width: 1088, height: 750 })
  await openPreview(page)
  const trigger = page.locator('.gc-range-trigger')
  await trigger.click()
  const picker = page.getByRole('dialog', { name: '期間を指定' })
  for (const [btn, from, to] of [
    ['今月', '2026-12-01', '2026-12-31'],
    ['今四半期', '2026-10-01', '2026-12-31'],
    ['今週', '2026-12-28', '2027-01-03'],
  ]) {
    await picker.getByRole('button', { name: btn }).click()
    await expect(picker.getByRole('button', { name: btn })).toHaveAttribute('aria-pressed', 'true')
    await expect(picker.locator('.gc-range-presets [aria-pressed="true"]')).toHaveCount(1)
    await expect(picker.getByLabel('開始日')).toHaveValue(from.replaceAll('-', '/'))
    await expect(picker.getByLabel('終了日')).toHaveValue(to.replaceAll('-', '/'))
    await expect(trigger).toHaveText('全期間')
  }
  await picker.getByRole('button', { name: '適用' }).click()
  await expect(trigger).toHaveText('期間指定')
  await expect(page.locator('.gc-range-date')).toHaveText(['2026/12/28', '2027/01/03'])
  await expect(page.locator('.gc-range-duration')).toHaveText('7日間')
  await expect(trigger).toHaveAttribute('title', /2026.*12.*28.*2027.*1.*3/)
  await expect(page.locator('.gc-range-today')).toBeHidden()
  await expect(page.locator('main')).toHaveAttribute('data-gc-range')
  await page.reload()
  await expect(trigger).toHaveText('全期間')
  await expect(page.locator('main')).not.toHaveAttribute('data-gc-range')
})

test('期間指定中の範囲境界、日付入力、今日に戻る操作をライトとダークで確認する', async ({ page }, info) => {
  await page.setViewportSize({ width: 1088, height: 750 })
  await openPreview(page)
  const trigger = page.locator('.gc-range-trigger')
  const date = page.locator('.gc-day-cell[data-gc-date="2027-01-01"]')
  await page.getByLabel('ズーム').selectOption('48')
  await expect(date).toHaveCSS('width', '48px')
  await trigger.click()
  const picker = page.getByRole('dialog', { name: '期間を指定' })
  await picker.getByLabel('開始日').fill('2027-01-01')
  await picker.getByLabel('終了日').fill('2027-01-15')
  await picker.getByLabel('終了日').blur()
  await picker.screenshot({ path: info.outputPath('picker.png') })
  await picker.getByRole('button', { name: '適用' }).click()
  await expect(page.locator('.gc-range-today')).toBeVisible()
  await expect
    .poll(() =>
      date.evaluate((el) => {
        const sc = el.closest('main')
        const x = el.getBoundingClientRect().left - sc.getBoundingClientRect().left + sc.scrollLeft
        const area = sc.querySelector('.roadmapItem__test')
        const edge = getComputedStyle(area, '::after')
        const last = sc.querySelector('[data-gc-date="2027-01-15"]').getBoundingClientRect()
        const body = area.querySelector('.roadmap-row').getBoundingClientRect()
        const hit = (row) => document.elementFromPoint(last.right + 4, row.top + row.height / 2)
        return [
          Number.parseFloat(sc.style.getPropertyValue('--gc-range-start')) - x,
          Number.parseFloat(sc.style.getPropertyValue('--gc-range-end')) - x,
          edge.pointerEvents,
          Number(edge.zIndex) > Number(getComputedStyle(area.querySelector('a.roadmap-pill')).zIndex),
          sc.hasAttribute('data-gc-range-fixed'),
          !!hit(last)?.closest('.gc-day-cell'),
          !!hit(body)?.closest('.roadmap-row'),
        ]
      })
    )
    .toEqual([0, 15 * 48, 'none', true, true, false, false])
  await page.mouse.move(0, 0)
  await page.locator('.roadmapViewContainer__test').screenshot({ path: info.outputPath('period.png') })
  await page.getByRole('button', { name: 'ダーク表示' }).click()
  await page.setViewportSize({ width: 390, height: 820 })
  await trigger.click()
  await expect(picker).toBeVisible()
  await page.screenshot({ path: info.outputPath('narrow-period.png') })
  await page.keyboard.press('Escape')
  await page.locator('.gc-range-today').click()
  await expect(trigger).toHaveText('全期間')
  await expect(page.locator('.gc-range-today')).toBeHidden()
})
