const { test, expect } = require('./fixture.cjs')

const toggle = (page) => page.locator('.gc-ms-toggle')
const labels = (page) => page.locator('.milestoneHeader__test:visible')
const nubs = (page) => page.locator('.markerNubBase__test[data-gc-kind="ms"]:visible')
const height = (page) => page.locator('.markersRow__test').evaluate((el) => el.offsetHeight)
const badge = (page) => page.locator('.gc-ms-more:visible')
const card = (page) => page.locator('.gc-card[data-pinned]')
const renderSame = (page, n) =>
  page.evaluate(
    (n) =>
      render(
        16,
        false,
        Array.from({ length: n }, (_, i) => ['確認項目 ' + (i + 1), 25])
      ),
    n
  )
const setScroll = (page, x) => page.locator('main').evaluate((s, x) => (s.scrollLeft = x), x)
const view = (page) =>
  page.locator('main').evaluate((s) => {
    const cell = s.querySelector('.gc-day-cell')
    const drag = s.querySelector('[role=separator]').getBoundingClientRect()
    const row = s.querySelector('.markersRow__test').getBoundingClientRect()
    return {
      x: s.scrollLeft,
      y: s.scrollTop,
      date: cell?.getBoundingClientRect().left,
      fixed: s.querySelector('.gc-leftmask').getBoundingClientRect().right,
      dragAligned: Math.abs(drag.bottom - row.bottom) <= 1,
    }
  })
const checkLayout = async (page, count, rows) => {
  await expect(labels(page)).toHaveCount(count)
  await expect.poll(() => height(page)).toBe(rows * 22)
  const geometry = await page.locator('.markersRow__test').evaluate((el) => {
    const r = (e) => e.getBoundingClientRect()
    const area = r(el),
      visible = (e) => getComputedStyle(e).visibility === 'visible'
    const names = [...el.querySelectorAll('.milestoneHeader__test')].filter(visible)
    const nubs = [...document.querySelectorAll('.markerNubBase__test[data-gc-kind=ms]')].filter(visible)
    const positions = names.map((n) => {
      const rect = r(n),
        native = nubs.find((b) => b.dataset.gcMsCluster === n.dataset.gcMsCluster)
      const dot = native || n.querySelector('.gc-ms-dot')
      const edge = r(n.querySelector('.gc-ms-more') || n.querySelector('a')).right
      return {
        x: rect.left,
        top: rect.top,
        bottom: rect.bottom,
        right: edge,
        dotX: dot ? r(dot).left + (native ? 4 : r(dot).width / 2) : null,
        dotY: dot ? r(dot).top + r(dot).height / 2 : null,
      }
    })
    return {
      rows: new Set(positions.map((p) => Math.round(p.top))).size,
      aligned: positions.every(
        (p) => p.dotX !== null && Math.abs(p.dotX - p.x) <= 1 && Math.abs(p.dotY - (p.top + p.bottom) / 2) <= 1
      ),
      inside: positions.every((p) => p.top >= area.top - 1 && p.bottom <= area.bottom + 1),
      collisions: positions.some((p, i) =>
        positions.some((q, j) => i < j && Math.abs(p.top - q.top) < 1 && q.x - p.right < 7)
      ),
      extra: nubs.some((n) => !names.some((e) => e.dataset.gcMsCluster === n.dataset.gcMsCluster)),
    }
  })
  expect(geometry).toEqual({ rows, aligned: true, inside: true, collisions: false, extra: false })
}

test('近接する2件だけを2段に分け、横位置と日付を動かさず元の1段に戻せる', async ({ page }) => {
  const button = toggle(page)
  await expect(button).toHaveAccessibleName('マイルストーンを展開', { timeout: 1600 })
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(badge(page)).toHaveText('+1')
  await setScroll(page, 90)
  const before = await view(page)
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(button).toHaveAccessibleName('マイルストーンを折りたたむ')
  await checkLayout(page, 3, 2)
  await expect(badge(page)).toHaveCount(0)
  expect(await view(page)).toEqual({ ...before, dragAligned: true })
  await nubs(page).nth(1).click()
  await expect(card(page)).toContainText('レビュー')
  await expect(card(page)).not.toContainText('試作完了')
  await page.keyboard.press('Escape')
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toBeFocused()
  await checkLayout(page, 2, 1)
  await expect(badge(page)).toHaveText('+1')
  await badge(page).click()
  await expect(card(page).locator('.gc-card-ms-name')).toHaveText(['試作完了', 'レビュー'])
})

