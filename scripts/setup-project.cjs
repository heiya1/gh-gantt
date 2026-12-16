// GitHub 上の検証用 Project を用意する。--apply なしでは読み取りだけ。
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')

const title = 'gh-gantt | Roadmap UI Test'
const viewName = 'Roadmap UI Test'
const marker = 'gh-gantt / UI fixture'
const fields = ['Start date', 'Target date']
const drafts = [
  ['準備', -12, -7], ['テストデータの確認', -6, -1], ['今日のみ', 0, 0],
  ['日付と曜日の確認', -2, 5], ['長いタイトルの表示とホバーカードの折り返しを確認する', 4, 18],
  ['開始日のみ', 6, null], ['終了日のみ', null, 12], ['日付なし', null, null],
]

function run(command, args, input) {
  return execFileSync(command, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'] }).trim()
}
function gh(...args) {
  return JSON.parse(run('gh', args))
}
function graphql(query, variables) {
  const data = run('gh', ['api', 'graphql', '--input', '-'], JSON.stringify({query, variables}))
  return JSON.parse(data).data
}

function findTestProject() {
  const remote = run('git', ['remote', 'get-url', 'origin'])
  const {login} = gh('api', 'user', '--jq', '{login}')
  const repo = login + '/gh-gantt'
  assert.ok(['https://github.com/', 'git@github.com:'].some(prefix =>
    remote.replace(/\.git$/, '') === prefix + repo), 'GitHub の本人アカウントと origin を確認してください')

  const {viewer, repository} = graphql(`query($login:String!) {
    repository(owner:$login, name:"gh-gantt") { id }
    viewer { id projectsV2(first:100, query:"gh-gantt") {
      pageInfo { hasNextPage }
      nodes { id title url number public closed repositories(first:5) { nodes { id } } }
    } }
  }`, {login})
  assert.ok(!viewer.projectsV2.pageInfo.hasNextPage, '同名候補が多すぎます')
  const matches = viewer.projectsV2.nodes.filter(p => p.title === title)
  assert.ok(matches.length <= 1, '同名 Project が複数あります')
  const project = matches[0]
  if (project) {
    assert.ok(!project.public && !project.closed && project.repositories.nodes.some(r => r.id === repository.id),
      '同名の非公開テスト Project とリポジトリの連携を確認してください')
  }
  return {login, repo, viewer, repository, project}
}

// 変換すると Project 項目の中身が DraftIssue から Issue に変わる。
// 元の検証データが残っている間は、同じタイトルのドラフトを追加しない。
function planFixtures(items, repo) {
  return drafts.map(([name, start, end]) => {
    const existing = items.find(({content}) => content?.title === name && content.body === marker &&
      (content.__typename === 'DraftIssue' ||
       (content.__typename === 'Issue' && content.repository?.nameWithOwner === repo)))
    const action = !existing ? 'create' : existing.content.__typename === 'Issue' ? 'keep' : 'fill'
    return { name, start, end, existing, action }
  })
}

function setup(apply) {
  const {login, repo, viewer, repository, project: existingProject} = findTestProject()
  let project = existingProject
  console.log(repo, project?.url || '非公開 Project を新規作成', title)
  if (!project && !apply) {
    console.log('Roadmap と日付フィールド、架空のドラフト', drafts.length, '件を作成予定です。')
    return console.log('プレビューのみ。GitHub への書き込みはありません。')
  }
  if (!project) {
    const result = graphql(`mutation($input:CreateProjectV2Input!) {
      createProjectV2(input:$input) { projectV2 { id number url public } }
    }`, {input: {ownerId: viewer.id, repositoryId: repository.id, title}})
    project = result.createProjectV2.projectV2
    assert.equal(project.public, false)
    console.log(project.url)
  }
  const number = String(project.number)
  const detail = graphql(`query($id:ID!) {
    node(id:$id) { ... on ProjectV2 {
      fields(first:100) { nodes { ... on ProjectV2Field { id name dataType } } }
      views(first:100) { nodes { name layout number } }
      items(first:100) {
        pageInfo { hasNextPage }
        nodes { id content { __typename ... on DraftIssue { title body }
          ... on Issue { title body repository { nameWithOwner } } }
          start:fieldValueByName(name:"Start date") { ... on ProjectV2ItemFieldDateValue { date } }
          end:fieldValueByName(name:"Target date") { ... on ProjectV2ItemFieldDateValue { date } }
        }
      }
    } }
  }`, {id:project.id}).node
  assert.ok(!detail.items.pageInfo.hasNextPage, 'テスト Project の件数を確認してください')
  const plan = planFixtures(detail.items.nodes, repo)
  const count = action => plan.filter(row => row.action === action).length
  console.log('新規ドラフト', count('create'), '件、既存ドラフト', count('fill'), '件、変換済み Issue', count('keep'), '件')
  if (!apply) return console.log('プレビューのみ。GitHub への書き込みはありません。')
  const ids = fields.map(name => {
    const field = detail.fields.nodes.find(f => f.name === name)
    if (field) {
      assert.equal(field.dataType, 'DATE')
      return field.id
    }
    return gh('project', 'field-create', number, '--owner', login, '--data-type', 'DATE', '--name', name, '--format', 'json').id
  })
  const view = detail.views.nodes.find(v => v.name === viewName)
  if (view) assert.equal(view.layout, 'ROADMAP_LAYOUT')
  // この REST API の user_id は数値 ID で指定すると 404 になる。
  const roadmap = view ?? gh('api', '--method', 'POST', 'users/' + login + '/projectsV2/' + number + '/views',
    '-H', 'X-GitHub-Api-Version: 2026-03-10',
    '-f', 'name=' + viewName, '-f', 'layout=roadmap')
  console.log(project.url + '/views/' + roadmap.number)
  const day = Date.parse(new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Tokyo'}))
  for (const {name, start, end, existing, action} of plan) {
    if (action === 'keep') continue
    const item = existing ?? gh('project', 'item-create', number, '--owner', login,
      '--title', name, '--body', marker, '--format', 'json')
    for (const [index, delta] of [start, end].entries()) {
      if (delta == null || (index === 0 ? item.start : item.end)?.date) continue
      const date = new Date(day + delta * 86400000).toISOString().slice(0, 10)
      run('gh', ['project', 'item-edit', '--project-id', project.id, '--id', item.id, '--field-id', ids[index], '--date', date])
    }
  }
  console.log('Date fields で開始を Start date、終了を Target date に設定し、Markers で Milestone を選択してください。')
}

function roadmapUrl() {
  const {login, project} = findTestProject()
  assert.ok(project, '検証用の Project がありません。npm run project:setup で確認してください。')
  const {node} = graphql(`query($id:ID!) {
    node(id:$id) { ... on ProjectV2 { views(first:100) { nodes { name layout number } } } }
  }`, {id:project.id})
  const view = node.views.nodes.find(v => v.name === viewName && v.layout === 'ROADMAP_LAYOUT')
  assert.ok(view, '検証用の Roadmap ビューがありません。')
  return 'https://github.com/users/' + login + '/projects/' + project.number + '/views/' + view.number
}

module.exports = { roadmapUrl, planFixtures }

if (require.main === module) {
  try {
    setup(process.argv.includes('--apply'))
  } catch (error) {
    console.error(error instanceof assert.AssertionError ? error.message : 'GitHub CLI の権限と直前のエラーを確認してください。')
    process.exitCode = 1
  }
}
