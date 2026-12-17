# 表示のカスタマイズ

[使い方に戻る](../README.md)

表示言語は左上の地球儀から「自動」「日本語」「English」を選べます。コードの編集は不要です。

通常は設定を変えずに使えます。独自に調整する場合は、ユーザースクリプトの編集画面、または展開した `extension/gantt.js` の冒頭にある `CFG` を編集してください。変更後はユーザースクリプトを保存するか拡張を再読み込みし、Project のページを再読み込みします。更新で変更が上書きされることがあるため、変更した設定を控えておいてください。

例として、最初に表示する倍率を GitHub の設定に合わせたい場合は `forceZoom: null`、祝日の帯を外したい場合は `holidays: []` とします。

| 項目 | 既定 | 内容 |
|---|---|---|
| `tierYear` / `tierMonth` / `tierDay` / `tierDow` | true | 各段の表示 |
| `showRange` | true | 左上の開始日・終了日、カレンダー、「今日に戻る」と言語選択を表示。初期値は「全期間」。指定した期間はタブ内だけで有効 |
| `forceZoom` | `'quarter'` | ページを開いたときに指定する倍率。`'month'` または `null` も指定可能。手動での変更はそのまま反映 |
| `milestonesLast` | true | マイルストーン段を最下段へ |
| `dailyLines` / `weekendBand` | true | 1日ごとの縦線 / 土日の帯 |
| `monthLines` / `hideDupDividers` | true | 月初の線を濃くし、同じ位置にある GitHub の線を隠す |
| `minPxPerDay` | 12 | これ未満の幅なら日・曜日の段と罫線を出さない |
| `todayStyle` | `'band'` | `'band'` / `'line'` / `'none'` |
| `todayBadge` | true | 今日を丸・白抜きに（色は紫。赤は日曜・祝日と紛らわしいので使わない） |
| `hoverCard` | true | バー・◆・名前・左の一覧の行にマウスを乗せると、詳細パネルの簡素版を出す。カードの中へマウスを動かせる。マイルストーン（◆・名前・グループの帯）は押すとカードを固定する |
| `milestoneLine` | `'dashed'` | `'dashed'` / `'hide'` / `'keep'` |
| `styleMilestoneLabel` | true | GitHub のマイルストーン名を読みやすく |
| `dimDividers` | true | イテレーションの区切り線を薄く |
| `tightGroups` / `groupGap` | true / 1 | グループ間の空白を詰めるかどうかと間隔（px） |
| `localizeDates` | true | 日本語を選んだときにバーや吹き出しにある英語の期間表示を日本語に変換 |
| `compact` | true | 左の表と行を詰める |
| `fitNarrow` | true | ウィンドウを狭めたときに一覧の表示幅とガントの高さを調整する。日付欄は Quarter で約18日分が目安。モバイルの省略表示ではタイトルと日付欄に幅を分ける。広げると元の列幅に戻る |
| `clickSlop` | 6 | バーを押してこの px 未満しか動かなかったらクリックとして扱う（GitHub は 3〜4px でドラッグ＝日付の移動になり、詳細パネルが開かない）。0 で GitHub のまま |
| `addFeedback` | true | 日付の無い課題の「＋」（Add to today）を押してから、バーが出るまで「今日に追加中…」を出す（GitHub は保存が終わるまで何も出さない。実測 3.5〜4.5 秒）。保存に失敗したら「追加できませんでした」 |
| `fetchFresh` | true | ステータス等の値を GitHub から取り直す（ページの埋め込みデータには入っていないことがある）。ページ自身が使う読み出し（GET）を呼ぶだけで、書き換えはしない |
| `clampTooltips` | true | ホバーの吹き出しが左の一覧に被ったとき、右へ寄せて避ける |
| `groupBracket` | true | グループ（マイルストーン）のまとめの帯を細い帯（4px）にし、期間をその上に出す（帯も期間の文字もマイルストーンなら緑） |
| `groupMilestones` | true | 名前が重なるマイルストーンを「先頭の名前 +N」にまとめる。左上のボタンで最大3段まで開閉できる |
| `unifyMilestone` | true | ◆ と名前を 1 つの部品として扱う（Tab で止まるのは名前だけ・枠は両方を囲む・どちらに乗せても同じ反応・押したときも同じ）。`groupMilestones` が要る |
| `hideResizeIcon` | true | 列幅の取っ手のアイコン（↔）と吹き出しを隠す。列の境目をドラッグして幅を変える機能は残る |
| `barText` / `barIcon` | false | バーの中の文字とアイコン。切ると塗りつぶしのガントになる |
| `barStyle` | `'solid'` | `'solid'`（塗りつぶし）/ `'filled'`（薄い塗り）/ `'plain'` |
| `density` | 行30px等 | 行の高さ・文字サイズ・バーの高さ |
| `heights` | 年22、日20、曜日18、マーカー22 | 各見出しの高さ（px）。年の上には操作ボタン用の余白も確保 |
| `holidays` | 2026–2027 | 祝日 `'YYYY-MM-DD'`。入れた日は帯になる |

## 祝日データ

同梱する日本の祝日・休日は2026年の18日と2027年の17日です。[内閣府の祝日一覧](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html)を参照しています。他の年や地域の休日は `holidays` に `YYYY-MM-DD` 形式で指定してください。外部のカレンダーは取得しません。
