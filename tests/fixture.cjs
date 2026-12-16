const { test: base, expect, chromium } = require('@playwright/test')
const fs = require('node:fs')
const path = require('node:path')

const html = fs.readFileSync(path.join(__dirname, 'roadmap.html'), 'utf8')
const url = 'https://github.com/users/fixture/projects/1/views/1'
const extension = path.resolve('extension')
const test = base.extend({
  projectUrl: [url, { option: true }],
  context: async ({ browser, contextOptions, locale, launchOptions }, use, info) => {
    const options = {
      ...contextOptions,
      timezoneId: 'Asia/Tokyo',
      locale,
      viewport: { width: 1100, height: 700 },
    }
    const ctx =
      info.project.name === 'extension'
        ? await chromium.launchPersistentContext('', {
            ...options,
            channel: 'chromium',
            args: [
              ...(launchOptions.args || []),
              '--disable-extensions-except=' + extension,
              '--load-extension=' + extension,
            ],
          })
        : await browser.newContext(options)
    try {
      await use(ctx)
    } finally {
      await ctx.close()
    }
  },
  // ファイル間でワーカーを再利用しても、各テストの page を必ず初期化する。
  page: async ({ page, context, projectUrl }, use, info) => {
    const userscript = info.project.name === 'userscript'
    if (userscript) await page.clock.setFixedTime(new Date('2026-12-28T12:00:00+09:00'))
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    // どちらの配布形式でも実際の GitHub へは通信しない。
    await context.route('**/*', (route) => {
      const request = route.request()
      if (request.url() === projectUrl)
        return route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: userscript
            ? html.replace('<!-- userscript -->', '<script src="/fixture.user.js"></script>')
            : html,
        })
      if (userscript && request.url() === 'https://github.com/fixture.user.js')
        return route.fulfill({ path: 'gh-projects-gantt-grid.user.js', contentType: 'text/javascript' })
      if (request.url() === 'https://github.com/favicon.ico') return route.fulfill({ status: 204 })
      errors.push('予期しない通信 ' + request.method() + ' ' + request.resourceType())
      return route.abort()
    })
    await page.goto(projectUrl)
    await expect(page.locator('.gc-day-cell').first(), errors.join('\n')).toBeVisible()
    await use(page)
    expect(errors).toEqual([])
  },
})

async function addGroup(page, by = 'Status') {
  await page.evaluate((by) => {
    history.replaceState(null, '', '?groupedBy%5BcolumnId%5D=' + by)
    const host = document.querySelector('.roadmapItem__test')
    const group = document.createElement('section')
    group.className = 'RowGroup__test'
    group.innerHTML = `
      <div role="row" style="height:30px; position:relative">
        <div class="styledGroupHeaderWrapper__test roadmapGroupHeader__test" style="position:sticky;left:0;width:224px">
          <span class="GroupHeaderLabel__test">Todo</span>
          <span class="AggregateLabels__test" data-component="CounterLabel">8</span>
        </div>
        <span class="roadmap-pill" style="display:block;left:352px;width:192px;top:-14px"></span>
      </div>`
    group.append(...host.querySelectorAll('.roadmap-row'))
    host.append(group)
    if (by === 'Milestone') {
      group.querySelector('.GroupHeaderLabel__test').textContent = 'リリース'
      group.querySelector('.AggregateLabels__test').textContent = '2'
    }
  }, by)
}

module.exports = { test, expect, url, addGroup }
