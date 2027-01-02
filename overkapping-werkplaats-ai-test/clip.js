const { chromium } = require('/workspace/qa-tools/node_modules/playwright');
const url = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const [w,h] of [[1440,900],[1024,768]]) for (const tv of [false,true]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.evaluate(() => localStorage.clear());
    await p.reload({ waitUntil: 'networkidle' });
    if (tv) await p.click('#btnTv');
    for (let s = 1; s <= 7; s++) {
      await p.click('.tl-step[data-step="' + s + '"]');
      const bad = await p.evaluate(() => {
        const out = [];
        const W = innerWidth, H = innerHeight;
        document.querySelectorAll('.app *').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return;
          if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1) out.push('OUT ' + el.tagName + '.' + (el.className.baseVal ?? el.className) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
        });
        // text clipped inside containers
        document.querySelectorAll('.tl-step .lbl, .check span, .qr-txt span, .side h1, .tbl-head span, .order select, .tool, .nav-btn, .done-btn').forEach(el => {
          if (el.scrollWidth > el.clientWidth + 1) out.push('CLIP ' + el.className + ' "' + el.textContent.trim().slice(0,40) + '" ' + el.scrollWidth + '>' + el.clientWidth);
        });
        // svg text outside svg viewport
        document.querySelectorAll('svg.tek').forEach(svg => {
          const sr = svg.getBoundingClientRect();
          svg.querySelectorAll('text').forEach(t => {
            const r = t.getBoundingClientRect();
            if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.push('SVGTEXT ' + t.textContent + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ' svg ' + [sr.left, sr.top, sr.right, sr.bottom].map(Math.round).join(','));
          });
        });
        const sel = document.querySelector('#orderSel');
        out.push('selectColor ' + getComputedStyle(sel).color + ' val=' + sel.value);
        return out;
      });
      if (bad.length > 1) console.log(w + 'x' + h, 'tv=' + tv, 'step', s, '\n  ' + bad.join('\n  '));
      else console.log(w + 'x' + h, 'tv=' + tv, 'step', s, 'ok', bad[0]);
    }
    await p.close();
  }
  await b.close();
})();
