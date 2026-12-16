const { test, expect, addGroup } = require('./fixture.cjs')

test('追加中の行が固定見出しに隠れたら通知も隠す', async ({ page }) => {
  await page.addStyleTag({ content: 'main{height:310px}.roadmapHeader__test{position:sticky;top:0;z-index:8}' })
  await page.evaluate(() => {
    const row = document.querySelector('.roadmap-add-date-button').closest('[role=row]')
    row.parentElement.insertBefore(row, row.parentElement.querySelector('.roadmap-row').nextElementSibling)
  })
  await page.locator('.roadmap-add-date-button').click()
  const tpl = page.locator('.gc-adding')
  await expect(tpl).toBeVisible()
  await page.locator('main').evaluate((sc) => (sc.scrollTop = 83))
  await page.waitForTimeout(330)
  const state = await page.evaluate(() => {
    const row = document.querySelector('.roadmap-add-date-button').closest('[role=row]').getBoundingClientRect()
    const h = document.querySelector('header').getBoundingClientRect()
    return {
      row: row.bottom,
      header: h.bottom,
      msg: document.querySelector('.gc-adding')?.getBoundingClientRect().y,
    }
  })
  expect(state.row).toBeLessThan(state.header)
  await expect(tpl).toBeHidden({ timeout: 1000 })
})
test('ウィンドウ幅580pxで縮小クラスがない135pxのタイトル欄にも余白を残す', async ({ page }) => {
  await page.setViewportSize({ width: 580, height: 740 })
  await page.evaluate(() => {
    for (const row of document.querySelectorAll('.roadmap-row')) {
      row.style.marginLeft = '-135px'
      const t = row.querySelector('[role=rowheader]')
      if (!t) continue
      const n = document.createElement('span')
      n.className = 'roadmap-table-cell'
      n.style.cssText = 'position:sticky;left:0;flex:none;width:60px'
      t.style.cssText = 'position:sticky;left:60px;min-width:75px;width:75px;max-width:75px;'
      row.prepend(n)
    }
  })
  await expect
    .poll(() => page.locator('.gc-leftmask').evaluate((e) => e.offsetWidth), { timeout: 1400 })
    .toBeGreaterThanOrEqual(200)
})
test('全グループを畳んでから縮めた場合も日付欄と取っ手を保つ', async ({ page }) => {
  await page.setViewportSize({ width: 1380, height: 820 })
  await addGroup(page, 'Milestone')
  // 狭い状態でグループ見出しだけが広がる GitHub のスタイルを再現する。
  await page.addStyleTag({
    content:
      'body {margin:0} @media(max-width:600px){.roadmapGroupHeader__test{width:calc(100vw - 8px)!important}}',
  })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '480px')
    document.querySelector('.roadmapGroupHeader__test').style.width = '480px'
  })
  await expect(page.locator('.gc-leftmask')).toHaveCSS('width', '480px')
  await page.evaluate(() => document.querySelectorAll('.roadmap-row').forEach((e) => e.remove()))
  await expect
    .poll(() => page.locator('main').evaluate((e) => e.querySelectorAll('[role=rowheader]').length))
    .toBe(0)
  await page.setViewportSize({ width: 390, height: 820 })
  await page.evaluate(() => {
    const group = document.querySelector('.roadmapGroupHeader__test')
    group.style.width = '135px'
    group.style.minWidth = '135px'
    document.querySelector('.tableHeaderDrag__test').style.left = '126px'
  })
  await expect
    .poll(
      () => page.locator('main').evaluate((e) => e.clientWidth - e.querySelector('.gc-leftmask').offsetWidth),
      { timeout: 1400 }
    )
    .toBeGreaterThanOrEqual(145)
  const x = await page.locator('.gc-leftmask').boundingBox()
  expect(Math.abs((await page.getByRole('separator').boundingBox()).x + 9 - x.x - x.width)).toBeLessThanOrEqual(1)
})

