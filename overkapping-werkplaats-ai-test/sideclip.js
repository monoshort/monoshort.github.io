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
      const r = await p.evaluate(() => {
        const side = document.querySelector('.side').getBoundingClientRect();
        const qr = document.querySelector('.qr-card').getBoundingClientRect();
        const sideEl = document.querySelector('.side');
        return { sideBottom: Math.round(side.bottom), qrBottom: Math.round(qr.bottom), qrTop: Math.round(qr.top), sideScroll: sideEl.scrollHeight, sideClient: sideEl.clientHeight, qrText: document.querySelector('.qr-card').innerText.replace(/\n/g,' | ') };
      });
      console.log(w+'x'+h, 'tv='+tv, 'step', s, JSON.stringify(r));
    }
    await p.close();
  }
  await b.close();
})();
