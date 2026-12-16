---
name: gh-gantt-ui
description: gh-gantt の Roadmap で日付のずれ、固定列への重なり、ホバーカードやズームの不具合を再現し、ユーザースクリプトと Chrome 拡張の表示を Playwright で検証する。
---

# Roadmap の表示検証

リポジトリのルートで実行する。初回の準備は AGENTS.md を参照。

1. 再現条件をズーム、表示幅、テーマ、データの有無に分ける。既存ケースは `tests/roadmap.spec.cjs`、架空のページは `tests/roadmap.html` にある。実際の画面から HTML や埋め込み JSON をコピーせず、必要な構造だけを再現する。
2. 片方だけで切り分ける場合は `npx playwright test --project=userscript -g '横スクロール'` のように絞る。修正前に失敗を再現し、修正後は `npm test` で両方を確認する。異常が出たら `test-results/` 内の画像を確認する。
3. 描画のずれはスクロール領域の左端を基準にする。GitHub の日付要素は非表示になるため、元の座標には `time.style.left` と `style.width` を使う。固定列の幅は sticky な一覧セルの右端から測る。横スクロールや幅変更後にマスクの右端と比較する。
4. ホバーは Playwright の `hover()` で実際にマウスを動かす。カードの内容と表示位置を検証し、別ケースへ進む前に Escape で閉じる。連続移動そのものを調べる場合はカードと次のバーの座標が重なっていないか記録する。
5. GitHub 側の変更が疑われる場合は専用テスト Project で拡張を一つだけ有効にする。日付フィールド、Quarter / Month / Year、ドラフトの有無を確認し、実際のクラス名とスクリプトの `measure()` を比較する。日付が保存される操作は検証用ドラフトに限定し、変更を戻す。

報告には再現した画面条件、テスト名、確認できた範囲を含める。ローカルの模擬画面と GitHub 上の実測、スクリプトの挿入と Tampermonkey 経由の導入は区別する。
