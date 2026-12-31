/* Toy list design only. ToyList.mount(container) draws 12 gifts; number 7 is missing.
   The hidden row for gift 7 still comes from the server, only after Stage 1. */
  const TOYS = [['🧸', 'Teddy bear'], ['🚂', 'Toy train'], ['⚽', 'Football'], ['🪁', 'Kite'], ['🤖', 'Robot'], ['🪀', 'Yo-yo'], null, ['🎨', 'Paint set'], ['🚗', 'Race car'], ['🧩', 'Puzzle'], ['🥁', 'Drum'], ['🛹', 'Skateboard']];
  const CSS = `.tl{max-width:900px;margin:0 auto;padding:24px 18px;background:#f3e3bd;color:#3a2313;border:6px solid #8a5a32;border-radius:16px;font-family:system-ui,sans-serif}
.tl h2{margin:0 0 4px;text-align:center}.tl p{margin:0 0 18px;text-align:center}
.tl ol{list-style:none;margin:0;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
.tl li{background:#fff8e6;border:2px solid #c9a56a;border-radius:12px;padding:12px 8px;text-align:center}
.tl .ic{display:block;font-size:44px;line-height:1.2}.tl .miss{border:3px dashed #b3202f;background:#fdeaea;font-weight:700;color:#8f1826}`;
  export const ToyList = { mount(root) {
    if (!document.getElementById('tl-css')) { const s = document.createElement('style'); s.id = 'tl-css'; s.textContent = CSS; document.head.appendChild(s); }
    root.innerHTML = `<div class="tl"><h2>The Forgotten Ledger</h2><p>Santa counted twelve. I only see eleven.</p><ol>` +
      TOYS.map((t, i) => t ? `<li><span class="ic">${t[0]}</span>${i + 1}. ${t[1]}</li>`
        : `<li class="miss" data-missing><span class="ic">❓</span>${i + 1}. Find me in the source code</li>`).join('') + '</ol></div>';
  } };
