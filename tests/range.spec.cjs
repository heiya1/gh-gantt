const { test, expect } = require('./fixture.cjs')

const pick = (page) => page.locator('.gc-range-trigger')
const menu = (page) => page.getByRole('dialog', { name: '期間を指定' })
const todayButton = (page) => page.locator('.gc-range-today')
const dates = (page) => page.locator('.gc-range-date')
const endpoints = (page) => page.locator('.gc-range-endpoint')
const scrollTo = (page, x) =>
  page.locator('main').evaluate((s, x) => {
    s.scrollLeft = x
  }, x)
const fill = async (page, from, to) => {
  await menu(page).getByLabel('開始日').fill(from)
  await menu(page).getByLabel('終了日').fill(to)
}
const setRange = async (page, from, to) => {
  await pick(page).click()
  await fill(page, from, to)
  await menu(page).getByRole('button', { name: '適用' }).click()
  await expect(menu(page)).toBeHidden()
}
const reset = async (page) => {
  await pick(page).click()
  await menu(page).getByRole('button', { name: '全期間に戻す' }).click()
  await expect(pick(page)).toHaveText('全期間')
  await expect(menu(page)).toBeHidden()
}

// 拡張の分離された実行環境にも同じ日付軸を用意する。テスト実行日が変わっても使える。
async function todayPosition(page) {
  await page.evaluate(() => {
    const tick = document.querySelector('time')
    const now = new Date().toLocaleDateString('sv-SE')
    tick.setAttribute('datetime', new Date(Date.parse(now) - 36 * 86400000).toISOString().slice(0, 10))
    tick.append(document.createTextNode(' '))
  })
  await expect(page.locator('.gc-day-cell.gc-today')).toHaveCount(1)
}
async function onScreen(page) {
  return page.locator('main').evaluate((s) => {
    const first = s.querySelector('.gc-leftmask').getBoundingClientRect().right
    const last = s.getBoundingClientRect().left + s.clientWidth
    const t = s.querySelector('.gc-day-cell.gc-today').getBoundingClientRect()
    return t.left >= first && t.right <= last
  })
}

test('全期間は読み込んだ予定の両端で、スクロールしても動かない。開始と終了から直接編集できる', async ({
  page,
}) => {
  await expect(pick(page)).toHaveText('全期間', { timeout: 1000 })
  await expect(page.locator('.gc-range-label')).toHaveText(['開始日', '終了日'])
  await expect(dates(page)).toHaveText(['2026/12/18', '2027/01/18'])
  await expect(page.locator('.gc-range-weekday')).toHaveText(['金', '月'])
  await expect(page.locator('.gc-range-duration')).toHaveText('32日間')
  await scrollTo(page, 400)
  await expect(pick(page)).toHaveText('全期間')
  await expect(page.locator('main')).not.toHaveAttribute('data-gc-range')
  await pick(page).click()
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(pick(page)).toBeFocused()
  await expect(dates(page)).toHaveText(['2026/12/18', '2027/01/18'])
  for (const [n, label] of ['開始日', '終了日'].entries()) {
    await endpoints(page).nth(n).click()
    await expect(menu(page).getByLabel(label)).toBeFocused()
    await expect(menu(page).getByLabel('開始日')).toHaveValue('2026/12/18')
    await expect(menu(page).getByLabel('終了日')).toHaveValue('2027/01/18')
    await expect(menu(page).getByRole('group', { name: 'カレンダー' })).toHaveAccessibleDescription(
      label + 'を選択'
    )
    await expect(menu(page).locator('.gc-range-length')).toHaveText('32日間')
    await page.keyboard.press('Escape')
    await expect(endpoints(page).nth(n)).toBeFocused()
  }
})

