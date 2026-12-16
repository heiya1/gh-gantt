const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: './tests',
  projects: [{ name: 'userscript' }, { name: 'extension', testIgnore: '**/preview.spec.cjs' }],
  workers: 2,
  timeout: 20_000,
  reporter: 'list',
  use: { channel: 'chromium', timezoneId: 'Asia/Tokyo', locale: 'ja-JP', screenshot: 'only-on-failure' },
})