test('同日12件は3段まで。あふれた件は3段目のカードで最後まで読める', async ({ page }) => {
  await renderSame(page, 12)
  await expect(badge(page)).toHaveText('+11')
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  await expect(nubs(page)).toHaveCount(3)
  await expect(badge(page)).toHaveText('+9')
  await expect(labels(page).locator('a')).toHaveText(['確認項目 1', '確認項目 2', '確認項目 3'])
  await badge(page).click()
  await expect(card(page).locator('.gc-card-ms-name')).toHaveText(
    Array.from({ length: 10 }, (_, i) => '確認項目 ' + (i + 3))
  )
  await card(page).locator('.gc-card-ms').last().scrollIntoViewIfNeeded()
  await expect(card(page).locator('.gc-card-ms').last()).toBeInViewport()
  await page.keyboard.press('Escape')
  await toggle(page).click()
  await checkLayout(page, 1, 1)
  await expect(badge(page)).toHaveText('+11')
})

test('同じ期限でGitHub側の◆が1つでも、各段の印から正しいカードを開ける', async ({ page }) => {
  await renderSame(page, 3)
  await page.evaluate(() => {
    const dots = [...document.querySelectorAll('.markerNubBase__test')]
    dots[0].setAttribute('aria-label', '確認項目 1: Dec 26, 確認項目 2: Dec 26, 確認項目 3: Dec 26')
    dots.slice(1).forEach((el) => el.remove())
  })
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  await expect(page.locator('.gc-ms-dot')).toHaveCount(2)
  await page.locator('.gc-ms-dot').last().click()
  await expect(card(page)).toContainText('確認項目 3')
  await expect(card(page)).not.toContainText('確認項目 2')
  await page.keyboard.press('Escape')
  await toggle(page).click()
  await expect(page.locator('.gc-ms-dot')).toHaveCount(0)
  await expect(badge(page)).toHaveText('+2')
})

test('2段目と3段目を再利用し、十分離れた期限、期間外、マーカーなしでは余分な段を空けない', async ({ page }) => {
  await page.evaluate(() =>
    render(16, false, [
      ['第1候補', 22],
      ['第2候補', 22],
      ['第3候補', 23],
      ['第4候補', 23],
      ['第5候補', 30],
      ['第6候補', 31],
      ['完了', 43],
    ])
  )
  await toggle(page).click()
  await checkLayout(page, 6, 3)
  await expect(badge(page)).toHaveText('+1')
  await page.locator('.gc-range-trigger').click()
  await page.locator('.gc-range-menu input').first().fill('2026/12/31')
  await page.locator('.gc-range-menu input').last().fill('2027/01/25')
  await page.locator('.gc-range-apply').click()
  await checkLayout(page, 3, 2)
  await expect(labels(page).locator('a')).toHaveText(['第5候補', '第6候補', '完了'])
  await expect(badge(page)).toHaveCount(0)
  await page.locator('.gc-range-trigger').click()
  await page.locator('.gc-range-menu input').first().fill('2027/01/01')
  await page.locator('.gc-range-apply').click()
  await expect(toggle(page)).toHaveCount(0)
  await checkLayout(page, 2, 1)
  await page.locator('.gc-range-trigger').click()
  await page.locator('.gc-range-clear').click()
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')
  // 全期間に戻す操作だけでは、スクロール位置はリセットされない。
  await setScroll(page, 0)
  await checkLayout(page, 6, 3)
  await page.evaluate(() => render(16, false, []))
  await expect(page.locator('.gc-ms-toggle,.gc-ms-more,.gc-ms-dot,[data-gc-ms-cluster]')).toHaveCount(0)
})

test('表示期間の開始日より前のマイルストーンに期間内の名前やカードを吸収させない', async ({ page }) => {
  await page.locator('.gc-range-trigger').click()
  await page.locator('.gc-range-menu input').first().fill('2026/12/27')
  await page.locator('.gc-range-menu input').last().fill('2027/01/17')
  await page.locator('.gc-range-apply').click()
  await expect(toggle(page)).toHaveCount(0)
  await expect(labels(page).locator('a')).toHaveText(['レビュー', 'リリース'])
  await expect(nubs(page)).toHaveCount(2)
  await nubs(page).first().click()
  await expect(card(page)).toContainText('レビュー')
  await expect(card(page)).not.toContainText('試作完了')
})

