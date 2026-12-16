const { test, expect, url, addGroup } = require('./fixture.cjs')

test('年をまたぐ日付・曜日・目盛り位置とバーの高さ', async ({ page }, info) => {
  await expect(page.locator('.gc-month-label')).toHaveText(['12月', '1月', '2月'])
  await expect(page.locator('.gc-year-cell')).toHaveText(['2026年', '2027年'])
  await expect(page.locator('.gc-day-cell')).toHaveCount(90)
  const firstMonth = await page.locator('.gc-month-label').first().boundingBox()
  const mask = await page.locator('.gc-leftmask').boundingBox()
  expect(firstMonth.x).toBeGreaterThanOrEqual(mask.x + mask.width)
  expect(await page.locator('#memex-views').evaluate(el => JSON.parse(el.textContent)[0].layoutSettings.roadmap.zoomLevel)).toBe('quarter')
  await expect(page.locator('.gc-dow-cell').nth(31)).toHaveText('金')
  expect(await page.evaluate(() => {
    const left = document.querySelector('main').getBoundingClientRect().left + document.querySelector('main').clientLeft
    return Array.from(document.querySelectorAll('time'), t => {
      const cell = document.querySelector('[data-gc-date="' + t.dateTime + '"]')
      return cell.getBoundingClientRect().left - left - parseFloat(t.style.left)
    })
  })).toEqual(Array(8).fill(0))
  await expect(page.locator('.roadmap-row').first()).toHaveCSS('height', '30px')
  await expect(page.locator('.pillBackground__test').first()).toHaveCSS('height', '14px')
  if (info.project.name === 'userscript') {
    await expect(page.locator('.gc-day-cell.gc-today')).toHaveAttribute('data-gc-date', '2026-12-28')
    const badge = await page.locator('.gc-badge').boundingBox()
    const line = await page.locator('[data-gc-today-line]').boundingBox()
    expect(Math.abs(badge.x + badge.width/2 - line.x - line.width/2)).toBeLessThanOrEqual(1)
  }
  await page.locator('.roadmapViewContainer__test').screenshot({ path: info.outputPath('roadmap.png') })
})

test('横スクロール・列幅変更・空のビュー・ズーム切り替え', async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--column', '280px')
    document.querySelector('main').scrollLeft = 180
  })
  const mask = page.locator('.gc-leftmask')
  await expect(mask).toHaveCSS('width', '280px')
  const title = await page.locator('.titleCell__test').first().boundingBox()
  const cover = await page.locator('.gc-tier-day .gc-caulk').boundingBox()
  expect(Math.abs(cover.x + cover.width - title.x - title.width)).toBeLessThanOrEqual(1)
  await page.evaluate(() => render(4))
  await expect(page.locator('.gc-tier-day, .gc-tier-dow')).toHaveCount(0)
  await expect(page.locator('.gc-tier-year')).toHaveCount(1)
  await page.evaluate(() => render(32, true))
  await expect(page.locator('.gc-day-cell').first()).toHaveCSS('width', '32px')
  await expect(mask).toHaveCSS('width', '280px')
  await expect(page.locator('.gc-tier-year')).toHaveCount(1)
  await page.evaluate(() => document.querySelector('main').replaceChildren('Table'))
  await expect(page.locator('#gh-gantt-style')).toHaveCount(0)
})

test('ダーク表示・期間と未設定日のカード・狭い画面', async ({ page }, info) => {
  await page.setViewportSize({ width: 860, height: 600 })
  await page.evaluate(() => { document.documentElement.dataset.colorMode = 'dark' })
  const card = page.locator('.gc-card')
  const edge = await page.locator('.titleCell__test').first().boundingBox()
  for (const [title, text] of [['年をまたぐ期間','9日'], ['開始日のみ','終了日 未設定'], ['終了日のみ','開始日 未設定'], ['日付なし','未設定']]) {
    const target = title === '日付なし' ? page.getByRole('rowheader', { name: title }) : page.locator('a[aria-label="' + title + '"]')
    await target.hover()
    await expect(card.locator('.gc-card-title')).toHaveText(title)
    await expect(card).toBeVisible()
    await expect(card).toContainText(text)
    const box = await card.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(edge.x + edge.width)
    expect(box.x + box.width).toBeLessThanOrEqual(860)
    if (title === '年をまたぐ期間') await page.screenshot({ path: info.outputPath('dark-card.png') })
    // カードは操作できる。次の行を覆っている場合もあるので、閉じてから別のケースを試す。
    await page.keyboard.press('Escape')
    await expect(card).toBeHidden()
  }
})

