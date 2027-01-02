const { chromium } = require('/workspace/qa-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle' });
  console.log(await p.evaluate(() => {
    const o = [];
    for (const s of ['.app','.topbar','.brand','.order','.progress-wrap','.tools','.timeline','.stage','.draw','.side','.bottombar']) {
      const e = document.querySelector(s); const r = e.getBoundingClientRect();
      o.push(s + ' ' + Math.round(r.left) + '-' + Math.round(r.right) + ' scrollW=' + e.scrollWidth + ' minW=' + getComputedStyle(e).minWidth);
    }
    o.push('grid cols ' + getComputedStyle(document.querySelector('.stage')).gridTemplateColumns);
    o.push('timeline cols ' + getComputedStyle(document.querySelector('.timeline')).gridTemplateColumns);
    return o.join('\n');
  }));
  await b.close();
})();