test('ズームで重なりが変わっても開閉状態はビュー内で保ち、別ビューには持ち越さない', async ({ page }) => {
  const draw = (px) =>
    page.evaluate(
      (px) =>
        render(px, false, [
          ['最初の予定', 25],
          ['次の予定', 27],
        ]),
      px
    )
  await draw(16)
  await toggle(page).click()
  await checkLayout(page, 2, 2)
  await draw(48)
  await expect(toggle(page)).toHaveCount(0)
  await checkLayout(page, 2, 1)
  await draw(4)
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')
  await checkLayout(page, 2, 2)
  await page.locator('.gc-language select').selectOption('en')
  await expect(toggle(page)).toHaveAccessibleName('Collapse milestones')
  await checkLayout(page, 2, 2)
  await page.evaluate(() => {
    history.pushState(null, '', '/users/fixture/projects/1/views/4')
    render(16)
  })
  await expect(toggle(page)).toHaveAccessibleName('Expand milestones')
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false')
  await checkLayout(page, 2, 1)
})

test('同じボタン位置で続けて開閉し、狭い画面やダーク表示でも日付とドラッグ領域を保つ', async ({ page }) => {
  await renderSame(page, 8)
  await page.evaluate(() => {
    document.documentElement.dataset.colorMode = 'dark'
  })
  for (const [width, col] of [
    [1088, 304],
    [790, 238],
    [560, 160],
    [390, 154],
    [320, 110],
  ]) {
    await page.setViewportSize({ width, height: 690 })
    await page.evaluate((col) => document.documentElement.style.setProperty('--column', col + 'px'), col)
    await expect(page.locator('.gc-corner-panel')).toHaveCSS('width', col + 'px')
    await expect.poll(() => height(page)).toBe(22)
    const button = toggle(page)
    const first = await button.boundingBox()
    const left = first.x + first.width / 2,
      top = first.y + first.height / 2
    await page.mouse.click(left, top)
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => height(page)).toBe(66)
    const next = await button.boundingBox()
    expect(Math.abs(next.y - first.y)).toBeLessThanOrEqual(1)
    const issues = await page.locator('.gc-corner-panel').evaluate((panel) => {
      const r = (e) => e.getBoundingClientRect()
      const toggle = panel.querySelector('.gc-ms-toggle')
      const button = r(toggle),
        rect = r(panel),
        drag = r(document.querySelector('[role=separator]'))
      const dates = r(panel.querySelector('.gc-range-dates'))
      return [
        toggle.scrollWidth - toggle.clientWidth,
        button.right - drag.left,
        rect.left - button.left,
        button.bottom - rect.bottom,
        dates.bottom - button.top,
        panel.scrollHeight - panel.clientHeight,
      ]
    })
    expect(Math.max(...issues), width + 'px').toBeLessThanOrEqual(1)
    await page.mouse.click(left, top)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect.poll(() => height(page)).toBe(22)
  }
})

test('長い名前のすぐ後に◆を重ねず、同日でも異なるリンクとフォーカス先が対応する', async ({ page }) => {
  const name = '長いマイルストーン名'.repeat(8)
  await page.evaluate((name) => {
    render(16, false, [
      [name, 25],
      [name, 25],
      ['中間確認', 27],
      ['後続作業', 28],
      ['最終確認', 31],
    ])
    document.querySelectorAll('.milestoneHeader__test a').forEach((a, i) => {
      a.href = '/fixture/repo' + i + '/milestone/1'
    })
  }, name)
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  for (const [index, link] of (await labels(page).locator('a').all()).slice(0, 2).entries()) {
    await link.focus()
    await page.keyboard.press('Enter')
    await expect(card(page)).toContainText(name)
    await expect(card(page).locator('a.gc-card-ms-name')).toHaveAttribute(
      'href',
      'https://github.com/fixture/repo' + index + '/milestone/1'
    )
    await page.keyboard.press('Escape')
    await expect(link).toBeFocused()
  }
})