test('近接するマイルストーンの集約と固定、Esc で閉じる', async ({ page }) => {
  await expect(page.locator('.gc-ms-more')).toHaveText('+1')
  await page.getByRole('link', { name: '試作完了' }).click()
  const card = page.locator('.gc-card[data-pinned]')
  await expect(card).toContainText('マイルストーン 2 件')
  await expect(card).toContainText('レビュー')
  await page.keyboard.press('Escape')
  await expect(page.locator('.gc-card')).toBeHidden()
  expect(page.url()).toBe(url)
})

test('年の切り替わりや狭い画面でもツールバーが年を隠さない', async ({ page }) => {
  for (const width of [1100, 710]) {
    await page.setViewportSize({ width, height: 600 })
    await expect.poll(() => page.locator('.gc-sticky').evaluateAll(labels => labels.every(label => {
      const rect = label.getBoundingClientRect()
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
      return document.elementFromPoint(x, y) === label
    }))).toBe(true)
  }
})

test('列幅の取っ手と内側のセルが別の行の操作を奪わない', async ({ page }) => {
  const hits = await page.locator('[role="rowheader"]').evaluateAll(cells => cells.map(cell => {
    const {x,y,height} = cell.getBoundingClientRect()
    return [1, height/2, height-2].map(dy => cell.contains(document.elementFromPoint(x + 80, y + dy)))
  }))
  for (const row of hits) expect(row).toEqual([true, true, true])
  const add = page.getByRole('button', {name:'日付を追加'})
  expect(await add.evaluate(b => {
    const r = b.getBoundingClientRect(), row = b.closest('[role="row"]').getBoundingClientRect()
    return r.top >= row.top && r.bottom <= row.bottom
  })).toBe(true)
  await page.getByRole('separator').hover()
})

test('Year で1日だけのバーとカードの期間が3日分に広がらない', async ({ page }) => {
  await page.evaluate(() => render(4))
  await expect(page.locator('.gc-tier-day')).toHaveCount(0)
  const bar = page.getByRole('link', { name:'1日だけ' })
  await bar.hover()
  await expect(page.locator('.gc-card')).toContainText('1/18(月)・1日')
  await expect(bar).toHaveCSS('width','4px')
  await expect(bar.locator('..').locator('.pillBackground__test')).toHaveCSS('width','4px')
})

test('固定列が広くてもカードの右端を画面に収める', async ({ page }) => {
  await page.evaluate(() => document.documentElement.style.setProperty('--column', '480px'))
  await expect(page.locator('.gc-leftmask')).toHaveCSS('width', '480px')
  for (const width of [800, 700, 440]) {
    await page.setViewportSize({ width, height: 540 })
    await page.mouse.move(5, 5)
    await page.getByRole('rowheader').nth(2).hover()
    const card = page.locator('.gc-card')
    await expect(card).toBeVisible()
    const box = await card.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(width >= 800 ? 504 : 0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(await card.evaluate(c => c.scrollWidth - c.clientWidth)).toBe(0)
    await page.keyboard.press('Escape')
  }
})

test('集約バッジの場所まで近い3件は重ならずに1つにまとまる', async ({ page }) => {
  await page.evaluate(() => render(16, false, [['試作完了',25],['レビュー',26],['追加',29]]))
  await expect(page.locator('.gc-ms-more')).toHaveText('+2')
  await expect(page.locator('[data-gc-kind=ms]:visible')).toHaveCount(1)
  await page.locator('.gc-ms-more').hover()
  await expect(page.locator('.gc-card-ms-name')).toHaveText(['試作完了','レビュー','追加'])
})

test('マイルストーンの期限・進捗、Enter で固定して Esc で元の名前に戻る', async ({ page }) => {
  const release = page.getByRole('link', { name:'リリース', exact:true })
  await release.focus()
  await page.keyboard.press('Enter')
  const card = page.locator('.gc-card')
  await expect(card).toHaveAttribute('data-pinned', '')
  await expect(card).toContainText('1/11(月)')
  await expect(card).toContainText('1 / 2 完了')
  await expect(card.locator('.gc-card-bar i')).toHaveCSS('width', '44px')
  expect(await card.evaluate(c => c.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(release).toBeFocused()
  await expect(card).toBeHidden()
})

test('ズームで表示元がなくなった固定カードを閉じる', async ({ page }) => {
  await page.getByRole('link', { name:'試作完了' }).click()
  await expect(page.locator('.gc-card[data-pinned]')).toBeVisible()
  await page.evaluate(() => render(32))
  await expect(page.locator('.gc-day-cell').first()).toHaveCSS('width','32px')
  await expect(page.locator('.gc-card')).toBeHidden()
})

test('同日が多いマイルストーンは短い画面でも全件スクロールで読める', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 380 })
  await page.evaluate(() => render(16, false, Array.from({length:12}, (_, i) => ['節目' + i, 25])))
  await page.getByRole('link', { name: '節目0' }).click()
  const card = page.locator('.gc-card[data-pinned]')
  await expect(card.locator('.gc-card-ms')).toHaveCount(12)
  const box = await card.boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual(380)
  await card.locator('.gc-card-ms').last().scrollIntoViewIfNeeded()
  await expect(card.locator('.gc-card-ms').last()).toBeInViewport()
})