test('日付を指定すると開始日に移動し、両端を含む期間を超えてスクロールしない。解除で自由に戻る', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 740 })
  const main = page.locator('main')
  const start = page.locator('[data-gc-date="2026-12-26"].gc-day-cell')
  const end = page.locator('[data-gc-date="2027-01-27"].gc-day-cell')
  const firstOffset = () =>
    start.evaluate(
      (el) =>
        el.getBoundingClientRect().left - document.querySelector('.gc-leftmask').getBoundingClientRect().right
    )
  const lastOffset = () =>
    end.evaluate((el) => {
      const s = el.closest('main')
      return s.getBoundingClientRect().left + s.clientWidth - el.getBoundingClientRect().right
    })
  const firstRow = await page.getByRole('rowheader').first().boundingBox()
  await setRange(page, '2026-12-26', '2027-01-27')
  await expect(pick(page)).toHaveAttribute('title', /2026.*12.*26.*2027.*1.*27/)
  await expect.poll(firstOffset).toBe(0)
  await scrollTo(page, 9999)
  await expect.poll(lastOffset).toBe(0)
  await scrollTo(page, 0)
  await expect.poll(firstOffset).toBe(0)
  expect(await page.getByRole('rowheader').first().boundingBox()).toEqual(firstRow)
  await reset(page)
  await scrollTo(page, 0)
  await expect.poll(() => main.evaluate((s) => s.scrollLeft)).toBe(0)
  await scrollTo(page, 640)
  await expect.poll(() => main.evaluate((s) => s.scrollLeft)).toBe(640)
  await expect(main).not.toHaveAttribute('data-gc-range')
})

test('入力の不足・逆順・目盛り外は適用せず、キャンセルや外側クリックで元の指定を保つ', async ({ page }) => {
  await pick(page).click()
  const box = menu(page),
    apply = box.getByRole('button', { name: '適用' })
  await box.getByLabel('開始日').fill('2027-01-10')
  await box.getByLabel('終了日').fill('')
  await apply.click()
  await expect(box.getByRole('alert')).toContainText('終了日')
  const end = box.getByLabel('終了日')
  await expect(end).toBeFocused()
  await expect(end).toHaveAttribute('aria-invalid', 'true')
  await expect(end).toHaveCSS('outline-offset', '-2px')
  await expect(end).toHaveCSS('outline-color', 'rgb(207, 34, 46)')
  await fill(page, '2027-01-10', '2026-12-31')
  await expect(end).not.toHaveAttribute('aria-invalid')
  await apply.click()
  await expect(box.getByRole('alert')).toContainText('開始日')
  await fill(page, '2099-01-01', '2099-01-20')
  await apply.click()
  await expect(box.getByRole('alert')).toContainText('目盛り')
  await box.getByRole('button', { name: 'キャンセル' }).click()
  await expect(pick(page)).toHaveText('全期間')
  await setRange(page, '2027-01-14', '2027-01-14')
  await expect(pick(page)).toHaveText('期間指定')
  await expect(dates(page)).toHaveText(['2027/01/14', '2027/01/14'])
  await expect(page.locator('.gc-range-duration')).toHaveText('1日')
  await pick(page).click()
  await fill(page, '2027-01-01', '2027-01-02')
  await page.mouse.click(5, 5)
  await expect(box).toBeHidden()
  await pick(page).click()
  await expect(box.getByLabel('開始日')).toHaveValue('2027/01/14')
  await expect(box.getByLabel('終了日')).toHaveValue('2027/01/14')
})

test('今日が左右どちらに外れても戻れる。縦スクロールや既存の行を動かさない', async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 410 })
  await todayPosition(page)
  await page.locator('main').evaluate((s) => {
    // 実画面と同じくヘッダーは縦スクロールの上端に固定する。
    s.querySelector('header').style.cssText += ';position:sticky;top:0;z-index:10'
    s.style.height = '260px'
    s.scrollTop = 80
    s.scrollLeft = 376
  })
  expect(await page.locator('main').evaluate((s) => s.scrollTop)).toBe(80)
  await expect.poll(() => onScreen(page)).toBe(true)
  await expect(todayButton(page)).toBeHidden()
  for (const x of [1150, 0]) {
    await scrollTo(page, x)
    await expect(todayButton(page)).toBeVisible()
    await expect(todayButton(page)).toHaveAccessibleName('今日に戻る')
    await todayButton(page).click()
    await expect.poll(() => onScreen(page)).toBe(true)
    await expect(todayButton(page)).toBeHidden()
    expect(await page.locator('main').evaluate((s) => s.scrollTop)).toBe(80)
  }
})

