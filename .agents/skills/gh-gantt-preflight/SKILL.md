---
name: gh-gantt-preflight
description: gh-gantt のコミットや配布の前に、公開予定ファイルの個人情報、Git の名義、両配布形式の同期、アイコンの整合性を確認する。
---

# 公開前の確認

- `git status --short --untracked-files=all` と `git diff --cached --stat` で候補とステージ済みの内容を区別する。初回コミットでは未追跡ファイルが通常の diff に出ない。
- `npm run privacy` で作業ツリーを調べる。ステージ済みの版は `npm run privacy -- --staged` で別に確認する。検出箇所の値は回答に転記しない。実名、業務の案件名、内部 URL、スクリーンショット、アイコンのメタデータは目視でも確認する。
- `git var GIT_AUTHOR_IDENT` と `git var GIT_COMMITTER_IDENT` で実際の名義を確認する。必要なら `git config --show-origin --get user.email` で設定元を調べる。メールや認証情報をドキュメントへ書き込まない。
- `npm run check` でバージョン、URL、起動条件、画像、コードの一致を確認する。不一致なら双方の差分を読み、ユーザースクリプトの `// ==/UserScript==` より後と拡張版を同期する。拡張固有の変更を勝手に上書きしない。
- 表示の変更は `npm test` でも検証する。検出した点、修正した点、未確認の点を報告する。コミットや公開の実行は依頼の範囲に合わせる。
