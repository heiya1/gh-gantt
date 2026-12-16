const { test, expect } = require('./fixture.cjs')

// 組織の別プロジェクトでも、ページのURL以外の設定は利用者に要求しない。
test.use({ projectUrl: 'https://github.com/orgs/team-example/projects/83/views/1' })

test('同じタイトルで異なるリポジトリのマイルストーンを区別する', async ({ page }) => {
  await page.evaluate(() => {
    nodes[0].memexProjectColumnValues.find((c) => c.memexProjectColumnId === 'Milestone').value = {
      ...release,
      dueDate: iso(25),
    }
    nodes[1].memexProjectColumnValues.find((c) => c.memexProjectColumnId === 'Milestone').value = {
      ...release,
      dueDate: iso(41),
      url: '/fixture/another/milestone/2',
      repoNameWithOwner: 'fixture/another',
    }
    nodes[1].content.url = location.origin + '/fixture/another/issues/2'
    document.querySelector('#memex-paginated-items-data').textContent = JSON.stringify({ nodes })
    render(16, false, [
      ['リリース', 25],
      ['リリース', 41],
    ])
    const anchors = document.querySelectorAll('.milestoneHeader__test a')
    anchors[0].href = '/fixture/example/milestone/1'
    anchors[1].href = '/fixture/another/milestone/2'
  })
  const second = page.locator('.milestoneHeader__test').nth(1)
  await expect(second).toHaveAttribute('data-gc-ms-cluster', /.+/)
  await second.locator('a').click()
  const card = page.locator('.gc-card[data-pinned]')
  await expect(card).toBeVisible()
  expect(await card.locator('.gc-card-open').getAttribute('href')).toBe(
    'https://github.com/fixture/another/milestone/2'
  )
  await expect(card).toContainText('0 / 1 完了')
})
test('一時的な検索で絞り込んだ課題に進捗・件数を合わせる', async ({ page }) => {
  const endpoint = 'https://github.com/fixture/items'
  const list = await page.evaluate(() => nodes)
  const calls = []
  await page.route(endpoint + '**', (route) => {
    calls.push(route.request().method())
    return route.fulfill({ json: { nodes: list } })
  })
  await page.evaluate(
    ({ endpoint, item }) => {
      history.replaceState(null, '', '?filterQuery=' + encodeURIComponent('仕様の確認'))
      document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ nodes: [item] })
      const data = document.createElement('script')
      data.type = 'application/json'
      data.id = 'memex-paginated-items-get-api-data'
      data.textContent = JSON.stringify({ url: endpoint })
      document.head.append(data)
      const rows = document.querySelectorAll('.roadmap-row:has([role=rowheader])')
      Array.from(rows)
        .slice(1)
        .forEach((e) => e.remove())
    },
    { endpoint, item: list[0] }
  )
  await expect.poll(() => calls.length).toBeGreaterThan(0)
  expect(calls).toEqual(['GET'])
  await page.getByRole('link', { name: 'リリース' }).click()
  const card = page.locator('.gc-card[data-pinned]')
  await expect(card).toContainText('1 / 1 完了', { timeout: 850 })
  await expect(card).toContainText('課題 1 件')
})

test('開始・終了に任意の名前の列を選び、列IDとデータベースIDが異なっても片側を判別する', async ({ page }) => {
  await page.evaluate(() => {
    const columns = document.getElementById('memex-columns-data'),
      views = document.getElementById('memex-views')
    const defs = JSON.parse(columns.textContent),
      view = JSON.parse(views.textContent)[0]
    Object.assign(defs[1], { name: '着手予定日', databaseId: 2001 })
    Object.assign(defs[2], { name: '完成予定日', databaseId: 9008 })
    view.layoutSettings.roadmap.dateFields = [2001, 9008]
    columns.textContent = JSON.stringify(defs)
    views.textContent = JSON.stringify([view])
  })
  await page.getByRole('link', { name: '開始日のみ' }).hover()
  await expect(page.locator('.gc-card')).toContainText('終了日 未設定', { timeout: 1300 })
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '終了日のみ' }).hover()
  await expect(page.locator('.gc-card')).toContainText('開始日 未設定', { timeout: 1300 })
})

