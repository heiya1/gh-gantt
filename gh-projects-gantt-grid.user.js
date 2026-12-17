// ==UserScript==
// @name         GitHub Projects Roadmap: ガント化（多段ヘッダー + 罫線 + マーカー）
// @name:en      GitHub Projects Roadmap: Gantt chart
// @namespace    https://github.com/heiya1/gh-gantt
// @version      3.64.0
// @homepageURL  https://github.com/heiya1/gh-gantt
// @supportURL   https://github.com/heiya1/gh-gantt/issues
// @updateURL    https://raw.githubusercontent.com/heiya1/gh-gantt/main/gh-projects-gantt-grid.user.js
// @downloadURL  https://raw.githubusercontent.com/heiya1/gh-gantt/main/gh-projects-gantt-grid.user.js
// @description  GitHub Projects の Roadmap を一般的なガントチャート風にする。年/月/日/曜日/マイルストーンの多段ヘッダー、1日ごとの縦線、土日・祝日の帯、今日の帯とバッジ、マイルストーンの◆と名前。
// @description:en  Add daily gridlines, date ranges, milestones and detail cards to GitHub Projects Roadmap. Choose English or Japanese.
// @match        https://github.com/orgs/*/projects/*
// @match        https://github.com/users/*/projects/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
(() => {
  'use strict';

  // ---- 設定 ---------------------------------------------------------------
  const CFG = {
    tierYear: true,          // 年の段
    tierMonth: true,         // 月の段（GitHub の段を流用し "May 2026" → "5月" に差し替え）
    tierDay: true,           // 日の段（自前で作るのでズームに関係なく 1日ごとに出る）
    tierDow: true,           // 曜日の段
    showRange: true,         // 固定列の左上に期間の選択と「今日に戻る」を表示する

    // 読み込み時にズームをこれに合わせる。'quarter' | 'month' | null（合わせない）
    // Year（1日4px）だと日付も曜日も物理的に入らないので、既定を Quarter に寄せる。
    // GitHub 側の「Save view」でビューに保存する手もあるが、それはプロジェクトを見る
    // 全員に影響する。こちらは自分のブラウザの中だけで完結する。
    // 合わせるのは読み込み後 1 回だけ。あとから手で変えたズームは尊重する。
    forceZoom: 'quarter',
    milestonesLast: true,    // マイルストーンの段を最下段に移す

    dailyLines: true,        // 1日ごとの縦線
    monthLines: true,        // 月の変わり目に濃い縦線
    weekendBand: true,       // 土日に帯
    minPxPerDay: 12,         // 1日がこれ未満の幅なら 日/曜日 の段と縦線を出さない（Year ズーム対策）

    todayStyle: 'band',      // 'band'（1日幅の帯・推奨） | 'line'（細い縦線） | 'none'
    todayBadge: true,        // 日の段の今日を丸・白抜きにする（色は --gc-today）
    milestoneLine: 'dashed', // 'dashed'（薄い点線・推奨） | 'hide' | 'keep'（GitHub のまま）
    styleMilestoneLabel: true, // GitHub が markersRow に出しているマイルストーン名を読みやすくする
                               // （名前は GitHub 側が既に描いている。自前で足すと二重になる）
    dimDividers: true,       // イテレーションの区切り線を薄くする（1日ごとの縦線と喧嘩するため）
    hideDupDividers: true,   // GitHub の区切り線が自前の月の線と同じ位置なら隠す（線が二重で太く見える）
    tightGroups: true,       // グループの間の空白を詰める
    groupGap: 1,             // グループの区切り（既定は 14px の空白。1 にすると単線になる）
    localizeDates: true,     // 日本語表示時にバーの期間表記を変換する（Mon, Oct 5 → 10/5(月)）

    // 左の表と行を詰める。false なら GitHub の既定（行 40px）のまま
    compact: true,
    fitNarrow: true,         // 狭い画面で一覧が日付欄を占めすぎる場合に表示幅を調整する
    density: {
      row: 30,       // 行の高さ（既定 40）。バーより十分高くして上下に隙間を作る
      group: 30,     // グループ見出しの高さ（既定 44）
      font: 12,      // タイトルの文字（既定 14）
      lineHeight: 16,
      icon: 14,      // Issue アイコン（既定 16）
      bar: 14,       // タイムラインのバーの高さ（既定 28）。行の高さより十分低くして上下に隙間を作る
      barFont: 8,
      label: 10,     // タイトル欄のラベルと番号の文字
    },
    barIcon: false,          // バーの中の丸いアイコン（Issue の状態）を出すか
    barText: false,          // バーの中に文字を出すか。false だと塗りつぶしのガントらしい見た目になる
                             // （タイトルは左の一覧に出ているし、ホバーで期間が出る）
    clampTooltips: true,     // ホバーの吹き出しが左の一覧に被ったとき、右へ寄せて避けるか
    hoverCard: true,         // バーにマウスを乗せると、詳細パネルの簡素版（期間・担当者・マイルストーン等）をバーの下に出す
    clickSlop: 6,            // バーを押してこの px 未満しか動かなかったら、クリックとして扱う（GitHub は 3〜4px でドラッグ
                             // ＝日付の移動になり、詳細パネルが開かない。Quarter では 1 日ずれることがある）。0 で GitHub のまま
    addFeedback: true,       // 日付の無い課題の「＋」（Add to today）を押してから、バーが出るまで「今日に追加中…」を出す
                             // （GitHub は保存が終わるまで何も出さないので、押しても何も起きないように見える。実測 4〜5 秒）
    fetchFresh: true,        // ステータス等の値を GitHub から取り直す（ページの埋め込みデータには入っていないことがある）。
                             // ページ自身が使う読み出し（GET）を呼ぶだけで、書き換えはしない
    groupBracket: true,      // グループ（マイルストーン）のまとめの帯を細い帯にし、期間をその上に出す
    groupMilestones: true,   // 近い期限を「+N」でまとめ、開閉ボタンで最大3段まで展開できるようにする
    unifyMilestone: true,    // ◆ と名前を 1 つの部品として扱う（Tab で止まるのは名前だけ・枠は両方を囲む・
                             // どちらに乗せても同じ反応・◆ を押すと名前と同じ）。groupMilestones が要る
    hideResizeIcon: true,    // 列幅の取っ手のアイコン（↔）と吹き出しを隠すか（ドラッグで幅を変える機能は残る）
    barStyle: 'solid',       // 'solid'（塗りつぶし・推奨） | 'filled'（薄い塗り） | 'plain'（GitHub のまま）

    // 年の上には GitHub のツールバーの高さを別途確保する
    heights: { year: 22, day: 20, dow: 18, markers: 22 },
    // 祝日 'YYYY-MM-DD'。入れた日は土日と同じ帯になる。
    // 出典: 内閣府「国民の祝日について」の公式 CSV
    // https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv
    // 先の年の休日は、春分・秋分を含む公式の一覧が公表されたら追記する。
    holidays: [
      // 2026
      '2026-01-01', '2026-01-12', '2026-02-11', '2026-02-23', '2026-03-20',
      '2026-04-29', '2026-05-03', '2026-05-04', '2026-05-05', '2026-05-06',
      '2026-07-20', '2026-08-11', '2026-09-21', '2026-09-22', '2026-09-23',
      '2026-10-12', '2026-11-03', '2026-11-23',
      // 2027
      '2027-01-01', '2027-01-11', '2027-02-11', '2027-02-23', '2027-03-21',
      '2027-03-22', '2027-04-29', '2027-05-03', '2027-05-04', '2027-05-05',
      '2027-07-19', '2027-08-11', '2027-09-20', '2027-09-23', '2027-10-11',
      '2027-11-03', '2027-11-23',
    ],
  };
  // ------------------------------------------------------------------------

  const STYLE_ID = 'gh-gantt-style';
  // 明示的に選んだ言語だけを保存する。サイトデータが無効な場合もこのページでは切り替えられる。
  const LANGUAGE_KEY = 'gh-gantt:language';
  const browserLanguage = () => /^ja(?:-|$)/i.test(navigator.language) ? 'ja' : 'en';
  const readLanguage = () => {
    try {
      const value = localStorage.getItem(LANGUAGE_KEY);
      if (value === 'ja' || value === 'en') return value;
    } catch { /* サイトデータを利用できない */ }
    return 'auto';
  };
  let languageSetting = readLanguage();
  let lang = languageSetting === 'auto' ? browserLanguage() : languageSetting;
  const tr = (ja, en) => lang === 'ja' ? ja : en;
  const enCount = (count, noun) => count + ' ' + noun + (count === 1 ? '' : 's');
  const JP_DOW = ['日', '月', '火', '水', '木', '金', '土'];
  const EN_DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const weekday = i => tr(JP_DOW[i], EN_DOW[i]);
  const monthLabel = n => tr(n + '月', EN_MONTHS[n - 1].slice(0, 3));
  const rangeFieldStems = () => [tr('開始', 'Start'), tr('終了', 'End')];
  const dateSuffix = () => tr('日', ' date');
  const rangeFields = () => rangeFieldStems().map(name => name + dateSuffix());
  const unset = () => tr('未設定', 'Not set');
  const dateRangeLabel = () => tr('期間', 'Dates');
  const openLabel = () => tr('別タブで開く ↗', 'Open in new tab ↗');
  const pinHint = () => tr('クリックで固定', 'Click to pin');
  const addMessage = failed => failed ? tr('追加できませんでした', 'Could not add date') : tr('今日に追加中…', 'Adding to today…');
  const DAY_MS = 86400000;
  const todayISO = () => new Date().toLocaleDateString('sv-SE');

  // GitHub はタイトル列が自動的に縮む直前まで、一覧に通常の列幅を使う。
  // 日付欄に Quarter で約18日分を残す。モバイルの省略表示ではタイトルも読めるよう半分ずつにする。
  // GitHub が行に設定した元の幅は変えず、CSS での表示だけを切り替える。
  const fitTable = (scroll, row) => {
    if (!CFG.fitNarrow) return;
    const w = scroll.clientWidth;
    // 全グループが閉じているとき、行幅は取っ手やグループ見出しのインライン指定から取る。
    const group = scroll.querySelector('[class*="roadmapGroupHeader__"]');
    const handle = scroll.querySelector('[class*="tableHeaderDrag__"]');
    const original = row?.style.marginLeft.endsWith('px') ? -parseFloat(row.style.marginLeft) :
      !row && group?.style.width.endsWith('px') ? parseFloat(group.style.width) :
      !row && handle?.style.left.endsWith('px') ? parseFloat(handle.style.left) + 9 : 0;
    // GitHub はクラスが変わる前に 135px の省略表示を使う幅がある。
    const mobile = original < 200 && (row?.classList.contains('narrow-roadmap-table') || w < 600);
    const target = mobile ? Math.min(244, Math.max(160, Math.round(w / 2)))
      : Math.min(original, Math.max(220, w - 288));
    const title = row?.querySelector('.roadmap-table-cell[class*="titleCell__"]');
    const lead = title ? parseFloat(getComputedStyle(title).left) : 0;
    if (!w || !(original > 0) || (original === target && row) || !(lead >= 0 && lead < target)) {
      scroll.removeAttribute('data-gc-fit');
      return;
    }
    const mode = mobile ? 'small' : 'normal';
    if (scroll.dataset.gcFit !== mode) scroll.dataset.gcFit = mode;
    scroll.style.setProperty('--gc-viewport', w + 'px');
    scroll.style.setProperty('--gc-fit-width', target + 'px');
    scroll.style.setProperty('--gc-fit-title', (target - lead) + 'px');
  };

  // 狭い画面では GitHub がページ全体をスクロールし、日付ヘッダーも画面外へ流れる。
  // 一覧が入る高さに収めて本来の sticky を効かせる。高さが足りない場合は
  // 上のメニューをスクロールできるようにして、見出しと数行を一緒に見せる。
  const fitHeight = scroll => {
    if (!CFG.fitNarrow || getComputedStyle(scroll).position !== 'static') return 0;
    const outer = scroll.closest('[class*="prc-PageLayout-ContentWrapper-"]');
    if (!outer?.clientHeight || !['auto', 'scroll'].includes(getComputedStyle(outer).overflowY)) return 0;
    // 既にページがスクロールしている場合も、最上部でのメニューの高さを使う。
    const top = scroll.getBoundingClientRect().top - outer.getBoundingClientRect().top - outer.clientTop + outer.scrollTop;
    return Math.min(outer.clientHeight, Math.max(300, outer.clientHeight - Math.ceil(top)));
  };

  /**
   * Roadmap の座標系を GitHub 自身が目盛りに書いているインラインスタイルから読む。
   *   px       = 1日の幅
   *   baseLeft = 原点の x。0 ではない（タイトル列ぶんの左の余白が入る。Quarter で 80px を実測）
   *   baseISO  = 原点の日付
   * GitHub はマーカーを「その日の中央」に置く（= baseLeft + n*px + px/2）。
   */
  const measure = () => {
    const scroll = document.querySelector('[class*="roadmapScrollContainer__"]');
    const header = scroll?.querySelector('[class*="roadmapHeader__"]');
    const area = scroll?.querySelector('[class*="roadmapItemsArea__"]');
    if (!scroll || !header || !area) return null;
    // 日の目盛りは見出しの中だけから拾う。詳細パネルの日付の欄で開くカレンダーの日のマスも同じ day__ の名前で、
    // ページの先に置かれるので、ページ全体から拾うとそちらを目盛りと取り違えた（幅が無いので測れず、
    // 見た目の CSS ごと外れて GitHub の元の見た目に戻っていた）
    const ticks = [...header.querySelectorAll('[class*="day__"]')];
    if (!ticks.length) return null;

    const px = parseFloat(ticks[0].style.width);
    const baseLeft = parseFloat(ticks[0].style.left);
    const baseISO = ticks[0].getAttribute('datetime');
    // 末尾の期間を左寄せするための空きは、日数の計算には含めない。
    const canvasW = scroll.style.getPropertyValue('--gc-range-tail') ? area.offsetWidth : scroll.scrollWidth;
    if (!px || !baseISO || Number.isNaN(baseLeft) || !canvasW) return null;

    // 左の固定列（番号 + タイトル）の幅。sticky なセルの右端から実測する。
    // GitHub 側で列幅を変えられるので固定値にはしない。
    // 日付が壊れていたら何もしない。
    // ここを通すと年の段のループが `NaN === NaN` で進まず、タブが固まる。
    const base = new Date(baseISO + 'T00:00:00Z');
    if (Number.isNaN(base.getTime())) return null;

    // 左の固定列（番号 + タイトル）の幅。sticky なセルの右端から実測する。
    // 覆いもマスクもスクロール領域の左端に sticky で貼るので、
    // 画面座標ではなく「スクロール領域の左端からの幅」で持つ
    // （ロードマップが画面の x=0 から始まらないレイアウトだと、その分だけ余分に覆ってしまう）。
    const originX = scroll.getBoundingClientRect().x + scroll.clientLeft;
    let colW = 0;
    let colCells = [];
    const sampleRow = [...area.querySelectorAll('[class*="roadmap-row"]')]
      .find(r => r.querySelector('[class*="titleCell__"]'));
    fitTable(scroll, sampleRow || area.querySelector('.roadmap-row'));
    // 数えるのは一覧のセル（roadmap-table-cell）だけ。行の中には、ほかにも GitHub の固定（sticky）の部品がある:
    // 日付の無い課題の「Add to today」（一覧のすぐ右）、バーが画面の外にあるときの「Scroll to」（右端）。
    // これらまで数えると、覆いが時間軸に掛かる（右端の「Scroll to」まで数えると、時間軸がほぼ隠れる）
    if (sampleRow) {
      for (const c of sampleRow.children) {
        if (getComputedStyle(c).position === 'sticky' && /\broadmap-table-cell\b/.test(c.className)) {
          colCells.push(c);
          colW = Math.max(colW, Math.round(c.getBoundingClientRect().right - originX));
        }
      }
    }
    // 課題の行が 1 つも無い（空のプロジェクト・絞り込みで 0 件・全部畳んだ）ときは、「Add item」の行やグループの見出しの行など、
    // 左に固定された（sticky な）セルから測る。測れないと幅 0 として扱い、覆いが作られず、日付の段が一覧の上まで出ていた
    if (!colW) {
      for (const c of document.querySelectorAll('[class*="roadmapItemsArea__"] [class*="RoadmapCell__"], [class*="roadmapItemsArea__"] [class*="GroupHeader__"]')) {
        if (getComputedStyle(c).position !== 'sticky') continue;
        const r = c.getBoundingClientRect();
        // 左端から始まるものだけ（上と同じ理由で、一覧の右や右端に固定された部品は数えない）
        if (!r.width || r.x - originX > 2) continue;
        colCells.push(c);
        colW = Math.max(colW, Math.round(r.right - originX));
      }
    }

    return {
      px, baseLeft, baseISO, canvasW, header, area, ticks, colW, colCells, originX, scroll,
      base,
      totalDays: Math.max(1, Math.round((canvasW - baseLeft) / px)),
      dense: px >= CFG.minPxPerDay,
    };
  };

  /** 段を作る。中身の作り直しは署名が変わったときだけ（= MutationObserver と喰い合わない） */
  const tier = (m, name, height, sig, fill, withCaulk) => {
    let row = m.header.querySelector(`:scope > .gc-tier-${name}`);
    if (!row) {
      row = document.createElement('div');
      row.className = `gc-tier gc-tier-${name}`;
      m.header.appendChild(row);
    }
    row.style.cssText =
      `position:relative;display:flex;flex:none;width:${m.canvasW}px;height:${height}px;`;
    if (row.getAttribute('data-gc-sig') !== sig) {
      row.textContent = '';
      // 原点のぶんだけ先頭を空ける（これが無いと日付が左へ baseLeft px ずれる）
      const sp = document.createElement('div');
      sp.className = 'gc-spacer';
      sp.style.cssText = `flex:none;width:${m.baseLeft}px;`;
      row.appendChild(sp);
      fill(row);
      row.setAttribute('data-gc-sig', sig);
    }
    if (withCaulk) caulk(row, m.colW);
    return row;
  };

  /**
   * 左の固定列ぶんの覆い。ヘッダには固定列が無いので、これが無いと
   * 日付や曜日が左の一覧の上にまではみ出して見える。
   * 幅を取ってから負のマージンで打ち消すので、日付セルの位置はずれない。
   * sticky + z-index:2 なので、静的にも絶対配置にも置かれた日付セルより手前に描かれる。
   */
  const caulk = (row, colW, float_) => {
    if (!row || !(colW > 0)) return;
    let c = row.querySelector(':scope > .gc-caulk');
    if (!c) {
      c = document.createElement('div');
      c.className = 'gc-caulk';
      row.insertBefore(c, row.firstChild);
    }
    if (float_) {
      // 高さ 0 の入れ物（◆ と今日の赤丸のハンドルはここに absolute で入っている）用。
      // 被せる範囲はハンドルの実寸法から決める。広げすぎると、ヘッダは
      // z-index:3 で本体より手前なので、すぐ下のグループ見出しまで薄く覆ってしまう。
      // 負のマージンで流れの高さは 0 のままにする
      // （sticky は流れの中に居る必要があるので absolute にはできない）。
      // ◆ のボタンは z-index:2 なので 3 で被せる。
      const host = row.getBoundingClientRect();
      let top = 0, bot = 0;
      for (const n of row.querySelectorAll('[class*="roadmapNub__"], [class*="markerNubBase__"]')) {
        const r = n.getBoundingClientRect();
        if (!r.height) continue;
        top = Math.min(top, Math.round(r.y - host.y));
        bot = Math.max(bot, Math.round(r.bottom - host.y));
      }
      if (bot <= top) { c.style.cssText = 'display:none;'; return; }
      c.dataset.gcFloat = `${top},${bot}`;
      c.style.cssText =
        `position:sticky;left:0;z-index:3;flex:none;height:${bot - top}px;width:${colW}px;` +
        `margin:${top}px -${colW}px ${-bot}px 0;`;
    } else {
      delete c.dataset.gcFloat;
      c.style.cssText =
        `position:sticky;left:0;z-index:2;flex:none;height:100%;width:${colW}px;margin-right:-${colW}px;`;
    }
  };

  /**
   * 本体側の左の列を覆うマスク。
   * 罫線は roadmapItemsArea の背景なので画面の全幅に描かれるが、左の列を作っているのは
   * 行ごとの sticky セルだけ。そのため「グループとグループのすき間」や行の無い帯では
   * 何にも覆われず、左の一覧の裏に罫線と土日の帯が透けて見える。
   * 列幅ぶんの sticky な板を1枚敷いて塞ぐ。
   * 重なり順: itemsArea の背景 < このマスク(4) < 行の sticky セル(5)。
   * 高さぶんの負のマージンで、後ろの行の位置はずらさない。
   */
  const MONTH_NUMBER = Object.fromEntries(EN_MONTHS.map((name, i) => [name.slice(0, 3), i + 1]));
  const JP_ABBR = Object.fromEntries(EN_DOW.map((name, i) => [name, JP_DOW[i]]));
  const ONE_DATE = String.raw`(\w{3}), (\w{3}) (\d{1,2})(?:,? (\d{4}))?`;
  const RANGE_RE = new RegExp(`^${ONE_DATE}(?: [-–] ${ONE_DATE})?$`);

  /**
   * バーの期間表示を日本語にする。
   * 位置から日付を逆算する方法は、バーが画面端で切り詰められるため使えなかった。
   * 英語表記に曜日が入っているので、そこから組み直す（年は表示に使わないので不要）。
   * 自分で変換したままの要素だけ英語に戻す。GitHub が再利用した要素の新しい日付を上書きしない。
   */
  const translatedDates = new WeakMap();
  const localizeDates = (root = document) => {
    const f = (dw, mo, da) => `${MONTH_NUMBER[mo]}/${da}(${JP_ABBR[dw]})`;
    for (const e of root.querySelectorAll('[class*="pillContent__"] *, [class*="roadmapPillTooltipBubble__"]')) {
      if (e.children.length) continue;
      const original = e.textContent;
      const saved = translatedDates.get(e);
      if (saved && original === saved.text) {
        if (lang === 'ja') continue;
        e.textContent = saved.original;
      }
      if (saved) translatedDates.delete(e);
      if (lang !== 'ja') continue;
      const mm = original.trim().match(RANGE_RE);
      if (!mm) continue;
      if (!JP_ABBR[mm[1]] || !MONTH_NUMBER[mm[2]] || (mm[5] && (!JP_ABBR[mm[5]] || !MONTH_NUMBER[mm[6]]))) continue;
      const first = f(mm[1], mm[2], mm[3]);
      const text = mm[5] ? first + ' – ' + f(mm[5], mm[6], mm[7]) : first;
      translatedDates.set(e, { original, text });
      e.textContent = text;
    }
  };

  /**
   * グループの間の空白を詰める。実測した内訳:
   *   - グループとグループの間に 14px の空の Box が 1 つ
   *   - グループ見出しを包む Box が 44px あるのに、中の見出しは 30px（14px 余る）
   * どちらも class 名がハッシュ付きの汎用 Box なので、CSS ではなく
   * 「見出しの親」「RowGroup の隣」という位置関係から JS で特定する。
   */
  const tightenGroups = (D) => {
    for (const w of document.querySelectorAll('[class*="styledGroupHeaderWrapper__"]')) {
      const box = w.parentElement;
      if (box && box.style.height !== `${D.group}px`) box.style.height = `${D.group}px`;
    }
    const host = document.querySelector('[class*="roadmapItem__"]');
    if (!host) return;
    for (const c of host.children) {
      if (c.classList.contains('gc-leftmask')) continue;
      if (/RowGroup__|markerLineBase__/.test(c.getAttribute('class') || '')) continue;
      if (c.children.length) continue;                 // 中身のある箱は触らない
      const h = c.getBoundingClientRect().height;
      // グループの区切り。灰色の帯に見えると邪魔なので、細くして線の色にする。
      // 左の列の上にも出したいので、マスク(z2)より手前の z3 に置く。
      if (h > 0 && h <= 24 && !c.classList.contains('gc-groupsep')) {
        c.classList.add('gc-groupsep');
      }
      if (c.classList.contains('gc-groupsep')) {
        const want = `height:${CFG.groupGap}px;`;
        if (c.style.cssText !== want) c.style.cssText = want;
      }
    }
  };

  /**
   * ズームを CFG.forceZoom に合わせる。読み込み後 1 回だけ。
   * GitHub の「Save view」はこのブラウザでは保存リクエストを送らず、
   * 仮に保存できてもプロジェクトを見る全員に影響する。こちらは自分の画面だけで済む。
   */
  let zoomDone = false;
  const forceZoom = () => {
    if (zoomDone || !CFG.forceZoom) return;
    const btn = [...document.querySelectorAll('button')]
      .find(b => /^Zoom level:/.test(b.getAttribute('aria-label') || ''));
    if (!btn) return;                       // まだ描かれていない
    const now = (btn.getAttribute('aria-label') || '').toLowerCase();
    zoomDone = true;                        // 1 回だけ（失敗しても再試行しない＝手動の選択を奪わない）
    if (now.includes(CFG.forceZoom)) return;
    btn.click();
    setTimeout(() => {
      const want = CFG.forceZoom;
      const item = [...document.querySelectorAll('[role="menuitemradio"]')]
        .find(e => (e.textContent || '').trim().toLowerCase() === want);
      if (item) item.click();
      else btn.click();                     // 見つからなければメニューを閉じるだけ
    }, 60);
  };

  // clampTooltips が scroll / mouseover からも呼べるように、直近の左列幅を覚えておく。
  let lastColW = 0;
  // ホバーカードがバーの位置から日付を出すのに使う（直近の measure() の結果）
  let lastM = null;

  // 左の一覧の幅を CSS 変数で配る。年・月の名前を「一覧の右端」に貼り付けるのに使う
  // （sticky の left はスクロール領域の左端から測るので、一覧の幅を足さないと一覧の上に来る）。
  const setColVar = (w) => {
    const v = `${w}px`;
    const root = document.documentElement;
    if (root.style.getPropertyValue('--gc-colw') !== v) root.style.setProperty('--gc-colw', v);
  };

  // スクロール中に全行を探し直さずに済むよう、期間と矢印を対応するバーと組で持つ。
  const periodSelector = '[class*="pillContent__"]';
  const arrowSelector = 'button[class*="defaultButton__"]:has(.octicon-arrow-left, .octicon-arrow-right)';
  // GitHub は元の一覧の幅で画面外と判定したグループに期間を描かない。
  // 一覧を縮めたときだけ、セルの開始日と終了日を使って補う。帯の長さから推測しない。
  const fillGroupRanges = m => {
    if (!CFG.groupBracket || !CFG.localizeDates || m.scroll.dataset.gcFit !== 'normal') {
      for (const label of m.area.querySelectorAll('.gc-group-range')) label.remove();
      return;
    }
    for (const bar of m.area.querySelectorAll('span[class*="roadmap-pill"]')) {
      const cell = bar.closest('[class*="RoadmapCell__"]');
      let label = bar.querySelector('.gc-group-range');
      if (!cell || cell.querySelector(periodSelector)) {
        label?.remove();
        continue;
      }
      if (!m.range) periodObserver.observe(cell, {attributeFilter:['data-date-start', 'data-date-end']});
      const { dateStart, dateEnd } = cell.dataset;
      const start = isoToDate(dateStart), end = isoToDate(dateEnd);
      if (!(start <= end) || start.toISOString().slice(0,10) !== dateStart || end.toISOString().slice(0,10) !== dateEnd) {
        label?.remove();
        continue;
      }
      if (!label) {
        label = el('span', 'gc-group-range');
        bar.appendChild(label);
      }
      const text = fmtDay(start, false) + (dateStart === dateEnd ? '' : ' – ' + fmtDay(end, false));
      if (label.textContent !== text) label.textContent = text;
      m.periods.push([label, bar]);
    }
  };

  // GitHub はスクロールの後に class を替え、期間の位置を absolute と sticky で切り替える。
  // 補った期間はセルの日付変更にも追従する。自分で変更する style は監視しない。
  const periodObserver = new MutationObserver(records => {
    if (!lastM?.area.isConnected) return;
    if (records.some(r => r.attributeName !== 'class')) {
      if (lastM.range) {
        lastM.range.all = projectRange(lastM, memex());
        renderRange(lastM.range);
      }
      collectBarLabels(lastM);
    }
    fitTimeline();
  });
  const collectBarLabels = m => {
    const withBars = selector => Array.from(m.area.querySelectorAll(selector), node => [
      node, node.closest('[class*="RoadmapCell__"]')?.querySelector('[class*="roadmap-pill"]')
    ]).filter(([, bar]) => bar);
    m.periods = CFG.groupBracket ? withBars(periodSelector) : [];
    const fit = m.scroll.dataset.gcFit;
    m.arrows = fit ? withBars(arrowSelector) : [];
    // 135px の一覧を広げた分だけ、GitHub が画面内と判断したバーが一覧の裏に入る。
    // その場合だけ補助ボタンを出す。標準の矢印があれば必ずそちらを使う。
    m.hiddenBars = [];
    const previous = new Set(m.area.querySelectorAll('.gc-return'));
    if (fit === 'small') {
      for (const bar of m.area.querySelectorAll(PILL)) {
        const row = bar.closest('[role="row"]');
        if (!row || row.querySelector(arrowSelector)) continue;
        const btn = row.querySelector(':scope > .gc-return');
        if (btn?.gcTarget === bar) previous.delete(btn);
        m.hiddenBars.push({ bar, row, btn: btn?.gcTarget === bar ? btn : null });
      }
    }
    for (const btn of previous) btn.remove();
    periodObserver.disconnect();
    if (m.range) periodObserver.observe(m.area, {subtree:true, attributeFilter:['data-date-start', 'data-date-end']});
    for (const [label] of m.periods) periodObserver.observe(label, {attributeFilter:['class']});
    fillGroupRanges(m);
  };

  // GitHub は横スクロール中、画面に入った期間や矢印を新しい要素で挿入する。
  // apply() を待つと先頭や末尾が欠けたまま描かれるので、その時だけ先に合わせる。
  const barLabelsChanged = (m, records) => {
    const selector = m.scroll.hasAttribute('data-gc-fit') ? [periodSelector, arrowSelector, PILL].join(', ') : periodSelector;
    return records.some(r => m.area.contains(r.target) &&
      [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && (n.matches(selector) || n.querySelector(selector))));
  };

  const returnToBar = ({row, bar}, scroll) => {
    const btn = el('button', 'gc-return', '←');
    btn.type = 'button';
    btn.gcTarget = bar;
    btn.setAttribute('aria-label', tr('左に隠れた予定へ移動', 'Show item to the left'));
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (!bar.isConnected) return;
      const r = bar.getBoundingClientRect();
      const edge = scroll.getBoundingClientRect().left + scroll.clientLeft + lastColW;
      // 予定が長くても、少なくとも終端が読める位置へ戻す。
      const offset = Math.min(r.width, (scroll.clientWidth - lastColW) / 2);
      scroll.scrollLeft += r.right - edge - offset - 12;
    });
    row.prepend(btn);
    return btn;
  };

  // 期間指定はこのページの表示だけに使う。共有ビューのフィルターや課題の日付は変更しない。
  let activeRange = null, rangeView = null;
  const dateX = (m, iso) => m.baseLeft + Math.round((Date.parse(iso) - m.base.getTime()) / DAY_MS) * m.px;
  const dateLabel = iso => lang === 'ja' ? iso.replaceAll('-', '/') : iso;
  const rangeLength = (from, to) => {
    const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
    if (!(days > 0)) return '';
    return tr(days > 1 ? days + '日間' : '1日', enCount(days, 'day'));
  };
  const rangeIcon = (name) => {
    const paths = {
      calendar:'M6 5.5h12q2.5 0 2.5 2.5v10.5Q20.5 21 18 21H6q-2.5 0-2.5-2.5V8Q3.5 5.5 6 5.5ZM8 3v5m8-5v5M4 11h16M8 15h3m2 2h3',
      down:'M6 9l6 6 6-6',
      globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2C6 7 6 17 12 22M12 2c6 5 6 15 0 20',
      today:'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-6 0a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z',
      reset:'M3.5 10a8.5 8.5 0 1 1 1.9 7.3M3.5 4v6h6'
    };
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'gc-range-' + name + '-icon');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  };
  // GitHub は畳んだグループにも日付を残す。編集直後は埋め込みデータよりこちらが新しい。
  // 日付がまだ DOM に無いビューでは、読み込み済みの項目から求めた両端を使う。
  const projectRange = (m, mx) => {
    let from, to;
    for (const cell of m.area.querySelectorAll('[class*="RoadmapCell__"][data-date-start][data-date-end]')) {
      const { dateStart, dateEnd } = cell.dataset;
      if (!dateStart || !dateEnd || dateStart > dateEnd) continue;
      if (!from || dateStart < from) from = dateStart;
      if (!to || dateEnd > to) to = dateEnd;
    }
    if (from && parseRangeDate(from) === from && parseRangeDate(to) === to) return { from, to };
    return mx?.period || null;
  };
  // 今日の年・月・日を端末で決めた後は、夏時間をまたいでも1日ずれないよう UTC で計算する。
  const presetRange = kind => {
    const today = isoToDate(todayISO());
    const y = today.getUTCFullYear(), month = today.getUTCMonth(), day = today.getUTCDate();
    const iso = (m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    if (kind === 'week') {
      const mon = day - (today.getUTCDay() + 6) % 7;
      return { from: iso(month, mon), to: iso(month, mon + 6) };
    }
    const length = kind === 'quarter' ? 3 : 1;
    const start = month - month % length;
    return { from: iso(start, 1), to: iso(start + length, 0) };
  };
  const rangeSeparator = () => {
    const sep = el('span', 'gc-range-separator', tr('～', '–'));
    sep.setAttribute('aria-hidden', 'true');
    return sep;
  };
  const rangeButton = (cls, text) => {
    const b = el('button', cls, text);
    b.type = 'button';
    return b;
  };

  const renderRange = ({ panel, trigger, all }) => {
    const dates = activeRange || all;
    const label = activeRange ? tr('期間指定', 'Custom') : tr('全期間', 'All dates');
    const { from, to } = dates || {};
    const span = dates ? dateLabel(from) + tr(' 〜 ', ' to ') + dateLabel(to) : label;
    const title = tr('期間を指定（' + span + '）', 'Select dates (' + span + ')');
    if (trigger.title === title && panel.hasAttribute('data-selected') === !!activeRange) return;
    panel.toggleAttribute('data-selected', !!activeRange);
    trigger.title = title;
    trigger.setAttribute('aria-label', label + (dates ? tr('、', ', ') + span : ''));
    panel.querySelector('.gc-range-value').textContent = label;
    panel.querySelector('.gc-range-duration').textContent = dates ? rangeLength(from, to) : '';
    const endpoints = panel.querySelectorAll('.gc-range-endpoint');
    for (const [i, date] of [from, to].entries()) {
      const btn = endpoints[i];
      const name = rangeFields()[i];
      const text = date ? dateLabel(date) : unset();
      const dow = date ? weekday(isoToDate(date).getUTCDay()) : '';
      btn.querySelector('.gc-range-date').textContent = text;
      btn.querySelector('.gc-range-weekday').textContent = dow;
      btn.title = tr(name + 'を指定', 'Set ' + name.toLowerCase());
      btn.setAttribute('aria-label', tr(name + ' ' + text + (dow ? '（' + dow + '）' : '') + 'を変更',
        'Change ' + name.toLowerCase() + ', ' + (dow ? dow + ', ' : '') + text));
    }
  };

  // 端を越える横ホイールはブラウザの戻る・進むや、GitHub の目盛り追加より先に止める。
  const limitRangeWheel = event => {
    const m = lastM;
    const limits = m?.range?.limits;
    if (!limits || m.scroll !== event.currentTarget || !event.cancelable || event.ctrlKey ||
        event.metaKey || m.range.menu.contains(event.target)) return;
    const dx = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (!dx || (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(dx))) return;
    const { scroll } = m;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientWidth : 1;
    const x = scroll.scrollLeft + dx * unit;
    if (x >= limits.min && x <= limits.max) return;
    event.preventDefault();
    scroll.scrollLeft = Math.min(limits.max, Math.max(limits.min, x));
    if (!event.shiftKey && event.deltaY) scroll.scrollTop += event.deltaY * unit;
  };

  // 選択した日付を、現在のズームと GitHub が追加した目盛りに合わせて座標へ変換する。
  const setRangeBounds = m => {
    const { scroll, range } = m;
    range.bounds = range.limits = null;
    if (activeRange) {
      const start = dateX(m, activeRange.from);
      const end = dateX(m, activeRange.to) + m.px;  // 終了日を含む
      range.bounds = { start, end };
      scroll.addEventListener('wheel', limitRangeWheel, { passive:false });
      scroll.style.setProperty('--gc-range-start', start + 'px');
      scroll.style.setProperty('--gc-range-end', end + 'px');
    } else if (scroll.hasAttribute('data-gc-range')) {
      scroll.removeEventListener('wheel', limitRangeWheel);
      scroll.removeAttribute('data-gc-range-fixed');
      scroll.removeAttribute('data-gc-range-tiny');
      scroll.style.removeProperty('--gc-range-start');
      scroll.style.removeProperty('--gc-range-end');
      scroll.style.removeProperty('--gc-range-tail');
    }
    scroll.toggleAttribute('data-gc-range', !!activeRange);
    renderRange(range);
  };
  const selectRange = dates => {
    if (!lastM?.range) return;
    activeRange = dates;
    setRangeBounds(lastM);
    lastM.range.align = !!dates;
    fitTimeline();
    if (CFG.groupMilestones && lastM.markers?.length) apply();
  };
  const isToday = button => /^(Today|今日|本日)$/i.test(button.textContent.trim());
  const todayOutside = () => activeRange && (todayISO() < activeRange.from || todayISO() > activeRange.to);
  const goToday = () => {
    const m = lastM;
    if (!m?.range) return;
    if (todayOutside()) selectRange(null);
    const x = dateX(m, todayISO()) + m.px / 2;
    // 大きく移動して GitHub が今日の目盛りを外したときは、標準操作で読み直してもらう。
    if ((x < lastColW || x >= m.canvasW) && m.range.nativeToday) m.range.nativeToday.click();
    else m.scroll.scrollLeft = Math.round(x - (lastColW + m.scroll.clientWidth) / 2);
    fitTimeline();
    m.range.trigger.focus({ preventScroll:true });
  };

  // 押したボタンのすぐ下を基準にする。下が狭いときは余白を縮め、上のほうが広ければそちらに開く。
  const placeRangeMenu = ({ trigger, menu }) => {
    if (!menu.matches(':popover-open')) return;
    const anchor = menu.gcAnchor?.offsetWidth ? menu.gcAnchor : trigger;
    const r = anchor.getBoundingClientRect();
    const w = document.documentElement.clientWidth, h = window.innerHeight;
    const pad = 8, gap = 6;
    const below = h - pad - r.bottom - gap, above = r.top - gap - pad;
    // 6週分を含む高さが通常で約523px、余白を詰めると約419px。さらに狭ければ2列にする。
    const room = Math.max(below, above);
    menu.toggleAttribute('data-compact', room < 524);
    menu.toggleAttribute('data-split', room < 420 && w >= 620);
    menu.style.maxWidth = (w - 2 * pad) + 'px';
    menu.style.maxHeight = (h - 2 * pad) + 'px';
    const height = menu.offsetHeight;
    const upward = below < height && above > below;
    const x = Math.min(w - menu.offsetWidth - pad, r.left);
    // 上下とも狭いときだけボタンに重ね、最終週と「適用」まで画面内に収める。
    const y = upward ? r.top - gap - height : r.bottom + gap;
    menu.style.left = Math.max(pad, Math.round(x)) + 'px';
    menu.style.top = Math.max(pad, Math.min(h - height - pad, Math.round(y))) + 'px';
  };

  // OS の短い日付形式にかかわらず、入力も左上と同じ年・月・日の順にする。
  const parseRangeDate = value => {
    const s = value.normalize('NFKC').trim();
    const parts = s.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/) || s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (!parts || parts[1] === '0000') return '';
    const iso = parts[1] + '-' + parts[2].padStart(2, '0') + '-' + parts[3].padStart(2, '0');
    const date = isoToDate(iso);
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso ? iso : '';
  };

  // 月をまたぐ範囲を続けて選べるよう、前後の月も含めた6週を用意して使い回す。
  const makeRangeCalendar = choose => {
    const root = el('div', 'gc-range-calendar');
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', tr('カレンダー', 'Calendar'));
    const nav = el('div', 'gc-range-nav');
    const title = el('strong');
    title.setAttribute('aria-live', 'polite');
    const days = el('div', 'gc-range-grid');
    const page = n => {
      const d = isoToDate(cursor.slice(0, 7) + '-01');
      d.setUTCMonth(d.getUTCMonth() + n);
      return d.toISOString().slice(0, 10);
    };
    const move = (iso, focus) => {
      if (!parseRangeDate(iso)) return;
      render(iso, first, last);
      if (focus) days.querySelector('button[tabindex="0"]').focus({ preventScroll:true });
    };
    const changeMonth = (n, name) => {
      const btn = rangeButton('gc-range-month');
      btn.setAttribute('aria-label', name);
      btn.append(rangeIcon('down'));
      btn.addEventListener('click', () => move(page(n)));
      return btn;
    };
    nav.append(changeMonth(-1, tr('前の月', 'Previous month')), title, changeMonth(1, tr('次の月', 'Next month')));
    for (let i = 1; i <= 7; i++) days.append(el('span', null, weekday(i % 7)));
    const buttons = Array.from({ length:42 }, () => {
      const btn = rangeButton('gc-range-cell');
      btn.append(el('span'));
      btn.addEventListener('click', () => choose(btn.dataset.iso));
      days.append(btn);
      return btn;
    });
    root.append(nav, days);
    let cursor, first, last;
    const render = (iso, from, to) => {
      cursor = iso || cursor || todayISO();
      first = from;
      last = to;
      const month = cursor.slice(0, 7);
      const start = isoToDate(month + '-01');
      const y = start.getUTCFullYear(), mo = start.getUTCMonth();
      const heading = tr(y + '年' + (mo + 1) + '月', EN_MONTHS[mo] + ' ' + y);
      if (title.textContent !== heading) title.textContent = heading;
      const offset = (start.getUTCDay() + 6) % 7;
      const today = todayISO();
      for (const [i, btn] of buttons.entries()) {
        const d = new Date(+start + (i - offset) * DAY_MS);
        const date = d.toISOString().slice(0, 10);
        if (date !== btn.dataset.iso) {
          btn.dataset.iso = date;
          btn.firstElementChild.textContent = d.getUTCDate();
          btn.setAttribute('aria-label', fmtDay(d, true));
          btn.disabled = d.getUTCFullYear() < 1 || d.getUTCFullYear() > 9999;
          btn.toggleAttribute('data-neighbor', !date.startsWith(month));
        }
        btn.tabIndex = date === cursor ? 0 : -1;
        btn.toggleAttribute('data-first', date === first);
        btn.toggleAttribute('data-last', date === last);
        btn.toggleAttribute('data-between', !!first && date >= first && date <= last);
        btn.setAttribute('aria-pressed', String(date === first || date === last));
        if (date === today) btn.setAttribute('aria-current', 'date');
        else btn.removeAttribute('aria-current');
      }
    };
    days.addEventListener('keydown', e => {
      const iso = e.target.closest('button')?.dataset.iso;
      if (!iso) return;
      const d = isoToDate(iso), dow = (d.getUTCDay() + 6) % 7;
      const delta = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7, Home:-dow, End:6-dow }[e.key];
      if (delta != null) {
        d.setUTCDate(d.getUTCDate() + delta);
        move(d.toISOString().slice(0, 10), true);
      } else if (e.key === 'PageUp' || e.key === 'PageDown') move(page(e.key === 'PageUp' ? -1 : 1), true);
      else return;
      e.preventDefault();
    });
    return { root, render };
  };

  const makeRangeMenu = (trigger, endpoints) => {
    const menu = el('div', 'gc-range-menu');
    menu.popover = 'auto';
    menu.setAttribute('role', 'dialog');
    const heading = tr('期間を指定', 'Date range');
    menu.setAttribute('aria-label', heading);
    for (const btn of [trigger, ...endpoints]) {
      btn.addEventListener('click', () => { menu.gcAnchor = btn; });
      btn.popoverTargetElement = menu;
      btn.setAttribute('aria-haspopup', 'dialog');
    }
    trigger.setAttribute('aria-expanded', 'false');
    const head = el('div', 'gc-range-head');
    const clear = rangeButton('gc-range-clear', tr('全期間に戻す', 'All dates'));
    clear.prepend(rangeIcon('reset'));
    head.append(rangeIcon('calendar'), el('strong', null, heading), clear);
    const presets = el('div', 'gc-range-presets');
    const fields = el('div', 'gc-range-fields');
    const field = label => {
      const wrap = el('label', null, label);
      const input = el('input');
      input.type = 'text';
      input.inputMode = 'numeric';
      input.autocomplete = 'off';
      input.placeholder = tr('YYYY/MM/DD', 'YYYY-MM-DD');
      input.setAttribute('aria-label', label);
      input.setAttribute('spellcheck', 'false');
      wrap.append(el('span', 'gc-range-day'), input);
      fields.append(wrap);
      return input;
    };
    const [startLabel, endLabel] = rangeFields();
    const start = field(startLabel);
    fields.append(rangeSeparator());
    const end = field(endLabel);
    const notice = el('div', 'gc-range-notice');
    notice.setAttribute('role', 'alert');
    const actions = el('div', 'gc-range-actions');
    const cancel = rangeButton('', tr('キャンセル', 'Cancel'));
    const apply = rangeButton('gc-range-apply', tr('適用', 'Apply'));
    const duration = el('span', 'gc-range-length');
    duration.setAttribute('role', 'status');
    actions.append(duration, cancel, apply);
    let editing = start;
    const calendar = makeRangeCalendar(iso => {
      const from = parseRangeDate(start.value), to = parseRangeDate(end.value);
      editing.value = dateLabel(iso);
      if (editing === start && iso > to) end.value = '';
      if (editing === end && iso < from) start.value = '';
      editing = editing === start ? end : start;
      refresh(iso);
      calendar.root.querySelector('button[tabindex="0"]').focus({ preventScroll:true });
    });
    menu.append(head, presets, fields, calendar.root, notice, actions);
    const position = () => placeRangeMenu({ trigger, menu });
    const resetError = () => {
      if (notice.textContent) {
        notice.textContent = '';
        position();
      }
      start.removeAttribute('aria-invalid');
      end.removeAttribute('aria-invalid');
    };
    const focusDate = iso => {
      start.parentElement.toggleAttribute('data-editing', editing === start);
      end.parentElement.toggleAttribute('data-editing', editing === end);
      calendar.root.setAttribute('aria-description', editing === start
        ? tr('開始日を選択', 'Select start date') : tr('終了日を選択', 'Select end date'));
      calendar.render(iso, parseRangeDate(start.value), parseRangeDate(end.value));
    };
    const refresh = iso => {
      resetError();
      const from = parseRangeDate(start.value), to = parseRangeDate(end.value);
      duration.textContent = rangeLength(from, to);
      for (const input of [start, end]) {
        const date = input === start ? from : to;
        const dow = date && weekday(isoToDate(date).getUTCDay());
        input.previousElementSibling.textContent = dow ? tr('（' + dow + '）', ' (' + dow + ')') : '';
      }
      for (const button of presets.children) {
        const span = presetRange(button.dataset.preset);
        button.setAttribute('aria-pressed', String(span.from === from && span.to === to));
      }
      focusDate(iso);
    };
    const fill = range => {
      start.value = range?.from ? dateLabel(range.from) : '';
      end.value = range?.to ? dateLabel(range.to) : '';
      editing = start;
      refresh(range?.from || todayISO());
    };
    for (const [i, input] of [start, end].entries()) {
      endpoints[i].addEventListener('click', () => {
        requestAnimationFrame(() => {
          if (menu.matches(':popover-open')) input.focus({ preventScroll:true });
        });
      });
      input.addEventListener('focus', () => {
        editing = input;
        input.select();
        focusDate(parseRangeDate(input.value));
      });
      input.addEventListener('blur', () => {
        const iso = parseRangeDate(input.value);
        if (iso) input.value = dateLabel(iso);
      });
      input.addEventListener('input', () => refresh(parseRangeDate(input.value)));
    }
    const close = () => menu.hidePopover();
    const submit = () => {
      const m = lastM;
      if (m?.range?.menu !== menu) return;
      resetError();
      const from = parseRangeDate(start.value), to = parseRangeDate(end.value);
      const invalid = (input, message) => {
        input.setAttribute('aria-invalid', 'true');
        notice.textContent = message;
        position();
        input.focus();
      };
      if (!from) return invalid(start, tr('開始日を年/月/日の順に入力してください。', 'Enter a valid start date (YYYY-MM-DD).'));
      if (!to) return invalid(end, tr('終了日を年/月/日の順に入力してください。', 'Enter a valid end date (YYYY-MM-DD).'));
      if (from > to) return invalid(end, tr('終了日は開始日以降にしてください。', 'End date must be on or after the start date.'));
      if (dateX(m, to) + m.px <= lastColW || dateX(m, from) >= m.canvasW) {
        const labelAt = i => dateLabel(new Date(m.base.getTime() + i * DAY_MS).toISOString().slice(0, 10));
        const first = Math.max(0, Math.floor((lastColW - m.baseLeft) / m.px));
        const span = labelAt(first) + tr(' 〜 ', ' to ') + labelAt(m.totalDays - 1);
        return invalid(start, tr('現在の目盛り外です（' + span + '）。', 'Outside the timeline (' + span + ').'));
      }
      close();
      selectRange({ from, to });
    };
    const shortcuts = [['week', tr('今週', 'This week')], ['month', tr('今月', 'This month')],
      ['quarter', tr('今四半期', 'This quarter')]];
    for (const [kind, text] of shortcuts) {
      const btn = rangeButton('', text);
      btn.dataset.preset = kind;
      btn.addEventListener('click', () => fill(presetRange(kind)));
      presets.appendChild(btn);
    }
    clear.addEventListener('click', () => { close(); selectRange(null); });
    apply.addEventListener('click', submit);
    cancel.addEventListener('click', close);
    menu.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT') {
        e.preventDefault();
        submit();
      }
      e.stopPropagation();
    });
    menu.addEventListener('beforetoggle', e => {
      const open = e.newState === 'open';
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        hideCard();
        fill(activeRange || lastM?.range?.all);
        requestAnimationFrame(() => {
          menu.scrollTop = 0;
          position();
        });
      }
    });
    menu.addEventListener('toggle', position);
    return menu;
  };

  const makeLanguagePicker = () => {
    const wrap = el('label', 'gc-language');
    const value = el('span', null, lang.toUpperCase());
    value.setAttribute('aria-hidden', 'true');
    const select = el('select');
    select.setAttribute('aria-label', '表示言語 / Language');
    select.title = tr('表示言語を変更', 'Change language');
    const auto = browserLanguage() === 'ja' ? tr('自動（日本語）', 'Auto (Japanese)') : tr('自動（英語）', 'Auto (English)');
    for (const [key, name] of [['auto', auto], ['ja', '日本語'], ['en', 'English']]) {
      const option = el('option', null, name);
      option.value = key;
      option.lang = key === 'auto' ? lang : key;
      select.appendChild(option);
    }
    select.value = languageSetting;
    select.addEventListener('change', () => {
      languageSetting = select.value;
      try {
        if (languageSetting === 'auto') localStorage.removeItem(LANGUAGE_KEY);
        else localStorage.setItem(LANGUAGE_KEY, languageSetting);
      } catch { /* このページでだけ切り替える */ }
      const next = languageSetting === 'auto' ? browserLanguage() : languageSetting;
      if (next === lang) return;
      const focused = document.activeElement === select;
      lang = next;
      hideCard();
      if (card) card.lang = lang;
      for (const el of document.querySelectorAll('.gc-adding')) {
        el.lang = lang;
        el.textContent = addMessage(el.dataset.state === 'failed');
      }
      for (const btn of document.querySelectorAll('.gc-return')) {
        btn.setAttribute('aria-label', tr('左に隠れた予定へ移動', 'Show item to the left'));
      }
      // 言語が変わった部分だけを再構築する。適用済みの期間、ズーム、スクロール位置には触れない。
      apply();
      if (focused) lastM?.range?.panel.querySelector('.gc-language select')?.focus({ preventScroll:true });
    });
    wrap.append(rangeIcon('globe'), value, select);
    return wrap;
  };

  // 左上は高さゼロの固定枠。列の幅・目盛りの原点・右端の取っ手は変えない。
  const setupRange = (m, toolbar, mx) => {
    if (!CFG.showRange) return;
    let corner = m.header.querySelector(':scope > .gc-corner');
    if (corner && corner.lang !== lang) {
      corner.remove();
      corner = null;
    }
    if (!corner) {
      corner = el('div', 'gc-corner');
      corner.lang = lang;
      const panel = el('div', 'gc-corner-panel');
      const controls = el('div', 'gc-range-controls');
      const row = el('div', 'gc-range-row');
      const trigger = rangeButton('gc-range-trigger');
      trigger.append(rangeIcon('calendar'), el('span', 'gc-range-value'), rangeIcon('down'));
      const today = rangeButton('gc-range-today');
      today.setAttribute('aria-label', tr('今日に戻る', 'Go to today'));
      today.hidden = true;
      today.append(rangeIcon('today'), el('span', 'gc-today-short', tr('今日', 'Today')));
      if (lang === 'ja') today.append(el('span', 'gc-today-suffix', 'に戻る'));
      today.addEventListener('click', goToday);
      row.append(trigger, el('span', 'gc-range-duration'), today, makeLanguagePicker());
      const dates = el('div', 'gc-range-dates');
      const endpoints = rangeFieldStems().map(name => {
        const btn = rangeButton('gc-range-endpoint');
        const label = el('span', 'gc-range-label', name);
        label.append(el('span', null, dateSuffix()));
        btn.append(label, el('span', 'gc-range-date'), el('span', 'gc-range-weekday'));
        return btn;
      });
      dates.append(endpoints[0], rangeSeparator(), endpoints[1]);
      controls.append(row, dates);
      panel.append(controls);
      corner.append(panel, makeRangeMenu(trigger, endpoints));
      m.header.appendChild(corner);
    }
    const panel = corner.firstElementChild;
    const rect = toolbar?.getBoundingClientRect();
    const toolbarHeight = rect ? Math.max(0, Math.ceil(rect.bottom - m.header.getBoundingClientRect().top) + 1) : 0;
    const inset = rect && rect.left < m.originX + m.colW ? toolbarHeight : 0;
    const height = Math.max(0, m.header.clientHeight - inset);
    panel.style.top = inset + 'px';
    panel.style.height = height + 'px';
    const nativeToday = [...(toolbar?.querySelectorAll('button') || [])]
      .find(isToday);
    m.range = {
      panel, height, all:projectRange(m, mx), nativeToday, todayX: dateX(m, todayISO()) + m.px / 2,
      trigger: panel.querySelector('.gc-range-trigger'),
      today: panel.querySelector('.gc-range-today'), menu: corner.querySelector('.gc-range-menu')
    };
    setRangeBounds(m);
    placeRangeMenu(m.range);
  };

  const updateRange = (m, width, extent) => {
    if (!m.range) return;
    const { panel, height, today, todayX, bounds, nativeToday } = m.range;
    const scroll = m.scroll;
    // 日付欄に収まる期間は開始日を一覧の右に固定する。長い場合だけ、その中をスクロールできる。
    if (bounds && extent > width) {
      // 終了日まで目盛りが無い場合は、読み込み済みの末尾を使う。追加されたら再計算する。
      const end = Math.min(bounds.end, m.canvasW);
      const first = Math.max(0, Math.min(bounds.start, end) - width);
      const last = Math.max(first, end - extent);
      scroll.toggleAttribute('data-gc-range-fixed', first === last);
      scroll.toggleAttribute('data-gc-range-tiny', end - first - width < 42);
      // 目盛りの末尾では通常の最大スクロール量だけだと、開始日より前の列が残る。
      const tail = Math.max(0, first + scroll.clientWidth - m.canvasW);
      const space = tail ? Math.ceil(tail) + 'px' : '';
      if (scroll.style.getPropertyValue('--gc-range-tail') !== space) scroll.style.setProperty('--gc-range-tail', space);
      const max = Math.min(Math.floor(last), scroll.scrollWidth - scroll.clientWidth);
      const min = Math.min(Math.ceil(first), max);
      m.range.limits = { min, max };
      const next = m.range.align ? min : Math.min(max, Math.max(min, scroll.scrollLeft));
      if (Math.abs(next - scroll.scrollLeft) >= 1) scroll.scrollLeft = next;
      m.range.align = false;
    }
    const small = width < 110 || height < 26;
    const outside = !!bounds && (todayX < bounds.start || todayX >= bounds.end);
    const x = todayX - scroll.scrollLeft;
    const go = !small && (outside || x < width || x >= extent) &&
      (!!nativeToday || (todayX >= width && todayX < m.canvasW));
    if (panel.firstElementChild.hidden !== small) panel.firstElementChild.hidden = small;
    if (today.hidden === go) today.hidden = !go;
    const hint = outside ? tr('全期間に戻して今日を表示', 'Clear the date range and go to today') : tr('今日に戻る', 'Go to today');
    if (go && today.title !== hint) today.title = hint;
  };
  // GitHub が Escape の既定動作を止める場合にも、開いている期間メニューだけを閉じる。
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.isComposing) return;
    const r = lastM?.range;
    if (!r?.menu.matches(':popover-open')) return;
    e.preventDefault();
    e.stopPropagation();
    r.menu.hidePopover();
  }, true);
  document.addEventListener('click', e => {
    if (!activeRange || !lastM?.range || !(e.target instanceof Element)) return;
    // GitHub がツールバーを差し替えた直後は、再計測より先にクリックが届く。
    const control = e.target.closest('[class*="controlsToolbar__"] button');
    if (control && isToday(control)) {
      if (todayOutside()) selectRange(null);
      return;
    }
    // 範囲外の予定へ明示的に移動する矢印を押した場合は、移動を妨げない。
    const arrow = e.target.closest('.gc-return,' + arrowSelector);
    if (!arrow || !lastM.area.contains(arrow)) return;
    const pill = arrow.closest('[role="row"]')?.querySelector(PILL);
    if (!pill) return;
    const cell = pill.closest('[class*="RoadmapCell__"]');
    const period = cell?.dataset.dateStart && cell.dataset.dateEnd ?
      { s:isoToDate(cell.dataset.dateStart), e:isoToDate(cell.dataset.dateEnd) } : barPeriod(pill);
    if (period && (period.e < isoToDate(activeRange.from) || period.s > isoToDate(activeRange.to))) selectRange(null);
  }, true);

  // 月のセルは左端に積み重なり、年のセルは固定列の下に押し出される。
  // 次の見出しに重なる直前、または固定列や右端に文字が隠れる前に、ラベル単位で隠す。
  // visibility なら隠した後も測れるので、逆にスクロールすると元に戻せる。
  const fitTimeline = () => {
    if (!lastM?.scroll.isConnected || !lastM.labels) return;
    const { scroll, labels } = lastM;
    const origin = scroll.getBoundingClientRect().left + scroll.clientLeft;
    // 縦スクロールバーがないときは stable ガターにも日付が描画される。
    const extent = scroll.scrollHeight > scroll.clientHeight ? scroll.clientWidth :
      Math.max(scroll.clientWidth, scroll.offsetWidth - scroll.clientLeft - lastM.rightBorder);
    updateRange(lastM, lastColW, extent);
    const bounds = lastM.range?.bounds;
    const left = origin + lastColW;
    const right = origin + (bounds ? Math.min(extent, Math.min(bounds.end, lastM.canvasW) - scroll.scrollLeft) : extent);
    const changes = [];   // 読み取りを済ませた後に表示状態をそろえる
    for (const row of labels) {
      let end = right;
      for (let i = row.length - 1; i >= 0; --i) {
        const label = row[i];
        const r = label.getBoundingClientRect();
        const clipped = r.left < left || r.right > end;
        if (clipped !== label.hasAttribute('data-gc-clipped')) changes.push([label, clipped]);
        end = Math.min(end, r.left);
      }
    }
    // ◆ が一覧の裏に回ったら、名前の後半だけが別の日の下に残らないようにする。
    // 期間の末尾で名前が収まらなくても、期間内の各段の◆は残す。
    let edgeMarker = false;
    for (const label of lastM.markers) {
      const r = label.getBoundingClientRect();
      const clipped = (r.left < left && r.right > left) || (!!bounds && r.right > right);
      if (clipped !== label.hasAttribute('data-gc-clipped')) changes.push([label, clipped]);
      const dotOnly = clipped && r.left >= left && r.left < right;
      if (dotOnly !== label.hasAttribute('data-gc-dot-only')) changes.push([label, dotOnly, 'data-gc-dot-only']);
      if (r.left >= left && r.left < left + 15 && !label.hasAttribute('data-gc-ms-hide')) edgeMarker = true;
    }
    if (edgeMarker !== lastM.header.hasAttribute('data-gc-edge-marker')) {
      changes.push([lastM.header, edgeMarker, 'data-gc-edge-marker']);
    }
    // 印は幅26pxのボタンの左端から4pxの位置にある。名前と一緒に反応範囲も隠す。
    for (const nub of lastM.nubs) {
      const r = nub.getBoundingClientRect();
      const clipped = r.left + 4 < left && r.right > left;
      if (clipped !== nub.hasAttribute('data-gc-clipped')) changes.push([nub, clipped]);
    }
    // 期間は「12/4」の先頭が欠けると「2/4」に見える。バーは動かさず文字を内側に寄せる。
    const periods = [];
    for (const [label, bar] of lastM.periods) {
      const r = label.getBoundingClientRect(), b = bar.getBoundingClientRect();
      const clipped = b.right <= left || b.left >= right || r.width + 8 > right - left;
      if (clipped !== label.hasAttribute('data-gc-clipped')) changes.push([label, clipped]);
      if (clipped) continue;
      const x = Math.min(right - r.width - 4, Math.max(b.left + 2, left + 6));
      const prev = parseFloat(label.style.getPropertyValue('--gc-period-offset')) || 0;
      const shift = Math.round(prev + x - r.left);
      if (shift !== prev) periods.push([label, shift]);
    }
    // 狭い画面では GitHub が保存済みの幅を基準に「画面外」矢印を出す。
    // バーが見えている間は隠し、画面外なら今の一覧・日付欄の端に置く。
    const arrows = [];
    for (const [btn, bar] of lastM.arrows) {
      if (!btn.isConnected || !bar.isConnected) continue;
      const r = bar.getBoundingClientRect();
      // GitHub のリンクには塗りの右に透明な 1px がある。
      const side = r.right <= left + 1 ? 'left' : r.left >= right ? 'right' : 'inside';
      if (btn.parentElement.dataset.gcArrow !== side) arrows.push([btn.parentElement, side]);
    }
    const returns = [];
    for (const item of lastM.hiddenBars) {
      if (!item.bar.isConnected) continue;
      const r = item.bar.getBoundingClientRect();
      const need = r.width > 0 && r.right <= left + 1;
      if (need !== !!item.btn) returns.push(item);
    }
    // 計測を済ませてからまとめて反映する。スクロール中は行全体を検索しない。
    for (const item of returns) {
      if (item.btn) {
        item.btn.remove();
        item.btn = null;
      } else item.btn = returnToBar(item, scroll);
    }
    for (const [node, value, attr = 'data-gc-clipped'] of changes) node.toggleAttribute(attr, value);
    for (const [label, shift] of periods) label.style.setProperty('--gc-period-offset', shift + 'px');
    for (const [holder, side] of arrows) holder.dataset.gcArrow = side;
  };

  /**
   * ホバーで出る期間の吹き出しを、左の一覧に被らない位置へ寄せる。
   * 吹き出しはバーの中央に置かれるので、バーが左へはみ出していると
   * 一覧の上に出てしまう（重なり順では一覧より手前になる）。
   * 計測前に transform を外してから測り直すので、呼ぶたびにずれ続けることはない。
   * ただし吹き出しには GitHub が transition: all をかけていて、そのままだと
   * 外した直後の寸法がアニメーションの途中の値になり、寄せ幅が累積していった
   * CSS で transition を切ってあるのが前提。
   */
  const scrollOriginX = () =>
    document.querySelector('[class*="roadmapScrollContainer__"]')?.getBoundingClientRect().x || 0;

  const clampTooltips = (colW) => {
    if (!(colW > 0)) return;
    const edge = scrollOriginX() + colW + 6;   // colW はスクロール領域の左端からの幅
    for (const b of document.querySelectorAll('[class*="roadmapPillTooltipBubble__"]')) {
      if (b.style.transform) b.style.transform = '';
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      const need = Math.round(edge - r.x);
      if (need > 0) b.style.transform = `translateX(${need}px)`;
    }
  };

  const leftMask = (m) => {
    const host = document.querySelector('[class*="roadmapItem__"]');
    if (!host || !(m.colW > 0)) return;
    let el = host.querySelector(':scope > .gc-leftmask');
    if (!el) {
      el = document.createElement('div');
      el.className = 'gc-leftmask';
      host.insertBefore(el, host.firstChild);
    }
    // 自分を数えずに測る。負のマージンを付けてもこの板の箱は scrollHeight に残るので、
    // 前回の高さが次回の下限になり、項目を減らしても縮まない。
    el.style.height = '0px';
    el.style.marginBottom = '0px';
    const h = host.scrollHeight;
    const css = `width:${m.colW}px;height:${h}px;margin-bottom:-${h}px;`;
    if (el.style.cssText !== css) el.style.cssText = css;
  };

  const cell = (w, cls, text, attrs) => {
    const c = document.createElement('div');
    c.className = `gc-cell ${cls}`;
    c.style.cssText = `flex:none;width:${w}px;`;
    if (text != null) c.textContent = text;
    if (attrs) for (const k in attrs) c.setAttribute(k, attrs[k]);
    return c;
  };

  // GitHub がマーカーのボタンを使い回したとき、元の Tab 順を復元する。
  const nubTabIndex = new WeakMap();
  const clearCluster = (nub) => {
    nub.removeAttribute('data-gc-ms-hide');
    nub.removeAttribute('data-gc-ms-hot');
    nub.removeAttribute('data-gc-ms-cluster');
    nub.style.removeProperty('--gc-ms-offset');
    if (!nubTabIndex.has(nub)) return;
    const original = nubTabIndex.get(nub);
    if (original === null) nub.removeAttribute('tabindex');
    else nub.setAttribute('tabindex', original);
    nubTabIndex.delete(nub);
  };

  const apply = () => {
    if (cardTg && !cardTg.anchor.isConnected) hideCard();
    if (rangeView !== location.pathname) {
      if (lastM?.range?.menu.matches(':popover-open')) lastM.range.menu.hidePopover();
      rangeView = location.pathname;
      activeRange = null;
      milestonesExpanded = false;
    }
    const m = measure();
    // 測れないとき、CSS を外すのはロードマップの見出しそのものが無いとき（別のビューへ移った等）だけ。
    // 見出しがあるのに測れないのは描き直しの途中などの一時的なもので、外すと GitHub の元の見た目が一瞬出る
    if (!m) {
      if (lastM && !lastM.header.isConnected) {
        hideCard();
        periodObserver.disconnect();
        colRO?.disconnect();
        colObserved = observedToolbar = null;
        lastM = null;
        msClusters.clear();
        document.documentElement.removeAttribute('data-gc-group-ms');
        document.documentElement.style.removeProperty('--gc-colw');
        document.getElementById(STYLE_ID)?.remove();
      }
      return;
    }
    forceZoom();
    lastM = m;
    // 当てた目印（schedule が「描かれたのにまだ当てていない」を見分ける）。属性の変更なので、自分の監視には掛からない
    if (!m.header.hasAttribute('data-gc-applied')) m.header.setAttribute('data-gc-applied', '');
    // ビュー・グループの切り替え後は、カードを開く前に新しい値を取りに行く。
    if (!freshAt || freshView !== viewKey()) freshen();

    const { px, base, baseLeft, totalDays, header } = m;
    const today = todayISO();
    const sig = `${px}|${m.baseISO}|${baseLeft}|${m.canvasW}|${today}`;
    const dayAt = i => new Date(base.getTime() + i * DAY_MS);
    const xOf = iso => baseLeft + Math.round((new Date(iso + 'T00:00:00Z') - base) / DAY_MS) * px;

    // 年は別の段にあるので、GitHub の英語・日本語の月名を選択した言語にそろえる。
    if (CFG.tierMonth) {
      for (const c of document.querySelectorAll('[class*="monthHeaderCell__"]')) {
        const existing = c.firstElementChild;
        if (existing?.classList.contains('gc-month-label')) {
          if (existing.lang !== lang) {
            existing.lang = lang;
            c.dataset.gcMonth = existing.textContent = monthLabel(Number(existing.dataset.month));
          }
          continue;
        }
        const mm = (c.textContent || '').trim().match(/^(?:([A-Za-z]+)\s+\d{4}|(?:\d{4}年\s*)?(1[0-2]|0?[1-9])月)$/);
        if (mm) {
          const n = mm[1] ? MONTH_NUMBER[mm[1].slice(0, 3)] : Number(mm[2]);
          if (!n) continue;
          // 文字は span で包む。セル自体を不透明にすると、月の線が隠れるうえ
          // 積み上がったセルの元の場所が白く抜けて見える（背景が月の境目で変わる）。
          // 背景を持たせるのはラベルだけにして、セルは透明のままにする。
          c.textContent = '';
          const lab = document.createElement('span');
          lab.className = 'gc-month-label';
          lab.dataset.month = n;
          lab.lang = lang;
          c.dataset.gcMonth = lab.textContent = monthLabel(n);
          c.appendChild(lab);
        }
      }
    }

    // ---- 年の段
    // GitHub のコントロール群（Markers / Date fields / Quarter / Today …）は
    // position:absolute; top:3px; z-index:4 で、ビューの右上に浮いている。
    // 年を同じ高さに置くと、狭い画面や年をまたぐ期間で右側の年が隠れる。
    // 横スクロールで行の位置が跳ねないよう、常にツールバーの下に年を置く。
    // スクロール領域側だけに同名のコンテナがもう一つある。
    const toolbar = document.querySelector('[class*="roadmapViewContainer__"] [class*="controlsToolbar__"]');
    m.toolbarHeight = toolbar?.offsetHeight || 0;
    let yearRow = null;
    if (CFG.tierYear) {
      const inset = m.toolbarHeight
        ? Math.max(0, Math.ceil(toolbar.getBoundingClientRect().bottom - m.scroll.getBoundingClientRect().top) + 1)
        : 0;
      yearRow = tier(m, 'year', CFG.heights.year + inset, sig + lang, row => {
        row.lang = lang;
        let i = 0;
        while (i < totalDays) {
          const y = dayAt(i).getUTCFullYear();
          let n = 0;
          while (i + n < totalDays && dayAt(i + n).getUTCFullYear() === y) n++;
          if (!n) n = 1;   // y が NaN でも必ず進める（進まないとタブが固まる）
          const c = cell(n * px, 'gc-year-cell');
          const lbl = document.createElement('span');
          lbl.className = 'gc-sticky';     // 左端に追従させるので overflow:hidden を掛けてはいけない
          lbl.textContent = tr(y + '年', String(y));
          c.appendChild(lbl);
          row.appendChild(c);
          i += n;
        }
      }, true);
      yearRow.style.paddingTop = inset + 'px';
    }

    // ---- 日の段（自前。GitHub の目盛り密度に依存しないので Quarter でも 1日ごとに出る）
    let dayRow = null;
    if (CFG.tierDay && m.dense) {
      dayRow = tier(m, 'day', CFG.heights.day, sig, row => {
        const f = document.createDocumentFragment();
        for (let i = 0; i < totalDays; i++) {
          const dt = dayAt(i);
          const iso = dt.toISOString().slice(0, 10);
          const c = cell(px, 'gc-day-cell', null, {
            'data-gc-dow': String(dt.getUTCDay()),
            'data-gc-date': iso,
          });
          if (CFG.todayBadge && iso === today) {
            c.classList.add('gc-today');
            const b = document.createElement('span');
            b.className = 'gc-badge';
            b.textContent = String(dt.getUTCDate());
            c.appendChild(b);
          } else {
            c.textContent = String(dt.getUTCDate());
          }
          f.appendChild(c);
        }
        row.appendChild(f);
      }, true);
    }

    // 1日が細いズーム（Year 等）では日・曜日の段を作らない。
    // そのとき前のズームで作った段が残っていると、古い幅のセルがそのまま見えてしまうので消す。
    if (!(CFG.tierDay && m.dense)) m.header.querySelector(':scope > .gc-tier-day')?.remove();

    // ---- 曜日の段
    let dowRow = null;
    if (CFG.tierDow && m.dense) {
      dowRow = tier(m, 'dow', CFG.heights.dow, sig + lang, row => {
        row.lang = lang;
        const f = document.createDocumentFragment();
        for (let i = 0; i < totalDays; i++) {
          const dt = dayAt(i);
          const name = weekday(dt.getUTCDay());
          const c = cell(px, 'gc-dow-cell', name.slice(0, px >= 24 ? 3 : px >= 16 ? 2 : 1), {
            'data-gc-dow': String(dt.getUTCDay()), title:name,
          });
          if (dt.toISOString().slice(0, 10) === today) c.classList.add('gc-today');
          f.appendChild(c);
        }
        row.appendChild(f);
      }, true);
    }

    if (!(CFG.tierDow && m.dense)) m.header.querySelector(':scope > .gc-tier-dow')?.remove();

    // ---- 段の並び替え（DOM は動かさず flex の order だけで入れ替える = React に優しい）
    header.style.display = 'flex';
    header.style.flexDirection = 'column';
    header.style.height = 'auto';

    const kids = [...header.children];
    const ghMonthRow = kids.find(c => c.querySelector('[class*="monthHeaderCell__"]'));
    const ghDayRow = kids.find(c => c.querySelector('[class*="day__"]'));
    const markersRow = kids.find(c => /markersRow__/.test(c.getAttribute('class') || ''));
    const dragRow = header.querySelector('[class*="dragHandleRow__"]');

    const setOrder = (el, n) => { if (el) el.style.order = String(n); };
    setOrder(yearRow, 1);
    setOrder(ghMonthRow, 2);
    setOrder(dayRow || ghDayRow, 3);
    setOrder(dowRow, 4);
    setOrder(markersRow, CFG.milestonesLast ? 5 : 2);
    for (const c of header.children) if (!c.style.order) c.style.order = '6';

    // 月の段にも覆いを入れる。入れないと、左に流れていった月のラベル（sticky left:4px）が
    // 左の一覧の上に出てしまう（「8月」「9月」が一覧の見出しの位置に並んで見える）。
    // マイルストーンの段にも必ず覆いを入れる。入れないと、横にスクロールしたとき
    // 今日の赤丸とマイルストーンの緑◆が左の一覧の上に出る
    //（markersRow は position:relative で中身が absolute なので、caulk には height:100% が要る）。
    if (markersRow) caulk(markersRow, m.colW);

    // ◆（マイルストーン）と今日の赤丸は markersRow ではなく、その下の高さ 0 の
    // 入れ物に absolute で置かれている（行の境目にまたがって見せるため）。
    // ここを塗らないと、横にスクロールしたとき◆と赤丸が左の一覧の上に残る。
    for (const c of header.children) {
      if (c === markersRow) continue;
      if (!c.querySelector('[class*="roadmapNub__"], [class*="markerNubBase__"]')) continue;
      c.setAttribute('data-gc-nubs', '');
    }

    if (ghMonthRow) {
      caulk(ghMonthRow, m.colW);
      ghMonthRow.classList.add('gc-month-row');   // 背景と月の線を当てるための目印
    }

    // 本体側（一覧）の左の列も覆う
    leftMask(m);

    // 「Add item」行の左セルはマスクより手前に出す。
    // RoadmapCell__ はタイムラインのセルにも一致するため CSS で一律に指定できない。
    // 左の列のものだけが sticky なので、それで判別する。
    for (const c of document.querySelectorAll('[class*="RoadmapCell__"]')) {
      const want = getComputedStyle(c).position === 'sticky' ? '5' : '';
      if (c.style.zIndex !== want) c.style.zIndex = want;
    }
    watchColumn(m.colCells, toolbar);

    // GitHub が本体に引いている「今日の線」（2px、薄い赤）。クラス名が汎用的（Box_1__）なので、
    // 「roadmapItem__ 直下で、高さ 100% のインライン指定を持ち、区切り線でもマスクでもないもの」で見分けて印を付ける。
    {
      const host = document.querySelector('[class*="roadmapItem__"]');
      if (host) for (const c of host.children) {
        const isTodayLine = c.style.height === '100%' && !/markerLineBase__|dividerLine__|gc-/.test(c.className || '');
        if (isTodayLine && !c.hasAttribute('data-gc-today-line')) c.setAttribute('data-gc-today-line', '');
      }
      // 今日の線を今日の列の真ん中に合わせる。GitHub は線（2px）の左端を「日の左端 + 日の幅の半分 - 0.5px」に置くので
      // 中心が 0.5px 右にずれ、画素に丸められて 1px 右に見えた。
      // 列の真ん中（baseLeft + n*px + px/2。マーカーと同じ）と線の中心の差だけ margin-left で戻す（0.5px 刻み）。
      // translate だと半端な位置のまま描かれ、線が 3 画素ににじんだ。margin はレイアウトで効くので、整数の位置に乗ってくっきり出る
      const tl = host && host.querySelector(':scope > [data-gc-today-line]');
      if (tl) {
        const idx = Math.round((new Date(todayISO() + 'T00:00:00Z') - m.base) / DAY_MS);
        const sr = m.scroll.getBoundingClientRect();
        const want = sr.x - m.scroll.scrollLeft + m.baseLeft + idx * m.px + m.px / 2;   // 今日の列の真ん中（画面の座標）
        const r = tl.getBoundingClientRect();
        if (r.width > 0) {
          const cur = parseFloat(tl.style.marginLeft) || 0;
          const next = Math.round((cur + want - (r.x + r.width / 2)) * 2) / 2;
          const v = next ? `${next}px` : '';
          if (tl.style.marginLeft !== v) tl.style.marginLeft = v;
        }
      }
    }

    // 列幅の取っ手の吹き出し（「Drag to resize the table column」）は body 直下の別の場所にあり、
    // 取っ手とは aria-describedby でしかつながっていない。表示言語に依らず拾えるよう id で辿って印を付ける。
    if (CFG.hideResizeIcon) {
      const drag = document.querySelector('[class*="tableHeaderDrag__"]');
      const tip = drag && document.getElementById(drag.getAttribute('aria-describedby') || '');
      if (tip && !tip.hasAttribute('data-gc-hide')) tip.setAttribute('data-gc-hide', '');
    }
    lastColW = m.colW;
    setColVar(m.colW);
    if (CFG.clampTooltips) { clampTooltips(m.colW); kickClamp(); }
    if (CFG.localizeDates) localizeDates();
    if (CFG.tightGroups && CFG.compact) tightenGroups(CFG.density);

    // GitHub の区切り線（dividerLine）は、この設定では月初と同じ位置に出る。
    // 自前の月の線と重なって 1px + 2px = 3px の太い線に見えるので、重なる分を隠す。
    if (CFG.hideDupDividers && CFG.monthLines) {
      const firsts = new Set();
      for (let i = 0; i < totalDays; i++) {
        if (dayAt(i).getUTCDate() === 1) firsts.add(baseLeft + i * px);
      }
      const sl = m.scroll.scrollLeft || 0;
      const ox = m.scroll.getBoundingClientRect().x;
      for (const d of document.querySelectorAll('[class*="dividerLine__"]')) {
        const x = Math.round(d.getBoundingClientRect().x - ox + sl);
        const dup = firsts.has(x) || firsts.has(x - 1) || firsts.has(x + 1);
        // display:none にすると座標が 0 になり、次の実行で「月初ではない」と判定して
        // 自分で戻してしまう。線は border-left なので色だけ消す（場所は残り判定が安定する）。
        // ただし dimDividers の CSS が !important で色を指定しているため、
        // インラインでは勝てない。印を付けて CSS 側で消す。
        const want = dup ? '1' : '0';
        if (d.getAttribute('data-gc-dup') !== want) d.setAttribute('data-gc-dup', want);
      }
    }

    if (ghDayRow) {
      ghDayRow.classList.add('gc-native-days');
      ghDayRow.style.display = dayRow ? 'none' : '';
      // 自作の段を出さないズームでは GitHub の日の段がそのまま見える。
      // そこにも覆いを入れないと、日付が左の一覧の上まではみ出す。
      if (!dayRow) caulk(ghDayRow, m.colW);
    }

    // ---- マーカーに種別と名前を持たせる: マイルストーン（ms）・今日（today）・それ以外（other）
    // nub は 26px の箱で、実体（8px の印）は箱の中心ではなく left+4px にある。
    // 箱の幅を変えると位置がずれるので、幅は触らず中身だけ描き替える。
    // Markers のメニューでは、マイルストーンのほかに反復（Iteration）・四半期・日付の列（Start date 等）の印も出せる。
    // 箱には種別の手がかりが aria-label（「名前: 日付」）しか無く、日付の列の印も同じ形なので、
    // 名前がマイルストーンのもの（名前のリンク milestoneHeader__ の名前と、項目のデータのマイルストーン）だけを ms にする。
    // それ以外を ms にすると、反復の印まで緑の ◆ になり、名前の頭が ◆ に隠れていた（「Iteration 2」→「eration 2」）
    const msNames = new Set();
    for (const h of document.querySelectorAll('[class*="roadmapHeader__"] [class*="milestoneHeader__"]')) {
      const name = milestoneName(h);
      if (name) msNames.add(name);
    }
    const mxk = memex();
    if (mxk) for (const t of mxk.msByTitle.keys()) msNames.add(t);
    for (const n of document.querySelectorAll('[class*="markerNubBase__"]')) {
      const al = n.getAttribute('aria-label') || '';
      const name = al.replace(/:\s*[^:]*$/, '').trim();   // "v1.0 リリース: Sat, Oct 31" → "v1.0 リリース"
      // 同じ日の印は 1 つにまとめられ、aria-label が「A: 日付, B: 日付」になるので、先頭の名前でも見る
      const isMs = msNames.has(name) || [...msNames].some(t => al.startsWith(t + ': '));
      const kind = isMs ? 'ms' : /^Today\b/.test(al) ? 'today' : 'other';
      if (n.getAttribute('data-gc-kind') !== kind) n.setAttribute('data-gc-kind', kind);
      if (!isMs) { n.removeAttribute('data-gc-ms'); n.removeAttribute('data-gc-clipped'); clearCluster(n); continue; }
      if (name && n.getAttribute('data-gc-ms') !== name) n.setAttribute('data-gc-ms', name);
    }

    // ---- ◆ と名前の GitHub の吹き出しを止め、カード（hoverCard）に一本化する
    // 吹き出しは #__primerPortalRoot__ に出る汎用の部品（tooltipBase__）で、◆ 用（「名前: 日付」）と
    // 名前用（「日付」）が別々にあり、乗せた場所で中身も位置も違って見えた。
    // ◆ 用は aria-label が ◆ と同じもの、名前用は名前の aria-describedby が指すもの。
    // 名前のリンクの title（ブラウザ標準の吹き出し）も、少し待つとカードと二重に出るので外す。
    if (CFG.hoverCard) {
      const nubLabels = new Set();
      for (const n of document.querySelectorAll('[class*="markerNubBase__"][data-gc-kind="ms"]')) nubLabels.add(n.getAttribute('aria-label'));
      for (const t of document.querySelectorAll('[class*="tooltipBase__"][aria-label]')) {
        if (nubLabels.has(t.getAttribute('aria-label')) && !t.hasAttribute('data-gc-tip-off')) t.setAttribute('data-gc-tip-off', '');
      }
      for (const h of document.querySelectorAll('[class*="milestoneHeader__"]')) {
        const id = h.getAttribute('aria-describedby');
        const t = id && document.getElementById(id);
        if (t && !t.hasAttribute('data-gc-tip-off')) t.setAttribute('data-gc-tip-off', '');
        const a = h.querySelector('a[title]');
        if (a) { a.setAttribute('data-gc-title', a.getAttribute('title')); a.removeAttribute('title'); }
      }
    }
    // ---- 罫線・帯（行とセルは全て透明なので、コンテナの背景として敷ける）
    // background は「先頭のレイヤが一番手前」なので、重ねる順に意味がある。
    // 以前は 1 日ごとの罫線（1px）を月の線（2px）より先に置いていたため、
    // 月の線が日の段と本体で罫線に潰され、「月の段で線が切れている」ように見えていた（実測）。
    // 手前から: 今日の線 → 月の線 → 1 日ごとの罫線 → 今日の帯 → 祝日 → 土日。
    const topLines = [];
    const underLines = [];
    const bands = [];

    if (CFG.todayStyle === 'band') {
      bands.push(`linear-gradient(to right, var(--gc-today-band) 0 ${px}px, transparent ${px}px) ${xOf(today)}px 0 / ${px}px 100% no-repeat`);
    } else if (CFG.todayStyle === 'line') {
      topLines.push(`linear-gradient(to right, var(--gc-today) 0 2px, transparent 2px) ${xOf(today) + px / 2 - 1}px 0 / 2px 100% no-repeat`);
    }
    for (const h of CFG.holidays) {
      const x = xOf(h);
      if (x >= baseLeft && x < m.canvasW) {
        bands.push(`linear-gradient(to right, var(--gc-holiday) 0 ${px}px, transparent ${px}px) ${x}px 0 / ${px}px 100% no-repeat`);
      }
    }
    if (CFG.dailyLines && m.dense) {
      underLines.push(`linear-gradient(to right, var(--gc-line) 0 1px, transparent 1px) ${baseLeft}px 0 / ${px}px 100% repeat`);
    }
    // 月の変わり目の線。GitHub の月セルの境界は日付グリッドと原点が違い、
    // 12px ずれている。
    // なので月セルの枠線は使わず、日付グリッドから各月の 1 日を割り出して自分で引く。
    const monthLineLayers = [];
    if (CFG.monthLines) {
      for (let i = 0; i < totalDays; i++) {
        if (dayAt(i).getUTCDate() !== 1) continue;
        // 1px。1 日ごとの罫線（1px・薄い灰）とは色の濃さで見分ける（2px だと太くて主役になりすぎた）。
        monthLineLayers.push(`linear-gradient(to right, var(--gc-monthline) 0 1px, transparent 1px) ${baseLeft + i * px}px 0 / 1px 100% no-repeat`);
      }
      topLines.push(...monthLineLayers);
    }
    // 土日の帯も「1日が十分太いとき」だけ。Year ズーム（1日 4px）だと
    // 8px の帯が 28px おきに並び、白とグレーの細かい格子にしか見えない。
    if (CFG.weekendBand && m.dense) {
      const satX = baseLeft + ((6 - base.getUTCDay() + 7) % 7) * px;
      bands.push(`linear-gradient(to right, var(--gc-weekend) 0 ${px * 2}px, transparent ${px * 2}px) ${satX}px 0 / ${px * 7}px 100% repeat`);
    }
    const layers = [...topLines, ...underLines, ...bands];
    const grid = layers.length ? `background:${layers.join(', ')};` : '';
    const D = CFG.density;
    const maxHeight = fitHeight(m.scroll);

    const css = `
${maxHeight ? `[class*="roadmapScrollContainer__"]{ max-height:${maxHeight}px; }` : ''}
:root{
  --gc-line: var(--borderColor-muted, rgba(27,31,36,.12));
  --gc-monthline: var(--borderColor-emphasis, rgba(27,31,36,.45));
  --gc-tierline: var(--borderColor-default, rgba(27,31,36,.25));
  --gc-weekend: var(--bgColor-neutral-muted, rgba(175,184,193,.18));
  --gc-rowhover: var(--bgColor-neutral-muted, rgba(129,139,152,.12));
  --gc-holiday: var(--bgColor-danger-muted, rgba(255,235,233,.55));
  /* 今日は紫。赤は日曜・祝日、青は土曜とバー、緑はマイルストーン、灰は土日の帯と罫線に使っている。
     赤だと「今日の帯」が祝日の帯と同じ色味になり、休みと取り違える。 */
  --gc-today: var(--fgColor-done, #8250df);
  --gc-today-band: rgba(130,80,223,.13);
  --gc-ms: var(--fgColor-success, #2da44e);
  --gc-ms-line: rgba(74,194,107,.28);
  --gc-head: var(--bgColor-muted, #f6f8fa);
  --gc-text: var(--fgColor-default, #1f2328);
  /* カードの影は下へだけ落とす。GitHub の --shadow-floating-large（下へ 40px・ぼかし 80px）は上へもにじみ、
     カードのすぐ上にあるマイルストーンの段や行の地が暗く見えた */
  --gc-card-shadow: 0 1px 2px rgba(31,35,40,.08), 0 8px 16px -8px rgba(31,35,40,.3);
}
/* 今日の帯とマイルストーンの点線だけは、対応する GitHub の変数が無いので直値。
   そのままだと暗い背景で沈んでほぼ見えないので、
   ダークのときだけ濃くする。GitHub は data-color-mode に auto / light / dark を入れる。 */
[data-color-mode="dark"]{
  --gc-today-band: rgba(171,125,248,.22);
  --gc-ms-line: rgba(63,185,80,.38);
  --gc-card-shadow: 0 1px 2px rgba(1,4,9,.5), 0 8px 16px -8px rgba(1,4,9,.85);
}
@media (prefers-color-scheme: dark){
  [data-color-mode="auto"]{
    --gc-today-band: rgba(171,125,248,.22);
    --gc-ms-line: rgba(63,185,80,.38);
    --gc-card-shadow: 0 1px 2px rgba(1,4,9,.5), 0 8px 16px -8px rgba(1,4,9,.85);
  }
}
.gc-tier{ box-sizing:border-box; border-bottom:1px solid var(--gc-tierline); font-size:11px; }
.gc-cell{ box-sizing:border-box; display:flex; align-items:center; }
.gc-day-cell, .gc-dow-cell{ overflow:hidden; justify-content:center; }
/* 年のセルに overflow を掛けると中の sticky が死ぬ（ラベルがセル左端=画面外に固定される） */
.gc-year-cell{ overflow:visible; border-left:1px solid var(--gc-tierline); }
/* 自作の日の段を出さないズームでは GitHub の日の目盛りがそのまま見える。
   色を指定しないと muted グレーのままで薄い。 */
[class*="roadmapHeader__"] [class*="day__"]{ color: var(--gc-text); }
.gc-sticky{
  /* 年の名前は「一覧の右端」に貼り付ける。left:8px だと画面の左端＝一覧の上に来て、
     しかも一覧の下に隠れた日付の年が出る（年の変わり目で右に見えている月と食い違う）。
     +20px は月の名前（セルの left +4、内余白 12、ラベルの margin 4）と頭を揃えるため。
     z-index は覆い（gc-caulk, 2）より奥。年の変わり目では前の年の名前がセルの終わりに
     押し出されて一覧の下へ流れていくので、手前にすると一覧の上に残って見える。 */
  position:sticky; left:calc(var(--gc-colw, 0px) + 20px); z-index:1; padding:0 6px; font-weight:600; white-space:nowrap;
  color:var(--gc-text); background:var(--gc-head); border-radius:3px;
}

/* 月の線は「月の段」から下を通して切れ目を作らない（月 → 日 → 曜日 → マイルストーン → 本体）。
   年の段には引かない（年の区切りと混ざるため）。
   背景色は一色に塗って、月の境目で色が変わらないようにする
   （月セルは透明にしてあるので、この線がそのまま透けて見える）。 */
.gc-tier-year{ background: var(--gc-head); }
.gc-corner{
  --gc-accent:var(--fgColor-accent,#0969da); --gc-muted:var(--fgColor-muted,#59636e);
  --gc-tint:color-mix(in srgb, var(--gc-accent) 10%, var(--bgColor-default,#fff));
  --gc-fill:var(--bgColor-default,#fff);
  position:sticky; left:0; z-index:3; order:-1 !important; flex:none;
  width:var(--gc-colw, 0px); height:0; pointer-events:none; user-select:none;
}
.gc-corner-panel{
  position:relative; display:flex; align-items:center; box-sizing:border-box;
  padding-inline:clamp(6px,5%,24px) max(12px,5%); container:gc-corner / size;
  background:var(--gc-head); border-right:1px solid var(--gc-tierline); color:var(--gc-text);
  overflow:hidden; white-space:nowrap; font-variant-numeric:tabular-nums; line-height:1.4;
}
.gc-corner-panel [hidden]{ display:none !important; }
.gc-corner svg{
  width:16px; height:16px; flex:none; stroke:currentColor; fill:none;
  stroke-linecap:round; stroke-linejoin:round; stroke-width:1.8;
}
.gc-corner button{
  box-sizing:border-box; display:inline-flex; align-items:center; justify-content:center; gap:6px;
  min-width:0; height:32px; padding:0 10px; margin:0; border:1px solid var(--gc-tierline);
  border-radius:7px; background:var(--gc-fill); color:var(--gc-text); cursor:pointer;
  font-family:inherit; font-size:12px; line-height:1.35; font-weight:500; text-align:left;
  white-space:nowrap; pointer-events:auto; font-variant-numeric:tabular-nums;
}
.gc-corner button:hover{ background:var(--gc-rowhover); }
.gc-corner button:focus-visible{ outline:2px solid var(--gc-accent); outline-offset:2px; }
.gc-range-controls{ display:grid; width:100%; gap:clamp(4px, 9cqh, 16px); }
.gc-range-row,.gc-range-dates{ display:flex; align-items:center; gap:8px; }
.gc-language{
  position:relative; display:inline-flex; flex:none; align-items:center; gap:4px;
  height:28px; margin-left:auto; padding:0 5px; border-radius:7px; color:var(--gc-muted);
  font-size:11px; font-weight:600; line-height:1; pointer-events:auto;
}
.gc-range-today:not([hidden]) + .gc-language{ margin-left:0; }
.gc-language:hover{ color:var(--gc-accent); background:var(--gc-rowhover); }
.gc-language:has(:focus-visible){ outline:2px solid var(--gc-accent); outline-offset:1px; }
.gc-language select{
  position:absolute; inset:0; box-sizing:border-box; width:100%; height:100%; min-width:0;
  padding:0; margin:0; cursor:pointer; font:inherit; font-size:13px; opacity:0;
}
.gc-language select option{ color:CanvasText; background:Canvas; }
.gc-corner :is(.gc-range-trigger,.gc-range-endpoint,.gc-range-today,.gc-range-clear){
  background:transparent; border:0; padding:0 6px; height:30px;
}
.gc-corner .gc-range-trigger{ font-size:14px; font-weight:600; margin-left:-5px; }
.gc-corner .gc-range-calendar-icon{ color:var(--gc-accent); width:18px; height:18px; }
.gc-corner .gc-range-down-icon{ width:14px; height:14px; stroke-width:2.2; color:var(--gc-muted); }
.gc-range-trigger[aria-expanded="true"] .gc-range-down-icon{ transform:rotate(180deg); }
.gc-range-duration{
  font-size:11px; padding:2px 8px; border-radius:12px; font-weight:500;
  background:var(--gc-rowhover); color:var(--gc-muted);
}
.gc-range-duration:empty{ display:none; }
.gc-corner-panel[data-selected] :is(.gc-range-trigger,.gc-range-duration){ color:var(--gc-accent); }
.gc-corner-panel[data-selected] .gc-range-duration{ background:var(--gc-tint); }
.gc-corner .gc-range-today{ margin-left:auto; gap:0; color:var(--gc-muted); font-weight:500; }
.gc-corner .gc-range-today-icon{ margin-right:5px; color:var(--gc-today); }
.gc-corner .gc-range-today:hover{ color:var(--gc-today); }
.gc-range-dates{ justify-content:space-between; max-width:360px; gap:4px; }
.gc-corner .gc-range-endpoint{
  height:auto; display:grid; grid-template-columns:auto auto; gap:3px 6px; justify-content:start;
  padding:3px 6px; margin:-3px -6px;
}
.gc-range-label{ grid-column:1 / -1; color:var(--gc-muted); font-weight:500; font-size:11px; }
.gc-range-date{ font-size:clamp(13px,5.5cqw,18px); font-weight:600; letter-spacing:.01em; }
.gc-range-weekday{ font-size:11px; font-weight:500; color:var(--gc-muted); }
.gc-range-weekday:not(:empty)::before{ content:"("; }
.gc-range-weekday:not(:empty)::after{ content:")"; }
.gc-range-separator{
  flex:none; color:var(--gc-muted); font:400 15px/1 "Noto Sans CJK JP","Hiragino Sans","Yu Gothic",Meiryo,sans-serif;
  text-align:center;
}
.gc-range-dates .gc-range-separator{ margin-top:18px; }
.gc-corner :is(.gc-range-trigger,.gc-range-endpoint,.gc-range-clear):hover,
.gc-corner .gc-range-trigger[aria-expanded="true"]{ color:var(--gc-accent); background:var(--gc-tint); }
@container gc-corner (width < 350px) {
  .gc-today-suffix{ display:none; }
}
@container gc-corner (width < 320px) {
  .gc-range-row{ gap:4px; }
  .gc-range-duration{ padding-inline:5px; }
  .gc-corner .gc-range-trigger{ gap:5px; }
  .gc-corner .gc-range-today{ padding-inline:3px; }
}
@container gc-corner (width < 286px) {
  .gc-range-row:has(.gc-range-today:not([hidden])) .gc-range-duration{ display:none; }
  .gc-corner:lang(en) .gc-range-weekday{ display:none; }
  .gc-corner:lang(en) .gc-range-endpoint{ column-gap:0; }
}
@container gc-corner (width < 264px) {
  .gc-range-weekday{ display:none; }
  .gc-corner .gc-range-endpoint{ column-gap:0; }
}
@container gc-corner (width < 222px) {
  .gc-range-row{ gap:2px; }
  .gc-corner .gc-range-trigger{ font-size:12px; gap:4px; }
  .gc-corner .gc-range-calendar-icon{ width:16px; height:16px; }
  .gc-language{ padding-inline:4px; }
  .gc-language span{ display:none; }
  .gc-range-dates{ display:grid; gap:5px; justify-content:stretch; }
  .gc-range-dates .gc-range-separator{ display:none; }
  .gc-corner .gc-range-endpoint{ display:flex; justify-content:space-between; }
  .gc-range-date{ font-size:13px; }
}
@container gc-corner (width < 194px) {
  .gc-range-duration,.gc-today-short{ display:none; }
  .gc-corner .gc-range-today-icon{ margin:0; }
}
@container gc-corner (width < 158px) {
  .gc-corner .gc-range-today{ padding:0 3px; }
  .gc-corner .gc-range-calendar-icon{ display:none; }
  .gc-corner .gc-range-trigger{ gap:3px; padding-inline:5px; }
  .gc-range-date{ font-size:12px; letter-spacing:normal; }
}
@container gc-corner (height < 88px) {
  .gc-range-controls{ gap:3px; }
  .gc-corner :is(.gc-range-trigger,.gc-range-today,.gc-language){ height:24px; }
  .gc-range-date{ font-size:13px; }
  .gc-corner .gc-range-endpoint{ row-gap:0; }
}
@container gc-corner (height < 73px) {
  .gc-range-controls{ gap:0; }
  .gc-range-dates{ gap:2px; }
  .gc-corner .gc-range-endpoint{ padding-block:0; margin-block:0; }
  .gc-range-date{ font-size:12px; }
}
@container gc-corner (height < 61px) and (width >= 264px) {
  .gc-corner .gc-range-endpoint{ display:flex; gap:5px; }
  .gc-range-dates .gc-range-separator{ margin:0; }
  .gc-range-weekday{ display:none; }
}
@container gc-corner (height < 61px) and (width < 264px) {
  .gc-range-dates{ display:grid; gap:0; justify-content:stretch; }
  .gc-corner .gc-range-endpoint{ display:flex; justify-content:space-between; line-height:1.18; }
  .gc-range-dates .gc-range-separator{ display:none; }
  .gc-range-date{ font-size:11px; }
  .gc-corner :is(.gc-range-trigger,.gc-range-today,.gc-language){ height:20px; font-size:11px; }
}
@container gc-corner (width < 130px) {
  .gc-range-label span,.gc-corner .gc-range-down-icon{ display:none; }
  .gc-corner .gc-range-trigger{ font-size:11px; padding-inline:2px; margin-left:-2px; }
  .gc-corner .gc-range-today,.gc-language{ padding-inline:2px; }
  .gc-range-label{ font-size:10px; }
  .gc-range-date{ font-size:11px; }
}
@container gc-corner (height < 46px) {
  .gc-range-dates{ display:none; }
}
/* 期限の近い予定があるときだけ、固定列の下端に開閉ボタンの場所を取る。 */
.gc-corner-panel:has(> .gc-ms-toggle){ padding-bottom:calc(24px + var(--gc-ms-extra, 0px)); }
.gc-caulk:has(> .gc-ms-toggle){ z-index:4 !important; }
:is(.gc-corner,.gc-caulk) .gc-ms-toggle{
  position:absolute; left:clamp(6px,5%,24px); bottom:calc(1px + var(--gc-ms-extra, 0px));
  display:inline-flex; gap:6px; align-items:center; justify-content:flex-start;
  height:22px; max-width:calc(100% - 24px); padding:0 5px; margin-left:-5px;
  color:var(--fgColor-muted,#59636e); background:transparent; border:0; border-radius:5px;
  font:inherit; font-size:11px; font-weight:500; line-height:1;
  white-space:nowrap; cursor:pointer; pointer-events:auto;
}
.gc-ms-toggle::before{
  content:""; width:7px; height:7px; margin:0 2px; flex:none;
  transform:rotate(45deg); border-radius:1px; background:var(--gc-ms);
}
:is(.gc-corner,.gc-caulk) .gc-ms-toggle:hover{ background:var(--gc-rowhover); color:var(--gc-text); }
:is(.gc-corner,.gc-caulk) .gc-ms-toggle:focus-visible{
  outline:2px solid var(--fgColor-accent,#0969da); outline-offset:-1px;
}
.gc-ms-toggle .gc-range-down-icon{ width:13px; height:13px; fill:none; stroke:currentColor; stroke-width:2; }
.gc-ms-toggle[aria-expanded="true"] .gc-range-down-icon{ transform:rotate(180deg); }
.gc-ms-toggle-short{ display:none; }
@container gc-corner (width < 118px) {
  .gc-ms-toggle-name{ display:none; }
  .gc-ms-toggle-short{ display:inline; }
}
.gc-range-menu{
  position:fixed; inset:auto; margin:0; box-sizing:border-box; width:min(380px, calc(100vw - 16px));
  max-height:calc(100dvh - 16px); overflow:auto; overscroll-behavior:contain; padding:16px; color:var(--gc-text);
  background:var(--gc-fill); border:1px solid var(--gc-tierline); border-radius:12px;
  box-shadow:var(--shadow-floating-medium,0 8px 28px #1f232823,0 1px 4px #1f23280a); pointer-events:auto;
  text-align:left; white-space:normal; font:inherit; font-size:13px; line-height:1.5; color-scheme:light;
}
[data-color-mode="dark"] .gc-range-menu{ color-scheme:dark; }
@media (prefers-color-scheme:dark){ [data-color-mode="auto"] .gc-range-menu{ color-scheme:dark; } }
.gc-range-head,.gc-range-actions,.gc-range-presets{ display:flex; align-items:center; gap:8px; }
.gc-range-head strong{ font-size:15px; font-weight:600; }
.gc-corner .gc-range-clear{ margin-left:auto; margin-right:-5px; color:var(--gc-muted); }
.gc-corner .gc-range-reset-icon{ width:14px; height:14px; }
.gc-range-presets{ margin:14px 0 16px; padding:3px; gap:3px; border-radius:9px; background:var(--gc-head); }
.gc-range-presets button{ flex:1; padding-inline:3px; background:transparent; border-color:transparent; height:28px; }
.gc-range-presets button[aria-pressed="true"]{
  color:var(--gc-accent); background:var(--gc-fill); border-color:var(--gc-tierline); font-weight:600;
  box-shadow:0 1px 3px #1f23280c;
}
.gc-range-fields{ display:grid; grid-template-columns:1fr auto 1fr; align-items:end; gap:7px; }
.gc-range-fields .gc-range-separator{ margin-bottom:11px; }
.gc-range-fields label{ min-width:0; color:var(--gc-text); font-weight:600; font-size:12px; }
.gc-range-day{ color:var(--gc-muted); font-weight:400; }
.gc-range-fields input{
  box-sizing:border-box; display:block; margin-top:6px; padding:5px 8px; width:100%; min-width:0;
  height:36px; border-radius:7px; border:1px solid var(--gc-tierline); background:var(--gc-fill); cursor:text;
  color:var(--gc-text); font:inherit; font-weight:500; font-size:13px; pointer-events:auto;
  font-variant-numeric:tabular-nums;
}
.gc-range-fields input:hover{ border-color:var(--gc-accent); }
.gc-range-fields label[data-editing]{ color:var(--gc-accent); }
.gc-range-fields label[data-editing] input{ border-color:var(--gc-accent); }
.gc-range-fields input:focus-visible{ outline:2px solid var(--gc-accent); outline-offset:-2px; box-shadow:none; }
.gc-range-fields label input[aria-invalid]{ border-color:var(--fgColor-danger,#cf222e); outline-color:var(--fgColor-danger,#cf222e); }
.gc-range-calendar{ margin-top:14px; --gc-cell:30px; --gc-gap:3px; }
.gc-range-nav{ display:flex; align-items:center; justify-content:space-between; }
.gc-range-nav strong{ font-size:14px; font-weight:600; }
.gc-corner .gc-range-month{
  height:30px; width:32px; padding:0; background:transparent; border:none; color:var(--gc-muted);
}
.gc-range-month:first-child svg{ transform:rotate(90deg); }
.gc-range-month:last-child svg{ transform:rotate(-90deg); }
.gc-range-grid{
  display:grid; grid-template-columns:repeat(7,1fr); row-gap:var(--gc-gap);
  margin-top:4px; text-align:center; font-variant-numeric:tabular-nums;
}
.gc-range-grid > span{ font-size:11px; color:var(--gc-muted); line-height:24px; }
.gc-range-grid > :nth-child(7n - 1){ color:var(--gc-accent); }
.gc-range-grid > :nth-child(7n){ color:var(--fgColor-danger,#cf222e); }
.gc-corner .gc-range-cell{
  border:0; padding:0; background:transparent; border-radius:0; font-size:13px; height:var(--gc-cell);
}
.gc-range-cell span{
  width:var(--gc-cell); line-height:var(--gc-cell); text-align:center; border-radius:50%; color:inherit;
}
.gc-range-cell[data-neighbor]:not([aria-pressed="true"]) span{ opacity:.72; }
.gc-range-grid .gc-range-cell[data-between]{ background:var(--gc-tint); }
.gc-range-grid .gc-range-cell[data-first]{ background:linear-gradient(to right, transparent 50%, var(--gc-tint) 50%); }
.gc-range-grid .gc-range-cell[data-last]{ background:linear-gradient(to left, transparent 50%, var(--gc-tint) 50%); }
.gc-range-grid .gc-range-cell:is([data-first],[data-last]):not([data-between]),
.gc-range-grid .gc-range-cell[data-first][data-last]{ background:transparent; }
.gc-range-cell[aria-current] span{ color:var(--gc-today); box-shadow:inset 0 0 0 1px currentColor; font-weight:600; }
.gc-range-cell[aria-pressed="true"] span{ background:var(--gc-accent); color:var(--gc-fill); box-shadow:none; font-weight:600; }
.gc-range-cell:not([aria-pressed="true"]):hover span,.gc-corner .gc-range-month:hover{ background:var(--gc-rowhover); }
.gc-corner .gc-range-cell:focus-visible{ outline:0; }
.gc-range-cell:focus-visible span{ outline:2px solid var(--gc-accent); outline-offset:1px; }
.gc-range-menu[data-compact]{ padding-block:10px; }
.gc-range-menu[data-compact] .gc-range-calendar{ --gc-cell:24px; --gc-gap:2px; margin-top:6px; }
.gc-range-menu[data-compact] .gc-range-grid{ margin-top:0; }
.gc-range-menu[data-compact] .gc-range-grid > span{ line-height:20px; }
.gc-range-menu[data-compact] .gc-range-presets{ margin:6px 0; }
.gc-range-menu[data-compact] .gc-range-actions{ margin-top:8px; padding-top:8px; }
.gc-range-notice:not(:empty){ margin-top:8px; color:var(--fgColor-danger,#cf222e); font-size:12px; }
.gc-range-actions{ justify-content:flex-end; border-top:1px solid var(--gc-tierline); margin-top:18px; padding-top:14px; }
.gc-range-length{ margin-right:auto; color:var(--gc-muted); font-size:12px; }
.gc-corner .gc-range-apply{ background:#0969da; border-color:#0969da; color:white; min-width:72px; font-weight:600; }
.gc-corner .gc-range-apply:hover{ background:#055bc1; }
@media (max-width:387px){
  .gc-range-menu{ padding:12px; }
  .gc-range-fields{ gap:4px; }
  .gc-range-fields input{ font-size:12px; padding:4px; }
}
@media (max-width:319px){
  .gc-range-fields{ grid-template-columns:1fr; }
  .gc-range-fields .gc-range-separator,.gc-corner .gc-range-clear svg,.gc-range-length{ display:none; }
}
/* ボタンの上下に余裕がない場合は、カレンダーと入力欄を横に並べる。 */
.gc-range-menu[data-split]:popover-open{
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:auto auto auto 1fr auto;
  column-gap:16px; width:640px;
}
.gc-range-menu[data-split] .gc-range-calendar{ grid-column:2; grid-row:1/6; margin-top:0; }
.gc-range-menu[data-split] .gc-range-fields{ gap:4px; }
/* 選択した期間の外は描画もクリックも切り取る。日付・バーの元の座標と一覧の固定位置は維持する。 */
[data-gc-range]{ overscroll-behavior-x:contain; scroll-behavior:auto !important; }
[data-gc-range-fixed]{ overflow-x:hidden !important; }
/* 月末や年末を少しまたぐ期間でも、次の年と月が入るようラベルの余白を詰める。 */
[data-gc-range] .gc-sticky{ left:calc(var(--gc-colw, 0px) + 4px); padding:0 3px; }
[data-gc-range] .gc-month-label{ min-width:0; margin-left:0; padding:0 3px; }
[data-gc-range] [class*="monthHeaderCell__"]{ padding-left:3px !important; }
[data-gc-range-fixed] [class*="roadmapItem__"]::before{
  content:""; position:absolute; left:100%; top:0; width:var(--gc-range-tail,0px); height:1px;
  pointer-events:none; visibility:hidden;
}
[data-gc-range-tiny] :is(.gc-return,.roadmap-add-date-button,button[class*="defaultButton__"]:has(.octicon-arrow-left,.octicon-arrow-right)){
  visibility:hidden !important;
}
[data-gc-range] :is([class*="roadmapHeader__"],[class*="roadmapItemsArea__"]){
  /* 列幅やズームが変わり、期間全体が一覧の裏に入った場合も編集・解除できるようにする。 */
  clip-path:inset(0 max(0px, 100% - max(var(--gc-colw, 0px), var(--gc-range-end))) 0 0);
}
[data-gc-range] :is(.gc-tier-day,.gc-tier-dow,.gc-native-days)::after,
[data-gc-range] [class*="roadmapItem__"]::after{
  content:""; position:absolute; inset:0; z-index:2; pointer-events:none;
  --gc-edge:var(--fgColor-accent,#0969da);
  background:
    linear-gradient(var(--gc-edge),var(--gc-edge)) var(--gc-range-start) 0/1px 100% no-repeat,
    linear-gradient(var(--gc-edge),var(--gc-edge)) calc(var(--gc-range-end) - 1px) 0/1px 100% no-repeat;
}
[data-gc-range] :is(.gc-tier-day,.gc-tier-dow,.gc-native-days)::after{ z-index:1; }
[data-gc-clipped]{ visibility:hidden !important; }
.gc-month-row, [class*="markersRow__"]{
  background: ${monthLineLayers.length ? monthLineLayers.join(', ') + ', ' : ''}var(--gc-head) !important;
}
.gc-month-label{
  background: var(--gc-head); padding:0 8px 0 6px; border-radius:3px;
  /* ラベルの地が月初線を覆わないよう、文字の始まりを右へずらす。 */
  margin-left: 4px;
  /* 過ぎた月の名前は同じ位置に積み重なる（上に来るのは一番新しい月）。
     幅がバラバラだと「1月」の下から「12月」の端がはみ出すので、幅を揃える。 */
  display: inline-block; min-width: 2.6em; box-sizing: content-box;
}
/* 月のセル自体が sticky（GitHub は left:4px）。そのままだと途中まで見えている月の名前が
   一覧の下に隠れるので、一覧の右端に貼り付ける。 */
[class*="monthHeaderCell__"]{ left: calc(var(--gc-colw, 0px) + 4px) !important; }
/* GitHub は月のセルとマイルストーン名の左に、幅 20px の白いぼかし（::before）を付け、
   マイルストーン名は白い箱で塗っている（どちらも --bgColor-default）。
   段の地は --gc-head（灰）なので、月末の 2 日分だけ白くなり「31 日のところで背景色が変わる」。
   さらにマイルストーン名の箱は月末の位置（≈ 月の線）から始まるので、マイルストーン段で月の線を切っていた。
   どちらも消す。
   月のラベルが積み上がるのを隠すのは .gc-month-label の地で行っているので、ぼかしは要らない。 */
[class*="monthHeaderCell__"]::before,
[class*="milestoneHeader__"]::before{ display:none !important; }
/* マイルストーン名には白い光彩（box-shadow 0 0 11px 1px #fff）も付いていて、灰の段で白くにじむ */
[class*="milestoneHeader__"]{ background: transparent !important; box-shadow: none !important; }
/* 右端の操作ボタン（Markers / Today / ‹ ›）の下敷き。元はボタンが月の段に重なるので
   月名を隠す白い箱だが、ボタンは年の段に収めてあるので要らない。
   残すと月の段の右端に白い 32px 四方が出る。 */
[class*="controlsCaulk__"]{ display:none !important; }
/* GitHub の今日の線も今日の色（紫）に。赤のままだと今日の帯の真ん中に赤い線が残る。 */
[data-gc-today-line]{ border-left-color: var(--gc-today) !important; opacity: .5; }
/* 「＋」（Add to today）を押してからバーが出るまでの表示（addFeedback）。＋ のあった場所（一覧のすぐ右）に出す */
.gc-adding{
  position:fixed; z-index:30; transform:translateY(-50%); pointer-events:none;
  display:flex; align-items:center; gap:6px; height:20px; padding:0 8px; box-sizing:border-box;
  font-size:11px; white-space:nowrap; color: var(--fgColor-muted, #59636e);
  background: var(--bgColor-default, #fff); border:1px solid var(--borderColor-default, #d1d9e0); border-radius:10px;
}
.gc-adding[hidden]{ display:none; }
.gc-adding[data-state="failed"]{ color: var(--fgColor-danger, #d1242f); border-color: var(--borderColor-danger-emphasis, #cf222e); }
.gc-adding[data-state="failed"]::before{ display:none; }
/* 押した直後はマウスが ＋ の上に残るので、GitHub の吹き出し（Add to today at …）が「追加中」の表示に重なって読めない。
   吹き出しは popover（最前面の層）なので z-index では上に出せない。待っている間だけ ＋ の吹き出しを出さない */
/* 吹き出しは ＋ の隣（同じ親の中）にある。親は addButtonContainer__ のときと、行の直下の buttonContainer__ のときがある */
[data-gc-pending] :is(.roadmap-add-date-button, [class*="addButtonContainer__"] button){
  visibility:hidden !important; pointer-events:none !important;
}
[data-gc-pending] .roadmap-add-date-button ~ [popover], [data-gc-pending] [class*="addButtonContainer__"] [popover]{ display:none !important; }
.gc-adding::before{
  content:''; width:9px; height:9px; box-sizing:border-box; border-radius:50%;
  border:2px solid currentColor; border-right-color:transparent; animation: gc-spin .8s linear infinite;
}
@keyframes gc-spin{ to{ transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce){ .gc-adding::before{ animation-duration: 2.4s; } }
${CFG.hoverCard ? `
/* ホバーカード。GitHub 標準の期間の吹き出しはカードと中身が重なるので出さない。 */
[class*="roadmapPillTooltip__"]{ display:none !important; }
.gc-card{
  position:fixed; z-index:2147483000; pointer-events:none;
  min-width:min(240px, var(--gc-card-limit)); max-width:var(--gc-card-limit); box-sizing:border-box;
  max-height:min(calc(100vh - 16px), var(--gc-card-space)); overflow:auto; overscroll-behavior:contain; overflow-wrap:anywhere;
  padding:10px 12px; font-size:12px; line-height:1.5;
  color: var(--fgColor-default, #1f2328);
  background: var(--overlay-bgColor, var(--bgColor-default, #fff));
  border:1px solid var(--borderColor-default, #d1d9e0); border-radius:8px;
  box-shadow: var(--gc-card-shadow);
}
.gc-card[hidden]{ display:none !important; }
/* カードは中を触れる（アコーディオン・リンク・押して詳細パネル）。ホバー中も。
   行を下へなぞる邪魔にならないよう、マウスの位置から右へずらして出す（CARD_DX） */
.gc-card[data-interactive], .gc-card[data-pinned]{ pointer-events:auto; }
/* 課題のカードは、押すとバーを押したのと同じ詳細パネルを開く */
.gc-card[data-kind="issue"][data-interactive]{ cursor:pointer; }
.gc-card-head{ display:flex; align-items:center; gap:6px; font-size:11px; color: var(--fgColor-muted, #59636e); }
.gc-card-repo{ margin-left:auto; padding-left:8px; min-width:0; text-align:right; }
.gc-card-badge{ padding:0 6px; border-radius:2em; border:1px solid var(--borderColor-default, #d1d9e0); font-size:10px; line-height:16px; }
.gc-card-state{ width:8px; height:8px; border-radius:50%; background: var(--fgColor-open, #1a7f37); flex:none; }
.gc-card-state:is([data-state="closed"], [data-state="merged"]){ background: var(--fgColor-done, #8250df); }
.gc-card-state[data-state="draft"]{ background: var(--fgColor-muted, #59636e); }
.gc-card-dia{ width:7px; height:7px; margin:0 2px; flex:none; border-radius:1px; transform:rotate(45deg); background: var(--gc-ms); }
.gc-card-title{ margin:2px 0 8px; font-size:13px; font-weight:600; line-height:1.4; word-break:break-word; }
.gc-card-rows{ display:grid; grid-template-columns:fit-content(38%) minmax(0,1fr); gap:5px 12px; align-items:center; }
.gc-card-row{ display:contents; }
.gc-card-key{ min-width:0; font-size:11px; color: var(--fgColor-muted, #59636e); overflow-wrap:anywhere; }
.gc-card-val > *{ min-width:0; max-width:100%; overflow-wrap:anywhere; }
.gc-card-val{ display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; min-width:0; }
.gc-card-muted{ color: var(--fgColor-muted, #59636e); }
.gc-card-user{ display:inline-flex; align-items:center; gap:4px; }
.gc-card-user img{ width:16px; height:16px; border-radius:50%; }
.gc-card-label{
  padding:0 7px; border-radius:2em; font-size:11px; line-height:18px;
  border:1px solid var(--gc-label, var(--borderColor-default, #d1d9e0));
}
/* ステータス（課題のカードとマイルストーンの内訳で同じ形） */
.gc-card-status{ display:inline-flex; align-items:center; gap:5px; }
.gc-card-dot{ width:8px; height:8px; border-radius:50%; flex:none; background: var(--fgColor-muted, #59636e); }
/* 期限までの日数。7 日以内と今日は注意の色、過ぎたら赤 */
.gc-card-due{ color: var(--fgColor-muted, #59636e); }
.gc-card-due[data-tone="soon"]{ color: var(--fgColor-attention, #9a6700); font-weight:600; }
.gc-card-due[data-tone="late"]{ color: var(--fgColor-danger, #d1242f); font-weight:600; }
.gc-card-progress{ gap:4px 8px; }
.gc-card-bar{ position:relative; width:88px; height:6px; flex:none; border-radius:3px; overflow:hidden; background: var(--borderColor-muted, rgba(209,217,224,.7)); }
.gc-card-bar > i{ position:absolute; left:0; top:0; bottom:0; border-radius:3px; background: var(--gc-ms); }
.gc-card-foot{
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 12px;
  margin-top:10px; padding-top:8px; border-top:1px solid var(--borderColor-muted, rgba(209,217,224,.7));
  font-size:11px; color: var(--fgColor-muted, #59636e);
}
.gc-card-open{ color: var(--fgColor-accent, #0969da) !important; font-weight:600; text-decoration:none; white-space:nowrap; }
.gc-card-open:hover{ text-decoration:underline; }
/* 課題の一覧（アコーディオン。最初は閉じる） */
/* カードの幅は欄（内容・課題の一覧）を開いても変えない（欄は幅の計算に入れず、長い題名は … で省く。乗せると全文） */
.gc-card[data-kind="milestone"], .gc-card[data-kind="milestones"], .gc-card[data-kind="issue"]{ width:340px; }
.gc-card-acc{ width:0; min-width:100%; margin-top:8px; padding-top:6px; border-top:1px solid var(--borderColor-muted, rgba(209,217,224,.7)); }
.gc-card-ms .gc-card-acc{ margin-top:2px; padding-top:0; border-top:0; }
.gc-card-acc-btn{
  display:flex; align-items:center; gap:6px; width:calc(100% + 8px); box-sizing:border-box;
  margin:0 -4px; padding:3px 4px; border:0; border-radius:6px; background:transparent;
  font:inherit; font-size:12px; font-weight:600; color: var(--fgColor-default, #1f2328); text-align:left; cursor:pointer;
}
.gc-card-acc-btn:hover{ background: var(--bgColor-neutral-muted, rgba(175,184,193,.2)); }
.gc-card-acc-btn:focus-visible{ outline:2px solid var(--focus-outlineColor, #0969da); outline-offset:-2px; }
.gc-card-acc-chev{
  width:0; height:0; flex:none; border-left:5px solid var(--fgColor-muted, #59636e);
  border-top:4px solid transparent; border-bottom:4px solid transparent; transition: transform .12s;
}
.gc-card-acc-btn[aria-expanded="true"] .gc-card-acc-chev{ transform: rotate(90deg); }
/* 行の地（ホバー）を左右 4px 広げるため、一覧ごと外へ 4px 出す（行を負のマージンで出すと横スクロールが付いた） */
.gc-card-issues{ display:flex; flex-direction:column; gap:1px; margin:2px -4px 0; max-height:220px; overflow-x:hidden; overflow-y:auto; }
.gc-card-issues[hidden]{ display:none; }
.gc-card-issue{
  display:grid; grid-template-columns:8px minmax(0,1fr) auto; align-items:center; gap:6px;
  padding:3px 4px; border-radius:6px;
  color: var(--fgColor-default, #1f2328) !important; text-decoration:none !important;
}
a.gc-card-issue:hover{ background: var(--bgColor-neutral-muted, rgba(175,184,193,.2)); }
.gc-card-issue-title{ overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gc-card-issue-meta{ font-size:11px; color: var(--fgColor-muted, #59636e); white-space:nowrap; }
/* 欄が続くときは区切り線を 1 本にする */
.gc-card-acc + .gc-card-acc{ margin-top:2px; padding-top:0; border-top:0; }
.gc-card-loading{ padding:4px 0; font-size:11px; color: var(--fgColor-muted, #59636e); }
.gc-card-loading .gc-card-open{ margin-left:6px; }
/* 内容（GitHub が作った本文の HTML）。カードの中で読める大きさに詰める */
.gc-card-rich{
  margin:4px 0 2px; max-height:260px; overflow:auto; overscroll-behavior:contain;
  font-size:12px; line-height:1.55; word-break:break-word; color: var(--fgColor-default, #1f2328);
}
.gc-card-rich > :first-child{ margin-top:0 !important; }
.gc-card-rich > :last-child{ margin-bottom:0 !important; }
.gc-card-rich h1, .gc-card-rich h2, .gc-card-rich h3, .gc-card-rich h4, .gc-card-rich h5, .gc-card-rich h6{
  margin:10px 0 4px; padding:0; border:0; font-size:12px; font-weight:600; line-height:1.4;
}
.gc-card-rich p, .gc-card-rich ul, .gc-card-rich ol, .gc-card-rich pre, .gc-card-rich blockquote, .gc-card-rich table{ margin:0 0 6px; }
.gc-card-rich ul, .gc-card-rich ol{ padding-left:18px; }
.gc-card-rich li + li{ margin-top:2px; }
.gc-card-rich .contains-task-list{ padding-left:2px; list-style:none; }
.gc-card-rich .task-list-item{ list-style:none; }
.gc-card-rich .task-list-item-checkbox{ margin:0 5px 0 0; vertical-align:-1px; }
.gc-card-rich code{ padding:1px 4px; border-radius:4px; font-size:11px; background: var(--bgColor-neutral-muted, rgba(175,184,193,.2)); }
.gc-card-rich pre{ padding:6px 8px; border-radius:6px; overflow:auto; background: var(--bgColor-muted, #f6f8fa); }
.gc-card-rich pre code{ padding:0; background:transparent; }
.gc-card-rich blockquote{ padding-left:8px; border-left:3px solid var(--borderColor-default, #d1d9e0); color: var(--fgColor-muted, #59636e); }
.gc-card-rich table{ border-collapse:collapse; }
.gc-card-rich th, .gc-card-rich td{ padding:2px 6px; border:1px solid var(--borderColor-default, #d1d9e0); }
.gc-card-rich img{ max-width:100%; height:auto; }
.gc-card-rich a{ color: var(--fgColor-accent, #0969da); }
.gc-card-plain{ white-space:pre-wrap; }
/* まとめたマイルストーン（2 件以上）の一覧 */
.gc-card-mslist{ display:flex; flex-direction:column; gap:10px; margin-top:8px; }
.gc-card-ms{ display:flex; flex-direction:column; gap:3px; }
.gc-card-ms-name{ font-weight:600; color: var(--fgColor-default, #1f2328) !important; text-decoration:none; }
a.gc-card-ms-name:hover{ text-decoration:underline; }
.gc-card-ms-sub{ display:flex; flex-wrap:wrap; gap:0 8px; font-size:11px; color: var(--fgColor-muted, #59636e); }` : ''}
/* 取っ手の ::after は上下の行にはみ出し、固定列の境界と別の縦線を描く。
   ドラッグ領域はそのまま残して、ホバー中は既存の境界線だけを色付けする。 */
.roadmap-drag-sash::after, [class*="tableDrag__"]::after{ content:none !important; }
.roadmap-row > .roadmap-table-cell[class*="titleCell__"]:has(> :is(.roadmap-drag-sash, [class*="tableDrag__"]):hover){
  border-right-color:var(--fgColor-accent, #0969da) !important;
}
/* 列幅の取っ手を含む透明な行が、マイルストーンや先頭の課題のクリックを奪わないようにする。 */
[class*="dragHandleRow__"]{ pointer-events:none !important; }
[class*="dragHandleRow__"] > div, [class*="dragHandleRow__"] [class*="tableHeaderDrag__"]{ height:100% !important; }
[class*="dragHandleRow__"] [class*="tableHeaderDrag__"]{ pointer-events:auto !important; z-index:3; }
/* 左端の◆と重なるときだけ、取っ手の当たり判定を一覧側と境界線に絞る。 */
[data-gc-edge-marker] [class*="tableHeaderDrag__"]{ clip-path:inset(0 calc(50% - 1px) 0 0); }
${CFG.hideResizeIcon ? `
/* 列幅の取っ手（↔）はアイコンだけ隠す。要素ごと消すとタイトル列の幅を変えられなくなるので、
   つかむ場所（カーソルが col-resize になる幅 18px の領域）は残す。吹き出しも出さない。 */
[class*="tableHeaderDrag__"] svg{ visibility:hidden !important; }
[data-gc-hide]{ display:none !important; }` : ''}
/* グループの期間ラベルは sticky で左に追従するので、集計バーと重なる。
   バーを濃く塗りつぶしたため、重なった左半分がバーに隠れて文字が欠けた
   （実測: 「11/1(日) – 1/31(日)」が「– 1/31(日)」に見える）。
   文字をバーより手前に出し、地を敷いて読めるようにする。 */
[class*="pillContent__"]{
  /* position は触らない（GitHub は sticky で左に追従させているので、relative にすると追従が死ぬ） */
  z-index: 2;
  background: var(--gc-head); color: var(--gc-text) !important;
  padding: 0 6px; border-radius: 3px;
}
${CFG.groupBracket ? `
/* グループ（マイルストーン）のまとめの帯。課題のバーと同じ太さだと、まとめの方が主役に見える。
   細い帯（4px）と両端の下向きの印で「この範囲」を示す（MS Project 等のサマリータスクと同じ形）。
   行（30px）の下半分に帯、上半分に期間。文字が帯に乗らないので地も要らない。 */
span[class*="roadmap-pill"]{
  height:4px !important; min-height:0 !important; line-height:0 !important;
  padding:0 !important; border-width:0 !important; border-radius:1px !important;
  position:relative !important; overflow:visible !important;
  transform: translateY(5px);
}
/* マイルストーンでグループ分けしているときは、帯も ◆ と同じ緑にする（同じものだと分かるように）。
   ステータス等で分けているときはマイルストーンではないので灰のまま。apply() が html に印を付ける。 */
[data-gc-group-ms] span[class*="roadmap-pill"]{
  background: var(--gc-ms) !important; border-color: var(--gc-ms) !important;
}
/* 帯の上の期間の文字も緑に（◆・マイルストーン名・帯と同じ色でそろえる） */
[data-gc-group-ms] [class*="pillContent__"]{ color: var(--gc-ms) !important; }
[class*="pillContent__"]{
  background: transparent !important; padding:0 !important;
  color: var(--fgColor-muted, #59636e) !important; font-size:10px !important;
  transform: translateY(-7px);
  translate:var(--gc-period-offset, 0px) 0;
}
[class*="pillContent__"] *{ color: inherit !important; font-size: inherit !important; }
.gc-group-range{ display:none; }
[data-gc-fit="normal"] .gc-group-range{
  position:absolute; left:0; bottom:calc(100% + 2.5px); display:block; width:max-content;
  white-space:nowrap; font-size:10px; font-weight:400; line-height:15px;
  color:var(--fgColor-muted, #59636e); translate:var(--gc-period-offset, 0px) 0;
}
[data-gc-group-ms] .gc-group-range{ color:var(--gc-ms); }
/* 帯の始まりに置かれた期間は、GitHub が左に 16px の余白を取っている。帯の頭に揃える。 */
[class*="pillContentWithLeadingEdge"]{ transform: translate(-14px, -7px); }` : ''}
/* ヘッダの左にかぶせる覆い（日付が左の一覧の上にはみ出すのを隠す） */
.gc-caulk{ background: var(--gc-head); border-right:1px solid var(--gc-tierline); box-sizing:border-box; }
/* 左の列のマスクと重なり順。
   バーの包み（visiblePill の親）が z-index:1 を持つので、マスクはそれより上に要る。
   ただし左の列の中身（タイトル・番号・グループ見出し・Add item）はマスクより上。
   段階: バー(1) < マスク(4) < 左列のセル(5) < グループの区切り線(6) */
.gc-leftmask{
  position:sticky; left:0; z-index:4; box-sizing:border-box;
  background: var(--gc-head); border-right:1px solid var(--gc-tierline);
}
[class*="roadmap-table-cell"]{ z-index:5 !important; }
[class*="styledGroupHeaderWrapper__"]{ z-index:5 !important; }
/* 狭い画面で GitHub がグループ見出しだけを画面幅まで広げ、まとめの帯を隠すのを防ぐ。 */
[class*="roadmapGroupHeader__"]{ max-width:var(--gc-colw, none) !important; }
/* 一覧の幅と行の負マージンを対で変え、バーの基準点を保つ。 */
[data-gc-fit] .roadmap-row { margin-left:calc(-1 * var(--gc-fit-width)) !important; }
[data-gc-fit] .roadmap-row > .roadmap-table-cell[class*="titleCell__"] {
  min-width:var(--gc-fit-title) !important; width:var(--gc-fit-title) !important; max-width:var(--gc-fit-title) !important;
}
[data-gc-fit] [class*="roadmapGroupHeader__"],
[data-gc-fit] .roadmap-row > [class*="RoadmapCell__"]:has(> [class*="RoadmapCellContent__"]) {
  min-width:var(--gc-fit-width) !important; width:var(--gc-fit-width) !important; max-width:var(--gc-fit-width) !important;
}
[data-gc-fit] [class*="tableHeaderDrag__"]{ left:calc(var(--gc-fit-width) - 9px) !important; }
[data-gc-fit] .roadmap-row > [class*="addButtonContainer__"],
[data-gc-fit] [class*="pillContent__"]:not([class*="WithLeadingEdge"]),
[data-gc-fit] [data-gc-arrow="left"]{ left:calc(var(--gc-fit-width) + 8px) !important; }
[data-gc-fit] [data-gc-arrow="inside"]{ visibility:hidden !important; }
.gc-return{
  position:sticky; left:calc(var(--gc-fit-width) + 8px); z-index:3; flex:none; align-self:center;
  display:grid; place-items:center; width:22px; height:26px; margin:0 -22px 0 0; padding:0;
  background:var(--bgColor-default, #fff); color:var(--fgColor-muted, #59636e);
  font:16px/1 system-ui; border:1px solid var(--gc-tierline); border-radius:6px; cursor:pointer;
}
.gc-return:hover{ color:var(--gc-text); background:var(--gc-head); }
[data-gc-fit] [data-gc-arrow="right"]{ left:calc(var(--gc-viewport) - 30px) !important; }
[data-gc-fit] [data-gc-arrow="right"] .octicon-arrow-left,
[data-gc-fit] [data-gc-arrow="left"] .octicon-arrow-right { scale:-1 1; }
[data-gc-fit="small"] .roadmap-table-cell[class*="titleCell__"],
[data-gc-fit="small"] .roadmap-table-cell > [class*="titleCell__"] { padding-inline:2px !important; }
[data-gc-fit="small"] [class*="roadmapGroupHeader__"] { padding-left:1px !important; }
[data-gc-fit="small"] [class*="groupHeaderContainer__"] { column-gap:2px !important; }
[data-gc-fit="small"] [class*="groupHeaderContent__"] { column-gap:4px !important; }
/* グループの区切り線。マスクより手前に置いて、左の一覧の上まで 1 本で通す */
.gc-groupsep{
  position:relative; z-index:6;
  background: var(--gc-tierline) !important;
}
/* GitHub はグループごとの入れ物（RowGroup__）にも上の枠線（1px）を付けている。
   上の区切り線のすぐ下に並ぶので、一覧側（見出しのセルが覆う）は 1px、タイムライン側は 2px に見えていた。
   色だけ消す（太さを 0 にすると 1px 分だけ行がずれる）。 */
[class*="roadmapItemsArea__"] [class*="RowGroup__"]{
  border-top-color:transparent !important; box-shadow:none !important;
}
[class*="RowGroup__"]:has(+ .gc-groupsep) [class*="RoadmapCellContent__"]{
  border-bottom-color:transparent !important;
}
/* RoadmapCell__ はタイムラインのセルにも一致するので、ここで一律に z-index を付けてはいけない
   （付けるとバーごと持ち上がり、横スクロール時に左の一覧の上に乗る）。
   左の固定セルだけを apply() の中で判別して上げている。 */

/* 文字は JS で置き換え済み。色は指定しないと GitHub の muted グレーを継いで薄く見える。 */
[class*="monthHeaderCell__"][data-gc-month]{
  color: var(--gc-text) !important; font-weight:600;
  /* 枠線は付けない。月セルの境界は日付グリッドから 12px ずれているため、
     月の区切りは背景レイヤ（--gc-monthline）で正しい位置に引く。
     セルも不透明にしない。不透明にすると月の線が隠れ、さらに積み上がったセルの
     元の場所が白く抜けて「月の境目で背景色が変わる」ように見える。
     積み上がり対策は .gc-month-label（文字だけに背景）で行う。 */
  background: transparent !important;
}

/* 罫線・帯は、本体と 日/曜日 の段に同じ座標で敷く */
[class*="roadmapItemsArea__"], .gc-tier-day, .gc-tier-dow{ ${grid} }
/* 日・曜日の段は罫線と帯だけで地が無く、下のヘッダーの白（#fff）がそのまま出ていた。
   他の段（年・月・マイルストーン）と本体は --gc-head（灰）なので、それに揃える。 */
.gc-tier-day, .gc-tier-dow{ background-color: var(--gc-head); }

/* 色を指定しないと GitHub のヘッダーの muted グレー rgb(89,99,110) を継いで薄く見える */
.gc-day-cell{ font-size:10px; font-variant-numeric:tabular-nums; color:var(--gc-text); }
.gc-dow-cell{ font-size:9px; color:var(--gc-text); opacity:.85; }
.gc-day-cell[data-gc-dow="6"], .gc-dow-cell[data-gc-dow="6"]{ color: var(--fgColor-accent, #0969da); font-weight:600; opacity:1; }
.gc-day-cell[data-gc-dow="0"], .gc-dow-cell[data-gc-dow="0"]{ color: var(--fgColor-danger, #cf222e); font-weight:600; opacity:1; }

/* 今日 */
.gc-badge{
  display:flex; align-items:center; justify-content:center;
  width:16px; height:16px; border-radius:50%;
  background: var(--gc-today); color:#fff; font-weight:700; font-size:10px;
}
.gc-dow-cell.gc-today{ color: var(--gc-today) !important; font-weight:700; opacity:1; }

/* マイルストーンの全高の線 */
${CFG.milestoneLine === 'dashed' ? `
[class*="milestoneLine__"]{ border-left-style:dashed !important; border-left-color:var(--gc-ms-line) !important; }` : ''}
${CFG.milestoneLine === 'hide' ? `
[class*="milestoneLine__"]{ display:none !important; }` : ''}
${CFG.dimDividers ? `
[class*="dividerLine__"]{ border-left-color:var(--gc-line) !important; }` : ''}
${CFG.hideDupDividers ? `
/* 自前の月の線と同じ位置に出る GitHub の区切り線を消す（重なって太く見えるため）。
   属性セレクタの方が詳細度が高いので dimDividers の !important にも勝つ。 */
[class*="dividerLine__"][data-gc-dup="1"]{ border-left-color:transparent !important; }` : ''}

/* マーカー: 箱（26px）は触らず、印とラベルだけ描き替える */
[class*="markerNubBase__"]{ height:16px !important; overflow:visible !important; }
/* GitHub の ◆ はボタン（invisible）で、乗せる・押すと 26×16px の箱に灰色の地が付く。
   ◆ の後ろだけ地の色が変わって見えるので、どの状態でも透明にする。 */
[class*="markerNubBase__"], [class*="markerNubBase__"]:hover, [class*="markerNubBase__"]:active, [class*="markerNubBase__"]:focus{
  background: transparent !important; box-shadow: none !important; outline: none !important;
}
[class*="markerNubBase__"] svg{ display:none !important; }
[class*="markerNubBase__"]::before, .gc-ms-dot{
  content:''; position:absolute; left:4px; top:50%;
  width:8px; height:8px; margin:-4px 0 0 -4px; border-radius:1.5px;
  background: var(--gc-ms); transform: rotate(45deg);
  /* 段の地と同じ色で縁取り、月の線や罫線から切り離して見せる */
  box-shadow: 0 0 0 2px var(--gc-head);
}
.gc-ms-dot{ left:0; cursor:pointer; }
[data-gc-dot-only]:not([data-gc-ms-hide]) > .gc-ms-dot{ visibility:visible !important; }
[class*="markerNubBase__"][data-gc-ms-cluster]{ translate:0 var(--gc-ms-offset, 0px); }
[class*="milestoneHeader__"][data-gc-ms-cluster]{
  top:var(--gc-ms-offset, 0px) !important;
  height:${CFG.heights.markers - 1}px !important;
  white-space:nowrap; width:max-content; overflow:visible !important;
}
${CFG.groupMilestones ? `
/* 初回計測から省略後の幅を使い、再描画で段数が変わらないようにする。 */
[class*="milestoneHeader__"] a{
  overflow:hidden; text-overflow:ellipsis; max-width:220px; white-space:nowrap;
}` : ''}

/* マイルストーン以外の印（反復・四半期・日付の列）は灰色の ◆。マイルストーン（緑）と見分けられるように */
[class*="markerNubBase__"][data-gc-kind="other"]::before{ background: var(--fgColor-muted, #59636e); }
/* 反復・四半期の名前（ボタン）も、マイルストーンの名前と同じく段の中で上下中央・◆ の右に置く。
   GitHub の位置のままだと、名前の頭が ◆ に隠れる。名前の框は ◆ の箱より 9px 左から始まる（マイルストーンの名前の框は ◆ の位置から）ので、
   ◆（中心が箱の左 +4px、対角 11px と縁 2px）の右端まで 22px 空ける */
[class*="defaultIterationHeader__"]:not([class*="milestoneHeader__"]){
  padding:0 0 0 22px !important; top:0 !important; height:${CFG.heights.markers - 1}px !important; box-sizing:border-box !important;
  display:flex !important; align-items:center !important;
}
[class*="defaultIterationHeader__"]:not([class*="milestoneHeader__"]) button{
  height:auto !important; padding:0 2px !important; font-size:10px !important; font-weight:600 !important;
  color: var(--fgColor-muted, #59636e) !important;
}
/* 今日の印（丸）は出さない。今日は日付の丸・曜日・縦の帯で十分分かる。 */
[class*="markerNubBase__"][data-gc-kind="today"]{ display:none !important; }
/* マイルストーン名は GitHub が markersRow に既に出しているので、自前では足さない（二重になる）。
   ◆ と重ならない位置へ寄せて読みやすくするだけ。 */
${CFG.styleMilestoneLabel ? `
[class*="milestoneHeader__"]{
  /* ◆（8px 四方を 45° 回して対角 11px）のすぐ右に名前を置く。間を空けすぎると
     ◆ と名前が紐づいていると分からなくなる。 */
  padding:0 0 0 9px !important;   /* GitHub は padding-top:6px で文字を下へ押している */
  /* 名前を段の中で上下中央に。元のままだと文字が框の下寄りで、◆ と 2.5px ずれていた。
     ◆ は apply() の最後でこの框の中央に合わせる。 */
  top:0 !important; height:100% !important; box-sizing:border-box !important;
  display:flex !important; align-items:center !important; line-height:1 !important;
  font-size:10px !important; font-weight:600 !important;
  /* 名前は ◆ と同じ色。同じ色だと ◆ と名前が一つのものとして読める。 */
  color: var(--gc-ms) !important;
}
[class*="milestoneHeader__"] a, [class*="milestoneHeader__"] a:hover{ color: var(--gc-ms) !important; }` : ''}
/* まとめたマイルストーンは先頭の名前と ◆ に「+N」を添える。 */
[data-gc-ms-hide]{ visibility:hidden !important; }
.gc-ms-more{
  margin-left:4px; padding:0 5px; border-radius:2em;
  font-size:9px; line-height:13px; font-weight:600;
  color: var(--gc-ms); border:1px solid var(--gc-ms); background: var(--gc-head);
  cursor:pointer; flex:none;
}
${CFG.hoverCard ? `
/* ◆ と名前の GitHub の吹き出し（カードと二重になる。apply() が印を付ける） */
[data-gc-tip-off]{ display:none !important; }` : ''}
${CFG.unifyMilestone ? `
/* ◆ と名前を 1 つの部品として見せる。
   - キーボードの枠: GitHub の枠（リンクの outline）は名前の文字だけを囲むので消し、
     名前の框の ::after で ◆ ごと囲む。◆ の中心は框の左端（対角 11px＋縁 2px）なので、左へ 9px 広げる。
     ::before は GitHub の区切りの飾りで、消してある（上の milestoneHeader__::before）
   - マウス: どちらに乗せても名前に下線が付き、同じカードが出る（data-gc-ms-hot はホバーの処理が付ける）。
     ◆ は大きくしない（縁取りごと大きくなり、名前の頭の文字に掛かる） */
[class*="milestoneHeader__"] a:focus, [class*="milestoneHeader__"] a:focus-visible{ outline:none !important; box-shadow:none !important; }
[class*="milestoneHeader__"]:has(a:focus-visible)::after{
  content:''; position:absolute; top:2px; bottom:2px; left:-9px; right:-3px;
  border-radius:6px; pointer-events:none;
  box-shadow: 0 0 0 2px var(--focus-outlineColor, var(--fgColor-accent, #0969da));
}
/* 期限の◆だけが見える場合も名前のリンクに Tab で移動できるようにし、枠を◆の幅に絞る。
   名前の計測幅は維持し、見えない文字の部分はクリック対象から外す。 */
[data-gc-dot-only][data-gc-ms-cluster]:not([data-gc-ms-hide]) a{
  visibility:visible; clip-path:inset(50%); pointer-events:none;
}
[data-gc-dot-only]:not([data-gc-ms-hide]):has(a:focus-visible)::after{
  visibility:visible; left:-7px; width:14px; right:auto; top:3px; bottom:3px;
}
[class*="markerNubBase__"][data-gc-kind="ms"]{ cursor:pointer; }
[class*="milestoneHeader__"][data-gc-ms-hot] a{ text-decoration: underline !important; }` : ''}
[class*="markersRow__"]{
  height:calc(var(--gc-ms-rows, 1) * ${CFG.heights.markers}px) !important;
  border-top:1px solid ${dayRow || dowRow ? 'transparent' : 'var(--gc-tierline)'} !important;
  /* 背景（月の線を含む）は上の .gc-month-row と共通の規則で指定している */
}

/* ---- 左の表と行を詰める ----
   行は position:static の通常フロー（仮想配置ではない）ので、高さを縮めれば素直に詰まる。
   40px の行の内訳は「内側 titleCell の padding 12px × 2 + 本文 16px」だったので、padding を外すのが効く。
   グループ見出しの高さはインライン style なので !important が要る。
   マイルストーンの縦線は height:100% なので、縮めた分だけ自動で追従する。 */
${CFG.compact ? `
[class*="roadmap-row"], [class*="roadmap-table-cell"]{ height:${D.row}px !important; }
/* 40px のままの内側のセルが前の行に張り出し、別の課題を選択してしまう。 */
[class*="roadmap-table-cell"] > :is([class*="titleCell__"], [class*="BaseCell__"]){
  box-sizing:border-box !important; height:100% !important; padding-block:0 !important;
}
/* 左の一覧とタイムラインは GitHub だと両方とも白で境目が無い。
   1日ごとの縦線を引くと「列に背景が無く日付が透けている」ように見えるので、
   左の列に下地と区切り線を入れて分ける。タイムライン側のセル（RoadmapCell__）は
   透明のままにしておく（透明でないと罫線が隠れる）。 */
[class*="roadmap-table-cell"]{ background: var(--gc-head) !important; }
/* 行の区切り線。GitHub の既定は rgba(209,217,224,.7) で、左列の背景 #f6f8fa に重ねると
   色差が 11 しかなく事実上見えない（行が繋がった塊に見える）。不透明にして出す。 */
[class*="roadmap-row"] [class*="roadmap-table-cell"]{
  border-bottom:1px solid var(--gc-tierline) !important;
}
/* マウスを乗せた行の色。
   --bgColor-neutral-muted は 12% の半透明なので、そのまま塗ると左の一覧が透け、
   横にスクロールして下に入ったバー（とフォーカスの縁取り）が一覧の上に見えていた。
   GitHub 自身と同じく「不透明の地（--gc-head）の上に半透明を重ねる」形で塗る。
   行の選択色は GitHub が ::before で重ねているので、地が不透明ならそのままで良い。 */
[class*="roadmap-row"]:hover [class*="roadmap-table-cell"]{
  background: linear-gradient(var(--gc-rowhover), var(--gc-rowhover)), var(--gc-head) !important;
}
/* リサイズ後にセルの地色が右へ1pxはみ出し、隣の月初線が1行だけ途切れるのを防ぐ。 */
.roadmap-row > .roadmap-table-cell, .roadmap-row:hover > .roadmap-table-cell{ background-clip:padding-box !important; }
[class*="roadmapGroupHeader__"]{ background: var(--gc-head) !important; }
/* 「Add item」行の左セルだけ GitHub が別の要素（RoadmapCellContent__）で白く塗るので、
   他の行と色を揃える。タイムライン側のセルは RoadmapCell__ のままで透明。 */
/* 画面外への矢印と「＋」は標準の 32px だと隣り合う行に張り出す。 */
[class*="RowGroup__"] [role="row"]:has([class*="roadmapGroupHeader__"]) [class*="RoadmapCell__"] button[class*="defaultButton__"],
[class*="roadmap-row"] [class*="RoadmapCell__"] button[class*="defaultButton__"],
[class*="roadmap-row"] .roadmap-add-date-button{
  height:${Math.max(16, D.row - 4)}px !important;
}
/* Add item の入力欄や取っ手も最終行の内側に収める。 */
[class*="roadmap-row"] > [class*="RoadmapCell__"]:has(> [class*="RoadmapCellContent__"]),
[class*="RoadmapCellContent__"]{ height:100% !important; }
[class*="RoadmapCellContent__"] [class*="omnibar__"]{ max-height:100% !important; align-items:center; }
[class*="RoadmapCellContent__"] [class*="addButtonContainer__"]{ padding-block:0 !important; }
/* 「Add item」行の左セルは中身がセル全体を不透明に塗るので、一覧の右端の線が切れる。
   他の行と同じ 1px の線を付ける（box-sizing:border-box なので幅は変わらない）。 */
[class*="RoadmapCellContent__"]{ background: var(--gc-head) !important; border-right:1px solid var(--gc-tierline) !important; }
[class*="roadmap-row"] [class*="titleCell__"][class*="roadmap-table-cell"],
[class*="roadmapGroupHeader__"]{ border-right:1px solid var(--gc-tierline) !important; }
[class*="titleCell__"]{
  padding:0 8px !important; font-size:${D.font}px !important; line-height:${D.lineHeight}px !important;
  display:flex !important; align-items:center !important;   /* 無いと文字が下に寄る */
}
[class*="titleCell__"] *{ font-size:${D.font}px !important; line-height:${D.lineHeight}px !important; }
[class*="titleCell__"] svg.octicon{ width:${D.icon}px !important; height:${D.icon}px !important; }
[class*="numberCell__"], [class*="baseCell__"]{ display:flex !important; align-items:center !important; }
[class*="numberCell__"]{ font-size:${D.label}px !important; }

[class*="roadmapGroupHeader__"], [class*="groupHeaderContainer__"]{ height:${D.group}px !important; }
[class*="GroupHeaderLabel__"]{ font-size:${D.font}px !important; }

/* バーは2種類ある。Issue のバーは <a>、グループの集計バーは <span>。
   以前 a だけに当てていたため、集計バーが既定の 28px のまま行の高さと同じになり、
   上下に隙間が無くて行の切れ目が分からなかった。
   roadmap-pill はタイムラインの中にしか無い（タイトル列には 0 個と実測）ので、
   タグを問わずクラスで当てる。 */
/* バーは2層でできている。
     pillBackground__ … 実際に見えている箱（枠線と影を持つ）
     pillForeground__ … 文字の層（roadmap-pill が付くのはこちら）
   roadmap-pill だけに高さを当てても文字層が縮むだけで、箱は 28px のまま残る。
   両方に当てる。 */
[class*="roadmap-pill"], [class*="pillBackground__"]{
  height:${D.bar}px !important; line-height:${D.bar}px !important;
  /* Year は 1 日 4px。左右の余白と枠が日数を表す幅を超えないようにする。 */
  font-size:${D.barFont}px !important; padding:0 ${m.dense ? 5 : 0}px !important;
  min-width:0 !important;
  border-radius:3px !important;
}
/* 箱の影も、細いバーだと厚ぼったく見えるので落とす */
[class*="pillBackground__"]{ box-shadow:none !important; }
${CFG.barIcon ? '' : `
/* バーの中の丸いアイコン（Issue の状態）。細いバーでは場所を食うだけなので隠す。
   左の一覧にも同じアイコンがあるので情報は失われない。
   タイムラインのセルの中のものだけを対象にする。 */
[class*="RoadmapCell__"] svg[class*="issueIcon__"]{ display:none !important; }`}
${CFG.barText ? '' : `
/* バーの中の文字を消して、塗りつぶしの帯だけにする（ガントチャートらしい見た目）。
   文字は Box_6 の中の別要素で、バー本体の子ではないので、タイムラインのセルの中の
   リンクを対象にする。タイトルは左の一覧に出ており、期間はホバーで出る。 */
[class*="RoadmapCell__"] [class*="Box_6__"]{ display:none !important; }`}
/* ホバーの吹き出しは行の中で一番手前に出す（バーや隣のセルに隠れないよう） */
[class*="roadmapPillTooltip__"]{ z-index: 9 !important; }
/* clampTooltips が位置を測るため、transform のアニメーションを切る（GitHub は transition: all） */
[class*="roadmapPillTooltipBubble__"]{ transition: none !important; }

${CFG.barStyle === 'solid' || CFG.barStyle === 'filled' ? `
/* GitHub の既定は白地＋細い枠。白背景の上では輪郭が弱く、帯として読めない。
   Issue のバーは青、グループの集計バーは灰で塗り分ける。
   集計バー(span)は背景層を持たず、それ自身が見えている箱なので直接塗る。 */
[class*="pillBackground__"]{
  background: ${CFG.barStyle === 'solid' ? 'var(--bgColor-accent-emphasis, #0969da)' : 'var(--bgColor-accent-muted, #ddf4ff)'} !important;
  border-color: ${CFG.barStyle === 'solid' ? 'var(--bgColor-accent-emphasis, #0969da)' : 'var(--borderColor-accent-muted, #54aeff66)'} !important;
}
span[class*="roadmap-pill"]{
  background: ${CFG.barStyle === 'solid' ? 'var(--fgColor-muted, #59636e)' : 'var(--bgColor-neutral-muted, #818b981f)'} !important;
  border-color: ${CFG.barStyle === 'solid' ? 'var(--fgColor-muted, #59636e)' : 'var(--borderColor-default, #d1d9e0)'} !important;
}
/* フォーカスはカードのように浮かせて示す（枠を足すのではなく、縁取りと影） */
[class*="RoadmapCell__"]:has([class*="roadmap-pill"].is-focused) [class*="pillBackground__"],
span[class*="roadmap-pill"].is-focused{
  box-shadow: 0 0 0 2px var(--bgColor-default, #fff),
              0 0 0 4px var(--fgColor-accent, #0969da),
              0 2px 8px rgba(31,35,40,.3) !important;
  border-radius:4px !important;
}` : ''}
/* フォーカスの表示。GitHub はフォーカスしたバーに is-focused を付けて青い枠を出すが、
   細いバーだと枠が主役になってうるさい。その枠（outline）は消す。
   代わりに、上の barStyle の規則でカードのように浮かせて示す。
   ← ここで box-shadow:none をかけてしまうと、後出しなのでカードの影を打ち消す
     （実測: border-radius だけが効いて影が出ない）。消すのは barStyle:'plain' のときだけ。 */
[class*="roadmap-pill"]:focus, [class*="roadmap-pill"]:focus-visible,
[class*="roadmap-pill"].is-focused{
  outline:none !important;
}
${CFG.barStyle === 'plain' ? `
[class*="roadmap-pill"].is-focused,
[class*="RoadmapCell__"]:has([class*="roadmap-pill"].is-focused) [class*="pillBackground__"]{
  box-shadow:none !important;
}` : ''}
/* 文字層(pillForeground__)と箱(pillBackground__)は親子ではなく、
   同じ RoadmapCell__ の下にある別々の箱に入っている。
   そのため :has() でセルごと拾って、中の箱の色を変える。 */
[class*="RoadmapCell__"]:has([class*="roadmap-pill"].is-focused) [class*="pillBackground__"]{
  outline:none !important;
  border-color: var(--fgColor-accent, #0969da) !important;
}
/* GitHub はフォーカスされた行に position を付けて z-index:1 の重なり文脈にする。
   そのままだと行ごとマスク(4)の下に沈み、左の一覧からその行だけ消える。
   行を 5 に上げて沈まないようにする（行の中ではタイトルのセル 5 > バー 1 なので、
   バーが左の列にはみ出すことはない）。 */
[class*="roadmap-row"]{ z-index:5 !important; }
/* Issue のラベルだけ縮める。タイムラインのバー（同じ prc-Label-Label を持つ）には当てない */
[class*="titleCell__"] [class*="prc-Label-Label"]{
  font-size:${D.label}px !important; height:15px !important; line-height:14px !important; padding:0 5px !important;
}` : ''}
`;

    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(el);
    }
    if (el.textContent !== css) el.textContent = css;

    if (CFG.groupMilestones) groupMilestones(markersRow, header, m);

    // 列幅のドラッグ取っ手（↔ の col-resize。GitHub 製）は場所を取らせず浮かせる。
    // ヘッダの途中に置くと日付の列の中に ↔ が浮いて見えるので、
    // 一番下の段＝一覧のすぐ上（リサイズ対象の列の真上）に置く。
    if (dragRow) {
      const anchor = markersRow || dowRow || dayRow || ghDayRow || ghMonthRow;
      dragRow.style.position = 'absolute';
      dragRow.style.left = '0';
      dragRow.style.width = '100%';
      if (anchor) {
        dragRow.style.top = anchor.offsetTop + 'px';
        dragRow.style.height = anchor.offsetHeight + 'px';
      }
    }

    m.labels = [header.querySelectorAll('.gc-sticky'), header.querySelectorAll('.gc-month-label')];
    m.markers = header.querySelectorAll('[class*="milestoneHeader__"]');
    m.nubs = header.querySelectorAll('[data-gc-kind="ms"]');
    m.rightBorder = parseFloat(getComputedStyle(m.scroll).borderRightWidth) || 0;
    setupRange(m, toolbar, mxk);
    if (CFG.groupMilestones) setupMilestoneToggle(m, markersRow);
    collectBarLabels(m);
    fitTimeline();

    // ◆ はマイルストーン段と本体の境界線をまたぐ高さにあり、線に重なって見にくい。
    // 入れ物ごと持ち上げて、マイルストーン段の中央（名前と同じ高さ）に置く。
    //  - 覆い（caulk）もこの入れ物の子なので一緒に動く
    //  - offsetTop は translate の影響を受けないので、何度走ってもずれ続けない
    //  - 測るのは CSS を入れた後（印の高さを 16px にしているので、前だと GitHub の元の高さで測ってしまう）
    //  - 測るのは表示されている印。今日の印は display:none なので測れない
    for (const c of header.querySelectorAll(':scope > [data-gc-nubs]')) {
      caulk(c, m.colW, true);
      const ref = [...c.querySelectorAll('[class*="roadmapNub__"], [class*="markerNubBase__"]')]
        .find(n => n.offsetParent === c && n.offsetHeight > 0);
      if (!markersRow || !ref) {
        c.style.removeProperty('translate');
        continue;
      }
      // 印ごとの段移動は別に加えるので、入れ物の基準は常に1段目の中央。
      const target = markersRow.offsetTop + (markersRow.clientTop + CFG.heights.markers) / 2;
      const natural = c.offsetTop + ref.offsetTop + ref.offsetHeight / 2;
      const v = `0px ${Math.round(target - natural)}px`;
      if (c.style.translate !== v) c.style.translate = v;
    }

    // 保存前のグループ変更も含め、マイルストーン別のときだけまとめの帯を緑にする。
    {
      const byMs = !!memex()?.byMilestone;
      const root = document.documentElement;
      if (byMs !== root.hasAttribute('data-gc-group-ms')) root.toggleAttribute('data-gc-group-ms', byMs);
    }
  };

  /**
   * 左の列の幅の変化を見張る。
   * 列幅はヘッダの↔ をドラッグして変えられ、GitHub はそれを style で当てる。
   * MutationObserver は childList しか見ていないので、これだけだと apply() が走らず、
   * 覆いもマスクも吹き出しの寄せ幅も古い列幅のまま残る。
   * 列を広げたときはその差分だけ、日付もバーも吹き出しも一覧の上に出てしまう。
   */
  let colObserved = null, colRO = null, observedToolbar = null;

  /**
   * 覆いとマスクの「幅」だけをその場で合わせる。
   * apply() は 150ms の間隔を置いてから走るため、列幅をドラッグしている間は
   * （間隔が毎回始めからになるので）すっと古い幅のままで、その分だけ中身が左の一覧に出る。
   * 重い計算はしないで、既にある板の幅だけ書き換える。
   */
  const syncWidths = (colW) => {
    if (!(colW > 0)) return;
    lastColW = colW;
    setColVar(colW);
    for (const c of document.querySelectorAll('.gc-caulk')) {
      const f = c.dataset.gcFloat;
      if (f) {
        const [top, bot] = f.split(',').map(Number);
        c.style.width = `${colW}px`;
        c.style.margin = `${top}px -${colW}px ${-bot}px 0`;
      } else {
        c.style.width = `${colW}px`;
        c.style.marginRight = `-${colW}px`;
      }
    }
    const mask = document.querySelector('.gc-leftmask');
    if (mask) mask.style.width = `${colW}px`;
    fitTimeline();
    if (CFG.clampTooltips) clampTooltips(colW);
    if (pinned) refitCard();
  };

  /**
   * 左の固定列のセルを全部見張る。
   * 1 つだけだと、手前の列（番号欄）が幅を変えてタイトル欄が平行移動したとき、
   * そのセル自身の寸法が変わらないので通知が来ない。
   */
  const watchColumn = (cells, toolbar) => {
    if (!cells || !cells.length || typeof ResizeObserver === 'undefined') return;
    if (toolbar === observedToolbar && colObserved && colObserved.length === cells.length && colObserved.every((c, i) => c === cells[i])) return;
    colRO?.disconnect();
    colObserved = cells.slice();
    observedToolbar = toolbar;
    colRO = new ResizeObserver(() => {
      const scroll = document.querySelector('[class*="roadmapScrollContainer__"]');
      if (!scroll) return;
      fitTable(scroll, colObserved[0]?.closest('.roadmap-row') || scroll.querySelector('.roadmap-row'));
      const ox = scroll.getBoundingClientRect().x + scroll.clientLeft;
      let w = 0;
      for (const c of colObserved) w = Math.max(w, Math.round(c.getBoundingClientRect().right - ox));
      syncWidths(w);
      // 操作欄が折り返した直後に開閉しても、古い高さのボタンを押させない。
      if (lastM && toolbar?.isConnected && toolbar.offsetHeight !== lastM.toolbarHeight) apply();
      else schedule();
    });
    for (const c of colObserved) colRO.observe(c);
    if (lastM?.scroll) colRO.observe(lastM.scroll);
    // Web フォントなどでツールバーだけが折り返しても、左上と年の位置を合わせ直す。
    if (toolbar) colRO.observe(toolbar);
  };

  // 同じ日の◆には複数の名前が入る。各リンクの名前を使い、読み上げ用の日付や自前の件数は除く。
  const milestoneName = header => {
    const a = header.querySelector('a') || header;
    const parts = [...a.childNodes].filter(n => !n.matches?.('.gc-ms-more, .gc-ms-dot, [hidden], .sr-only'));
    return parts.map(n => n.textContent).join('').replace(/\s*\(Due on[^)]*\)\s*$/, '').trim();
  };

  // 横位置は期限のまま。使える段を上から探し、最後の段まで埋まった分だけ「+N」にまとめる。
  const MAX_MILESTONE_ROWS = 3;
  let milestonesExpanded = false;
  const msClusters = new Map();   // id -> [{ name, date, url }]
  const layoutMilestones = labels => {
    const lanes = [], clusters = [];
    const limit = milestonesExpanded ? MAX_MILESTONE_ROWS : 1;
    // ◆ の半幅、縁、文字との間隔を含む。後からバッジを足す場合は桁数分も予約する。
    const gap = 11;
    for (const label of labels) {
      let lane = lanes.findIndex(last => label.left >= last.end);
      if (lane < 0 && lanes.length < limit) lane = lanes.length;
      if (lane < 0) {
        const last = lanes[limit - 1];
        last.items.push(label);
        const digits = String(last.items.length - 1).length;
        last.end = last.textEnd + 22 + digits * 6;
        continue;
      }
      const textEnd = label.left + 9 + label.width + gap;
      const cluster = { lane, items:[label], textEnd, end:textEnd };
      lanes[lane] = cluster;
      clusters.push(cluster);
    }
    return { clusters, rows:Math.max(1, lanes.length) };
  };

  const setupMilestoneToggle = (m, markersRow) => {
    const host = m.range?.panel || markersRow?.querySelector(':scope > .gc-caulk');
    if (!host) return;
    // 展開前と同じ場所で再度押して閉じられるように、追加した段の高さを空ける。
    if (m.msRows > 1) host.style.setProperty('--gc-ms-extra', (m.msRows - 1) * CFG.heights.markers + 'px');
    else host.style.removeProperty('--gc-ms-extra');
    let btn = host.querySelector(':scope > .gc-ms-toggle');
    if (!m.msOverlap) {
      btn?.remove();
      return;
    }
    if (!btn) {
      btn = rangeButton('gc-ms-toggle');
      btn.append(el('span', 'gc-ms-toggle-name'), el('span', 'gc-ms-toggle-short'), rangeIcon('down'));
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        hideCard();
        // sticky ヘッダーの伸縮でブラウザが本文のスクロール位置を補正するのを戻す。
        const scroll = lastM.scroll, top = scroll.scrollTop;
        milestonesExpanded = !milestonesExpanded;
        apply();
        if (scroll.scrollTop !== top) scroll.scrollTop = top;
      });
      host.append(btn);
    }
    const label = milestonesExpanded ? tr('マイルストーンを折りたたむ', 'Collapse milestones')
      : tr('マイルストーンを展開', 'Expand milestones');
    if (btn.lang === lang && btn.getAttribute('aria-label') === label) return;
    btn.lang = lang;
    btn.setAttribute('aria-expanded', String(milestonesExpanded));
    btn.setAttribute('aria-label', label);
    btn.title = milestonesExpanded ? label : label + tr('（最大3段）', ' (up to 3 rows)');
    btn.querySelector('.gc-ms-toggle-name').textContent = tr('マイルストーン', 'Milestones');
    btn.querySelector('.gc-ms-toggle-short').textContent = milestonesExpanded ? tr('閉じる', 'Close') : tr('展開', 'Expand');
  };

  const groupMilestones = (markersRow, header, m) => {
    const labels = [...(markersRow?.querySelectorAll('[class*="milestoneHeader__"]') || [])]
      .map(el => ({ el, left:parseFloat(el.style.left) }))
      .filter(o => Number.isFinite(o.left))
      .sort((a, b) => a.left - b.left);
    const nubs = [...header.querySelectorAll('[class*="markerNubBase__"][data-gc-kind="ms"]')]
      .map(el => ({ el, center:parseFloat(el.style.left) + 4 }))
      .filter(o => Number.isFinite(o.center));
    msClusters.clear();
    if (!labels.length) {
      markersRow?.style.removeProperty('--gc-ms-rows');
      for (const n of nubs) clearCluster(n.el);
      return;
    }

    // 同日でもリンクはマイルストーンごとに異なる。印の aria-label には複数件載るので名前はリンクから読む。
    const from = activeRange ? dateX(m, activeRange.from) : -Infinity;
    const until = activeRange ? dateX(m, activeRange.to) + m.px : Infinity;
    const inRange = x => x >= from && x < until;
    for (const lb of labels) {
      const a = lb.el.querySelector('a');
      const name = milestoneName(lb.el);
      const url = milestoneUrl(a?.href);
      const date = new Date(m.base.getTime() + Math.floor((lb.left - m.baseLeft) / m.px) * DAY_MS);
      lb.info = { name, date, url };
      // リンクがない場合にも、既に付けた件数と左余白を二重に数えない。
      const badge = !a && lb.el.querySelector(':scope > .gc-ms-more');
      lb.width = a ? Math.ceil(a.getBoundingClientRect().width)
        : lb.el.offsetWidth - 9 - (badge ? badge.offsetWidth + 4 : 0);
    }
    // 期間外の先頭に期間内の予定をまとめると、見えるはずの名前も一緒に消える。
    const { clusters, rows } = layoutMilestones(labels.filter(lb => inRange(lb.left)));
    m.msRows = rows;
    m.msOverlap = rows > 1 || clusters.some(c => c.items.length > 1);
    markersRow.style.setProperty('--gc-ms-rows', String(rows));
    const bind = (node, id, lane, hidden) => {
      if (node.dataset.gcMsCluster !== id) node.dataset.gcMsCluster = id;
      node.toggleAttribute('data-gc-ms-hide', hidden);
      if (lane) node.style.setProperty('--gc-ms-offset', lane * CFG.heights.markers + 'px');
      else node.style.removeProperty('--gc-ms-offset');
    };
    const unused = new Set(nubs);
    for (const lb of labels) {
      if (inRange(lb.left)) continue;
      clearCluster(lb.el);
      lb.el.setAttribute('data-gc-ms-hide', '');
      lb.el.querySelector(':scope > .gc-ms-more')?.remove();
      lb.el.querySelector(':scope > .gc-ms-dot')?.remove();
    }
    clusters.forEach(({ items, lane }, i) => {
      const id = String(i);
      msClusters.set(id, items.map(lb => lb.info));
      for (const [k, lb] of items.entries()) {
        bind(lb.el, id, lane, k !== 0);
        let badge = lb.el.querySelector(':scope > .gc-ms-more');
        if (k === 0 && items.length > 1) {
          if (!badge) {
            badge = el('span', 'gc-ms-more');
            lb.el.appendChild(badge);
          }
          const count = '+' + (items.length - 1);
          if (badge.textContent !== count) badge.textContent = count;
        } else badge?.remove();

        // GitHub は同日の◆を1個にまとめる場合がある。1つの印を別の段に二重に割り当てない。
        const nub = nubs.find(n => unused.has(n) && Math.abs(n.center - lb.left) <= 3);
        if (nub) {
          unused.delete(nub);
          bind(nub.el, id, lane, k !== 0);
          if (CFG.unifyMilestone) {
            if (!nubTabIndex.has(nub.el)) nubTabIndex.set(nub.el, nub.el.getAttribute('tabindex'));
            if (nub.el.getAttribute('tabindex') !== '-1') nub.el.setAttribute('tabindex', '-1');
          }
        }
        const dot = lb.el.querySelector(':scope > .gc-ms-dot');
        if (!nub && k === 0) {
          if (!dot) lb.el.prepend(el('span', 'gc-ms-dot'));
        } else dot?.remove();
      }
    });
    for (const n of unused) {
      clearCluster(n.el);
      if (!inRange(n.center)) n.el.setAttribute('data-gc-ms-hide', '');
    }
  };

  // ==========================================================================
  // ホバーカード（クリックで開く詳細パネルの簡素版）
  // --------------------------------------------------------------------------
  // バーにマウスを乗せる（またはキーボードでフォーカスする）と、バーの下にカードを出す。
  // 情報の出どころ:
  //   - 期間 … バーの位置と幅から計算する（ドラッグで日付を変えても常に今の値）
  //   - タイトル・番号・リポジトリ … バーのリンクと aria-label（今の値）
  //   - それ以外（状態・マイルストーン・担当者・ステータス・ラベル等）… ページに埋め込まれた
  //     memex-paginated-items-data。読み込んだ時点の値で、このビューに出している列の分だけ入っている
  // ==========================================================================
  const COL_JA = {
    Assignees: '担当者', Status: 'ステータス', Labels: 'ラベル', Milestone: 'マイルストーン',
    Repository: 'リポジトリ', Type: '種別', 'Parent issue': '親 Issue', 'Sub-issues progress': 'サブ Issue',
    'Linked pull requests': '関連 PR', Reviewers: 'レビュアー', Iteration: 'イテレーション',
  };
  // カードに出さない列（別の形で出している / 意味が薄い）
  const COL_SKIP = new Set(['Title', 'Created', 'Updated', 'Closed', 'Repository']);

  /** 課題の列の値（無ければ undefined） */
  const colVal = (it, colId) => {
    const cv = (it.memexProjectColumnValues || []).find(v => String(v.memexProjectColumnId) === String(colId));
    return cv ? cv.value : undefined;
  };

  const isDone = it => it.state === 'closed' || it.state === 'merged';
  const itemHeading = (it, col) => {
    const value = it && col && colVal(it, col.id);
    const title = value?.title;
    return { title: typeof title === 'string' ? title : title?.raw || '', number: value?.number };
  };
  // GitHub は読み上げ用に「, status: Backlog」等を付ける。元の aria-label は変更しない。
  const titleFromLabel = label => label.replace(/,\s*status:[^,]*$/i, '').trim();

  // ---- 課題の値を GitHub から取り直す（fetchFresh）
  // 埋め込みデータ（memex-paginated-items-data）には、ビューで Status を表示していても値が入っていないことがある
  // （実測: 全件で無し。詳細パネルには値が出ていた）。ページ自身が課題を取り直すときに使う paginated_items を、
  // 同じ形で GET する（読むだけ。Accept: application/json だけで返る）。
  // 課題の顔ぶれ・グループは埋め込みデータのまま、値（列の値・状態）だけを課題の URL で突き合わせて差し替える
  // （取り直しの方はビューの絞り込みを掛けていないので、顔ぶれまで差し替えると件数が狂う）
  // 取得先と取得済みのデータを別々に管理する。切り替え先の応答を待つ間はそちらの埋め込みを使う。
  let freshData = null, pendingFresh = null;
  let freshVer = 0, freshAt = 0, freshView = null;
  const FRESH_TTL = 30000;   // カードを出すとき、これより古ければ取り直す
  const viewNumber = () => (location.pathname.match(/\/views\/(\d+)/) || [])[1] || null;
  // 「Group by」の変更は保存するまで埋め込みデータに反映されず、URL だけが変わる。
  const groupOverride = () => new URLSearchParams(location.search).get('groupedBy[columnId]');
  const filterOverride = () => new URLSearchParams(location.search).get('filterQuery');
  const viewKey = () => JSON.stringify([location.pathname, groupOverride(), filterOverride()]);
  const sameOrigin = value => {
    if (!value) return null;
    try {
      const url = new URL(value, location.origin);
      return url.origin === location.origin && !url.username && !url.password ? url : null;
    } catch { return null; }
  };
  // 画面のリンクと埋め込みデータでは相対URL、絶対URL、クエリ付きなどの違いがある。
  const recordUrl = (value, type) => {
    const u = sameOrigin(value);
    if (!u || !type.test(u.pathname)) return '';
    return u.origin + u.pathname.replace(/\/$/, '');
  };
  const issueUrl = value => recordUrl(value, /^\/[^/]+\/[^/]+\/(?:issues|pull)\/\d+\/?$/);
  const milestoneUrl = value => recordUrl(value, /^\/[^/]+\/[^/]+\/milestone\/\d+\/?$/);
  const columnByRef = (cols, id) => id == null ? null :
    cols.find(c => String(c.id) === String(id)) || cols.find(c => c.databaseId != null && String(c.databaseId) === String(id));
  const hasMoreItems = data => !!(data?.pageInfo?.hasNextPage || data?.groups?.pageInfo?.hasNextPage ||
    data?.groupedItems?.some(group => group.pageInfo?.hasNextPage));
  const fetchFresh = async () => {
    const view = viewKey();
    if (pendingFresh?.view === view) return;
    const request = { view };
    const vn = viewNumber();
    try {
      const api = JSON.parse((document.getElementById('memex-paginated-items-get-api-data') || {}).textContent || 'null');
      const cols = JSON.parse((document.getElementById('memex-columns-data') || {}).textContent || '[]');
      const views = JSON.parse((document.getElementById('memex-views') || {}).textContent || '[]');
      const v = views.find(x => String(x.number) === vn);
      // ページのデータがまだ無い（読み込み中）ときは、取りに行ったことにしない（次の機会に取る）
      const endpoint = sameOrigin(api?.url);
      if (!endpoint || !v || v.layout !== 'roadmap_layout') return;
      freshAt = Date.now();    // 失敗しても、すぐには取り直さない
      freshView = view;
      pendingFresh = request;
      // ビューの設定は列のデータベースの番号、取り直しの fieldIds は列の id（Status 等は名前、日付等は番号）
      const idOf = n => columnByRef(cols, n)?.id ?? null;
      const rm = (v.layoutSettings && v.layoutSettings.roadmap) || {};
      const grp = groupOverride() ?? v.groupBy?.[0];
      const fieldIds = [...new Set(['Title', 'Status', 'Milestone', 'Assignees',
        ...(v.visibleFields || []), ...(grp == null ? [] : [grp]), ...(rm.dateFields || []), ...(rm.markerFields || [])].map(idOf))]
        .filter(id => id != null);
      const p = endpoint.searchParams;
      const sort = (v.sortBy || [])[0];
      if (sort && idOf(sort[0]) != null) { p.set('sortedBy[direction]', sort[1] || 'asc'); p.set('sortedBy[columnId]', String(idOf(sort[0]))); }
      if (grp != null && idOf(grp) != null) p.set('groupedBy[columnId]', String(idOf(grp)));
      p.set('fieldIds', JSON.stringify(fieldIds));
      p.set('layout', 'roadmap');
      p.set('sumFields', '[]');
      const r = await fetch(endpoint, { mode: 'same-origin', headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      if (!r.ok) return;
      const j = await r.json();
      if (pendingFresh !== request || view !== viewKey() ||
          !(Array.isArray(j?.nodes) || Array.isArray(j?.groupedItems))) return;
      const map = new Map(), byId = new Map();
      for (const it of [...(j.groupedItems || []).flatMap(g => g.nodes || []), ...(j.nodes || [])]) {
        const url = issueUrl(it.content?.url);
        if (url) map.set(url, it);
        if (it.id != null) byId.set(it.id, it);
      }
      // 未保存の検索条件も反映する。取得した全件で、絞り込み済みの項目を上書きしない。
      const filtered = !!String(v.filter || '').trim() || filterOverride() !== null;
      freshData = { view, byUrl: map, byId, json: j, filtered };
      freshVer++;
      if (lastM?.range) schedule();
    } catch (e) {
      /* 取れなければ埋め込みデータのまま（ステータスは出さない） */
    } finally {
      if (pendingFresh === request) pendingFresh = null;
    }
  };
  /** 古ければ（または別のビューへ移ったら）裏で取り直す */
  const freshen = () => {
    if (!CFG.fetchFresh) return;
    if (freshView !== viewKey() || Date.now() - freshAt > FRESH_TTL) fetchFresh();
  };

  let memexCache = null;
  const memex = () => {
    const itemsEl = document.getElementById('memex-paginated-items-data');
    const colsEl = document.getElementById('memex-columns-data');
    if (!itemsEl || !colsEl) return null;
    const viewsText = document.getElementById('memex-views')?.textContent || '[]';
    const view = viewKey();
    const key = [itemsEl.textContent, colsEl.textContent, viewsText, view, freshVer];
    if (memexCache && key.every((value, i) => memexCache.key[i] === value)) return memexCache;
    try {
      const cols = JSON.parse(colsEl.textContent);
      // 土台: ビューに絞り込みが無ければ、取り直したデータそのもの。埋め込みは古いことがある
      // （項目を足してからページを読み直しても、埋め込みは足す前のままだった）。
      // 絞り込みがあるときは、取り直しの方には絞り込みが掛かっていないので、顔ぶれ・グループは埋め込み、値だけを差し替える
      const fresh = freshData?.view === view ? freshData : null;
      let data = JSON.parse(itemsEl.textContent);
      // 先頭ページだけの応答で、読み込み済みの項目を消さない。
      const haveItems = data?.nodes?.length || data?.groupedItems?.some(g => g.nodes?.length);
      if (fresh && !fresh.filtered && (!hasMoreItems(fresh.json) || !haveItems)) {
        data = fresh.json;
        for (const g of data.groupedItems || []) for (const it of g.nodes || []) it.gcFresh = true;
        for (const it of data.nodes || []) it.gcFresh = true;
      } else if (fresh) {
        for (const it of [...(data.groupedItems || []).flatMap(g => g.nodes || []), ...(data.nodes || [])]) {
          const fr = fresh.byUrl.get(issueUrl(it.content?.url)) || fresh.byId.get(it.id);
          if (!fr) continue;
          if (fr.memexProjectColumnValues) it.memexProjectColumnValues = fr.memexProjectColumnValues;
          if (fr.state) it.state = fr.state;
          it.gcFresh = true;
        }
      }
      // グループ分けしていないビューは groupedItems ではなく nodes で来る。1 つのグループとして扱う
      if (!data.groupedItems && Array.isArray(data.nodes)) data = { ...data, groupedItems: [{ nodes: data.nodes }], groups: null };
      const byUrl = new Map();
      const groupOfItem = new Map(), draftsByTitle = new Map();
      const titleDef = cols.find(c => c.dataType === 'title');
      (data.groupedItems || []).forEach((g, gi) => {
        const grp = data.groups && data.groups.nodes ? data.groups.nodes[gi] : null;
        for (const it of g.nodes || []) {
          if (it.id != null) groupOfItem.set(it.id, grp);
          const url = issueUrl(it.content?.url);
          if (url) { byUrl.set(url, it); continue; }
          // URL の無い同名ドラフトは、ほかの行の情報を推測して表示しない。
          const t = itemHeading(it, titleDef).title.trim();
          if (t) draftsByTitle.set(t, draftsByTitle.has(t) ? null : it);
        }
      });
      const colById = new Map(cols.map(c => [String(c.id), c]));
      // 別リポジトリの同名マイルストーンがある場合、名前だけでは特定できない。
      const groupsByName = new Map(), groupsByUrl = new Map();
      for (const group of data.groups?.nodes || []) {
        const name = group.groupValue;
        groupsByName.set(name, groupsByName.has(name) ? null : group);
        const url = milestoneUrl(group.groupMetadata?.url);
        if (url) groupsByUrl.set(url, group);
      }
      // マイルストーンごとの課題。どの列でグループ分けしていても引けるよう、課題の Milestone 列から集める
      const msCol = cols.find(c => c.dataType === 'milestone');
      const msByTitle = new Map(), msByUrl = new Map(), byKey = new Map();
      if (msCol) {
        // 担当者やラベルごとに同じ項目が複数のグループに現れても、課題は一度だけ数える。
        const counted = new Set();
        for (const g of data.groupedItems || []) for (const it of g.nodes || []) {
          const v = colVal(it, msCol.id);
          if (!v || !v.title) continue;
          const itemKey = issueUrl(it.content?.url) || (it.id ?? it);
          if (counted.has(itemKey)) continue;
          counted.add(itemKey);
          const url = milestoneUrl(v.url);
          const key = url || JSON.stringify([v.repoNameWithOwner, v.id, v.title]);
          let rec = byKey.get(key);
          if (!rec) {
            rec = { meta: v, items: [] };
            byKey.set(key, rec);
            if (url) msByUrl.set(url, rec);
            msByTitle.set(v.title, msByTitle.has(v.title) ? null : rec);
          }
          rec.items.push(it);
        }
      }
      // ステータスの列。値が 1 件も無いときは使わない（取り直せなかったとき。埋め込みデータだけだと
      // ビューで Status を表示していても全件で値が無く、詳細パネルには値が出ていた。
      // 無いのか読み込まれていないのか分からないので、「未設定」と言い切らずに出さない）
      let statusCol = cols.find(c => c.dataType === 'singleSelect' && c.id === 'Status') ||
        cols.find(c => c.dataType === 'singleSelect' && c.name === 'Status') || null;
      if (statusCol && !(data.groupedItems || []).some(g => (g.nodes || []).some(it => colVal(it, statusCol.id) != null))) statusCol = null;
      // このビューの期間の列（開始・終了）。帯が無いとき（グループを畳んだ等）に期間を出すのに使う
      let dateFields = null, groupColName = '', byMilestone = false;
      try {
        const vn = viewNumber();
        const views = JSON.parse(viewsText);
        const v = views.find(x => String(x.number) === vn);
        const df = v && v.layoutSettings && v.layoutSettings.roadmap && v.layoutSettings.roadmap.dateFields;
        if (Array.isArray(df) && df.length) dateFields = df.map(id => columnByRef(cols, id)?.id ?? id);
        const gb = groupOverride() ?? v?.groupBy?.[0];
        const gc = columnByRef(cols, gb);
        if (gc) groupColName = gc.name;
        byMilestone = gb == null ? [...groupsByName.values()].some(isMsGroup)
          : gb === 'Milestone' || gc?.dataType === 'milestone';
      } catch (e) { /* 期間は帯から出す */ }
      const titleCol = titleDef || null;
      const partial = hasMoreItems(data) || hasMoreItems(fresh?.json);
      memexCache = { key, partial, byUrl, groupOfItem, draftsByTitle, groupColName, byMilestone, colById, groupsByName, groupsByUrl, msByTitle, msByUrl, statusCol, dateFields, titleCol, freshUsed: !!fresh };
      if (CFG.showRange && dateFields) {
        const p = itemsPeriod(memexCache, (data.groupedItems || []).flatMap(g => g.nodes || []));
        if (p && p.days > 0) memexCache.period = { from:p.s.toISOString().slice(0, 10), to:p.e.toISOString().slice(0, 10) };
      }
    } catch (e) {
      memexCache = null;
    }
    return memexCache;
  };

  const fmtDay = (d, withYear) => {
    const y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, da = d.getUTCDate();
    if (lang === 'en') return EN_DOW[d.getUTCDay()] + ', ' + monthLabel(mo) + ' ' + da + (withYear ? ', ' + y : '');
    return `${withYear ? y + '/' : ''}${mo}/${da}(${JP_DOW[d.getUTCDay()]})`;
  };
  const isoToDate = (iso) => new Date(iso + 'T00:00:00Z');
  const notThisYear = (d) => d.getUTCFullYear() !== new Date().getFullYear();

  /** バーの位置と幅から、開始日・終了日・日数を出す（lastM が要る） */
  const barPeriod = (pill) => {
    if (!lastM) return null;
    const scroll = document.querySelector('[class*="roadmapScrollContainer__"]');
    if (!scroll) return null;
    const r = pill.getBoundingClientRect();
    const cx = r.x - scroll.getBoundingClientRect().x + scroll.scrollLeft;   // 中身の座標
    const startIdx = Math.round((cx - lastM.baseLeft) / lastM.px);
    // 短いバーは枠や余白で広がることがある。GitHub が指定した幅があればそちらを使う。
    const width = pill.style.width.endsWith('px') ? parseFloat(pill.style.width) : r.width;
    const days = Math.max(1, Math.round(width / lastM.px));
    const s = new Date(lastM.base.getTime() + startIdx * DAY_MS);
    const e = new Date(s.getTime() + (days - 1) * DAY_MS);
    return { s, e, days };
  };
  const periodText = (p) => {
    const wy = notThisYear(p.s) || notThisYear(p.e);
    return fmtDay(p.s, wy) + ' – ' + fmtDay(p.e, wy) + tr('・' + p.days + '日', ' · ' + enCount(p.days, 'day'));
  };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // GitHub の選択肢の色の名前 → 色。--display-*-fgColor が無い古いテーマ向けの予備
  const DOT_FALLBACK = { gray: '#59636e', blue: '#0969da', green: '#1a7f37', yellow: '#9a6700', orange: '#bc4c00', red: '#d1242f', pink: '#bf3989', purple: '#8250df' };
  const statusChip = (name, color, n) => {
    const chip = el('span', 'gc-card-status');
    const dot = el('span', 'gc-card-dot');
    const c = String(color || '').toLowerCase();
    if (c) dot.style.background = `var(--display-${c}-fgColor, ${DOT_FALLBACK[c] || '#59636e'})`;
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(n != null ? `${name} ${n}` : name));
    return chip;
  };

  const webLink = value => {
    if (!value) return null;
    try {
      const url = new URL(value, location.href);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null;
    } catch { return null; }
  };
  // カードを開く操作だけで、本文や担当者の任意の画像 URL にアクセスしない。
  const githubImage = (value, alt) => {
    const url = webLink(value);
    if (!url || url.protocol !== 'https:' || url.port) return null;
    const hosted = ['avatars.githubusercontent.com', 'camo.githubusercontent.com', 'user-images.githubusercontent.com'];
    if (!hosted.includes(url.hostname) && !(url.origin === location.origin && url.pathname.startsWith('/user-attachments/assets/'))) return null;
    const img = el('img');
    img.alt = alt;
    img.referrerPolicy = 'no-referrer';
    img.src = url.href;
    return img;
  };

  /** 列の値を表示用の要素にする。出せないものは null */
  const renderValue = (col, v) => {
    if (v == null) return null;
    const t = col.dataType;
    const wrap = el('span', 'gc-card-val');
    if (t === 'assignees' || t === 'reviewers') {
      if (!Array.isArray(v) || !v.length) return el('span', 'gc-card-val gc-card-muted', tr('未割り当て', 'Unassigned'));
      for (const u of v) {
        const chip = el('span', 'gc-card-user');
        const img = githubImage(u.avatarUrl, '');
        if (img) chip.appendChild(img);
        chip.appendChild(document.createTextNode(u.login || u.name || ''));
        wrap.appendChild(chip);
      }
      return wrap;
    }
    if (t === 'singleSelect') {
      const opt = ((col.settings && col.settings.options) || []).find(o => o.id === (v.id || v));
      if (!opt) return null;
      wrap.appendChild(statusChip(opt.name, opt.color));
      return wrap;
    }
    if (t === 'labels') {
      if (!Array.isArray(v) || !v.length) return null;
      for (const l of v) {
        const chip = el('span', 'gc-card-label', l.name || '');
        if (l.color) chip.style.setProperty('--gc-label', '#' + String(l.color).replace('#', ''));
        wrap.appendChild(chip);
      }
      return wrap;
    }
    if (t === 'milestone') {
      if (!v.title) return null;
      const due = v.dueDate ? isoToDate(v.dueDate) : null;
      const day = due && fmtDay(due, notThisYear(due));
      wrap.textContent = v.title + (day ? tr('（期限 ' + day + '）', ' (due ' + day + ')') : '');
      return wrap;
    }
    if (t === 'issueType') { if (!v.name) return null; wrap.textContent = v.name; return wrap; }
    if (t === 'parentIssue') { if (!v.number) return null; wrap.textContent = `#${v.number} ${v.title || ''}`.trim(); return wrap; }
    if (t === 'subIssuesProgress') {
      if (!v.total) return null;
      wrap.textContent = (v.completed || 0) + ' / ' + v.total + tr(' 完了', ' complete');
      return wrap;
    }
    if (t === 'linkedPullRequests') {
      if (!Array.isArray(v) || !v.length) return null;
      wrap.textContent = v.map(pr => '#' + pr.number).join(' ');
      return wrap;
    }
    if (t === 'iteration') { if (!v.title) return null; wrap.textContent = v.title; return wrap; }
    if (t === 'date') return null;   // 期間で出している
    if (t === 'text' || t === 'number') {
      const s = typeof v === 'object' ? (v.raw ?? v.value ?? v.text ?? '') : v;
      if (s === '' || s == null) return null;
      wrap.textContent = String(s);
      return wrap;
    }
    return null;
  };

  let card = null;
  const ensureCard = () => {
    if (card && card.isConnected) return card;
    card = el('div', 'gc-card');
    card.lang = lang;
    card.setAttribute('role', 'tooltip');
    card.hidden = true;
    document.body.appendChild(card);
    return card;
  };

  const cardRow = (label, valueNode) => {
    const r = el('div', 'gc-card-row');
    r.appendChild(el('span', 'gc-card-key', label));
    r.appendChild(valueNode);
    return r;
  };

  /** 課題の期間を埋め込みデータから出す（ビューの期間の列の最小〜最大）。バーが無いとき用 */
  /** 日付の列の値（YYYY-MM-DD）。期間に反復（Iteration）の列を使うビューもあり、その値は日付ではないので null */
  const dateValOf = (it, colId) => {
    const v = colVal(it, colId);
    const s = v && typeof v === 'object' ? v.value : v;
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
  };
  const itemsPeriod = (mx, items) => {
    if (!mx || !mx.dateFields) return null;
    let s0 = null, e0 = null;
    for (const it of items) {
      const sv = dateValOf(it, mx.dateFields[0]);
      const ev = dateValOf(it, mx.dateFields[1]) || sv;
      const st = sv || ev;
      if (!st) continue;
      if (!s0 || st < s0) s0 = st;
      if (!e0 || ev > e0) e0 = ev;
    }
    if (!s0 || !e0) return null;
    const sd = isoToDate(s0), ed = isoToDate(e0);
    return { s: sd, e: ed, days: Math.round((ed - sd) / DAY_MS) + 1 };
  };

  /** バー（a.roadmap-pill）の課題の URL。ドラフトは href が空（a.href だと今のページの URL になるので使わない） */
  const issueUrlOf = a => a?.getAttribute('href') ? issueUrl(a.href) : '';
  /** バーの課題（データ）。ドラフトは URL が無いのでタイトルで引く */
  const itemOfPill = (mx, pill, title) => {
    if (!mx) return null;
    const u = pill ? issueUrlOf(pill) : '';
    if (u) return mx.byUrl.get(u) || null;
    const t = (title || (pill && pill.getAttribute('aria-label')) || '').trim();
    return (t && (mx.draftsByTitle.get(t) || mx.draftsByTitle.get(titleFromLabel(t)))) || null;
  };

  /**
   * 課題のカード。pill はバー（日付の無い課題は無い。左の一覧の行から出すとき）。
   * カードの中を押すと、バーを押したのと同じ GitHub の詳細パネルを開く（showCard の click）。
   */
  const buildIssueCard = (url, pill, titleHint) => {
    const mx = memex();
    const item = url ? (mx && mx.byUrl.get(url)) : itemOfPill(mx, pill, titleHint);
    // ドラフト: URL が無い（課題のページも無い）。状態は「ドラフト」、別タブで開く・内容の欄は出さない
    const isDraft = !url && (!item || item.contentType === 'DraftIssue');
    const m = url && url.match(/github\.com\/([^/]+\/[^/]+)\/(issues|pull)\/(\d+)/);
    const c = ensureCard();
    c.textContent = '';
    c.dataset.kind = 'issue';

    const head = el('div', 'gc-card-head');
    if (isDraft) {
      const dot = el('span', 'gc-card-state');
      dot.dataset.state = 'draft';
      head.appendChild(dot);
      head.appendChild(el('span', 'gc-card-statetext', tr('ドラフト', 'Draft')));
    } else if (item && item.state) {
      const dot = el('span', 'gc-card-state');
      dot.dataset.state = item.state;
      head.appendChild(dot);
      const state = { closed:tr('クローズ', 'Closed'), open:tr('オープン', 'Open'), merged:tr('マージ済み', 'Merged') };
      head.appendChild(el('span', 'gc-card-statetext', state[item.state] || item.state));
    }
    if (m) head.appendChild(el('span', 'gc-card-repo', `${m[1]} #${m[3]}`));
    c.appendChild(head);
    const savedTitle = itemHeading(item, mx?.titleCol).title;
    const label = pill ? (pill.getAttribute('aria-label') || pill.textContent.trim()) : (titleHint || '');
    // 実際のタイトル末尾が「, status: …」ならそのまま残す。
    const title = !label || label === savedTitle ? savedTitle : titleFromLabel(label);
    c.appendChild(el('div', 'gc-card-title', title || url || ''));

    const rows = el('div', 'gc-card-rows');
    const p = pill ? barPeriod(pill) : (item ? itemsPeriod(mx, [item]) : null);
    let pText = p ? periodText(p) : null;
    // 開始日か終了日の片方しか無いとき、GitHub はバーを 1 日分で描く（その日だけに見える）。データで見て、片方が無いことを書く
    if (item && mx?.dateFields?.length === 2 && mx.dateFields.every(id => mx.colById.get(String(id))?.dataType === 'date') &&
        String(mx.dateFields[0]) !== String(mx.dateFields[1])) {
      const sv = dateValOf(item, mx.dateFields[0]), ev = dateValOf(item, mx.dateFields[1]);
      const day = (iso) => { const d = isoToDate(iso); return fmtDay(d, notThisYear(d)); };
      if (sv && !ev) pText = day(sv) + tr(' から（終了日 未設定）', ' (no end date)');
      else if (!sv && ev) pText = day(ev) + tr(' まで（開始日 未設定）', ' (no start date)');
    }
    rows.appendChild(cardRow(dateRangeLabel(), pText ? el('span', 'gc-card-val', pText) : el('span', 'gc-card-val gc-card-muted', unset())));
    if (item && mx) {
      for (const cv of item.memexProjectColumnValues || []) {
        const col = mx.colById.get(String(cv.memexProjectColumnId));
        if (!col || COL_SKIP.has(col.name)) continue;
        const node = renderValue(col, cv.value);
        if (node) rows.appendChild(cardRow(lang === 'ja' && Object.hasOwn(COL_JA, col.name) ? COL_JA[col.name] : col.name, node));
      }
    }
    c.appendChild(rows);
    if (url) c.appendChild(contentAccordion(url, loadIssueBody));
    return { url: url || null, hint: pill ? tr('クリックで右側に詳細を表示', 'Click to open details') : null, interactive: true, panel: pill || null };
  };

  /**
   * グループ分けの変更後は見出しが最新。日付なしの課題にも対応し、折りたたんでも件数を保つ。
   * 名前を取得できない以前のレイアウトでは、課題の所属や見出し全体から推定する。
   */
  const groupOfRowGroup = (rg) => {
    if (!rg) return null;
    const mx = memex();
    const head = rg.querySelector('[class*="GroupHeader__"]');
    const name = head?.querySelector('[class*="GroupHeaderLabel__"]')?.textContent.trim();
    if (name) {
      const counter = head.querySelector('[data-component="CounterLabel"], [class*="AggregateLabels__"]');
      const count = counter?.textContent.trim().replace(/,/g, '') || '';
      let saved = mx?.groupsByName.get(name);
      let meta = null;
      if (mx?.byMilestone) {
        // リンクのない同名グループは、展開中の先頭の項目から特定する。
        let url = milestoneUrl(head.querySelector('a[href*="/milestone/"]')?.href);
        if (!url && !mx.msByTitle.get(name)) {
          const first = itemOfPill(mx, rg.querySelector('a[class*="roadmap-pill"]'));
          const col = first?.memexProjectColumnValues?.find(c => mx.colById.get(String(c.memexProjectColumnId))?.dataType === 'milestone');
          if (col?.value?.title === name) url = milestoneUrl(col.value.url);
        }
        if (url) saved = mx.groupsByUrl.get(url);
        meta = (url ? mx.msByUrl.get(url) : mx.msByTitle.get(name))?.meta || saved?.groupMetadata;
      }
      return {
        groupValue: name,
        totalCount: /^\d+$/.test(count) ? Number(count) : saved?.totalCount,
        groupMetadata: meta,
      };
    }
    if (!mx) return null;
    const anyIssue = rg.querySelector('a[class*="roadmap-pill"]');
    const it = anyIssue && itemOfPill(mx, anyIssue);
    const g = it && mx.groupOfItem.get(it.id);
    if (g) return g;
    const text = head ? head.textContent : '';
    let best = null;
    for (const [name, gg] of mx.groupsByName) {
      if (name && name !== '_noValue' && text.includes(name) && (!best || name.length > best.groupValue.length)) best = gg;
    }
    return best;
  };
  /** グループの帯 → 埋め込みデータのグループ */
  const groupOfPill = (pill) => groupOfRowGroup(pill.closest('[class*="RowGroup__"]'));
  const isMsGroup = (g) => !!(g && g.groupMetadata && /\/milestone\//.test(g.groupMetadata.url || ''));
  /** マイルストーンでグループ分けしているとき、その名前のグループの帯 */
  const groupPillByName = (name, url) => {
    for (const rg of document.querySelectorAll('[class*="RowGroup__"]')) {
      const pill = rg.querySelector('span[class*="roadmap-pill"]');
      if (!pill) continue;
      const g = groupOfPill(pill);
      if (isMsGroup(g) && g.groupValue === name && (!url || msUrl(g.groupMetadata) === url)) return pill;
    }
    return null;
  };

  /** 課題のステータスの選択肢（無ければ null） */
  const statusOf = (mx, it) => {
    if (!mx || !mx.statusCol) return null;
    const v = colVal(it, mx.statusCol.id);
    const id = v && (v.id || v);
    return id ? ((mx.statusCol.settings && mx.statusCol.settings.options) || []).find(o => o.id === id) || null : null;
  };

  /** マイルストーン 1 件の集計。pill はグループの帯（あれば期間をそこから取る＝ドラッグ後も今の値） */
  const msInfo = (name, pill, url) => {
    const mx = memex();
    const rec = url ? mx?.msByUrl.get(url) : mx?.msByTitle.get(name);
    if (!rec) return null;
    const items = rec.items;
    const closed = items.filter(isDone).length;
    // ステータスの内訳（選択肢の順。値の無いものは「未設定」）
    const status = [];
    if (mx.statusCol) {
      const counts = new Map();
      let none = 0, unknown = 0;
      for (const it of items) {
        const o = statusOf(mx, it);
        if (o) counts.set(o.id, (counts.get(o.id) || 0) + 1);
        else if (mx.freshUsed && !it.gcFresh) unknown++;   // 取り直せなかった課題（取り切れなかった等）
        else none++;
      }
      for (const o of (mx.statusCol.settings && mx.statusCol.settings.options) || []) {
        const n = counts.get(o.id);
        if (n) status.push({ name: o.name, color: o.color, n });
      }
      if (none) status.push({ name: unset(), color: '', n: none });
      if (unknown) status.push({ name: tr('不明', 'Unknown'), color: '', n: unknown });
    }
    const gp = pill || groupPillByName(name, url);
    let period = gp ? barPeriod(gp) : null;
    if (!period) period = itemsPeriod(mx, items);
    // 埋め込みデータは最初のページ分だけのことがある。グループの件数の方が多ければ、集計は読み込んだ分
    const g = gp ? groupOfPill(gp) : url ? mx.groupsByUrl.get(url) : mx.groupsByName.get(name);
    const gt = g && g.totalCount && (typeof g.totalCount === 'object' ? g.totalCount.value : g.totalCount);
    return { meta: rec.meta, items, total: items.length, closed, status, period, partial: mx.partial || (typeof gt === 'number' && gt > items.length) };
  };
  /** 期限の表示と、今日からの日数 */
  const dueInfo = (meta) => {
    if (!meta || !meta.dueDate) return null;
    const d = isoToDate(String(meta.dueDate).slice(0, 10));
    const diff = Math.round((d - isoToDate(todayISO())) / DAY_MS);
    let note, tone = '';
    if (meta.state === 'closed') note = tr('クローズ済み', 'Closed');
    else if (diff > 0) {
      note = tr('あと ' + diff + ' 日', enCount(diff, 'day') + ' left');
      if (diff <= 7) tone = 'soon';
    } else if (diff === 0) { note = tr('今日が期限', 'Due today'); tone = 'soon'; }
    else { note = tr(-diff + ' 日超過', enCount(-diff, 'day') + ' overdue'); tone = 'late'; }
    return { text: fmtDay(d, notThisYear(d)), note, tone };
  };
  const dueNote = (di) => {
    const n = el('span', 'gc-card-due', di.note);
    if (di.tone) n.dataset.tone = di.tone;
    return n;
  };
  const progressNode = (info) => {
    const v = el('span', 'gc-card-val gc-card-progress');
    const bar = el('span', 'gc-card-bar');
    const fill = el('i');
    fill.style.width = (info.total ? Math.round(info.closed / info.total * 100) : 0) + '%';
    bar.appendChild(fill);
    v.appendChild(bar);
    const amount = info.closed + ' / ' + info.total + tr(' 完了', ' complete');
    v.appendChild(el('span', null, amount + (info.partial ? tr('（読み込んだ分）', ' (loaded items)') : '')));
    return v;
  };
  const msUrl = meta => milestoneUrl(meta?.url) || null;

  /**
   * 開閉できる欄（アコーディオン。最初は閉じる）。中身は最初に開いたときに作る（fill は Promise を返してもよい）。
   * 開いて背が伸びた分は、画面に収まるよう置き直す
   */
  const accordion = (label, fill) => {
    const wrap = el('div', 'gc-card-acc');
    const btn = el('button', 'gc-card-acc-btn');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.appendChild(el('span', 'gc-card-acc-chev'));
    btn.appendChild(el('span', null, label));
    const body = el('div', 'gc-card-acc-body');
    body.hidden = true;
    let filled = false;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      body.hidden = !open;
      if (open && !filled) {
        filled = true;
        const r = fill(body);
        if (r && typeof r.then === 'function') r.then(refitCard, refitCard);
      }
      refitCard();
    });
    wrap.appendChild(btn);
    wrap.appendChild(body);
    return wrap;
  };

  // ---- 内容（Issue の本文・マイルストーンの説明）を GitHub のページから取る
  // 本文は埋め込みデータにも paginated_items にも無い。詳細パネルは queryId 付きの内部 API で取っているが、
  // queryId は GitHub の更新で変わりうるので使わない。Issue・マイルストーンのページ（HTML）を GET し、
  // ページに埋め込まれたデータ（react-app.embeddedData）から取る（読むだけ。欄を開いたときだけ）。
  //   Issue: payload.issueViewerRoute.data.repository.issue の bodyHTML（GitHub が無害化した HTML）と body（Markdown）
  //   マイルストーン: payload.milestoneRoute.repository.milestone の descriptionHtml と description
  // 場所が変わっても拾えるよう、番号が合い、その項目を持つものを深さ優先で探す
  const contentCache = new Map();   // ページの URL → { at, html, text }
  const CONTENT_TTL = 60000;
  const findObj = (o, pred, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 40) return null;
    if (pred(o)) return o;
    for (const v of Object.values(o)) {
      const f = findObj(v, pred, depth + 1);
      if (f) return f;
    }
    return null;
  };
  const loadContent = async (url, pick) => {
    const c = contentCache.get(url);
    if (c && Date.now() - c.at < CONTENT_TTL) return c;
    const r = await fetch(url, { mode: 'same-origin', headers: { Accept: 'text/html' }, credentials: 'same-origin' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text();
    const m = t.match(/<script type="application\/json"[^>]*data-target="react-app\.embeddedData"[^>]*>([\s\S]*?)<\/script>/);
    const got = m ? pick(JSON.parse(m[1])) : null;
    if (!got) throw new Error(tr('ページの中に見つからない', 'Content not found on the page'));
    const res = { at: Date.now(), html: got.html || '', text: got.text || '' };
    contentCache.set(url, res);
    return res;
  };
  const loadIssueBody = (url) => {
    const num = Number((url.match(/\/(?:issues|pull)\/(\d+)/) || [])[1]);
    return loadContent(url, (d) => {
      const o = findObj(d, x => x.number === num && (typeof x.bodyHTML === 'string' || typeof x.body === 'string'));
      return o && { html: o.bodyHTML, text: o.body };
    });
  };
  const loadMilestoneDesc = (url) => {
    const num = Number((url.match(/\/milestone\/(\d+)/) || [])[1]);
    return loadContent(url, (d) => {
      const o = findObj(d, x => x.number === num && ('descriptionHtml' in x || 'descriptionHTML' in x || 'description' in x));
      return o && { html: o.descriptionHtml || o.descriptionHTML || '', text: o.description || '' };
    });
  };
  // 画像などを読まない template で解析し、カードに必要な要素と属性だけを新しく作る。
  // Trusted Types などで解析できない環境では Markdown の文字列で表示する。
  const richTags = new Set(('h1 h2 h3 h4 h5 h6 div span p br hr a strong em b i del s sup sub kbd code pre blockquote ' +
    'ul ol li dl dt dd table thead tbody tfoot th tr td details summary').split(' '));
  const copyRich = (from, to) => {
    for (const child of from.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) { to.append(child.data); continue; }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = child.localName;
      if (tag === 'img') {
        const alt = child.getAttribute('alt') || '';
        to.append(githubImage(child.getAttribute('src'), alt) || alt || tr('〔画像〕', '[Image]'));
        continue;
      }
      if (tag === 'input' && child.type === 'checkbox') {
        const check = el('input', 'task-list-item-checkbox');
        check.type = 'checkbox';
        check.checked = child.hasAttribute('checked');
        check.disabled = true;
        to.appendChild(check);
        continue;
      }
      if (!richTags.has(tag)) { to.append(child.textContent); continue; }
      const node = el(tag);
      if (tag === 'a') {
        const url = webLink(child.getAttribute('href'));
        if (url) { node.href = url.href; node.target = '_blank'; node.rel = 'noopener noreferrer'; }
      }
      for (const cls of ['contains-task-list', 'task-list-item']) {
        if (child.classList.contains(cls)) node.classList.add(cls);
      }
      copyRich(child, node);
      to.appendChild(node);
    }
  };
  const renderRich = (html, text) => {
    const box = el('div', 'gc-card-rich');
    try {
      const template = el('template');
      template.innerHTML = html;
      template.content.querySelectorAll('script, style, iframe, object, embed, form, link, meta, base, frame, frameset, svg, math').forEach(n => n.remove());
      copyRich(template.content, box);
    } catch (e) {
      box.textContent = text;
      box.classList.add('gc-card-plain');
    }
    if (!box.textContent.trim() && !box.querySelector('img')) {
      // HTML が省略され、説明や本文のプレーンテキストだけが返る場合もある。
      const hasText = typeof text === 'string' && text.trim().length > 0;
      box.textContent = hasText ? text : tr('（書かれていません）', 'No description provided.');
      box.classList.add(hasText ? 'gc-card-plain' : 'gc-card-muted');
    }
    return box;
  };
  /** 「内容」の欄。開いたときに取りに行き、取れるまで「読み込み中…」 */
  const contentAccordion = (url, load) => accordion(tr('内容', 'Description'), async (body) => {
    body.appendChild(el('div', 'gc-card-loading', tr('読み込み中…', 'Loading…')));
    try {
      const c = await load(url);
      body.textContent = '';
      body.appendChild(renderRich(c.html, c.text));
    } catch (e) {
      body.textContent = '';
      const error = e.message || e;
      const msg = el('div', 'gc-card-loading', tr('取得できませんでした（' + error + '）。', 'Could not load the description (' + error + ').'));
      const a = el('a', 'gc-card-open', openLabel());
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      msg.appendChild(a);
      body.appendChild(msg);
    }
  });

  /**
   * マイルストーンの課題の一覧（アコーディオン。最初は閉じる）。
   * 課題を押すと、バーを押したのと同じ GitHub の詳細パネルを開く（カードの click で扱う）。
   * バーが描かれていない課題（グループを畳んだ等）と修飾キー付きは、リンクのまま新しいタブで開く。
   */
  const issueAccordion = (info) => accordion(tr('課題 ' + info.total + ' 件', enCount(info.total, 'issue')), (body) => {
    const mx = memex();
    const list = el('div', 'gc-card-issues');
    for (const it of info.items) {
      const { title, number } = itemHeading(it, mx?.titleCol);
      const url = issueUrl(it.content?.url);
      const row = el(url ? 'a' : 'div', 'gc-card-issue');
      if (url) { row.href = url; row.target = '_blank'; row.rel = 'noopener noreferrer'; row.dataset.gcIssue = url; }
      const dot = el('span', 'gc-card-state');
      dot.dataset.state = isDone(it) ? 'closed' : 'open';
      row.appendChild(dot);
      const t = el('span', 'gc-card-issue-title', title || url || '');
      t.title = title;
      row.appendChild(t);
      const meta = [];
      const st = statusOf(mx, it);
      if (st) meta.push(st.name);
      if (number) meta.push('#' + number);
      row.appendChild(el('span', 'gc-card-issue-meta', meta.join(' · ')));
      list.appendChild(row);
    }
    body.appendChild(list);
  });

  /** マイルストーン 1 件のカード。◆・名前・グループの帯で同じものを出す */
  const buildOneMilestone = (name, pill, url) => {
    const info = msInfo(name, pill, url);
    if (!info) return null;
    const c = ensureCard();
    c.textContent = '';
    c.dataset.kind = 'milestone';
    const head = el('div', 'gc-card-head');
    head.appendChild(el('span', 'gc-card-dia'));
    head.appendChild(el('span', null, tr('マイルストーン', 'Milestone')));
    if (info.meta.state === 'closed') head.appendChild(el('span', 'gc-card-badge', tr('クローズ', 'Closed')));
    if (info.meta.repoNameWithOwner) head.appendChild(el('span', 'gc-card-repo', info.meta.repoNameWithOwner));
    c.appendChild(head);
    c.appendChild(el('div', 'gc-card-title', info.meta.title || name));
    const rows = el('div', 'gc-card-rows');
    const di = dueInfo(info.meta);
    if (di) {
      const v = el('span', 'gc-card-val');
      v.appendChild(el('span', null, di.text));
      v.appendChild(dueNote(di));
      rows.appendChild(cardRow(tr('期限', 'Due'), v));
    }
    if (info.period) rows.appendChild(cardRow(dateRangeLabel(), el('span', 'gc-card-val', periodText(info.period))));
    rows.appendChild(cardRow(tr('進捗', 'Progress'), progressNode(info)));
    if (info.status.length) {
      const v = el('span', 'gc-card-val');
      for (const st of info.status) v.appendChild(statusChip(st.name, st.color, st.n));
      rows.appendChild(cardRow(tr('ステータス', 'Status'), v));
    }
    c.appendChild(rows);
    const msu = msUrl(info.meta);
    if (msu) c.appendChild(contentAccordion(msu, loadMilestoneDesc));
    if (info.total) c.appendChild(issueAccordion(info));
    return { url: msUrl(info.meta), hint: pinHint(), interactive: true };
  };

  /** グループのカード。pill は帯（無いこともある）、header は一覧の見出しの行（帯から出すときは帯） */
  const buildGroupCard = (pill, header) => {
    const rg = (pill || header).closest('[class*="RowGroup__"]');
    const g = groupOfRowGroup(rg);
    if (isMsGroup(g)) {
      const r = buildOneMilestone(g.groupValue, pill, msUrl(g.groupMetadata));
      if (r) return r;
    }
    const c = ensureCard();
    c.textContent = '';
    c.dataset.kind = 'group';
    c.appendChild(el('div', 'gc-card-head', tr('グループ', 'Group')));
    const name = g && g.groupValue;
    const gname = (memex() || {}).groupColName;
    const missing = gname ? tr(gname + ' なし', 'No ' + gname) : tr('（未設定）', 'Not set');
    c.appendChild(el('div', 'gc-card-title', !name ? tr('グループ', 'Group') : name === '_noValue' ? missing : name));
    const rows = el('div', 'gc-card-rows');
    const p = pill ? barPeriod(pill) : null;
    if (p) rows.appendChild(cardRow(dateRangeLabel(), el('span', 'gc-card-val', periodText(p))));
    const total = g?.totalCount?.value ?? g?.totalCount;
    const n = typeof total === 'number' ? total : (rg?.querySelectorAll('[role="rowheader"]').length ||
      rg?.querySelectorAll('a[class*="roadmap-pill"]').length || 0);
    rows.appendChild(cardRow(tr('件数', 'Count'), el('span', 'gc-card-val', tr(n + ' 件', enCount(n, 'item')))));
    c.appendChild(rows);
    return { url: null, hint: null, interactive: false };
  };

  /** カードはタイムライン内を優先し、読みやすい幅を確保できないときだけ一覧に重ねる。 */
  const placeCard = (pill, mouseX, dx = -16) => {
    const c = ensureCard();
    const edge = scrollOriginX() + lastColW + 8;
    const right = document.documentElement.clientWidth - 12;
    const limit = Math.min(340, Math.max(240, right - edge), Math.max(0, right - 8));
    const r = pill.getBoundingClientRect();
    const below = Math.round(r.bottom) + 6;
    const above = Math.round(r.top) - 6;
    // 上下のどちらにも収まらない場合は、広い側でカードの中をスクロールする。
    // 展開時に画面の端まで跳ねたり、開いたマーカー自体を覆ったりするのを防ぐ。
    const space = Math.max(120, innerHeight - below - 8, above - 8);
    c.style.setProperty('--gc-card-limit', limit + 'px');
    c.style.setProperty('--gc-card-space', space + 'px');
    c.hidden = false;
    c.style.left = '-9999px';
    c.style.top = '0px';
    const cr = c.getBoundingClientRect();
    const maxLeft = right - cr.width;
    const minLeft = Math.min(edge, maxLeft);
    let wantLeft = mouseX != null ? mouseX + dx : r.x - 16;
    // 右端でカードがマウスの真下を塞ぐと次の行に移れない。左に余裕があれば反転する。
    if (mouseX != null && wantLeft > maxLeft && mouseX - dx - cr.width >= minLeft) {
      wantLeft = mouseX - dx - cr.width;
    }
    let left = Math.max(minLeft, Math.min(wantLeft, maxLeft));
    let top = below + cr.height <= innerHeight - 8 ? below : Math.max(8, above - cr.height);
    // 上下に続けて予定を確認できるよう、隣の短いバーをまるごと覆うときだけ位置を調整する。
    if (mouseX != null && pill.matches('a.roadmap-pill') && !c.hasAttribute('data-pinned')) {
      const row = pill.closest('[role="row"]');
      const next = top === below ? row?.nextElementSibling : row?.previousElementSibling;
      const bar = next?.querySelector('a.roadmap-pill')?.getBoundingClientRect();
      if (bar?.width > 0 && bar.width <= 48 && bar.left >= left && bar.right <= left + cr.width &&
          bar.top < top + cr.height && bar.bottom > top) {
        if (bar.right + 8 <= maxLeft && mouseX < bar.right + 8) left = bar.right + 8;
        else if (bar.left - 8 - cr.width >= minLeft && mouseX > bar.left - 8) left = bar.left - 8 - cr.width;
        else if (top === below && bar.bottom + 6 + cr.height <= innerHeight - 8) top = bar.bottom + 6;
        else if (top !== below && bar.top - 6 - cr.height >= 8) top = bar.top - 6 - cr.height;
      }
    }
    c.style.left = `${Math.round(left)}px`;
    c.style.top = `${Math.round(top)}px`;
  };

  /** ◆・名前のカード。1 件ならマイルストーンのカード、まとめた 2 件以上なら一覧 */
  const buildMilestoneCard = (id) => {
    const items = msClusters.get(id);
    if (!items || !items.length) return null;
    if (items.length === 1) {
      const r = buildOneMilestone(items[0].name, null, items[0].url);
      if (r) return r;
    }
    const c = ensureCard();
    c.textContent = '';
    c.dataset.kind = 'milestones';
    const head = el('div', 'gc-card-head');
    head.appendChild(el('span', 'gc-card-dia'));
    const label = items.length > 1 ? tr('マイルストーン ' + items.length + ' 件', enCount(items.length, 'milestone'))
      : tr('マイルストーン', 'Milestone');
    head.appendChild(el('span', null, label));
    c.appendChild(head);
    const list = el('div', 'gc-card-mslist');
    for (const it of items) {
      const info = msInfo(it.name, null, it.url);
      const url = it.url || (info && msUrl(info.meta));
      const row = el('div', 'gc-card-ms');
      const name = el(url ? 'a' : 'div', 'gc-card-ms-name', it.name);
      if (url) { name.href = url; name.target = '_blank'; name.rel = 'noopener noreferrer'; }
      row.appendChild(name);
      if (info?.meta.repoNameWithOwner && items.some(other => other !== it && other.name === it.name)) {
        row.appendChild(el('div', 'gc-card-ms-sub', info.meta.repoNameWithOwner));
      }
      const sub = el('div', 'gc-card-ms-sub');
      const di = info ? dueInfo(info.meta) : null;
      sub.appendChild(el('span', null, tr('期限 ', 'Due ') + (di ? di.text : fmtDay(it.date, notThisYear(it.date)))));
      if (di) sub.appendChild(dueNote(di));
      row.appendChild(sub);
      if (info) row.appendChild(progressNode(info));
      if (url) row.appendChild(contentAccordion(url, loadMilestoneDesc));
      if (info && info.total) row.appendChild(issueAccordion(info));
      list.appendChild(row);
    }
    c.appendChild(list);
    return { url: null, hint: pinHint(), interactive: true };
  };

  let cardTimer = 0, cardKey = null, pressing = false;
  /** 押して固定したカード { key, anchor, relX, focusBack }。固定中はホバーで入れ替えない */
  let pinned = null;
  let restoringFocus = false;
  /** 今出しているカードの相手・中身・出したときのマウスの x */
  let cardTg = null, cardRes = null, cardX = null;
  // カードはマウスの位置から右へずらして出す。真下に出すと、行を下へなぞったときに
  // カードがマウスを捕まえて次の行のバーに乗れなくなる（カードの中を触れるようにしたので）
  const CARD_DX = 14;
  // マウスがカードへ移る間（相手とカードの間の隙間・一覧からカードまで）に閉じないよう、外れてから少し待って閉じる
  const HIDE_GRACE = 300;
  let hideTimer = 0;
  const cancelHide = () => { clearTimeout(hideTimer); hideTimer = 0; };
  /** 出しているカードだけを閉じる（次の相手へ出す予約は残す） */
  const closeShown = () => {
    cancelHide();
    cardKey = null;
    pinned = null;
    cardTg = null;
    cardRes = null;
    if (card) { card.hidden = true; card.removeAttribute('data-pinned'); }
  };
  /** カードを閉じ、出す予約も取り消す（Esc・押した・スクロール等） */
  const hideCard = () => {
    clearTimeout(cardTimer);
    closeShown();
  };
  /**
   * 中を触れるカードは少し待って閉じる。その間にカードへ入れば閉じない。
   * 待った後に閉じるのは出しているカードだけ。予約まで取り消すと、行を下へなぞったとき
   * 次の行のカードの予約（0.25 秒）がこの閉じる処理（0.3 秒）に消され、1 行おきに出なかった
   */
  const hideSoon = () => {
    if (!card || card.hidden || !card.hasAttribute('data-interactive')) { closeShown(); return; }
    cancelHide();
    hideTimer = setTimeout(() => { hideTimer = 0; if (!pinned) closeShown(); }, HIDE_GRACE);
  };
  const PILL = 'a[class*="roadmap-pill"], span[class*="roadmap-pill"]';
  // グループの帯は、左端に期間ラベル（pillContent__、帯の外の兄弟要素）が重なっている。
  // ラベルの上に乗せたときも帯として扱う。
  const pillOf = (t) => {
    if (!(t instanceof Element)) return null;
    const p = t.closest(PILL);
    if (p) return p;
    const pc = t.closest('[class*="pillContent__"]');
    const cell = pc && pc.closest('[class*="RoadmapCell__"]');
    return cell ? cell.querySelector(PILL) : null;
  };
  /**
   * 左の一覧の行 → カードの相手。課題の行は課題（日付が無くてバーが無くても）、グループの見出しの行はグループ。
   * 相手の key はバー・帯と同じにする（一覧からその行のバーへ動かしても同じカードのまま）
   */
  const listTargetOf = (t) => {
    const cell = t.closest('[class*="titleCell__"], [class*="numberCell__"], [class*="GroupHeader__"]');
    if (!cell || t.closest('button')) return null;   // 行のメニュー・折り畳みのボタンの上では出さない
    const row = cell.closest('[role="row"]');
    if (!row) return null;
    if (cell.matches('[class*="GroupHeader__"]')) {
      const pill = row.querySelector('span[class*="roadmap-pill"]');
      return { key: pill || cell, kind: 'group', pill, anchor: cell, fromList: true };
    }
    const pill = row.querySelector('a[class*="roadmap-pill"]');
    const link = row.querySelector('[class*="titleCell__"] a[href*="/issues/"], [class*="titleCell__"] a[href*="/pull/"]');
    const rh = row.querySelector('[role="rowheader"]');
    const url = issueUrlOf(pill) || issueUrlOf(link);
    // ドラフトは URL が無い。行の見出し（aria-label が「タイトル, status: draft」）があれば相手にする。
    // 「Add item」の行は見出しが無い
    const label = rh ? (rh.getAttribute('aria-label') || '') : '';
    if (!url && !pill && !label) return null;
    const title = titleFromLabel(label);
    return { key: pill || url || rh, kind: 'issue', url, pill, title, anchor: row.querySelector('[class*="titleCell__"]') || cell, fromList: true };
  };
  /** カードを出す相手。マイルストーンのかたまり・バー（課題・グループ）・左の一覧の行 */
  const targetOf = (t) => {
    if (!(t instanceof Element) || !lastM?.scroll.isConnected || !lastM.scroll.contains(t)) return null;
    const ms = t.closest('[data-gc-ms-cluster]');
    if (ms) {
      const id = ms.getAttribute('data-gc-ms-cluster');
      // カードはかたまりの先頭の名前の下に出す
      const head = document.querySelector(`[class*="milestoneHeader__"][data-gc-ms-cluster="${id}"]:not([data-gc-ms-hide])`) || ms;
      return { key: 'ms:' + id, kind: 'ms', id, anchor: head };
    }
    const pill = pillOf(t);
    if (pill) {
      return pill.matches('a[class*="roadmap-pill"]')
        ? { key: pill, kind: 'issue', url: issueUrlOf(pill), pill, title: pill.getAttribute('aria-label') || '', anchor: pill }
        : { key: pill, kind: 'group', pill, anchor: pill };
    }
    return listTargetOf(t);
  };
  /** 押すとカードを固定する相手: ◆・名前と、マイルストーンのグループの帯（課題のバーと一覧の行は GitHub のまま） */
  const pinTarget = (t) => {
    const tg = targetOf(t);
    if (!tg || tg.fromList) return null;
    if (tg.kind === 'ms') return tg;
    return tg.kind === 'group' && tg.pill && isMsGroup(groupOfPill(tg.pill)) ? tg : null;
  };
  /** 末尾: 押したときに何が起きるか（固定中は閉じ方）と、GitHub のページへのリンク */
  const renderFoot = (pin) => {
    const c = ensureCard();
    const old = c.querySelector(':scope > .gc-card-foot');
    if (old) old.remove();
    const res = cardRes || {};
    const link = res.url && (pin || res.interactive);
    if (!pin && !res.hint && !link) return;
    const foot = el('div', 'gc-card-foot');
    const closeHint = res.panel ? tr('Esc で閉じる・押すと右側に詳細', 'Esc to close · Click for details')
      : tr('Esc・外を押して閉じる', 'Esc or click outside to close');
    foot.appendChild(el('span', null, pin ? closeHint : res.hint || ''));
    if (link) {
      const a = el('a', 'gc-card-open', openLabel());
      a.href = res.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.title = tr('GitHub のページを新しいタブで開く', 'Open GitHub in a new tab');
      foot.appendChild(a);
    }
    c.appendChild(foot);
  };
  const showCard = (tg, mouseX, pin) => {
    freshen();   // 古ければ裏で取り直す（このカードは今ある値で出し、次から新しい値）
    let res;
    if (tg.kind === 'ms') res = buildMilestoneCard(tg.id);
    else if (tg.kind === 'issue') res = buildIssueCard(tg.url, tg.pill, tg.title);
    else res = buildGroupCard(tg.pill, tg.anchor);
    if (!res) return false;
    cancelHide();
    const c = ensureCard();
    c.scrollTop = 0;
    cardTg = tg;
    cardRes = res;
    // マイルストーンは名前の位置に出す（マウスの位置に合わせると、◆ と名前のどちらに乗せたかで動く）
    cardX = tg.kind === 'ms' ? null : mouseX;
    renderFoot(pin);
    c.toggleAttribute('data-pinned', !!pin);
    c.toggleAttribute('data-interactive', !!res.interactive);
    c.setAttribute('role', pin ? 'dialog' : 'tooltip');
    cardKey = tg.key;
    placeCard(tg.anchor, cardX, CARD_DX);
    pinned = pin ? { key: tg.key, anchor: tg.anchor, relX: cardX == null ? null : cardX - tg.anchor.getBoundingClientRect().x, focusBack: null } : null;
    return true;
  };
  /** 出しているホバーのカードを、その場で固定に切り替える（カードの中を押したとき。開いたアコーディオンはそのまま） */
  const pinInPlace = () => {
    if (pinned || !cardTg || !card || card.hidden) return;
    pinned = { key: cardTg.key, anchor: cardTg.anchor, relX: cardX == null ? null : cardX - cardTg.anchor.getBoundingClientRect().x, focusBack: null };
    card.setAttribute('data-pinned', '');
    card.setAttribute('role', 'dialog');
    renderFoot(true);
  };
  /** 相手の位置に合わせて置き直す。相手が一覧の裏か画面の外へ行ったら閉じる（一覧の行が相手なら横は見ない） */
  const refitCard = () => {
    if (!card || card.hidden || !cardTg) return;
    const a = cardTg.anchor;
    if (!a.isConnected) { hideCard(); return; }
    const r = a.getBoundingClientRect();
    // 課題やグループは固定ヘッダーの裏に入ると見えない。ヘッダー自身の ◆ は対象外。
    const scroll = a.closest('[class*="roadmapScrollContainer__"]');
    const box = scroll?.getBoundingClientRect();
    const header = scroll?.querySelector('[class*="roadmapHeader__"]');
    const top = Math.max(0, box?.top || 0, header && !header.contains(a) ? header.getBoundingClientRect().bottom : 0);
    const bottom = box ? Math.min(innerHeight, box.top + scroll.clientHeight) : innerHeight;
    const right = box ? Math.min(innerWidth, box.left + scroll.clientWidth) : innerWidth;
    const left = (box?.left || 0) + lastColW;
    // ◆ が一覧の下に消えると名前全体も隠れる。バーは右端が見えなくなるまで残す。
    const behind = cardTg.kind === 'ms' ? r.left < left : r.right <= left;
    if ((!cardTg.fromList && (behind || r.left >= right)) ||
        r.bottom <= top || r.top >= bottom || !r.height || a.hasAttribute('data-gc-ms-hide')) { hideCard(); return; }
    const rel = pinned ? pinned.relX : (cardX == null ? null : cardX - r.x);
    placeCard(a, rel == null ? null : r.x + rel, CARD_DX);
  };

  if (CFG.hoverCard) {
    document.addEventListener('mouseover', (e) => {
      if (pressing || pinned) return;
      // カードの中へ入った: 閉じない。途中で別の相手をかすめて予約した表示も取り消す
      if (card && !card.hidden && e.target instanceof Node && card.contains(e.target)) {
        cancelHide();
        clearTimeout(cardTimer);
        return;
      }
      const tg = targetOf(e.target);
      if (!tg) return;
      if (tg.key === cardKey && card && !card.hidden) { cancelHide(); return; }
      clearTimeout(cardTimer);
      const x = e.clientX;
      // 一覧の行は少し長く待つ（一覧の上をなぞるたびにカードがちらつかないように）
      cardTimer = setTimeout(() => { if (!pressing && !pinned && tg.anchor.isConnected) showCard(tg, x, false); }, tg.fromList ? 400 : 250);
    }, { capture: true, passive: true });
    document.addEventListener('mouseout', (e) => {
      if (pinned) return;
      const rt = e.relatedTarget;
      const intoCard = !!(card && !card.hidden && rt instanceof Node && card.contains(rt));
      if (card && e.target instanceof Node && card.contains(e.target)) {
        // カードから出た。相手へ戻ったなら閉じない
        if (intoCard) return;
        const to = targetOf(rt);
        if (to && to.key === cardKey) return;
        hideSoon();
        return;
      }
      const from = targetOf(e.target);
      if (!from || intoCard) return;
      const to = targetOf(rt);
      if (to && to.key === from.key) return;
      // 離れた相手へ出す予約は取り消す（通り過ぎただけの帯やバーのカードが、離れた後に出ないように）
      clearTimeout(cardTimer);
      hideSoon();
    }, { capture: true, passive: true });
    // キーボードで移ったときも出す（マウスで押したときのフォーカスは :focus-visible にならない）
    document.addEventListener('focusin', (e) => {
      if (restoringFocus) return;
      // 固定中に、カードの外の部品へフォーカスが入ったら閉じる（Tab でカードの最後から出ると、
      // いったんブラウザの外へ抜けてからページの先頭へ戻るので、focusout では外へ出たと分からない）
      if (pinned) {
        if (card && e.target instanceof Node && !card.contains(e.target) && e.target !== pinned.focusBack) hideCard();
        return;
      }
      if (!(e.target instanceof Element) || !e.target.matches(':focus-visible')) return;
      if (card && card.contains(e.target)) return;
      const tg = targetOf(e.target);
      if (tg) showCard(tg, null, false);
    }, true);
    document.addEventListener('focusout', (e) => {
      if (pinned) {
        // 固定したカードの中から、フォーカスがよその部品へ移ったら閉じる（Tab で出たとき）。
        // 移り先が無いとき（カードの中の文字を押した・ウィンドウを離れた）は閉じない。外を押したときは mousedown で閉じる
        const to = e.relatedTarget;
        if (card && card.contains(e.target) && to instanceof Node && !card.contains(to)) hideCard();
        return;
      }
      if (targetOf(e.target)) hideCard();
    }, true);
    // 押している間（クリック・ドラッグ）は出さない。固定する相手を押したときは click で固定・解除する
    document.addEventListener('mousedown', (e) => {
      if (card && e.target instanceof Node && card.contains(e.target)) return;
      pressing = true;
      if (pinTarget(e.target)) { clearTimeout(cardTimer); return; }
      hideCard();
    }, true);
    document.addEventListener('mouseup', () => { pressing = false; }, true);
    document.addEventListener('click', (e) => {
      const mod = e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey;
      if (card && !card.hidden && e.target instanceof Element && card.contains(e.target)) {
        // マイルストーンの課題の一覧: 課題を押したら GitHub の詳細パネル（バーを押したのと同じ）
        const issue = e.target.closest('[data-gc-issue]');
        if (issue && !mod) {
          const url = issue.dataset.gcIssue;
          const bar = [...document.querySelectorAll('a[class*="roadmap-pill"]')].find(b => b.href === url);
          if (bar) {
            e.preventDefault();
            hideCard();
            bar.click();
            return;
          }
        }
        // 課題のカード: 内容の欄（開閉・本文）を押したら、詳細パネルは開かずにその場で固定する
        // （読んでいる途中で閉じないように）。それ以外（リンク以外）を押したら詳細パネル
        if (cardRes && cardRes.panel) {
          if (e.target.closest('.gc-card-acc')) { pinInPlace(); return; }
          if (!mod && !e.target.closest('a[href]')) {
            const p = cardRes.panel;
            e.preventDefault();
            hideCard();
            if (p.isConnected) p.click();
          }
          return;
        }
        // マイルストーンのカード: アコーディオン・リンクは素のまま動かし、ホバーのカードならその場で固定する
        pinInPlace();
        return;
      }
      // ◆・名前・マイルストーンの帯を押したら、ページを移らずにカードを固定する。
      // GitHub のページはカードの「GitHub で開く」から。修飾キー付き（Ctrl+クリック等）は素のまま新しいタブで開く
      if (mod || !(e.target instanceof Element)) return;
      const tg = pinTarget(e.target);
      if (!tg) return;
      e.preventDefault();
      e.stopPropagation();   // 名前のリンクで移らない・◆ の吹き出しの開け閉めを走らせない
      if (pinned && pinned.key === tg.key) { hideCard(); return; }
      showCard(tg, e.clientX, true);
    }, true);
    // GitHub の詳細パネルを開いている間は、ページ全体に透明の膜（Backdrop__）が掛かる。外を押すと 1 回目は
    // パネルが閉じるだけで、押したバーは開かなかった（2 回押す必要があった）。膜の下に相手があれば、
    // 膜の既定の動き（閉じる）の後に押し直す: 課題はそのバー（＝詳細パネルを開き直す）、◆・名前・マイルストーンの帯はカードを固定。
    // ロードマップの中の GitHub のボタン（日付の無い課題の「＋」・行のメニュー・グループの開閉・Add item・ツールバー等）も同じで、
    // パネルを開いたまま押すと閉じるだけだった（実測: グループの開閉を押してもパネルが閉じるだけで畳まれない）。そのボタンを押し直す。
    // 優先はバー・◆ 等（行の中のボタンより手前）→ ボタン → 一覧の行
    document.addEventListener('click', (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element) || !e.target.matches('[class*="Backdrop__"]')) return;
      const stack = document.elementsFromPoint(e.clientX, e.clientY).filter(el => !el.closest('[class*="Backdrop__"]'));
      const under = stack.find(el => targetOf(el));
      const ctl = stack[0] && stack[0].closest('button, [role="button"], input, textarea, select, summary');
      if (ctl && !targetOf(ctl) && ctl.closest('[class*="roadmapViewContainer__"]') && !(under && !targetOf(under).fromList)) {
        setTimeout(() => {
          if (!ctl.isConnected) return;
          if (ctl.matches('input, textarea, select')) ctl.focus(); else ctl.click();
        }, 80);
        return;
      }
      if (!under) return;
      const tg = targetOf(under);
      const pt = pinTarget(under);
      const x = e.clientX;
      setTimeout(() => {
        if (tg.kind === 'issue') { if (tg.pill && tg.pill.isConnected) tg.pill.click(); }
        else if (pt && pt.anchor.isConnected) showCard(pt, x, true);
      }, 80);
    }, true);
    // スクロール: ホバーのカードは閉じ、固定したカードは相手に付いていく（その場で置き直す。
    // requestAnimationFrame に回すと、描画が間引かれている間は置き去りになった）。
    // カードの中の一覧をスクロールしたときは何もしない
    document.addEventListener('scroll', (e) => {
      if (card && e.target instanceof Node && card.contains(e.target)) return;
      if (!pinned) { hideCard(); return; }
      refitCard();
    }, { capture: true, passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const back = pinned && pinned.focusBack;
        hideCard();
        if (back && back.isConnected) {
          // 元のリンクに戻した focusin で閉じたばかりのカードを開き直さない。
          restoringFocus = true;
          try { back.focus({ preventScroll: true }); } finally { restoringFocus = false; }
        }
        return;
      }
      // 名前で Enter: ページを移らずにカードを固定し、カードの中（アコーディオン）へフォーカスを移す
      if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element) || !e.target.closest('[class*="milestoneHeader__"]')) return;
      const tg = targetOf(e.target);
      if (!tg) return;
      e.preventDefault();
      e.stopPropagation();
      if (!showCard(tg, null, true)) return;
      pinned.focusBack = e.target;
      const f = card.querySelector('button, a[href]');
      if (f) f.focus();
    }, true);
    window.addEventListener('blur', () => { if (!pinned) hideCard(); });
    // 画面の大きさが変わったら、固定したカードは相手に合わせて置き直し、ホバーのカードは閉じる
    // （そのままだと元の位置に残り、相手とずれる）
    window.addEventListener('resize', () => { if (pinned) refitCard(); else hideCard(); });
  }

  // バーを押して少しずれただけ（clickSlop 未満）なら、GitHub にマウスの移動を渡さない。
  // GitHub は 3〜4px 動くとドラッグ（日付の移動）として扱い、詳細パネルを開かない（実測: 2px は開く、4px・8px は開かず
  // 8px で 1 日ずれた）。押した手が少し動いただけで「押しても開かない」「日付が動いた」にならないようにする。
  // それ以上動いたら渡す（GitHub は押した位置からの差で動かすので、ドラッグはそのまま効く）
  if (CFG.clickSlop > 0) {
    let down = null;
    window.addEventListener('pointerdown', (e) => {
      down = e.button === 0 && e.target instanceof Element && e.target.closest('a[class*="roadmap-pill"]')
        ? { x: e.clientX, y: e.clientY, passed: false } : null;
    }, true);
    const swallow = (e) => {
      if (!down || down.passed) return;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= CFG.clickSlop) { down.passed = true; return; }
      e.stopImmediatePropagation();
    };
    window.addEventListener('pointermove', swallow, true);
    window.addEventListener('mousemove', swallow, true);
    const release = () => { down = null; };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
  }

  // 日付の無い課題の「＋」（Add to today）を押してから、バーが出るまでの表示（addFeedback）。
  // GitHub は押すと開始日と終了日を 1 本ずつ順に保存し（PUT を 2 回。それぞれ 1〜3 秒ほど）、両方が返るまで何も描かない。
  // ＋ は押した時点で消えるので、押しても何も起きなかったように見えた。待つ間、＋ のあった場所に「今日に追加中…」を出す。
  // その行にバーが出たら消す。
  // 保存に失敗したとき、GitHub は何も知らせない（＋ が戻るだけ）。そのままだと「追加中」が回り続けるので、
  // 保存の要求の結果を Resource Timing で見て（実測: 通信の失敗は responseStatus 0、サーバの失敗は 500 等）、
  // 失敗なら「追加できませんでした」に替えて 4 秒で消す。responseStatus の無いブラウザでは分からないので、20 秒で消す
  if (CFG.addFeedback) {
    const pending = new Map();   // Project 項目 ID、Issue の URL、または行そのものをキーにする。
    let raf = 0;
    const SAVE_RE = /\/memexes\/\d+\/items(\?|$)/;
    const fail = (p) => {
      if (p.failed) return;
      p.failed = true;
      p.el.setAttribute('data-state', 'failed');
      p.el.textContent = addMessage(true);
      p.until = Date.now() + 4000;
    };
    const po = typeof PerformanceObserver === 'function' ? new PerformanceObserver((list) => {
      for (const en of list.getEntries()) {
        if (!SAVE_RE.test(en.name) || typeof en.responseStatus !== 'number') continue;
        if (en.responseStatus !== 0 && en.responseStatus < 400) continue;
        // どの行の要求かは分からないので、その要求より前に押した行をすべて失敗にする（同時に押すことはまず無い）
        for (const p of pending.values()) if (p.at <= en.startTime + 50) fail(p);
      }
    }) : null;
    let watching = false;
    const titleOfRow = (row) => {
      const rh = row && row.querySelector('[role="rowheader"]');
      return rh ? (rh.getAttribute('aria-label') || '').trim() : '';
    };
    const keyOf = row => {
      const id = row.dataset.itemId || row.dataset.memexItemId;
      if (id) return 'id:' + id;
      return issueUrlOf(row.querySelector('[role="rowheader"] a[href*="/issues/"], [role="rowheader"] a[href*="/pull/"]')) || row;
    };
    const rowOf = (p, key, sc) => {
      if (!sc || sc !== p.scroll) return null;
      if (key === p.row) return sc.contains(p.row) && titleOfRow(p.row) === p.title ? p.row : null;
      if (sc.contains(p.row) && keyOf(p.row) === key) return p.row;
      // 同名ドラフトの別の行には移さない。再描画後も特定できるものだけ追従する。
      return [...sc.querySelectorAll('.roadmap-row')].find(row => keyOf(row) === key);
    };
    const tick = () => {
      raf = 0;
      const sc = document.querySelector('[class*="roadmapScrollContainer__"]');
      const vr = sc?.getBoundingClientRect();
      const header = sc?.querySelector('[class*="roadmapHeader__"]');
      const top = Math.max(0, vr?.top || 0, header?.getBoundingClientRect().bottom || 0);
      const bottom = vr ? Math.min(innerHeight, vr.top + sc.clientHeight) : 0;
      for (const [key, p] of pending) {
        const row = rowOf(p, key, sc);
        if (row !== p.row) p.row.removeAttribute('data-gc-pending');
        if (!row || row.querySelector('a[class*="roadmap-pill"]') || Date.now() > p.until) {
          row?.removeAttribute('data-gc-pending');
          p.el.remove();
          pending.delete(key);
          continue;
        }
        p.row = row;
        row.toggleAttribute('data-gc-pending', true);
        const r = row.getBoundingClientRect();
        const y = r.top + r.height / 2;
        p.el.hidden = y - 10 < top || y + 10 > bottom || !r.height;
        if (p.el.hidden) continue;
        p.el.style.left = Math.max(0, Math.min(vr.left + lastColW + 6, vr.right - p.el.offsetWidth - 4)) + 'px';
        p.el.style.top = y + 'px';
      }
      if (pending.size) raf = requestAnimationFrame(tick);
      else {
        document.documentElement.removeAttribute('data-gc-adding');
        if (watching) { po.disconnect(); watching = false; }
      }
    };
    document.addEventListener('click', (e) => {
      const b = e.target instanceof Element && e.target.closest('.roadmap-add-date-button, [class*="addButtonContainer__"] button');
      if (!b) return;
      const row = b.closest('[role="row"]');
      const scroll = lastM?.scroll;
      if (!row || !scroll?.contains(row) || !row.querySelector('[role="rowheader"]')) return;
      const key = keyOf(row);
      if (pending.has(key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      const el = document.createElement('div');
      el.className = 'gc-adding';
      el.setAttribute('role', 'status');
      el.lang = lang;
      el.textContent = addMessage(false);
      el.hidden = true;
      document.body.appendChild(el);
      pending.set(key, { el, row, scroll, title: titleOfRow(row), until: Date.now() + 20000, at: performance.now() });
      row.toggleAttribute('data-gc-pending', true);
      document.documentElement.setAttribute('data-gc-adding', '');
      if (po && !watching) { po.observe({ type: 'resource' }); watching = true; }
      if (!raf) raf = requestAnimationFrame(tick);
    }, true);
  }

  // ◆ と名前を 1 つの部品として扱う（unifyMilestone）
  //  - どちらに乗せても、かたまり全部（◆ と名前）に data-gc-ms-hot を付けて一緒に反応させる。
  //    マイルストーンのグループの帯・一覧の見出しの行に乗せたときも、その ◆ と名前を反応させる（どれが同じものか分かるように）
  //  - 押したときは ◆ も名前もカードを固定する（上の click。GitHub の ◆ は押すと吹き出しを開け閉めするだけ）
  if (CFG.unifyMilestone) {
    let hotId = null;
    const setHot = (id) => {
      if (id === hotId) return;
      for (const e of document.querySelectorAll('[data-gc-ms-hot]')) e.removeAttribute('data-gc-ms-hot');
      hotId = id;
      if (id !== null) for (const e of document.querySelectorAll(`[data-gc-ms-cluster="${id}"]`)) e.setAttribute('data-gc-ms-hot', '');
    };
    const clusterOfName = (name, url) => {
      for (const [id, items] of msClusters) {
        if (items.some(i => i.name === name && (!i.url || i.url === url))) return id;
      }
      return null;
    };
    document.addEventListener('mouseover', (e) => {
      if (card && e.target instanceof Node && card.contains(e.target)) return;   // カードの中では今の反応のまま
      const tg = targetOf(e.target);
      let id = null;
      if (tg && tg.kind === 'ms') id = tg.id;
      else if (tg && tg.kind === 'group') {
        const g = groupOfRowGroup((tg.pill || tg.anchor).closest('[class*="RowGroup__"]'));
        if (isMsGroup(g)) id = clusterOfName(g.groupValue, msUrl(g.groupMetadata));
      }
      setHot(id);
    }, { capture: true, passive: true });
    document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) setHot(null); }, { capture: true, passive: true });
  }

  // Roadmap はズーム変更・ビュー切替で描き直すので DOM の変化を見て貼り直す。
  // 段の中身の作り直しは署名が変わったときだけなので、自分の挿入で無限ループしない。
  // 150ms の間隔を置くが、最初の予約から 600ms 以上待たせない。
  // 間隔を毎回始めからにするだけだと、150ms より短い間隔で DOM を更新し続ける
  // 別の UI があると apply() がいつまでも走らない。
  let timer = null, firstPending = 0;
  const schedule = () => {
    // ロードマップが描かれたのに、まだ当てていない（または描き直されてヘッダーごと替わった）ときは、待たずにすぐ当てる。
    // MutationObserver のコールバックは画面を描く前に走るので、GitHub の元の見た目が出ない。
    // （待つと、描いた直後は GitHub の書き換えが続くので最大 600ms 元の見た目が出ていた）
    // 倍率を変えたとき（日の幅が変わったとき）と、横スクロールで端に着いて GitHub が期間を継ぎ足し、全体を並べ直したとき
    // （先頭の目盛りの日付・位置が変わる）も同じ。待つと、古い段と新しい目盛りが食い違った見た目が出る
    // （端に着くと目盛りの先頭の日が大きく飛び、0.1〜0.6 秒のあいだ日付のセルが大きくずれていた）。
    // 先頭の目盛りは普通の横スクロールでは変わらない（作り直しも起きない）ので、ここで見ても重くならない
    const hdr = document.querySelector('[class*="roadmapHeader__"]');
    const tk = hdr && hdr.querySelector('[class*="day__"]');
    if (tk && (!hdr.hasAttribute('data-gc-applied') || !lastM || parseFloat(tk.style.width) !== lastM.px ||
               tk.getAttribute('datetime') !== lastM.baseISO || parseFloat(tk.style.left) !== lastM.baseLeft)) {
      clearTimeout(timer); timer = null; firstPending = 0;
      apply();
      return;
    }
    const now = performance.now();
    if (!firstPending) firstPending = now;
    if (now - firstPending >= 600) { clearTimeout(timer); timer = null; firstPending = 0; apply(); return; }
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; firstPending = 0; apply(); }, 150);
  };

  // 吹き出しの位置は、見せる瞬間に GitHub が left を計算し直したり、
  // React の再描画で style が洗われたりする。「ホバーのときに 1 回だけ寄せる」だと
  // そのタイミングに負けて、左の一覧の上に出たままになる。
  // そこで「吹き出しが見えている間は毎フレーム寄せ直す」にする。
  // 毎回の仕事は吹き出し（常に 20 個前後）の矩形を測るだけなので軽い。
  const TIP = '[class*="roadmapPillTooltip__"]';
  let clampUntil = 0, clampRaf = 0;
  const tipVisible = () => {
    for (const t of document.querySelectorAll(TIP)) {
      // opacity だけだと、祖先が display:none / visibility:hidden のときに気づけず、
      // rAF が回り続ける。矩形と checkVisibility も見る。
      if (parseFloat(getComputedStyle(t).opacity) <= 0.01) continue;
      if (typeof t.checkVisibility === 'function' &&
          !t.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const r = t.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return true;
    }
    return false;
  };
  const clampTick = () => {
    clampRaf = 0;
    clampTooltips(lastColW);
    const now = performance.now();
    if (tipVisible()) clampUntil = now + 500;     // 見えている間は回し続ける
    if (now < clampUntil) clampRaf = requestAnimationFrame(clampTick);
  };
  const kickClamp = () => {
    if (!CFG.clampTooltips || !lastM?.scroll.isConnected) return;
    clampUntil = performance.now() + 500;
    if (!clampRaf) clampRaf = requestAnimationFrame(clampTick);
  };
  // 引き金は絞らない（吹き出しを出すのはバーだけではないし、
  // 何が出すかは GitHub の都合で変わる）。mouseover は要素が変わったときだけ発火する。
  document.addEventListener('mouseover', kickClamp, { capture: true, passive: true });
  document.addEventListener('scroll', kickClamp, { capture: true, passive: true });
  document.addEventListener('scroll', e => {
    if (e.target === lastM?.scroll) fitTimeline();
    const r = lastM?.range;
    if (r?.menu.matches(':popover-open') && !r.menu.contains(e.target)) placeRangeMenu(r);
  }, { capture:true, passive:true });
  // 吹き出しが見え始めるのは opacity の transition 。その開始を捕まえて、
  // 「見えた最初の 1 フレームだけ素の位置で出る」のを減らす。
  for (const ev of ['transitionrun', 'transitionstart', 'focusin']) {
    document.addEventListener(ev, kickClamp, { capture: true, passive: true });
  }

  // 日付が変わったら「今日」を引き直す（ページを開いたまま日をまたいだとき）。
  let lastDay = todayISO();
  setInterval(() => { const d = todayISO(); if (d !== lastDay) { lastDay = d; schedule(); } }, 60000);

  // ---- 倍率（forceZoom）を、GitHub が最初に描く前に効かせる
  // GitHub はビューに保存された倍率（たとえば Year）でまず描くので、起動後にメニューで切り替えると
  // 「Year で描く → 当てる → Quarter に切り替え → 描き直し → もう一度当てる」となり、リロードのたびに
  // 1 秒ほど表示が 2 回切り替わって見えた。
  // ページに埋め込まれたビューの設定（script#memex-views）が読み込まれた時点で、今のビューの倍率だけを書き換えておく。
  // GitHub はそれを読んで最初から Quarter で描く。ページの中だけの書き換えで、GitHub に保存された設定は変わらない。
  // 全体を JSON.stringify し直すと大きな数（priority 等）の桁が丸められて変わるので、zoomLevel の文字だけを差し替える。
  // 読む前に間に合わなかったとき・形が違うときは何もしない（forceZoom() がメニューで切り替える）
  const patchZoom = (el) => {
    if (el.hasAttribute('data-gc-zoom')) return;
    const src = el.textContent;
    let views;
    try { views = JSON.parse(src); } catch (e) { return; }   // まだ途中までしか読めていない
    el.setAttribute('data-gc-zoom', '');
    const vn = (location.pathname.match(/\/views\/(\d+)/) || [])[1];
    const v = Array.isArray(views) && views.find(x => String(x.number) === vn);
    const rm = v && v.layout === 'roadmap_layout' && v.layoutSettings && v.layoutSettings.roadmap;
    if (!rm || !rm.zoomLevel || rm.zoomLevel === CFG.forceZoom) return;
    const start = src.indexOf(`"id":${v.id},`);
    if (start < 0) return;
    const next = views.filter(x => x !== v).map(x => src.indexOf(`"id":${x.id},`)).filter(i => i > start);
    const end = next.length ? Math.min(...next) : src.length;
    const key = `"zoomLevel":${JSON.stringify(rm.zoomLevel)}`;
    const at = src.indexOf(key, start);
    if (at < 0 || at > end) return;
    el.textContent = src.slice(0, at) + `"zoomLevel":${JSON.stringify(CFG.forceZoom)}` + src.slice(at + key.length);
  };
  if (CFG.forceZoom) {
    const tryPatch = () => {
      const el = document.getElementById('memex-views');
      if (el && el.textContent) patchZoom(el);
      return !!(el && el.hasAttribute('data-gc-zoom'));
    };
    if (!tryPatch()) {
      const zmo = new MutationObserver(() => { if (tryPatch()) zmo.disconnect(); });
      zmo.observe(document.documentElement, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => { tryPatch(); zmo.disconnect(); }, { once: true });
    }
  }

  // 起動はページを読み始めた時点（@run-at document-start）。GitHub がロードマップを描く前から監視を始め、
  // 描いた瞬間に（画面を描く前に）当てる。document-idle だと Tampermonkey が「手が空いたとき」に入れるので、
  // 描き終わった後になり、元の見た目が 0.15〜0.26 秒出ていた（実測）。この時点では body がまだ無いので html を見張る
  apply();
  // 詳細パネルを閉じたら取り直す（パネルでステータス等を変えたかもしれない）
  let lastPane = new URLSearchParams(location.search).get('pane');
  setInterval(() => {
    const pane = new URLSearchParams(location.search).get('pane');
    if (lastPane && !pane && lastM?.header.isConnected) { freshAt = 0; freshen(); }
    lastPane = pane;
  }, 1000);
  new MutationObserver(records => {
    // 期間指定のボタンや入力メッセージの更新だけなら再計測は不要。
    if (lastM?.range && records.every(r => lastM.range.panel.contains(r.target) || lastM.range.menu.contains(r.target))) return;
    if (lastM?.labels && lastM.area.isConnected && barLabelsChanged(lastM, records)) {
      if (CFG.localizeDates) localizeDates(lastM.area);
      collectBarLabels(lastM);
      fitTimeline();
    }
    schedule();
  }).observe(document.documentElement, { childList: true, subtree: true });
  for (const ev of ['popstate', 'turbo:load', 'pjax:end', 'resize']) window.addEventListener(ev, schedule);
})();