test('HTML がないマイルストーンの説明と課題本文を文字として表示する', async ({ page }) => {
  const description = '締切の確認 <補足>\n2行目'
  await page.route('https://github.com/fixture/example/**', route => {
    const data = { number:1, description, body:'確認用の課題本文' }
    return route.fulfill({ contentType:'text/html', body:
      '<script type="application/json" data-target="react-app.embeddedData">' + JSON.stringify(data) + '</script>' })
  })
  const card = page.locator('.gc-card')
  await page.getByRole('link', {name:'リリース'}).click()
  await card.getByRole('button', {name:'内容'}).click()
  await expect(card.locator('.gc-card-plain')).toHaveText(description)
  await card.getByRole('button', {name:'課題 2 件'}).click()
  await expect(card.locator('.gc-card-issue-title')).toHaveText(['仕様の確認','ヘッダーの表示'])
  await expect(card.locator('.gc-card-issue-meta')).toHaveText(['#1','#2'])
  await page.keyboard.press('Escape')
  await page.getByRole('link', {name:'仕様の確認'}).hover()
  await card.getByRole('button', {name:'内容'}).click()
  await expect(card.locator('.gc-card-plain')).toHaveText('確認用の課題本文')
})

test('右端で隣のバーに続けて移ってもカードがマウスを遮らない', async ({ page }) => {
  await page.setViewportSize({ width:950, height:600 })
  await page.evaluate(() => {
    tasks[5][1] = tasks[5][2] = 48
    render()
  })
  for (const title of ['表示の確認', '1日だけ']) {
    const bar = page.locator('a[aria-label="' + title + '"]')
    await bar.hover()
    const card = page.locator('.gc-card')
    await expect(card.locator('.gc-card-title')).toHaveText(title)
    const box = await card.boundingBox()
    expect(box.x + box.width).toBeLessThanOrEqual((await bar.boundingBox()).x)
  }
})

test('マーカーを切り替えた後は通常の印の表示と Tab 操作を戻す', async ({ page }) => {
  const nub = page.locator('.markerNubBase__test').nth(1)
  await expect(nub).toHaveAttribute('data-gc-ms-hide','')
  await page.evaluate(() => {
    document.querySelector('.markersRow__test').replaceChildren()
    document.querySelectorAll('.markerNubBase__test')[1].setAttribute('aria-label','Iteration 2: 2026-12-27')
  })
  await expect(nub).toHaveAttribute('data-gc-kind','other')
  await expect(nub).toBeVisible()
  await expect(nub).not.toHaveAttribute('data-gc-ms-cluster',/.*/)
  await expect(nub).toHaveJSProperty('tabIndex',0)
})

test('正式な Issue の読み上げ用ステータスをタイトルに混ぜない', async ({ page }) => {
  const bar = page.locator('a.roadmap-pill').nth(1)
  const title = page.locator('.gc-card-title')
  await bar.evaluate(el => el.setAttribute('aria-label', 'ヘッダーの表示, status: Backlog'))
  await bar.hover()
  await expect(title).toHaveText('ヘッダーの表示')
  await expect(bar).toHaveAttribute('aria-label', 'ヘッダーの表示, status: Backlog')
  await page.keyboard.press('Escape')
  await page.getByRole('rowheader').nth(1).hover()
  await expect(title).toHaveText('ヘッダーの表示')
  await page.keyboard.press('Escape')
  // タイトルそのものに「status:」を含む場合は削らない。
  await page.evaluate(() => {
    const original = 'データの表示, status: open'
    nodes[1].memexProjectColumnValues[0].value.title = {raw:original}
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({nodes})
    document.querySelectorAll('a.roadmap-pill')[1].setAttribute('aria-label', original)
  })
  await bar.hover()
  await expect(title).toHaveText('データの表示, status: open')
})