test('単日表示を曜日付きの日本語で出す', async ({ page }) => {
  await addGroup(page, 'Milestone')
  await page.locator('span.roadmap-pill').evaluate((bar) => {
    const cell = document.createElement('div')
    cell.className = 'RoadmapCell__test'
    bar.replaceWith(cell)
    cell.append(bar)
    const label = document.createElement('div')
    label.className = 'pillContent__test'
    label.style.cssText = 'position:absolute;left:352px;top:8px'
    label.innerHTML = '<span>Wed, Dec 16</span>'
    cell.append(label)
  })
  await expect(page.locator('.pillContent__test')).toHaveText('12/16(水)', { timeout: 1500 })
})

test('列幅の取っ手にマウスを置いたときも境界線は1本のまま', async ({ page }) => {
  const title = page.getByRole('rowheader').first()
  await page.addStyleTag({
    content: `
    .roadmap-drag-sash { position:absolute; top:0; right:-8px; width:16px; height:100%; z-index:3; cursor:col-resize }
    .roadmap-drag-sash::after { content:''; position:absolute; right:8px; top:-1px; height:calc(100% + 2px); border-right:1px solid }
  `,
  })
  await title.evaluate((el) => {
    const drag = document.createElement('span')
    drag.className = 'roadmap-drag-sash tableDrag__test'
    el.appendChild(drag)
  })
  const drag = title.locator('.roadmap-drag-sash')
  const before = await title.boundingBox()
  await drag.hover()
  await expect(drag).toHaveCSS('cursor', 'col-resize')
  await expect(title).toHaveCSS('border-right-color', 'rgb(9, 105, 218)')
  await expect(title).toHaveCSS('background-clip', 'padding-box')
  const separateLine = await drag.evaluate((e) => {
    const style = getComputedStyle(e, '::after')
    return style.content !== 'none' && style.display !== 'none' && style.borderRightWidth !== '0px'
  })
  expect(separateLine).toBe(false)
  await page.mouse.move(1, 1)
  await expect(title).toHaveCSS('border-right-color', 'rgb(209, 217, 224)')
  expect(await title.boundingBox()).toEqual(before)
})

test('固定列に入ったバーに移動手段がある', async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 760 })
  // GitHub 側の列は135px。この列幅では見えているので、標準の移動矢印は生成されない。
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '135px')
    for (const row of document.querySelectorAll('.roadmap-row')) {
      row.classList.add('narrow-roadmap-table')
      row.style.marginLeft = '-135px'
      row.style.position = 'static'
      const title = row.querySelector('[role=rowheader]')
      if (!title) continue
      const number = document.createElement('div')
      number.style.cssText = 'position:sticky;left:0;flex:none;width:60px'
      number.className = 'roadmap-table-cell'
      title.style.cssText = 'left:60px;min-width:75px;max-width:75px'
      row.prepend(number)
    }
  })
  const bar = page.locator('a.roadmap-pill').first()
  await expect(page.locator('.gc-leftmask')).toHaveCSS('width', '244px')
  await page.locator('main').evaluate((e) => {
    const r = e.querySelector('a.roadmap-pill').getBoundingClientRect()
    e.scrollLeft += r.right - e.getBoundingClientRect().left - 190
  })
  // 後から広がった固定列の内側で、バー右端が135pxより右、244pxより左にある。
  await expect
    .poll(
      async () =>
        bar.evaluate((el) => {
          const sc = el.closest('main'),
            row = el.closest('[role=row]')
          const x = el.getBoundingClientRect().right,
            left = sc.querySelector('.gc-leftmask').getBoundingClientRect().right
          const edge = sc.getBoundingClientRect().left + 135
          const control = Array.from(row.querySelectorAll('button,[role=button]')).some((b) => {
            const r = b.getBoundingClientRect()
            return r.left >= left && r.width > 0 && getComputedStyle(b).visibility === 'visible'
          })
          return { barBehindList: x <= left && x > edge, control }
        }),
      { timeout: 1400 }
    )
    .toEqual({ barBehindList: true, control: true })
  const back = page.locator('[role=row]').filter({ has: bar }).locator('button.gc-return')
  await back.click()
  await expect(back).toHaveCount(0)
  await expect
    .poll(() =>
      bar.evaluate((el) => {
        const mask = el.closest('main').querySelector('.gc-leftmask')
        return el.getBoundingClientRect().right - mask.getBoundingClientRect().right
      })
    )
    .toBeGreaterThan(0)
})