test('1日だけを表示したときにも、GitHubの同日共通の印から分けた各段を操作できる', async ({ page }) => {
  await renderSame(page, 4)
  await page.evaluate(() =>
    document.querySelectorAll('.markerNubBase__test:not(:first-of-type)').forEach((n) => n.remove())
  )
  await toggle(page).click()
  await page.locator('.gc-range-trigger').click()
  for (const field of await page.locator('.gc-range-menu input').all()) await field.fill('2026-12-26')
  await page.locator('.gc-range-apply').click()
  await expect(page.locator('.gc-ms-dot:visible')).toHaveCount(2, { timeout: 1200 })
  await page.locator('.gc-ms-dot').last().click()
  await expect(card(page).locator('.gc-card-ms-name')).toHaveText(['確認項目 3', '確認項目 4'])
  await page.keyboard.press('Escape')

  const links = page.locator('.milestoneHeader__test a')
  await links.first().focus()
  await expect(links.first()).toBeFocused({ timeout: 1200 })
  for (const index of [1, 2]) {
    await page.keyboard.press('Tab')
    await expect(links.nth(index)).toBeFocused()
    const focus = await links.nth(index).evaluate((a) => {
      const box = getComputedStyle(a.parentElement, '::after')
      return [box.visibility, box.boxShadow !== 'none', parseFloat(box.width) <= 16]
    })
    expect(focus).toEqual(['visible', true, true])
  }
  await page.keyboard.press('Enter')
  await expect(card(page).locator('.gc-card-ms-name')).toHaveText(['確認項目 3', '確認項目 4'])
  await page.keyboard.press('Escape')
  await expect(links.nth(2)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(links.nth(3)).not.toBeFocused()
})

test('縦スクロール中にマイルストーンを開閉しても、日付と固定列がずれず、最終行に移動できる', async ({ page }) => {
  await renderSame(page, 6)
  await page.addStyleTag({
    content: 'header.roadmapHeader__test{position:sticky;top:0;z-index:8} main {height:290px}',
  })
  await page.locator('main').evaluate((s) => {
    s.scrollLeft = 140
    s.scrollTop = 80
  })
  const before = await view(page)
  const button = toggle(page)
  await button.click()
  await checkLayout(page, 3, 3)
  await expect.poll(() => view(page)).toEqual({ ...before, dragAligned: true })
  await page.locator('main').evaluate((s) => (s.scrollTop = s.scrollHeight))
  await expect(page.locator('.add')).toBeInViewport()
  await button.click()
  await checkLayout(page, 1, 1)
  await expect(page.locator('.add')).toBeInViewport()
})

test('マーカーの種類を戻したとき、印の上下位置、Tab、開閉ボタンも戻る', async ({ page }) => {
  await renderSame(page, 3)
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  await page.evaluate(() => {
    document.querySelector('.markersRow__test').replaceChildren()
    document.querySelectorAll('.markerNubBase__test').forEach((b, i) => {
      b.setAttribute('aria-label', 'Iteration ' + i + ': Dec 26')
      b.style.left = 440 + i * 80 + 'px'
    })
  })
  await expect(toggle(page)).toHaveCount(0)
  await expect.poll(() => height(page)).toBe(22)
  for (const b of await page.locator('.markerNubBase__test').all()) {
    await expect(b).toHaveAttribute('data-gc-kind', 'other')
    await expect(b).toHaveJSProperty('tabIndex', 0)
    expect(await b.evaluate((n) => n.style.getPropertyValue('--gc-ms-offset'))).toBe('')
  }
})

test('年表示で一覧の6px右に来る各段の◆と、境界の取っ手を別々に操作できる', async ({ page }) => {
  await page.setViewportSize({ width: 1340, height: 770 })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '320px')
    render(4, false, [
      ['一つ目', 25],
      ['二つ目', 25],
      ['三つ目', 25],
    ])
  })
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  const drag = page.getByRole('separator')
  await drag.hover()
  await expect(drag).toHaveCSS('cursor', 'col-resize')
  for (const [i, title] of ['一つ目', '二つ目', '三つ目'].entries()) {
    const r = await nubs(page).nth(i).boundingBox()
    const border = (await view(page)).fixed
    expect(r.x + 4 - border).toBeCloseTo(6)
    await page.mouse.click(r.x + 4, r.y + r.height / 2)
    await expect(card(page)).toContainText(title)
    await page.keyboard.press('Escape')
  }
})

test('名前がリンク内の要素に入っていても、期限の補足と件数を名前に含めず、◆を二重にしない', async ({ page }) => {
  await page.evaluate(() => {
    render(16, false, [
      ['最初', 25],
      ['同日', 25],
      ['その翌日', 26],
    ])
    for (const a of document.querySelectorAll('.milestoneHeader__test a')) {
      const name = document.createElement('span')
      name.textContent = a.textContent
      const date = document.createElement('span')
      date.hidden = true
      date.textContent = ' (Due on Dec 26)'
      a.replaceChildren(name, date)
    }
  })
  await expect(badge(page)).toHaveText('+2')
  await expect(nubs(page)).toHaveCount(1)
  await expect(page.locator('.gc-ms-dot')).toHaveCount(0)
  await badge(page).click()
  await expect(card(page).locator('.gc-card-ms-name')).toHaveText(['最初', '同日', 'その翌日'])
  await page.keyboard.press('Escape')
  await toggle(page).click()
  await checkLayout(page, 3, 3)
  await expect(nubs(page)).toHaveCount(3)
})
