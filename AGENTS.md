# gh-gantt 開発ガイド

GitHub Projects の Roadmap に日本語・英語対応のガント表示を追加する。ブラウザで動く本体に npm の依存関係はない。テストには Node.js 22 以降と Playwright を使う。

## 修正する場所

- `gh-projects-gantt-grid.user.js` を編集し、メタデータの終了行 `// ==/UserScript==` より後を `extension/gantt.js` と同期する。行数は固定しない。両方に独自の変更があれば先に差分を確認する。
- `CFG` が設定、`measure()` が GitHub の目盛りと固定列の計測、`apply()` が描画と CSS、`schedule()` が再描画を担う。カードの値は `memex()` と `fetchFresh()` で取得する。GitHub の画面構造に依存する箇所は [実装メモ](docs/implementation.md) に記録がある。
- gh-gantt の操作ラベルやメッセージは `tr(日本語, 英語)` で組み立てる。Issue の題名や本文、チーム独自の値は原文を保つ。`tests/language.spec.cjs` でブラウザの言語、切り替え、固定列の幅を、`tests/storage.spec.cjs` でサイトデータを無効にした場合を確認する。
- 配布版を更新するときは `@version` と `extension/manifest.json` の `version` をそろえる。Tampermonkey と Chrome 拡張を同時に有効にすると操作が二重に処理されることがある。

## ローカルでの確認

初回はリポジトリのルートで次を実行する。

```sh
npm ci
npx playwright install chromium --no-shell
npm test
```

| コマンド | 確認できること |
|---|---|
| `npm run check` | JS の構文、両配布版の一致、配布 URL、ドキュメントのリンク、画像の寸法と整合性 |
| `npm test` | 上記の確認、検証データの重複防止、両配布版のブラウザテスト |
| `npm run preview` | 架空データの Roadmap を専用 Chromium で表示。GitHub への接続は不要 |
| `npm run test:ui` | Playwright の画面でテストを選んで再実行 |
| `npm run privacy` | 未追跡ファイルを含む公開候補の簡易検査 |
| `npm run privacy -- --staged` | Git のインデックスの内容を検査 |

ブラウザテストは GitHub へのリクエストをローカルで処理し、架空のデータだけを使う。ユーザースクリプトはページの先頭で実行し、拡張版は Chromium に読み込む。Tampermonkey の導入や実際の GitHub 側の変更は別途確認する。画像は `test-results/` に出力され、次回実行時に置き換わる。

### プレビューとインストールの確認

- `npm run preview` では左上の4案、ズーム、ダーク表示、マイルストーンの密度を切り替えられる。本体の左上には開始日と終了日が出る。「全期間」または日付を押してカレンダーを開く。画面の基準日は 2026 年 12 月 28 日。WSL からウィンドウを開くには WSLg などのグラフィカル環境を使う。
- マイルストーンは「同日・近接 7件」で段の再利用と `+1`、「同日 12件」で3段目の `+9` を確認する。`tests/milestones.spec.cjs` で表示期間、スクロール、キーボード操作も検証する。
- README の見本はテストの架空データを使う。`npm test` の後、`test-results/` 内の `roadmap.png`、`milestones.png`、`period.png`、`calendar.png`、`roadmap-en.png`、`calendar-en.png` を目視確認する。見本を更新するときは `docs/` 内の対応する画像を置き換え、確認済みファイルの SHA-256 を `scripts/privacy.cjs` に反映する。実際の GitHub 画面の画像や認証済みプロファイルは含めない。
- 公開前に Tampermonkey のインストールを試すには `node serve-tmp.cjs` を実行し、同じマシンで `http://127.0.0.1:8765/gh-projects-gantt-grid.user.js` を開く。配布ファイルと README だけをループバックで配信する。終了は Ctrl+C。配布版の更新先は公開リポジトリなので、手元で変更したコードを試すときは自動更新に注意する。

## GitHub 上の検証用 Project

個人所有の `gh-gantt` で GitHub CLI のログイン先と `origin` が一致するときに使える。外部への書き込みは検証用 Project の作成や更新が依頼されたときに限る。

1. `npm run project:setup` で作成先を確認する。この段階では書き込まない。
2. 作成には GitHub CLI の `project` 権限が必要。権限を追加する場合はアカウント所有者が `gh auth refresh -h github.com -s project` で認可する。
3. `npm run project:setup -- --apply` で非公開の `gh-gantt | Roadmap UI Test` をリポジトリに関連付ける。日付フィールド、Roadmap ビュー、架空のドラフト8件を用意する。同名で連携済みの検証用 Project があれば再利用し、既存のドラフトの設定済み日付を維持する。検証用のタイトルと本文が一致する同一リポジトリの変換済み Issue はそのまま残す。テストは `node --test tests/setup-project.cjs` で個別に実行できる。
4. `npm run project:open` でローカルの拡張だけを読み込んだ一時 Chromium を開く。GitHub CLI とブラウザのログインは別なので、本人がブラウザで GitHub にログインする。確認後に検証タブを閉じると一時プロファイルは破棄される。`npm run project:open -- --milestones` で保存済みビューを変えずにマイルストーン別に開く。URL だけを確認する場合は `--url-only` を指定する。
5. 初回は Date fields の開始に Start date、終了に Target date を選ぶ。Markers で Milestone を有効にし、Quarter にする。検証用ビューで View → Save view → Save を押し、再読み込み後に設定が残ることを確認する。ドラフトだけの Project ではマイルストーンの印は出ない。表示テストは `npm run preview` でも行える。
6. Quarter / Month / Year、ライトとダーク、横スクロール、カード、詳細パネルを試す。＋ やバーのドラッグは実際に日付を保存するので検証用ドラフトでのみ試し、変更は戻す。基準日を固定するプレビューはログイン済みのブラウザとは別のコンテキストで実行する。

## プロジェクト専用スキル

- [gh-gantt-ui](.agents/skills/gh-gantt-ui/SKILL.md) を表示崩れの調査や回帰テストに使う。
- [gh-gantt-preflight](.agents/skills/gh-gantt-preflight/SKILL.md) を公開前に使う。パターン検査で判定できない組織名、非公開の案件名、課題本文、スクリーンショットも確認する。

認証状態、個別の Git 設定、実際のプロジェクトのデータをリポジトリに含めない。テスト結果はローカルの模擬画面と実際の GitHub のどちらで確認したかを明記する。
