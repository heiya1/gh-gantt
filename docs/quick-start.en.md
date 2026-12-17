# gh-gantt for GitHub Projects

[日本語の使い方](../README.md)

gh-gantt adds a Gantt chart to GitHub Projects **Roadmap** views. It includes daily gridlines, a date range picker, milestone details and an English or Japanese interface.

**[Install gh-gantt with Tampermonkey](https://raw.githubusercontent.com/heiya1/gh-gantt/main/gh-projects-gantt-grid.user.js)**

If Tampermonkey is already set up, open the link, choose **Install** and reload your Roadmap. You can skip the ZIP download.

![English Roadmap with a date range and language selector at the top left, a daily grid and milestone markers](roadmap-en.png)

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

## Expand overlapping milestones

When milestone names overlap, gh-gantt groups them on one row and shows the extra count as `+N`. Click **◆ Milestones** below the start and end dates to spread them across two or three rows. Each diamond stays aligned with its due date. Click again to collapse. The button appears only when names would overlap.

If three rows are full, click `+N` on the third row to see the grouped names and dates. For example, 12 milestones on one day appear as three names and `+9`. [See a three-row example with Japanese labels](milestones.png). If only a diamond fits at the end of a date range, click it or use **Tab** and **Enter** to open its card.

## Choose a language

Open the globe menu (**EN** or **JA**) in the upper left. On narrow screens, only the globe is visible. Choose **English**, **日本語** (Japanese) or **Auto** (自動). Auto uses Japanese when your browser language is Japanese and English otherwise.

Switching languages keeps your current date range, zoom and scroll position. It changes gh-gantt's labels, date formats and messages. GitHub's own controls, issue titles, descriptions and custom values keep their original language. The calendar starts on Monday and highlights Japanese holidays for 2026 and 2027 in both languages.

The only preference gh-gantt saves is your manual language choice. It stores `ja` or `en` in `localStorage` on `github.com` for this browser profile. Choose **Auto** to clear it. If site storage is blocked, the choice lasts until you reload.

## Choose a date range

**All dates** lets you scroll freely. **Start date** and **End date** show the earliest and latest dates among loaded items. These dates stay in place when you scroll. **Not set** means there are no dates to show.

1. Choose **All dates** or either date to open the [calendar](calendar-en.png).
2. Pick a start and end date, enter dates as `YYYY-MM-DD` or `YYYYMMDD`, or choose **This week**, **This month** or **This quarter**.
3. Choose **Apply**. The heading changes to **Custom**. Both endpoints are included. You can scroll horizontally within that range. When it fits, the start stays on the left and any space after the end stays blank.

Select **Today** (the target icon on narrow screens) to return to today. If today is outside the selected range, this also clears the range. To clear it yourself, open **Custom** and choose **All dates**. Your selection survives zoom and language changes and resets when you reload or switch views.

**Editing changes shared data.** The timeline's plus button and dragging bars can save dates on GitHub. Saving view settings affects other users. Installing gh-gantt changes only your own browser's display.

Disable or remove the userscript or extension and reload the page to restore GitHub's layout. Dates previously saved on GitHub are retained.

## Scope and support

The browser code reads the current Project and requests additional details from GitHub using your existing session. It has no analytics or dedicated backend. Opening a card can load images hosted by GitHub. See [data handling details in Japanese](privacy.md). It targets GitHub.com, depends on GitHub's page structure, and may show partial totals for large or filtered views. See the [GitHub roadmap guide](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/customizing-the-roadmap-layout).

When [reporting a problem](https://github.com/heiya1/gh-gantt/issues), include the install method, version, display language, zoom level, viewport size and steps to reproduce. Remove confidential project details first.