test('今日を含むときは指定を維持し、期間外から今日へ戻るときだけ全期間に戻す', async ({ page }) => {
  await page.setViewportSize({ width: 590, height: 680 })
  await todayPosition(page)
  const iso = await page.locator('.gc-today.gc-day-cell').getAttribute('data-gc-date')
  const date = (n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10)
  await setRange(page, date(-20), date(24))
  await expect(todayButton(page)).toBeVisible()
  await todayButton(page).click()
  await expect.poll(() => onScreen(page)).toBe(true)
  await expect(pick(page)).not.toHaveText('全期間')
  await setRange(page, date(4), date(6))
  await expect(todayButton(page)).toBeVisible()
  await todayButton(page).click()
  await expect(pick(page)).toHaveText('全期間')
  await expect.poll(() => onScreen(page)).toBe(true)
})

test('ズーム・目盛りの再描画で指定を維持し、別ビューへは持ち込まない', async ({ page }) => {
  await setRange(page, '2027-01-09', '2027-01-13')
  for (const zoom of [48, 4, 16]) {
    await page.evaluate((px) => render(px, false, []), zoom)
    await expect(pick(page)).toHaveAttribute('title', /2027.*1.*9.*13/)
    await expect(page.locator('.gc-corner')).toHaveCount(1)
    await expect(page.locator('main')).toHaveAttribute('data-gc-range')
    const inside = await page.locator('main').evaluate((s) => {
      const r = s.getBoundingClientRect(),
        mask = s.querySelector('.gc-leftmask').getBoundingClientRect()
      const tick = s.querySelector('time')
      const x = r.left + parseFloat(tick.style.left) + parseFloat(tick.style.width) * 39 - s.scrollLeft
      return x >= mask.right && x < r.left + s.clientWidth
    })
    expect(inside).toBe(true)
  }
  await page.evaluate(() => {
    history.pushState(null, '', '/users/fixture/projects/1/views/9')
    render(16)
  })
  await expect(pick(page)).toHaveText('全期間')
  await expect(page.locator('main')).not.toHaveAttribute('data-gc-range')
})

test('狭い幅でも選択ボタンと日付入力が切れず、操作欄と列幅の取っ手を覆わない', async ({ page }) => {
  await setRange(page, '2026-12-28', '2027-01-08')
  const panel = page.locator('.gc-corner-panel')
  for (const [width, px] of [
    [1280, 16],
    [768, 16],
    [600, 16],
    [540, 16],
    [390, 16],
    [320, 4],
    [320, 48],
    [375, 16],
    [720, 4],
    [1200, 16],
  ]) {
    await page.setViewportSize({ width, height: 680 })
    await page.evaluate((px) => render(px, false, []), px)
    await expect(pick(page)).toBeVisible()
    await expect
      .poll(() =>
        panel.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const tb = document.querySelector('.controlsToolbar__test').getBoundingClientRect()
          const edge = document.querySelector('.gc-leftmask').getBoundingClientRect().right
          return Math.max(
            Math.abs(r.right - edge),
            el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight,
            r.right > tb.left && r.x < tb.right ? tb.bottom - r.y : 0,
            ...Array.from(el.querySelectorAll('button:not([hidden])')).map(
              (b) => b.getBoundingClientRect().right - edge + 8
            )
          )
        })
      )
      .toBeLessThanOrEqual(1)
    await pick(page).click()
    await expect(menu(page)).toBeVisible()
    await expect
      .poll(() =>
        menu(page).evaluate((el) => {
          const b = el.getBoundingClientRect()
          return Math.max(
            -b.left,
            -b.top,
            b.right - innerWidth,
            b.bottom - innerHeight,
            el.scrollWidth - el.clientWidth
          )
        })
      )
      .toBeLessThanOrEqual(0)
    await page.keyboard.press('Escape')
    await expect(menu(page)).toBeHidden()
    await page.getByLabel('マイルストーン', { exact: true }).hover()
    await page.getByRole('separator').hover()
  }
})