// GitHubの画面で計測した幅と、公開用の架空データだけで再現する。
test('左に隠れたマイルストーンの位置にマウスを置いてもカードを出さない', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 })
  await page.addStyleTag({ content: '.markerNubBase__test{width:26px}' })
  await page.evaluate(() => render(16, false, [['リリース', 41]]))
  const marker = page.locator('.milestoneHeader__test')
  await expect(marker).toHaveAttribute('data-gc-ms-cluster', '0')
  const sc = page.locator('main')
  const point = await sc.evaluate((el) => {
    const left = el.querySelector('.gc-leftmask').getBoundingClientRect().right
    const before = el.querySelector('.markerNubBase__test').getBoundingClientRect()
    el.scrollLeft += Math.round(before.x + 4 - left + 7)
    return [left + 10, before.y + before.height / 2]
  })
  await expect(marker).toBeHidden()
  await page.mouse.move(...point)
  await page.waitForTimeout(580)
  await expect(page.locator('.gc-card')).toBeHidden({ timeout: 500 })
})

test('長いバーから直下の1日だけのバーの中央へ移るとカードが切り替わる', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '480px')
    tasks[0][1] = 26
    tasks[0][2] = 40
    tasks[1][1] = tasks[1][2] = 34
    render()
  })
  const bars = page.locator('a.roadmap-pill'),
    card = page.locator('.gc-card-title')
  await expect(page.locator('.gc-leftmask')).toHaveCSS('width', '480px')
  const box = await bars.nth(1).boundingBox()
  await bars.nth(0).hover({ position: { x: 104, y: 7 } })
  await expect(card).toHaveText('仕様の確認')
  // hover() の自動スクロールで対象が移動しないよう、移動先は実座標で指定する。
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(card).toHaveText('ヘッダーの表示', { timeout: 950 })
})

test('グループの画面外移動ボタンが30pxの行内に収まる', async ({ page }) => {
  await page.evaluate(() => {
    const el = document.createElement('div')
    el.className = 'RowGroup__test'
    el.innerHTML =
      '<div role="row" style="display:flex;align-items:center;height:30px">' +
      '<div class="styledGroupHeaderWrapper__test roadmapGroupHeader__test" style="position:sticky;width:224px;left:0">確認</div>' +
      '<div class="RoadmapCell__test"><button class="defaultButton__test" aria-label="予定へ" style="height:32px;width:22px;padding:0;margin-left:8px">←</button></div></div>'
    document.querySelector('.roadmapItem__test').prepend(el)
  })
  const button = page.getByRole('button', { name: '予定へ' })
  await expect(button).toBeVisible()
  const overflow = await button.evaluate((el) => {
    const b = el.getBoundingClientRect(),
      r = el.closest('[role=row]').getBoundingClientRect()
    return { top: r.top - b.top, bottom: b.bottom - r.bottom }
  })
  expect(Math.max(overflow.top, overflow.bottom)).toBeLessThanOrEqual(0)
})

async function duplicateUndated(page) {
  await page.evaluate(() => {
    const source = document.querySelector('.roadmap-add-date-button').closest('[role=row]')
    source.dataset.itemId = '91'
    const second = source.cloneNode(true)
    second.dataset.itemId = '92'
    source.after(second)
    for (const [n, row] of [
      [91, source],
      [92, second],
    ]) {
      const title = row.querySelector('[role=rowheader]')
      title.setAttribute('aria-label', '同名の課題, status: Todo')
      const link = document.createElement('a')
      link.textContent = '同名の課題 #' + n
      link.href = '/fixture/example/issues/' + n
      title.replaceChildren(link)
    }
  })
  await expect(page.locator('.roadmap-add-date-button')).toHaveCount(2)
}

