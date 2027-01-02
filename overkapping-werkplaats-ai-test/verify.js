
const { chromium } = require('/workspace/qa-tools/node_modules/playwright');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const out = '/workspace/tuinoverkapping/werkplaats_screenshots/';
const tag = process.argv[3] || 'local';
(async () => {
  const browser = await chromium.launch();
  const res = {};
  async function page(w, h) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(String(e)));
    const resp = await p.goto(url, { waitUntil: 'networkidle' });
    return { p, errs, status: resp.status(), ctx };
  }
  async function metrics(p) {
    return p.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight, scrollWidth: document.documentElement.scrollWidth,
      bodyScrollHeight: document.body.scrollHeight, bodyScrollWidth: document.body.scrollWidth,
      innerHeight: window.innerHeight, innerWidth: window.innerWidth,
      progress: document.getElementById('progressText').textContent,
      checks: document.querySelectorAll('.tl-step.done .num').length,
      checkGlyphs: [...document.querySelectorAll('.tl-step.done .num')].map(e => e.textContent).join(''),
      current: (document.querySelector('.tl-step.current .lbl') || {}).textContent,
      title: document.title
    }));
  }
  // TV
  let { p, errs, status } = await page(1440, 900);
  res.tv_status = status;
  res.tv_steps = {};
  for (let s = 1; s <= 7; s++) {
    await p.click('.tl-step[data-step="' + s + '"]');
    await p.waitForTimeout(150);
    res.tv_steps[s] = await metrics(p);
    if (tag !== 'local') {}
    await p.screenshot({ path: out + tag + '_tv_1440_step' + s + '.png' });
  }
  await p.click('.tl-step[data-step="1"]');
  await p.screenshot({ path: out + (tag === 'live' ? 'tv_1440_step1.png' : 'local_tv_1440_step1.png') });
  res.tv_errors = errs;

  // iPad
  let ip = await page(1024, 768);
  p = ip.p;
  await p.click('.tl-step[data-step="3"]');
  await p.waitForTimeout(150);
  res.ipad_step3 = await metrics(p);
  await p.screenshot({ path: out + (tag === 'live' ? 'ipad_1024_step3_wanden.png' : 'local_ipad_1024_step3_wanden.png') });
  res.ipad_steps = {};
  for (let s = 1; s <= 7; s++) {
    await p.click('.tl-step[data-step="' + s + '"]');
    await p.waitForTimeout(120);
    res.ipad_steps[s] = await metrics(p);
    await p.screenshot({ path: out + tag + '_ipad_1024_step' + s + '.png' });
  }
  // complete 1-4
  await p.evaluate(() => localStorage.clear());
  await p.goto(url.split('#')[0] + '#stap-1', { waitUntil: 'networkidle' });
  await p.reload({ waitUntil: 'networkidle' });
  for (let s = 1; s <= 4; s++) {
    await p.click('.tl-step[data-step="' + s + '"]');
    await p.click('#btnDone');
    await p.waitForTimeout(120);
  }
  await p.click('.tl-step[data-step="5"]');
  await p.waitForTimeout(150);
  res.ipad_step5_checked = await metrics(p);
  await p.screenshot({ path: out + (tag === 'live' ? 'ipad_1024_step5_dak_checked.png' : 'local_ipad_1024_step5_dak_checked.png') });
  // persistence
  await p.reload({ waitUntil: 'networkidle' });
  res.persist = await metrics(p);
  res.ipad_errors = ip.errs;

  // TV mode on ipad and tv
  await p.click('#btnTv');
  res.ipad_tvmode_steps = {};
  for (let s = 1; s <= 7; s++) {
    await p.click('.tl-step[data-step="' + s + '"]');
    await p.waitForTimeout(100);
    res.ipad_tvmode_steps[s] = await metrics(p);
  }
  await p.screenshot({ path: out + tag + '_ipad_tvmode_step7.png' });

  // mobile
  let mb = await page(390, 664);
  p = mb.p;
  res.mobile = await metrics(p);
  res.mobile_steps = {};
  for (let s = 1; s <= 7; s++) {
    await p.click('.tl-step[data-step="' + s + '"]');
    await p.waitForTimeout(100);
    const m = await metrics(p);
    res.mobile_steps[s] = { scrollWidth: m.scrollWidth, innerWidth: m.innerWidth, bodyScrollWidth: m.bodyScrollWidth };
  }
  await p.click('.tl-step[data-step="1"]');
  await p.screenshot({ path: out + (tag === 'live' ? 'mobile_390.png' : 'local_mobile_390.png'), fullPage: false });
  res.mobile_errors = mb.errs;

  // print pdf
  let pr = await page(1024, 768);
  await pr.p.evaluate(() => { document.getElementById('btnPrint').click; });
  await pr.p.emulateMedia({ media: 'print' });
  await pr.p.evaluate(() => document.getElementById('btnPrint').click());
  await pr.p.pdf({ path: out + tag + '_print.pdf', preferCSSPageSize: true, printBackground: true });
  await browser.close();
  console.log(JSON.stringify(res, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