test('GitHub側がEscを処理する場合でも期間入力を閉じ、選択は変更しない', async ({ page }) => {
  await page.evaluate(() => {
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') e.preventDefault()
      },
      true
    )
  })
  await pick(page).focus()
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden({ timeout: 1000 })
  await expect(pick(page)).toBeFocused()
  await pick(page).click()
  await fill(page, '2026-12-24', '2027-01-01')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden({ timeout: 1000 })
  await expect(pick(page)).toHaveText('全期間')
})

test('GitHub標準のTodayボタンで期間外の今日へ移動できる', async ({ page }) => {
  await page.setViewportSize({ width: 590, height: 720 })
  await todayPosition(page)
  const iso = await page.locator('.gc-day-cell.gc-today').getAttribute('data-gc-date')
  const date = (n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10)
  await page.evaluate(() => {
    const today = document.createElement('button')
    today.textContent = 'Today'
    today.onclick = () => {
      document.querySelector('main').scrollLeft = 338
    }
    document.querySelector('.controlsToolbar__test').append(today)
  })
  await setRange(page, date(23), date(28))
  await expect(todayButton(page)).toBeVisible()
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(pick(page)).toHaveText('全期間')
  await expect.poll(() => onScreen(page)).toBe(true)
})

test('期間外の予定を矢印で開く場合にだけ指定を解除し、移動を妨げない', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 760 })
  const first = page.getByRole('link', { name: '仕様の確認' })
  await first.evaluate((bar) => {
    const button = document.createElement('button')
    button.className = 'defaultButton__test'
    button.setAttribute('aria-label', '予定までスクロール')
    button.innerHTML = '<span class="octicon-arrow-left">←</span>'
    button.style.cssText = 'position:sticky;left:240px;z-index:3'
    button.onclick = () => {
      bar.closest('main').scrollLeft = 115
    }
    const row = bar.closest('[role=row]')
    row.append(button)
  })
  await setRange(page, '2027-01-01', '2027-01-27')
  await page.getByRole('button', { name: '予定までスクロール' }).click()
  await expect(pick(page)).toHaveText('全期間')
  await expect.poll(() => page.locator('main').evaluate((s) => s.scrollLeft)).toBe(115)
})

test('指定期間は年をまたいでも幅変更とダーク表示で同じ日付を保つ', async ({ page }) => {
  await setRange(page, '2026-12-18', '2027-01-25')
  const panel = page.locator('.gc-corner-panel')
  await page.evaluate(() => (document.documentElement.dataset.colorMode = 'dark'))
  for (const width of [1200, 590, 460, 370, 320, 750, 1440]) {
    await page.setViewportSize({ width, height: 720 })
    await expect(pick(page)).toHaveAttribute('title', '期間を指定（2026/12/18 〜 2027/01/25）')
    await expect(dates(page)).toHaveText(['2026/12/18', '2027/01/25'])
    for (const d of await dates(page).all()) await expect(d).toBeVisible()
    await expect
      .poll(() =>
        panel.evaluate((p) => {
          const value = p.querySelector('.gc-range-value')
          return value.scrollWidth - value.clientWidth
        })
      )
      .toBeLessThanOrEqual(1)
  }
  const name = await pick(page).innerText()
  await scrollTo(page, 12)
  await expect(pick(page)).toHaveText(name)
  await pick(page).click()
  await expect(menu(page).getByLabel('開始日')).toHaveValue('2026/12/18')
  await expect(menu(page).getByLabel('終了日')).toHaveValue('2027/01/25')
  await page.keyboard.press('Escape')
})

test('日付のないビューで架空の期間を表示しない。予定の両端は選択を解除すると更新される', async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector('#memex-paginated-items-data').textContent = JSON.stringify({ nodes: [nodes[7]] })
    render(16, true, [])
  })
  await expect(dates(page)).toHaveText(['未設定', '未設定'])
  await expect(page.locator('.gc-range-duration')).toBeHidden()
  await pick(page).click()
  await expect(menu(page).getByLabel('開始日')).toHaveValue('')
  await expect(menu(page).getByLabel('終了日')).toHaveValue('')
  await fill(page, '2026/12/21', '2026/12/23')
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeHidden()
  await expect(dates(page)).toHaveText(['2026/12/21', '2026/12/23'])
  await page.evaluate(() => {
    // 開始日のみ、終了日のみを別々のグループに置く。
    const groupedItems = [{ nodes: [nodes[3]] }, { nodes: [nodes[4], nodes[7]] }]
    document.querySelector('#memex-paginated-items-data').textContent = JSON.stringify({ groupedItems })
    render(16, false, [])
  })
  await expect(dates(page)).toHaveText(['2026/12/21', '2026/12/23'])
  await reset(page)
  await expect(dates(page)).toHaveText(['2027/01/03', '2027/01/06'])
})