test('日付欄が1列のビューでは、存在しない終了欄を未設定と言わない', async ({ page }) => {
  await page.evaluate(() => {
    const views = document.getElementById('memex-views')
    const view = JSON.parse(views.textContent)[0]
    view.layoutSettings.roadmap.dateFields = [1]
    views.textContent = JSON.stringify([view])
  })
  await page.getByRole('link', { name: '開始日のみ' }).hover()
  await expect(page.locator('.gc-card')).toBeVisible()
  await expect(page.locator('.gc-card')).not.toContainText('終了日 未設定', { timeout: 700 })
})

test('プルリクエスト・ドラフト・閉じたIssueが混在する閲覧用画面で、編集用ボタンを増やさない', async ({ page }) => {
  await page.evaluate(() => {
    nodes[1].contentType = 'PullRequest'
    nodes[1].content.url = location.origin + '/another-team/web/pull/802'
    nodes[1].memexProjectColumnValues[0].value.number = 802
    nodes[1].state = 'merged'
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ nodes })
    render()
    document.querySelector('.roadmap-add-date-button').remove()
    document.querySelector('.add').remove()
  })
  const card = page.locator('.gc-card')
  await page.getByRole('link', { name: 'ヘッダーの表示' }).hover()
  await expect(card).toContainText('another-team/web #802')
  await expect(card).toContainText('マージ済み', { timeout: 1000 })
  await expect(card.locator('.gc-card-open')).toHaveAttribute(
    'href',
    'https://github.com/another-team/web/pull/802'
  )
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '仕様の確認' }).hover()
  await expect(card).toContainText('クローズ')
  await page.keyboard.press('Escape')
  await page.getByRole('rowheader', { name: '日付なし' }).hover()
  await expect(card).toContainText('ドラフト')
  await expect(page.locator('.roadmap-add-date-button,.gc-adding')).toHaveCount(0)
})

test('列名が長い場合も狭い画面でカードに横スクロールが出ない', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  await page.evaluate(() => {
    const cols = document.getElementById('memex-columns-data')
    const custom = { id: 950, name: 'プロジェクト固有のカスタム列名'.repeat(3), dataType: 'text' }
    cols.textContent = JSON.stringify([...JSON.parse(cols.textContent), custom])
    nodes[0].memexProjectColumnValues.push({ memexProjectColumnId: 950, value: 'long-text'.repeat(13) })
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ nodes })
  })
  // ツールバーが折り返してから、最初の行の新しい位置にマウスを移す。
  await expect
    .poll(() =>
      page
        .locator('.gc-tier-year')
        .evaluate(
          (e) =>
            e.getBoundingClientRect().bottom -
            document.querySelector('.controlsToolbar__test').getBoundingClientRect().bottom
        )
    )
    .toBeGreaterThan(18)
  await page.getByRole('rowheader').first().hover()
  const card = page.locator('.gc-card')
  await expect(card).toContainText('long-text')
  expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('テーブルへ移動したら同じクラス名のタイトルやズームに干渉しない', async ({ page }) => {
  await page.evaluate(() => {
    const table = document.createElement('section')
    table.innerHTML =
      '<button aria-label="Zoom level: Year">Year</button><div role="row"><div class="titleCell__test" role="rowheader" aria-label="表の項目">表の項目</div></div>'
    table.querySelector('button').onclick = () => (table.dataset.zoom = 'changed')
    document.querySelector('.roadmapViewContainer__test').replaceWith(table)
  })
  await expect(page.locator('#gh-gantt-style')).toHaveCount(0)
  await page.getByRole('rowheader', { name: '表の項目' }).hover()
  await page.waitForTimeout(520)
  expect(await page.locator('section').getAttribute('data-zoom')).toBeNull()
  await expect(page.locator('.gc-card:visible,.gc-corner')).toHaveCount(0)
})

