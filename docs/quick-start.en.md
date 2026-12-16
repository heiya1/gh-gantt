# gh-gantt for GitHub Projects

[日本語の使い方](../README.md)

gh-gantt adds a Japanese Gantt-style calendar to GitHub Projects **Roadmap** views. It includes a date range picker, daily gridlines, weekends, Japanese holidays for 2026 and 2027, and milestone details. The interface is in Japanese.

**[Install gh-gantt with Tampermonkey](https://raw.githubusercontent.com/heiya1/gh-gantt/main/gh-projects-gantt-grid.user.js)**

If Tampermonkey is already set up, open the link, choose **Install** and reload your Roadmap. You can skip the ZIP download.

![Roadmap showing an example project with fictional tasks](roadmap.png)

*The screenshot uses fictional data. The controls in the upper right are specific to the preview.*

## Install with Tampermonkey

1. Install [Tampermonkey for Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) on your computer.
2. Open `chrome://extensions/`, choose **Details** under Tampermonkey and enable **Allow User Scripts** ([help](https://www.tampermonkey.net/faq.php?locale=en&q=Q209)).
3. Open [the userscript](https://raw.githubusercontent.com/heiya1/gh-gantt/main/gh-projects-gantt-grid.user.js), review it and choose **Install**. Tampermonkey checks for updates from the main branch according to your settings.

<details>
<summary>Install as an unpacked Chrome extension without Tampermonkey</summary>

Use only one version at a time to avoid duplicate actions.

1. Download the [ZIP](https://github.com/heiya1/gh-gantt/archive/refs/heads/main.zip) and extract it to a folder you can keep.
2. Open `chrome://extensions/`, enable **Developer mode**, choose **Load unpacked**, then select the `extension` folder containing `manifest.json`.
3. Reload the Roadmap. To update, replace that folder and click the extension's reload button.

</details>

## Open a roadmap

1. Open a personal or organization Project on `github.com` and reload its **Roadmap** view. You need normal access to the Project. No CLI, API token or local server is required.
2. In **Date fields**, select the start and target columns used by your team. gh-gantt starts in **Quarter** by default. **Quarter** and **Month** show daily labels. **Year** omits the detailed day and weekday rows.
3. For milestone markers, assign an issue to a milestone with a due date and enable **Markers → Milestone**. Hover over an issue or a schedule bar for details. Click a green diamond to pin a milestone card. Press **Esc** to close it.

## Choose a date range

**全期間** (all dates) lets you scroll freely. **開始日** (start) and **終了日** (end) show the earliest and latest dates from the items loaded in your view. These dates stay in place when you scroll. **未設定** means there are no dates to show.

Choose **全期間** or either date to open the [calendar](calendar.png) next to that button. Select a start and an end, enter dates as `YYYY/MM/DD` or `YYYYMMDD`, or choose **今週** (Monday to Sunday), **今月** (this month) or **今四半期** (this quarter). Select **適用** to apply. The heading changes to **期間指定** and both selected dates appear below it. The [timeline](period.png) shows only the selected dates, including both endpoints. You can scroll horizontally within the range. If it fits on screen, the start date stays on the left and any space after the end date stays blank. The zoom level and issue list stay the same.

When today is outside the visible area or your selected range, choose **今日に戻る** (**今日** on small screens) to bring it back into view. This clears the selection if today is outside the chosen dates. To remove the limit yourself, open the selected dates and choose **全期間に戻す**. The selection survives zoom changes and resets on reload or a view change.

**Editing changes shared data.** The timeline's plus button and dragging bars can save dates on GitHub. Saving view settings affects other users. Installing gh-gantt changes only your own browser's display.

Disable or remove the userscript or extension and reload the page to restore GitHub's layout. Dates previously saved on GitHub are retained.

## Scope and support

The browser code reads the current Project and requests additional details from GitHub using your existing session. It has no analytics or dedicated backend. Opening a card can load images hosted by GitHub. See [data handling details in Japanese](privacy.md). It targets GitHub.com, depends on GitHub's page structure, and may show partial totals for large or filtered views. See the [GitHub roadmap guide](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-roadmap-layout).

When [reporting a problem](https://github.com/heiya1/gh-gantt/issues), include the install method, version, zoom level, viewport size and steps to reproduce. Remove confidential project details first.
