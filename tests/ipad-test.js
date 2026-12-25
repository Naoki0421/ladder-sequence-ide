// iPad の大きさと指の操作での確認。 node ipad-test.js http://localhost:8123/
const { chromium } = require('playwright'), A = require('assert'), U = process.argv[2];
(async () => {
  const b = await chromium.launch(), err = [];
  const mk = async (w, h, wide) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const g = await c.newPage(); g.on('pageerror', e => err.push(e.message)); await g.goto(U, { waitUntil: 'domcontentloaded' }); if (wide) await g.addStyleTag({ content: ':root{--ui:IPAGothic,sans-serif!important}' }); await g.waitForTimeout(400); return g; };
  for (const [n, w, h] of [['land', 1080, 740], ['old', 1024, 698], ['port', 820, 1106], ['mini', 744, 1059], ['land-w', 1080, 740], ['old-w', 1024, 698], ['port-w', 820, 1106], ['mini-w', 744, 1059]]) { // -w は、iPadの文字のように全角がそろう幅広の書体
    const g = await mk(w, h, n.endsWith('-w'));
    A.equal(await g.evaluate(() => document.documentElement.scrollWidth), w);
    A(await g.evaluate(() => { const l = document.getElementById('lad'); return l.scrollWidth <= l.clientWidth; }), n + ' ladder fits'); // 押すところは、どれも縦44px以上・横36px以上
    const small = await g.evaluate(() => [...document.querySelectorAll('button,select,label.ck')].filter(e => e.offsetParent).map(e => [e.id || e.dataset.a || e.dataset.v || e.dataset.o || e.textContent, e.offsetWidth, e.offsetHeight]).filter(([, w, h]) => w < 36 || h < 44)); A.deepEqual(small, []);
    const rows = await g.evaluate(() => { const m = {}; for (const e of document.querySelectorAll('#tools button')) if (e.offsetParent) { const r = e.getBoundingClientRect(); (m[Math.round(r.top)] ||= []).push(r); } return Object.values(m).map(a => [Math.min(...a.map(r => r.left)), Math.max(...a.map(r => r.right))]); });
    A.equal(rows.length, w > 1000 ? 1 : 2, n + ' toolbar rows'); A(rows.every(([a, b]) => a < 1 && b > w - 1 && b < w + 1), n + ' toolbar filled ' + rows);
    A(await g.evaluate(() => document.getElementById('ins').offsetHeight < 50), n + ' settings one line');
    A(await g.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('#board .dv')].every(x => x.getBoundingClientRect().bottom <= Math.min(b.bottom, innerHeight) + 1 && x.getBoundingClientRect().top < b.top + 60); }), n + ' panel one row');
    A(await g.evaluate(() => { const h = document.querySelector('header'); return h.lastElementChild.getBoundingClientRect().right <= innerWidth + 1 && h.offsetHeight < 50; }), n + ' header');
    await g.tap('[data-o=X0]'); await g.waitForTimeout(150); await g.screenshot({ path: `/tmp/${n}.png` });
    await g.tap('#lad [data-p="1,0,0"]'); A.match(await g.locator('#ins').textContent(), /a接点/); A.equal(await g.locator('#dl').inputValue(), 'Y');
    // 拡大・縮小。ボタン、全体表示、2本指
    A(await g.evaluate(() => [...document.querySelectorAll('.vh')].every(v => v.scrollWidth <= v.clientWidth && v.offsetHeight < 50)), n + ' zoom buttons fit');
    const svgW = k => g.evaluate(k => document.querySelector(`#${k} svg`).getBoundingClientRect().width, k), pc = k => g.locator(`[data-z=${k}] .pc`).textContent();
    for (const k of ['lad', 'seq']) {
      const w0 = await svgW(k); await g.tap(`[data-z=${k}] [data-s=in]`); A.equal(await pc(k), '125%'); A(Math.abs(await svgW(k) / w0 - 1.25) < .02);
      await g.tap(`[data-z=${k}] [data-s=fit]`); A(await g.evaluate(k => { const e = document.getElementById(k); return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1; }, k), n + ' fit ' + k + ' ' + await pc(k));
      if (n === 'port') await g.screenshot({ path: `/tmp/fit-${k}.png` });
      await g.tap(`[data-z=${k}] [data-s=one]`); A.equal(await pc(k), '100%');
      const c = await g.context().newCDPSession(g), r = await g.locator('#' + k).boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, was = await g.locator('#ins').textContent();
      const T = (type, d) => c.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: cx - d, y: cy, id: 0 }, { x: cx + d, y: cy, id: 1 }] : [] });
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 40, y: cy, id: 0 }] }); await g.evaluate(() => document.getElementById('ori').click()); await g.evaluate(() => document.getElementById('ori').click()); // 触っている間に描き直す
      await T('touchStart', 40); for (const d of [50, 60, 70, 80]) { await T('touchMove', d); await g.waitForTimeout(20); }
      await T('touchEnd'); A(Math.abs(parseInt(await pc(k)) - 200) <= 6, n + ' pinch ' + k + ' ' + await pc(k)); A.equal(await g.locator('#ins').textContent(), was); A.equal(await g.evaluate(() => visualViewport.scale), 1);
      if (n === 'port') await g.screenshot({ path: `/tmp/big-${k}.png` });
      await g.tap(`[data-z=${k}] [data-s=one]`);
    }
    // 色の切りかえ。読み込み直しても残る
    const bgs = () => g.evaluate(() => ['body', 'header', '#tools', '#say', '#stat'].map(q => getComputedStyle(document.querySelector(q)).backgroundColor.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0) / 3));
    A((await bgs()).every(v => v > 150)); await g.tap('#theme'); A((await bgs()).every(v => v < 90), n + ' dark ' + await bgs()); await g.reload({ waitUntil: 'domcontentloaded' }); await g.waitForTimeout(200); A((await bgs()).every(v => v < 90));
    await g.screenshot({ path: `/tmp/${n}-dark.png` }); A.match(await g.getAttribute('#theme', 'aria-label'), /ホワイト/); await g.tap('#theme'); A((await bgs()).every(v => v > 150));
    if (n === 'old') { A(await g.evaluate(() => document.getElementById('tools').offsetHeight < 50), 'toolbar 1024'); }
    if (n === 'land') {
      A(await g.evaluate(() => document.getElementById('tools').offsetHeight < 50), 'toolbar one line'); await g.screenshot({ path: '/tmp/landed.png' });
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