test('カレンダーで月をまたいで選び、適用後は開始日と終了日のどちらからも編集できる', async ({ page }) => {
  const box = menu(page)
  const day = (date) => box.locator('[data-iso="' + date + '"]')
  await pick(page).click()
  await day('2026-12-29').click()
  await expect(box.locator('label[data-editing]')).toContainText('終了日')
  await box.getByRole('button', { name: '次の月' }).click()
  await day('2027-01-08').click()
  await expect(box.locator('.gc-range-length')).toHaveText('11日間')
  await expect(box.getByLabel('開始日')).toHaveValue('2026/12/29')
  await expect(box.getByLabel('終了日')).toHaveValue('2027/01/08')
  await expect(box.locator('[data-between]')).toHaveCount(11)
  await expect(day('2027-01-08')).toHaveAttribute('aria-pressed', 'true')
  await expect(day('2027-01-09')).not.toHaveAttribute('data-between')
  await expect(pick(page)).toHaveText('全期間')
  await box.getByRole('button', { name: '適用' }).click()
  await expect(dates(page)).toHaveText(['2026/12/29', '2027/01/08'])
  await endpoints(page).last().click()
  await expect(box.getByLabel('終了日')).toBeFocused()
  await expect(box.locator('.gc-range-nav')).toHaveText('2027年1月')
  await day('2027-01-09').click()
  await box.getByRole('button', { name: '適用' }).click()
  await expect(dates(page)).toHaveText(['2026/12/29', '2027/01/09'])
  await endpoints(page).first().click()
  await expect(box.getByLabel('開始日')).toBeFocused()
  await day('2026-12-30').click()
  await box.getByRole('button', { name: '適用' }).click()
  await expect(dates(page)).toHaveText(['2026/12/30', '2027/01/09'])
})

test('キーボードで年をまたいで選んでも開始日と終了日が一致する', async ({ page }) => {
  const box = menu(page)
  await pick(page).click()
  const day = (date) => box.locator('[data-iso="' + date + '"]')
  await day('2026-12-31').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(day('2027-01-01')).toBeFocused()
  await expect(box.locator('.gc-range-nav')).toHaveText('2027年1月')
  await page.keyboard.press('ArrowDown')
  await expect(day('2027-01-08')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(box.locator('.gc-range-length')).toHaveText('9日間')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(box.getByRole('button', { name: '適用' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dates(page)).toHaveText(['2026/12/31', '2027/01/08'])
})

test('全角数字と8桁の直接入力を受け付け、存在しない日付はエラーにする', async ({ page }) => {
  await pick(page).click()
  const box = menu(page)
  await fill(page, '2026/11/31', '20261228')
  await page.keyboard.press('Enter')
  await expect(box.getByRole('alert')).toContainText('開始日')
  await expect(pick(page)).toHaveText('全期間')
  await fill(page, '2027/02/29', '2027/03/01')
  await page.keyboard.press('Enter')
  await expect(box.getByRole('alert')).toContainText('開始日')
  await fill(page, '２０２６／１２／９', '20261228')
  await expect(box.locator('.gc-range-length')).toHaveText('20日間')
  await page.keyboard.press('Enter')
  await expect(dates(page)).toHaveText(['2026/12/09', '2026/12/28'])
})

test('GitHubがセルだけを編集したときは日付を追従し、期間を指定している間は表示を保つ', async ({ page }) => {
  await page.evaluate(() => {
    for (const [i, cell] of [...document.querySelectorAll('[class*="RoadmapCell__"].bar')].entries()) {
      const [, a, b] = tasks[i]
      cell.dataset.dateStart = iso(a ?? b)
      cell.dataset.dateEnd = iso(b ?? a)
    }
  })
  await expect(dates(page)).toHaveText(['2026/12/18', '2027/01/18'])
  const cells = page.locator('[data-date-start]')
  await cells.first().evaluate((e) => {
    e.dataset.dateStart = '2026-12-20'
  })
  await cells.last().evaluate((e) => {
    e.dataset.dateEnd = '2027-01-20'
  })
  await expect(dates(page)).toHaveText(['2026/12/20', '2027/01/20'])
  await setRange(page, '2026-12-21', '2026-12-25')
  await cells.last().evaluate((e) => {
    e.dataset.dateEnd = '2027-01-25'
  })
  await expect(dates(page)).toHaveText(['2026/12/21', '2026/12/25'])
  await reset(page)
  await expect(dates(page)).toHaveText(['2026/12/20', '2027/01/25'])
})

test('未設定の終了日から先に選択し、月を戻って開始日を入れられる', async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector('#memex-paginated-items-data').textContent = JSON.stringify({ nodes: [] })
    render(16, true, [])
  })
  await expect(dates(page)).toHaveText(['未設定', '未設定'])
  await endpoints(page).last().click()
  const box = menu(page)
  await expect(box.getByLabel('終了日')).toBeFocused()
  // テストの日付に依存しないよう、入力欄でカレンダーを表示する月だけ決める。
  await box.getByLabel('終了日').fill('20270101')
  await box.getByLabel('終了日').fill('')
  await box.locator('[data-iso="2027-01-02"]').click()
  await expect(box.getByLabel('開始日')).toHaveValue('')
  await expect(box.getByLabel('終了日')).toHaveValue('2027/01/02')
  await box.getByRole('button', { name: '前の月' }).click()
  await box.locator('[data-iso="2026-12-25"]').click()
  await box.getByRole('button', { name: '適用' }).click()
  await expect(dates(page)).toHaveText(['2026/12/25', '2027/01/02'])
})

