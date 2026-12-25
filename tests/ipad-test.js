// iPad の大きさと指の操作での確認。 node ipad-test.js http://localhost:8123/
const { chromium } = require('playwright'), A = require('assert'), U = process.argv[2];
(async () => {
  const b = await chromium.launch(), err = [];
  const mk = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const g = await c.newPage(); g.on('pageerror', e => err.push(e.message)); await g.goto(U, { waitUntil: 'domcontentloaded' }); await g.waitForTimeout(400); return g; };
  for (const [n, w, h] of [['land', 1080, 740], ['old', 1024, 698], ['port', 820, 1106], ['mini', 744, 1059]]) {
    const g = await mk(w, h);
    A.equal(await g.evaluate(() => document.documentElement.scrollWidth), w);
    A(await g.evaluate(() => { const l = document.getElementById('lad'); return l.scrollWidth <= l.clientWidth; }), n + ' ladder fits'); await g.tap('[data-o=X0]'); await g.waitForTimeout(150); await g.screenshot({ path: `/tmp/${n}.png` });
    await g.tap('#lad [data-p="1,0,0"]'); A(!(await g.locator('#ins').isVisible())); A.match(await g.locator('#ins').textContent(), /a接点/); A.equal(await g.locator('#dl').inputValue(), 'Y');
    if (n === 'old') { await g.tap('#ed'); A(await g.evaluate(() => document.getElementById('edit').lastElementChild.getBoundingClientRect().right <= innerWidth), 'toolbar 1024'); }
    if (n === 'land') {
      await g.tap('#ed'); await g.waitForTimeout(100); A(await g.evaluate(() => { const e = document.getElementById('edit'); return e.offsetHeight < 60 && e.lastElementChild.getBoundingClientRect().right <= innerWidth; }), 'toolbar one line'); await g.screenshot({ path: '/tmp/landed.png' });
      await g.fill('#gn', '配るテスト'); await g.locator('#gn').blur(); await g.tap('#file'); await g.waitForTimeout(300); await g.screenshot({ path: '/tmp/give.png' });
      const url = await g.locator('#url').inputValue(); console.log('link length', url.length); A(await g.locator('#qr svg').count());
      const k = await mk(w, h); await k.goto(url); await k.reload(); 
      const k2 = await mk(w, h); await k2.goto('about:blank'); await k2.goto(url); await k2.waitForTimeout(400); A.match(await k2.locator('#lad').textContent(), /配るテスト/); A(!k2.url().includes('#z'));
      const k3 = await mk(w, h); await k3.goto(U + '#l=star'); await k3.waitForTimeout(300); A.match(await k3.locator('#now').textContent(), /スター/);
      const [d] = await Promise.all([g.waitForEvent('download'), g.tap('#save')]); console.log(d.suggestedFilename()); const f = '/tmp/d.json'; await d.saveAs(f);
      await k3.tap('#file'); await k3.setInputFiles('#fi', f); await k3.waitForTimeout(200); A.match(await k3.locator('#lad').textContent(), /配るテスト/);
      // オフライン
      await k3.waitForFunction(() => navigator.serviceWorker.controller); await k3.context().setOffline(true); await k3.reload({ waitUntil: 'domcontentloaded' }); await k3.waitForTimeout(400); A(await k3.locator('#lad svg').count()); console.log('offline ok');
      // 両手で同時押し
      const t = await mk(w, h); await t.tap('#menu'); await t.tap('[data-id=andor]'); const c = await t.context().newCDPSession(t), p = []; for (const x of ['X0', 'X1']) { const r = await t.locator(`[data-o=${x}]`).boundingBox(); p.push({ x: r.x + 40, y: r.y + 30, id: p.length }); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await t.waitForTimeout(200); A(await t.locator('[data-o=Y0].on').count()); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await t.waitForTimeout(200); A(!(await t.locator('[data-o=Y0].on').count())); console.log('two hands ok');
    }
  }
  A.deepEqual(err, []); console.log('all ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