test('マイルストーンの課題を展開してもカードが画面上端まで跳ねない', async ({ page }) => {
  await page.setViewportSize({width:1100,height:500})
  await page.evaluate(() => render(16, false, [['リリース', 25], ['試作完了', 26], ['レビュー', 27]]))
  await page.getByRole('link', {name:'リリース'}).click()
  const card = page.locator('.gc-card[data-pinned]')
  const before = await card.boundingBox()
  const anchor = await page.locator('.milestoneHeader__test').first().boundingBox()
  expect(before.y).toBeGreaterThanOrEqual(anchor.y + anchor.height)
  await card.getByRole('button', {name:'課題 2 件'}).click()
  await expect(card.locator('.gc-card-issue')).toHaveCount(2)
  const after = await card.boundingBox()
  expect(after.y).toBe(before.y)
  expect(after.y + after.height).toBeLessThanOrEqual(500)
  await card.locator('.gc-card-foot').scrollIntoViewIfNeeded()
  await expect(card.locator('.gc-card-foot')).toBeInViewport()
})

test('未保存のグループ変更と折りたたみ後も見出し・日付なしの課題数を保つ', async ({ page }) => {
  await addGroup(page)
  const label = page.locator('.GroupHeaderLabel__test')
  const card = page.locator('.gc-card')
  await label.hover()
  await expect(card.locator('.gc-card-title')).toHaveText('Todo')
  await expect(card).toContainText('8 件')
  await page.keyboard.press('Escape')
  await page.evaluate(() => document.querySelectorAll('.RowGroup__test .roadmap-row').forEach(row => row.remove()))
  const summary = page.locator('span.roadmap-pill')
  await summary.hover()
  await expect(card).toContainText('8 件')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    history.replaceState(null, '', '?groupedBy%5BcolumnId%5D=Milestone')
    document.querySelector('.GroupHeaderLabel__test').textContent = 'リリース'
    document.querySelector('.AggregateLabels__test').textContent = '2'
  })
  await expect(page.locator('html')).toHaveAttribute('data-gc-group-ms','')
  await summary.click()
  await expect(card).toHaveAttribute('data-pinned','')
  await expect(card.locator('.gc-card-title')).toHaveText('リリース')
  await expect(card).toContainText('1 / 2 完了')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    history.replaceState(null, '', '?groupedBy%5BcolumnId%5D=Status')
    document.querySelector('.GroupHeaderLabel__test').textContent = 'Done'
  })
  await expect(page.locator('html')).not.toHaveAttribute('data-gc-group-ms','')
  await label.hover()
  await expect(card.locator('.gc-card-title')).toHaveText('Done')
  await expect(card).toHaveAttribute('data-kind','group')
})

test('狭い画面でグループ見出しが期間のバーを覆わない', async ({ page }) => {
  await addGroup(page, 'Milestone')
  await page.addStyleTag({ content: `
    @media(max-width:767px) {
      .roadmapGroupHeader__test { width:96vw !important; height:30px }
    }` })
  const group = page.locator('.roadmapGroupHeader__test')
  for (const width of [1024, 720, 600, 390, 768]) {
    await page.setViewportSize({width,height:550})
    await expect(group).toHaveCSS('width', '224px', {timeout:1200})
    if (width >= 600) {
      await page.locator('span.roadmap-pill').click({timeout:1500})
      await expect(page.locator('.gc-card[data-pinned]')).toBeVisible()
      await page.keyboard.press('Escape')
    }
  }
})