test('ウィンドウ幅が変わらずツールバーだけが折り返しても、左上のボタンを重ねない', async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 710 })
  const tool = page.locator('.controlsToolbar__test')
  const rectGap = () =>
    page.locator('.gc-corner-panel').evaluate((p) => {
      const rect = document.querySelector('.controlsToolbar__test').getBoundingClientRect()
      return p.getBoundingClientRect().top - rect.bottom
    })
  await expect.poll(rectGap).toBeGreaterThanOrEqual(0)
  for (const height of [95, 32, 70]) {
    await tool.evaluate((e, h) => {
      e.style.height = h + 'px'
    }, height)
    await expect.poll(rectGap).toBeGreaterThanOrEqual(0)
    await expect.poll(rectGap).toBeLessThan(3)
    await endpoints(page).first().hover()
  }
})

test('期間メニューは一覧が広いときも押したボタンの直下に開き、縦スクロールに追従する', async ({ page }) => {
  await page.setViewportSize({ width: 1480, height: 853 })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '480px')
    document.body.style.marginTop = '230px'
    document.body.style.minHeight = '1450px'
  })
  await expect(page.locator('.gc-corner-panel')).toHaveCSS('width', '480px')
  for (const btn of [pick(page), endpoints(page).first(), endpoints(page).last()]) {
    await btn.click()
    const offset = () =>
      btn.evaluate((btn) => {
        const b = btn.getBoundingClientRect(),
          box = document.querySelector('.gc-range-menu').getBoundingClientRect()
        return [Math.round(box.left - b.left), Math.round(box.top - b.bottom)]
      })
    await expect.poll(offset, { timeout: 1500 }).toEqual([0, 6])
    await page.evaluate(() => window.scrollTo(0, 75))
    await expect.poll(offset).toEqual([0, 6])
    await page.keyboard.press('Escape')
    await page.evaluate(() => window.scrollTo(0, 0))
  }
})

