// ローカルでだけ、配布版の期間指定に空白・凡例などを重ねて比較する。
(() => {
  const picker = document.querySelector('.corner-picker')
  const scroll = document.querySelector('[class*="roadmapScrollContainer__"]')
  if (!picker || !scroll) return
  const style = document.createElement('style')
  style.textContent = `
    [data-preview="lines"] .gc-corner,
    [data-preview="blank"] .gc-corner-panel > *,
    .demo-corner-key { display:none !important }
    [data-preview="legend"] .gc-corner-panel[data-wide] .gc-range-controls {
      margin-bottom:24px; gap:6px;
    }
    [data-preview="legend"] .gc-corner-panel[data-wide] .demo-corner-key {
      position:absolute; bottom:8%; left:5%; display:flex !important; gap:14px;
      font-size:11px; color:var(--fgColor-muted,#59636e);
    }
    [data-preview="legend"] .gc-corner-panel[data-wide]:has(> .gc-ms-toggle) .gc-range-controls {
      margin-bottom:0;
    }
    [data-preview="legend"] .gc-corner-panel[data-wide]:has(> .gc-ms-toggle) .demo-corner-key {
      left:auto; right:max(5%,12px); bottom:calc(4px + var(--gc-ms-extra,0px)); gap:9px;
    }
    .gc-corner-panel:has(> .gc-ms-toggle) .demo-key-milestone {display:none}
    .demo-corner-key span {display:inline-flex; align-items:center; gap:5px}
    .demo-corner-key span::before {content:""; width:8px; height:8px; background:var(--gc-today); border-radius:50%}
    .demo-corner-key .demo-key-period::before {background:var(--fgColor-accent,#0969da); width:15px; border-radius:2px}
    .demo-corner-key .demo-key-milestone::before {background:var(--gc-ms); border-radius:1px; transform:rotate(45deg)}
  `
  document.head.append(style)
  const key = document.createElement('div')
  key.className = 'demo-corner-key'
  for (const [name, text] of [['period','予定'],['today','今日'],['milestone','マイルストーン']]) {
    const entry = document.createElement('span')
    entry.className = 'demo-key-' + name
    entry.textContent = text
    key.append(entry)
  }
  const resize = new ResizeObserver(entries => {
    for (const {target} of entries) target.toggleAttribute('data-wide', target.offsetWidth >= 238 && target.clientHeight >= 114)
  })
  const refresh = () => {
    scroll.dataset.preview = picker.querySelector(':checked').value
    const panel = scroll.querySelector('.gc-corner-panel')
    if (!panel || panel === key.parentElement) return
    resize.disconnect()
    panel.append(key)
    resize.observe(panel)
  }
  picker.addEventListener('change', refresh)
  new MutationObserver(refresh).observe(scroll, {childList:true, subtree:true})
  refresh()
})()