test('ブラウザに表示されたステータスの取得に失敗しても埋め込みデータで進捗を表示する', async ({ page }) => {
  const endpoint = 'https://github.com/fixture/read-only'
  const requests = []
  await page.route(endpoint + '**', (route) => {
    requests.push(route.request().method())
    return route.fulfill({ status: 200, body: '{}', contentType: 'application/json' })
  })
  await page.evaluate((endpoint) => {
    const api = document.createElement('script')
    api.type = 'application/json'
    api.id = 'memex-paginated-items-get-api-data'
    api.textContent = JSON.stringify({ url: endpoint })
    document.head.append(api)
  }, endpoint)
  await expect.poll(() => requests).toEqual(['GET'])
  await page.getByRole('link', { name: 'リリース' }).click()
  await expect(page.locator('.gc-card')).toContainText('1 / 2 完了', { timeout: 1000 })
})

test('同じ日に同名のマイルストーンがあっても、まとめたカードでリンク先と進捗を分ける', async ({ page }) => {
  await page.evaluate(() => {
    nodes[1].memexProjectColumnValues.find((c) => c.memexProjectColumnId === 'Milestone').value = {
      ...release,
      url: '/fixture/second/milestone/1',
      repoNameWithOwner: 'fixture/second',
    }
    nodes[1].content.url = location.origin + '/fixture/second/issues/2'
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ nodes })
    render(16, false, [
      ['リリース', 41],
      ['リリース', 41],
    ])
    const links = document.querySelectorAll('.milestoneHeader__test a')
    links[0].href = release.url
    links[1].href = '/fixture/second/milestone/1'
  })
  await page.locator('.gc-ms-more').click()
  const rows = page.locator('.gc-card-ms')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('1 / 1 完了', { timeout: 800 })
  await expect(rows.last()).toContainText('0 / 1 完了', { timeout: 800 })
  await expect(rows.last().locator('a.gc-card-ms-name')).toHaveAttribute(
    'href',
    'https://github.com/fixture/second/milestone/1'
  )
})

test('複数のグループに同じ課題がある場合、完了数と課題一覧で重複させない', async ({ page }) => {
  await page.evaluate(() => {
    const groupedItems = [{ nodes: [nodes[0], nodes[1]] }, { nodes: [nodes[0]] }]
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ groupedItems })
  })
  await page.getByRole('link', { name: 'リリース' }).click()
  const card = page.locator('.gc-card')
  await expect(card).toContainText('1 / 2 完了', { timeout: 1200 })
  await card.getByRole('button', { name: '課題 2 件' }).click()
  await expect(card.locator('.gc-card-issue')).toHaveCount(2)
})

test('Status の列名が日本語のときも進捗カードに内訳を出す', async ({ page }) => {
  await page.evaluate(() => {
    const host = document.getElementById('memex-columns-data')
    const cols = JSON.parse(host.textContent)
    cols.push({
      id: 'Status',
      name: '状況',
      dataType: 'singleSelect',
      settings: {
        options: [
          { id: 'act', name: '進行中', color: 'blue' },
          { id: 'done', name: '完了', color: 'green' },
        ],
      },
    })
    host.textContent = JSON.stringify(cols)
    nodes[0].memexProjectColumnValues.push({ memexProjectColumnId: 'Status', value: { id: 'done' } })
    nodes[1].memexProjectColumnValues.push({ memexProjectColumnId: 'Status', value: { id: 'act' } })
    document.getElementById('memex-paginated-items-data').textContent = JSON.stringify({ nodes })
  })
  await page.getByRole('link', { name: 'リリース' }).click()
  await expect(page.locator('.gc-card .gc-card-status')).toHaveText(['進行中 1', '完了 1'], { timeout: 1200 })
})

test('月の見出しを日本語に切り替えても、年月を重ねずスクロールできる', async ({ page }) => {
  await page.locator('.monthHeaderCell__test').evaluateAll((cells) => {
    const labels = ['2026年12月', '2027年 1月', '2027年2月']
    cells.forEach((e, i) => (e.textContent = labels[i]))
  })
  await expect(page.locator('.gc-month-label')).toHaveText(['12月', '1月', '2月'], { timeout: 1200 })
  await page.locator('main').evaluate((e) => (e.scrollLeft = 560))
  await expect(page.locator('.gc-month-label').nth(1)).toBeVisible()
  await expect(page.locator('.gc-month-label')).toHaveCount(3)
})