test('短い期間は開始日を固定し、終了日の先に目盛りや予定が出ない', async ({ page }) => {
  await page.setViewportSize({ width: 1480, height: 853 })
  await page.evaluate(() => document.documentElement.style.setProperty('--column', '480px'))
  await setRange(page, '2026-12-29', '2027-01-07')
  const s = page.locator('main')
  const view = () =>
    s.evaluate((s) => {
      const left = s.querySelector('.gc-leftmask').getBoundingClientRect().right
      const first = s.querySelector('[data-gc-date="2026-12-29"]').getBoundingClientRect()
      const last = s.querySelector('[data-gc-date="2027-01-07"]').getBoundingClientRect()
      const x = last.right + 8,
        y = last.y + last.height / 2
      const outside = document.elementFromPoint(x, y)?.closest('.gc-day-cell')
      return [Math.round(first.x - left), Math.round(last.right - left), !!outside]
    })
  await expect.poll(view, { timeout: 1500 }).toEqual([0, 160, false])
  const x = await s.evaluate((el) => el.scrollLeft)
  for (const target of [0, 9999]) {
    await scrollTo(page, target)
    await expect.poll(() => s.evaluate((el) => el.scrollLeft)).toBe(x)
    await expect.poll(view).toEqual([0, 160, false])
  }
  await page.mouse.move(605, 235)
  await page.mouse.wheel(-800, 0)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
  await expect.poll(view).toEqual([0, 160, false])
  await reset(page)
  await scrollTo(page, 50)
  await expect.poll(() => s.evaluate((el) => el.scrollLeft)).toBe(50)
})

test('開始日と終了日の間は左上とメニューの両方で波ダッシュにする', async ({ page }) => {
  await expect(page.locator('.gc-range-dates')).toContainText('～', { timeout: 900 })
  await pick(page).click()
  await expect(menu(page).locator('.gc-range-fields')).toContainText('～')
  await expect(page.locator('.gc-range-arrow-icon')).toHaveCount(0)
})

test('目盛りの末尾にある短い期間でも開始日より前を見せず、解除で領域を戻す', async ({ page }) => {
  const s = page.locator('main')
  const width = await s.evaluate((e) => e.scrollWidth)
  await setRange(page, '2027-02-26', '2027-02-28')
  const offset = () =>
    s.evaluate((s) => {
      const b = s.querySelector('[data-gc-date="2027-02-26"]').getBoundingClientRect(),
        edge = s.querySelector('.gc-leftmask').getBoundingClientRect().right
      return Math.round(b.x - edge)
    })
  await expect.poll(offset, { timeout: 1600 }).toBe(0)
  await page.setViewportSize({ width: 1290, height: 850 })
  await expect.poll(offset).toBe(0)
  await scrollTo(page, 0)
  await expect.poll(offset).toBe(0)
  await expect(page.locator('.gc-day-cell').last()).toHaveAttribute('data-gc-date', '2027-02-28')
  await reset(page)
  await expect.poll(() => s.evaluate((e) => e.scrollWidth)).toBe(width)
  await expect(s).not.toHaveAttribute('data-gc-range-fixed')

  // GitHub が終了日までの目盛りをまだ読み込んでいなくても、開始日前には戻さない。
  await setRange(page, '2027-02-26', '2027-05-31')
  await expect.poll(offset, { timeout: 1500 }).toBe(0)
  await scrollTo(page, 0)
  await expect.poll(offset).toBe(0)
  await reset(page)
  await expect.poll(() => s.evaluate((e) => e.scrollWidth)).toBe(width)
})

test('列幅変更で期間の末尾が一覧の裏に入っても日付ボタンと一覧は切り取らない', async ({ page }) => {
  await page.setViewportSize({ width: 1480, height: 853 })
  await setRange(page, '2026-12-12', '2026-12-13')
  await page.evaluate(() => document.documentElement.style.setProperty('--column', '480px'))
  await expect(page.locator('.gc-corner-panel')).toHaveCSS('width', '480px')
  const visibleAtRight = (el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.right - 10, r.top + r.height / 2))
  }
  await expect.poll(() => endpoints(page).last().evaluate(visibleAtRight), { timeout: 1500 }).toBe(true)
  await expect.poll(() => page.getByRole('rowheader').first().evaluate(visibleAtRight)).toBe(true)
  await endpoints(page).last().click()
  await expect(menu(page).getByLabel('終了日')).toHaveValue('2026/12/13')
  await menu(page).getByRole('button', { name: '全期間に戻す' }).click()
  await expect(pick(page)).toHaveText('全期間')
})

