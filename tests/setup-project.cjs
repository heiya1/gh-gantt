const test = require('node:test')
const assert = require('node:assert/strict')
const { planFixtures } = require('../scripts/setup-project.cjs')

const repo = 'fixture/gh-gantt'
const marker = 'gh-gantt / UI fixture'
const templates = planFixtures([], repo)

function sample(index, type, owner = repo) {
  return {
    id: String(index),
    content: {
      __typename: type,
      title: templates[index].name,
      body: marker,
      ...(type === 'Issue' ? {repository:{nameWithOwner:owner}} : {}),
    },
  }
}

test('新規の検証 Project にはドラフトを8件用意する', () => {
  assert.equal(templates.length, 8)
  assert.ok(templates.every(row => row.action === 'create'))
})

test('変換済み Issue の再作成や日付の補完をしない', () => {
  const items = templates.map((_, index) => sample(index, 'Issue')).reverse()
  const plan = planFixtures(items, repo)
  assert.ok(plan.every(row => row.action === 'keep'))
  assert.deepEqual(plan.map(row => row.existing.id), templates.map((_, i) => String(i)))
})

test('未変換のドラフトと、別リポジトリ・同名の一般 Issue を区別する', () => {
  const general = sample(3, 'Issue')
  general.content.body = '通常の課題'
  const items = [sample(0, 'Issue'), sample(1, 'DraftIssue'), sample(2, 'Issue', 'fixture/other'), general]
  const plan = planFixtures(items, repo)
  assert.deepEqual(plan.slice(0,4).map(row => row.action), ['keep','fill','create','create'])
})