test('ウィンドウ幅に合わせて一覧と日付欄を配分し、元の幅に戻せる', async ({ page }) => {
  await addGroup(page)
  // GitHub は一覧の幅と同じ負のマージンを各行に設定している。
  const nativeWidth = narrow => page.evaluate(narrow => {
    const width = narrow ? 135 : 480
    document.documentElement.style.setProperty('--column', width + 'px')
    for (const row of document.querySelectorAll('.roadmap-row')) {
      row.style.marginLeft = -width + 'px'
      row.classList.toggle('narrow-roadmap-table', narrow)
      row.style.position = 'static'
      const title = row.querySelector('[role=rowheader]')
      if (!title) continue
      if (!title.previousElementSibling) {
        const number = document.createElement('div')
        number.className = 'roadmap-table-cell'
        number.style.cssText = 'position:sticky; left:0; flex:none; width:60px'
        row.prepend(number)
      }
      title.style.cssText = 'left:60px; min-width:' + (width-60) + 'px; max-width:' + (width-60) + 'px'
    }
    document.querySelector('.roadmapGroupHeader__test').style.width = width + 'px'
    document.querySelector('.tableHeaderDrag__test').style.left = (width-9) + 'px'
  }, narrow)
  await nativeWidth(false)
  const bar = page.locator('a.roadmap-pill').first()
  await bar.locator('..').evaluate(cell => {
    const wrap = document.createElement('div')
    wrap.style.cssText = 'position:sticky; left:488px'
    wrap.innerHTML = '<button class="defaultButton__test"><svg class="octicon-arrow-left"></svg></button>'
    cell.append(wrap)
  })
  const edge = page.locator('.gc-leftmask')
  await expect(edge).toHaveCSS('width','480px')
  const barX = (await bar.boundingBox()).x
  for (const [width, expected] of [[720,384],[600,264],[390,171],[1100,480]]) {
    await page.setViewportSize({width,height:640})
    await nativeWidth(width === 390)
    await expect(edge).toHaveCSS('width',expected+'px',{timeout:1800})
    const col = await page.getByRole('rowheader').first().boundingBox()
    expect(col.width).toBe(expected-60)
    await expect(page.locator('.roadmapGroupHeader__test')).toHaveCSS('width',expected+'px')
    await expect(page.locator('.add')).toHaveCSS('width',expected+'px')
    expect((await page.getByRole('separator').boundingBox()).x).toBe(col.x+col.width-9)
    expect((await bar.boundingBox()).x).toBe(barX)
    if (width === 600) {
      const arrow = page.locator('.defaultButton__test')
      await expect(arrow).toBeHidden()
      await page.locator('main').evaluate(e => {e.scrollLeft=300})
      await expect(arrow).toBeVisible()
      await page.locator('main').evaluate(e => {e.scrollLeft=0})
    }
  }
})

test('年と月の境目で切れた見出しを残さず、逆スクロールで戻す', async ({ page }) => {
  // GitHub は過去の月ラベルを左端に重ねて表示する。
  await page.addStyleTag({content:`
    .months > div:has(.monthHeaderCell__test) {display:contents}
    .monthHeaderCell__test {flex:0 0 496px}
  `})
  await page.setViewportSize({width:780,height:600})
  const firstYear = page.locator('.gc-sticky').first()
  const firstMonth = page.locator('.gc-month-label').first()
  const secondMonth = page.locator('.gc-month-label').nth(1)
  const scroll = x => page.locator('main').evaluate((e,x) => {e.scrollLeft=x}, x)
  for (const item of [firstYear,firstMonth]) await expect(item).toBeVisible()
  await scroll(334)
  await expect(firstMonth).toBeHidden({timeout:1200})
  await expect(firstYear).toBeHidden({timeout:1200})
  await expect(secondMonth).toBeVisible()
  await expect(page.locator('.gc-sticky').nth(1)).toBeVisible()
  await scroll(0)
  for (const item of [firstYear,firstMonth,secondMonth]) await expect(item).toBeVisible()
})