test('同じタイトルの2行に続けて日付を追加しても両方に通知が出る', async ({ page }) => {
  await duplicateUndated(page)
  for (const btn of await page.locator('.roadmap-add-date-button').all()) await btn.click()
  await expect(page.locator('.gc-adding:visible')).toHaveCount(2, { timeout: 800 })
})

test('日付を追加中のIssueを絞り込みで隠しても同名の別の行に通知が移らない', async ({ page }) => {
  await duplicateUndated(page)
  await page.locator('[data-item-id="91"] .roadmap-add-date-button').click()
  await expect(page.locator('.gc-adding')).toBeVisible()
  await page.locator('[data-item-id="91"]').evaluate((row) => row.remove())
  await expect(page.locator('.gc-adding:visible')).toHaveCount(0, { timeout: 800 })
})

test('日付なしの表示からバーが現れると＋と追加中の通知が消える', async ({ page }) => {
  const btn = page.locator('.roadmap-add-date-button')
  await btn.click()
  await expect(page.locator('.gc-adding')).toBeVisible()
  await page.evaluate(() => {
    tasks[7][1] = tasks[7][2] = 27
    render()
  })
  await expect(btn).toHaveCount(0)
  await expect(page.locator('.gc-adding')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-gc-adding', /.*/)
})

test('通常・近接・同日12件・マーカーなしを繰り返しても印やカードが残らない', async ({ page }) => {
  for (const n of [3, 12, 0, 1, 12, 0, 3, 0, 1]) {
    await page.evaluate(
      (n) =>
        render(
          16,
          false,
          Array.from({ length: n }, (_, i) => ['予定' + (i + 1), n === 3 ? 25 + i : 25])
        ),
      n
    )
    await expect(page.locator('.markerNubBase__test:visible')).toHaveCount(n ? 1 : 0)
    await expect(page.locator('.milestoneHeader__test:visible')).toHaveCount(n ? 1 : 0)
    await expect(page.locator('.gc-ms-more')).toHaveCount(n > 1 ? 1 : 0)
    if (n > 1) {
      await expect(page.locator('.gc-ms-more')).toHaveText('+' + (n - 1))
      await page.locator('.milestoneHeader__test:visible a').click()
      await expect(page.locator('.gc-card[data-pinned]')).toBeVisible()
    }
    if (!n) await expect(page.locator('.gc-card')).toBeHidden({ timeout: 1800 })
  }
})

test('開始日・終了日・マイルストーンを切り替えた後、通常のマーカーに前の印やTab制御が残らない', async ({
  page,
}) => {
  const nub = page.locator('.markerNubBase__test').first()
  const more = page.locator('.gc-ms-more')
  await expect(more).toHaveText('+1')
  for (const type of ['Start date', 'Target date', 'Milestone', 'Target date', 'Start date']) {
    await page.evaluate((type) => {
      const host = document.querySelector('.markersRow__test')
      const nubs = document.querySelectorAll('.markerNubBase__test')
      const name = type === 'Milestone' ? 'リリース' : type
      const header = document.createElement('div')
      header.style.cssText = 'position:absolute;left:' + (parseFloat(nubs[0].style.left) + 4) + 'px'
      header.className = type === 'Milestone' ? 'milestoneHeader__test' : 'defaultIterationHeader__test'
      const label = document.createElement(type === 'Milestone' ? 'a' : 'button')
      label.textContent = name
      header.append(label)
      host.replaceChildren(header)
      Array.from(nubs)
        .slice(1)
        .forEach((n) => n.remove())
      nubs[0].setAttribute('aria-label', name + ': Sat, Dec 26')
    }, type)
    const isMilestone = type === 'Milestone'
    await expect(nub).toHaveAttribute('data-gc-kind', isMilestone ? 'ms' : 'other')
    await expect(nub).toHaveJSProperty('tabIndex', isMilestone ? -1 : 0)
    await expect(more).toHaveCount(0)
    if (!isMilestone) await expect(nub).not.toHaveAttribute('data-gc-ms-cluster', /.*/)
    else await expect(nub).toHaveAttribute('data-gc-ms-cluster', '0')
  }
  await page.evaluate(() => render(16, false, []))
  await expect(page.locator('.markerNubBase__test,.gc-ms-more,.markersRow__test')).toHaveCount(0)
})

test('曜日とマーカーの間を区切る横線が重ならない', async ({ page }) => {
  const pixels = await page.evaluate(() => {
    const dow = document.querySelector('.gc-tier-dow')
    const markers = document.querySelector('.markersRow__test')
    const overlap = Math.abs(markers.getBoundingClientRect().top - dow.getBoundingClientRect().bottom)
    const visible = (node, key) => {
      const css = getComputedStyle(node)
      if (css[key + 'Color'] === 'rgba(0, 0, 0, 0)') return 0
      return parseFloat(css[key + 'Width']) || 0
    }
    return overlap < 1 ? visible(dow, 'borderBottom') + visible(markers, 'borderTop') : 0
  })
  expect(pixels).toBeLessThanOrEqual(1)
})

test('1日バーの本体が隠れているとき、透明な端だけを見て左矢印を消さない', async ({ page }) => {
  // 実画面では幅780pxからスクロールバーの15pxを除いた765pxが表示領域。
  await page.setViewportSize({ width: 765, height: 740 })
  await page.addStyleTag({
    content:
      'body{margin:0}.roadmap-row{position:static}.bar{height:30px}.pillBackground__test{clip-path:inset(0 1px 0 0)}',
  })
  await page.evaluate(() => {
    tasks[0][1] = tasks[0][2] = 33
    render()
    document.documentElement.style.setProperty('--column', '480px')
    for (const row of document.querySelectorAll('.roadmap-row')) row.style.marginLeft = '-480px'
    const host = document.querySelector('.bar')
    const ctl = document.createElement('div')
    ctl.innerHTML =
      '<button class="defaultButton__test" style="height:26px"><svg class="octicon-arrow-left"></svg>←</button>'
    host.append(ctl)
  })
  const sc = page.locator('main')
  await expect(sc).toHaveAttribute('data-gc-fit', 'normal')
  const arrow = page.locator('.defaultButton__test')
  const first = page.locator('a.roadmap-pill').first()
  await sc.evaluate((s) => {
    const edge = s.querySelector('.gc-leftmask').getBoundingClientRect().right
    const b = s.querySelector('a.roadmap-pill').getBoundingClientRect()
    s.scrollLeft += b.right - edge - 1
  })
  await page.waitForTimeout(220)
  const d = await first.evaluate(
    (el) => el.getBoundingClientRect().right - document.querySelector('.gc-leftmask').getBoundingClientRect().right
  )
  expect(d).toBe(1)
  await expect(arrow).toBeVisible({ timeout: 800 })
})

test('追加待ちの表示中に＋ボタンの上下の枠やクリック領域を残さない', async ({ page }) => {
  const plus = page.locator('.roadmap-add-date-button')
  await plus.evaluate((el) => {
    el.dataset.triggers = '0'
    el.addEventListener('click', () => (el.dataset.triggers = String(Number(el.dataset.triggers) + 1)))
  })
  const b = await plus.boundingBox()
  await plus.click()
  const msg = page.locator('.gc-adding')
  await expect(msg).toBeVisible()
  const status = await msg.boundingBox()
  const visible = await plus.isVisible()
  const below = b.y + b.height - status.y - status.height
  const above = status.y - b.y
  // ローカルページ内のイベントだけを数える。サーバーへ保存する処理はない。
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  const clicks = await plus.getAttribute('data-triggers')
  expect({ outline: visible && Math.max(above, below) > 0, clicks }).toEqual({ outline: false, clicks: '1' })
})