test('1日だけの幅に収まらない追加ボタンや移動ボタンを隠し、解除で戻す', async ({ page }) => {
  const plus = page.locator('.roadmap-add-date-button')
  const arrow = page.locator('.defaultButton__test')
  await plus.evaluate((el) => {
    const button = document.createElement('button')
    button.className = 'defaultButton__test'
    button.innerHTML = '<span class="octicon-arrow-left">←</span>'
    el.closest('main').querySelector('[role="row"]').append(button)
  })
  await expect(arrow).toBeVisible()
  await expect(plus).toBeVisible()
  await setRange(page, '2026-12-19', '2026-12-19')
  await expect(arrow).toBeHidden()
  await expect(plus).toBeHidden()
  await reset(page)
  await expect(arrow).toBeVisible()
  await expect(plus).toBeVisible()
})

test('選択中は縦スクロールを保ち、期間より狭くすると横移動が再び有効になる', async ({ page }) => {
  const s = page.locator('main')
  await s.evaluate((el) => {
    el.style.height = '285px'
    el.querySelector('header').style.cssText += ';position:sticky;top:0;z-index:10'
  })
  await setRange(page, '2026-12-22', '2027-01-14')
  await expect(s).toHaveAttribute('data-gc-range-fixed')
  await page.mouse.move(362, 215)
  await page.mouse.wheel(0, 65)
  await expect.poll(() => s.evaluate((e) => e.scrollTop)).toBeGreaterThan(0)
  const xy = await s.evaluate((e) => [e.scrollLeft, e.scrollTop])
  await page.setViewportSize({ width: 540, height: 680 })
  await expect(s).not.toHaveAttribute('data-gc-range-fixed')
  await page.mouse.move(360, 210)
  await page.mouse.wheel(1800, 0)
  await expect
    .poll(() =>
      s.evaluate((s) => {
        const r = s.querySelector('[data-gc-date="2027-01-14"]').getBoundingClientRect()
        return Math.round(s.getBoundingClientRect().left + s.clientWidth - r.right)
      })
    )
    .toBe(0)
  expect(await s.evaluate((e) => e.scrollLeft)).toBeGreaterThan(xy[0])
  await page.mouse.wheel(-1800, 0)
  await expect.poll(() => s.evaluate((e) => e.scrollLeft)).toBe(xy[0])
  await page.setViewportSize({ width: 1100, height: 700 })
  await expect(s).toHaveAttribute('data-gc-range-fixed')
  await expect.poll(() => s.evaluate((e) => [e.scrollLeft, e.scrollTop])).toEqual(xy)
})

test('狭い画面と低い画面では押した位置の上下に収め、メニュー操作の途中で切れない', async ({ page }) => {
  for (const [width, height, top, direction] of [
    [1024, 747, 200, 1],
    [1240, 830, 575, -1],
    [360, 640, 80, 1],
    [320, 568, 48, 0],
    [915, 412, 65, 1],
    [1120, 605, 212, 1],
    [1280, 686, 314, 1],
    [690, 375, 165, 0],
    [375, 510, 195, 0],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate((y) => (document.body.style.marginTop = y + 'px'), top)
    await pick(page).click()
    await expect(menu(page)).toBeVisible()
    await expect
      .poll(() =>
        menu(page).evaluate((el, direction) => {
          const b = el.getBoundingClientRect(),
            t = document.querySelector('.gc-range-trigger').getBoundingClientRect()
          const gap = direction > 0 ? b.top - t.bottom : t.top - b.bottom
          const edge = Math.min(b.top - 8, innerHeight - b.bottom - 8)
          return Math.max(
            direction ? Math.abs(gap - 6) : Math.abs(edge),
            el.scrollHeight - el.clientHeight,
            8 - b.left,
            8 - b.top,
            b.right - document.documentElement.clientWidth + 8,
            b.bottom - innerHeight + 8,
            el.scrollWidth - el.clientWidth
          )
        }, direction)
      )
      .toBeLessThanOrEqual(1)
    await menu(page).getByRole('button', { name: 'キャンセル' }).click()
    await expect(menu(page)).toBeHidden()
  }
})