test('一覧を縮めて見えるようになった帯の期間を補い、元の表示と重複させない', async ({page}) => {
  await addGroup(page, 'Milestone')
  await page.setViewportSize({width:600,height:740})
  await page.evaluate(() => {
    for (const row of document.querySelectorAll('.roadmap-row')) row.style.marginLeft = '-480px'
    const bar = document.querySelector('span.roadmap-pill')
    const cell = document.createElement('div')
    cell.className = 'RoadmapCell__test'
    cell.dataset.dateStart = '2026-12-20'
    cell.dataset.dateEnd = '2027-01-03'
    bar.replaceWith(cell)
    cell.append(bar)
  })
  const missing = page.locator('.gc-group-range')
  const text = '12/20(日) – 1/3(日)'
  await expect(missing).toHaveText(text,{timeout:1500})
  await page.locator('main').evaluate(e => {e.scrollLeft=160})
  const mask = await page.locator('.gc-leftmask').boundingBox()
  await expect.poll(async () => (await missing.boundingBox()).x).toBeGreaterThanOrEqual(mask.x + mask.width)
  await page.locator('span.roadmap-pill').evaluate((bar,text) => {
    const label = document.createElement('div')
    label.className = 'pillContent__test'
    label.textContent = text
    bar.after(label)
  }, text)
  await expect(missing).toHaveCount(0)
  await page.locator('.pillContent__test').evaluate(e => e.remove())
  await expect(missing).toHaveText(text)
  const cell = page.locator('[data-date-start]')
  expect(await cell.evaluate(async e => {
    delete e.dataset.dateEnd
    await new Promise(requestAnimationFrame)
    return e.querySelector('.gc-group-range')?.textContent ?? null
  })).toBeNull()
  await cell.evaluate(e => {e.dataset.dateEnd='2027-01-04'})
  await expect(missing).toHaveText('12/20(日) – 1/4(月)', {timeout:1200})
  await page.setViewportSize({width:1100,height:740})
  await expect(missing).toHaveCount(0)
})

test('左右の端でグループの期間を読める位置に保ち、隠れた◆の名前を残さない', async ({page}) => {
  await addGroup(page)
  await page.evaluate(() => {
    const bar = document.querySelector('span.roadmap-pill')
    const cell = document.createElement('div')
    cell.className = 'RoadmapCell__test'
    bar.replaceWith(cell)
    cell.append(bar)
    const text = document.createElement('div')
    text.className = 'pillContent__test pillContentWithLeadingEdge'
    text.style.cssText = 'position:absolute;left:368px;top:8px'
    text.textContent = '12/18(金) – 12/29(火)'
    cell.append(text)
  })
  const label = page.locator('.pillContent__test')
  const marker = page.locator('.milestoneHeader__test').first()
  const move = x => page.locator('main').evaluate((e,x) => {e.scrollLeft=x},x)
  await page.setViewportSize({width:440,height:560})
  await expect.poll(async () => (await label.boundingBox()).x + (await label.boundingBox()).width).toBeLessThanOrEqual(416)
  // GitHub はスクロール中に画面に入った期間を新しい要素として挿入する。
  // 描画全体の再計算を待つ間も、日付の末尾を欠いた状態で表示しない。
  const firstFrame = await label.evaluate(async old => {
    const fresh = document.createElement('div')
    fresh.className = old.className
    fresh.style.cssText = 'position:absolute;left:368px;top:8px'
    fresh.innerHTML = '<span>Fri, Dec 18 - Tue, Dec 29</span>'
    old.replaceWith(fresh)
    await new Promise(requestAnimationFrame)
    return {right:fresh.getBoundingClientRect().right, text:fresh.textContent}
  })
  expect(firstFrame.right).toBeLessThanOrEqual(416)
  expect(firstFrame.text).toBe('12/18(金) – 12/29(火)')
  const rightAfterMove = await label.evaluate(async e => {
    e.classList.remove('pillContentWithLeadingEdge')
    await new Promise(requestAnimationFrame)
    return e.getBoundingClientRect().right
  })
  expect(rightAfterMove).toBeLessThanOrEqual(416)
  await move(160)
  const left = await page.locator('.gc-leftmask').boundingBox()
  await expect.poll(async () => (await label.boundingBox()).x).toBeGreaterThanOrEqual(left.x + left.width)
  await move(280)
  await expect(marker).toBeHidden()
  await move(0)
  await expect(marker).toBeVisible()
  await page.setViewportSize({width:1040,height:560})
  await expect.poll(async () => (await label.boundingBox()).x).toBe(378)
})

test('固定した◆が左の一覧に隠れたら名前とカードが同時に消える', async ({ page }) => {
  const marker = page.locator('.milestoneHeader__test').first()
  const card = page.locator('.gc-card[data-pinned]')
  await marker.locator('a').click()
  await expect(card).toBeVisible()
  const mask = await page.locator('.gc-leftmask').boundingBox()
  const x = (await marker.boundingBox()).x - mask.x - mask.width
  await page.locator('main').evaluate((e, x) => { e.scrollLeft = x - 8 }, x)
  await expect(card).toBeVisible()
  await page.locator('main').evaluate((e, x) => { e.scrollLeft = x + 8 }, x)
  await expect(marker).toBeHidden()
  await expect(card).toBeHidden({timeout:1200})
})

test('縦に短いウィンドウでも最終行と日付ヘッダーを同時に見られる', async ({ page }) => {
  await page.addStyleTag({content:`
    body {margin:64px 0 0}
    .prc-PageLayout-ContentWrapper-test {overflow:auto; height:calc(100dvh - 64px)}
    .roadmapHeader__test {position:sticky;top:0;z-index:8}
    @media(min-width:768px) {main{position:absolute;inset:0;height:400px}}
  `})
  await page.evaluate(() => {
    const view = document.querySelector('.roadmapViewContainer__test')
    const outer = document.createElement('div')
    outer.className = 'prc-PageLayout-ContentWrapper-test'
    view.replaceWith(outer)
    const top = document.createElement('div')
    top.style.height = '170px'
    outer.append(top, view)
  })
  const main = page.locator('main')
  for (const [width,height] of [[720,546],[390,470],[600,590]]) {
    await page.setViewportSize({width,height})
    await expect.poll(() => main.evaluate(el => {
      const outer = el.closest('.prc-PageLayout-ContentWrapper-test')
      outer.scrollTop = outer.scrollHeight
      el.scrollTop = el.scrollHeight
      const head = el.querySelector('header').getBoundingClientRect()
      const last = el.querySelector('.add').getBoundingClientRect()
      return head.top >= outer.getBoundingClientRect().top &&
        last.top >= head.bottom && last.bottom <= innerHeight && el.scrollTop > 0
    }), {timeout:1800}).toBe(true)
  }
  await page.setViewportSize({width:1100,height:650})
  await expect(main).toHaveCSS('height','400px')
})

test('縦スクロールで元のバーが固定ヘッダーに隠れた時だけカードを閉じる', async ({ page }) => {
  await addGroup(page, 'Milestone')
  await page.addStyleTag({content:`
    main{height:240px}
    .roadmapHeader__test{position:sticky;top:0;z-index:8}
  `})
  const card = page.locator('.gc-card[data-pinned]')
  const scroll = y => page.locator('main').evaluate((e,y) => {e.scrollTop=y},y)
  await page.locator('span.roadmap-pill').click()
  await expect(card).toBeVisible()
  await scroll(4)
  await expect(card).toBeVisible()
  await scroll(78)
  await expect(card).toBeHidden({timeout:1500})
  await page.getByRole('link', {name:'リリース'}).click()
  await scroll(110)
  await expect(card).toBeVisible()
})

test('ビュー切り替え後の初回カードに前の集計を流用しない', async ({ page }) => {
  const endpoint = 'https://github.com/fixture/items'
  const list = await page.evaluate(() => nodes)
  const groups = []
  await page.route(endpoint + '**', route => {
    const req = route.request()
    groups.push([req.method(), new URL(req.url()).searchParams.get('groupedBy[columnId]')])
    // 次のビューでは再取得できない場合でも、そのビューの埋め込みデータを使う。
    return route.fulfill({json:groups.length === 1 ? {nodes:list.slice(0,1)} : {nodes:[]}})
  })
  await page.evaluate(endpoint => {
    const api = document.createElement('script')
    api.type = 'application/json'
    api.id = 'memex-paginated-items-get-api-data'
    api.textContent = JSON.stringify({url:endpoint})
    document.head.append(api)
  }, endpoint)
  await expect.poll(() => groups).toEqual([['GET', null]])
  const marker = page.getByRole('link', {name:'リリース'})
  const card = page.locator('.gc-card')
  await marker.click()
  await expect(card).toContainText('1 / 1 完了')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const views = document.getElementById('memex-views')
    const first = JSON.parse(views.textContent)[0]
    history.replaceState(null, '', '2?groupedBy%5BcolumnId%5D=Milestone')
    views.textContent = JSON.stringify([first, {...first, id:2, number:2, filter:'is:issue'}])
  })
  await expect(page.locator('html')).toHaveAttribute('data-gc-group-ms','')
  await marker.click()
  await expect(card).toContainText('1 / 2 完了', {timeout:1500})
  await expect.poll(() => groups).toEqual([['GET', null], ['GET','Milestone']])
})
