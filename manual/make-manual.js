// 取扱説明書を作る。画面の写真は、説明どおりに本物のアプリを動かして撮るので、手順がまちがっていれば途中で止まる
// node manual/make-manual.js で 取扱説明書.docx ができる。文章は text.js （npm i --no-save playwright docx のあと）
// PDFは soffice --headless --convert-to pdf 取扱説明書.docx。書体は BIZ UDPゴシック
const { chromium } = require('playwright'), A = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), APP = 'file://' + path.join(root, 'index.html'), URL_ = 'https://naoki0421.github.io/ladder-sequence-ide/';
(async () => {
  const b = await chromium.launch(), img = {};
  const page = async (w, h, o = {}) => { const g = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...o })).newPage(); await g.goto(APP, { waitUntil: 'load' }); await g.evaluate(() => document.fonts.ready); await g.waitForTimeout(300); return g; };
  const shot = async (g, n, clip) => { const v = clip || g.viewportSize(); img[n] = { data: await g.screenshot({ type: 'png', clip }), w: v.width, h: v.height }; };
  const box = (g, q) => g.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, q);
  const on = async (g, d) => await g.locator(`[data-o=${d}].on`).count() > 0;
  const tapKey = async (g, k) => { await g.keyboard.down(k); await g.waitForTimeout(200); await g.keyboard.up(k); await g.waitForTimeout(250); };
  const mark = (g, list) => g.evaluate(list => { for (const [n, q, dx = 0, dy = 0] of list) { const r = document.querySelector(q).getBoundingClientRect(), e = document.createElement('div'); e.className = 'mk'; e.textContent = n; e.style.cssText = `position:fixed;left:${r.x + dx - 13}px;top:${r.y + dy - 13}px;width:26px;height:26px;border-radius:50%;background:#0f3246;color:#fff;font:700 15px/26px var(--ui);text-align:center;z-index:99;box-shadow:0 0 0 2px #fff`; document.body.append(e); } }, list);

  // 画面の見かた
  let g = await page(1440, 900);
  await g.locator('body').click({ position: { x: 700, y: 640 } }); await tapKey(g, '1'); A(await on(g, 'Y0')); A(await on(g, 'Y1')); A(await on(g, 'Y2'));
  await shot(g, 'run', await g.evaluate(() => { const r = document.getElementById('views').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
  await mark(g, [['1', '#side', 185, 22], ['2', '#vt', 350, 19], ['3', '#theme', -16, 19], ['4', '#edit', 880, 19], ['5', '#ctl', -20, 19], ['6', '#ins', 900, 19], ['7', '#say', 900, 32], ['8', '#v-lad', 330, 70], ['9', '#v-seq', 330, 70], ['10', '#board', 510, 60], ['11', '#chart', 500, 60]]);
  await shot(g, 'all'); await g.evaluate(() => document.querySelectorAll('.mk').forEach(e => e.remove()));
  await tapKey(g, '2'); A(!(await on(g, 'Y0')));

  // 図記号
  const sym = async (n, l, q) => { await g.click(`[data-id=${l}]`); await g.click('#reset'); await g.click('#lad [data-p="0,0,2"]'); await g.waitForTimeout(80); await shot(g, n, await box(g, q)); };
  await sym('s_no', 'ab', '#lad [data-p="0,0,0"]'); await sym('s_nc', 'ab', '#lad [data-p="1,0,0"]'); await sym('s_out', 'ab', '#lad [data-p="0,0,12"]');
  await sym('q_no', 'ab', '#seq [data-p="0,0,0"]'); await sym('q_nc', 'ab', '#seq [data-p="1,0,0"]');
  await sym('q_mc', 'hold', '#seq [data-p="0,0,12"]'); await sym('q_m', 'hold', '#seq [data-p="1,0,12"]'); await sym('q_sl', 'hold', '#seq [data-p="2,0,12"]');
  await sym('q_t', 'delay', '#seq [data-p="1,0,12"]'); await sym('q_tc', 'delay', '#seq [data-p="2,0,0"]'); await sym('s_t', 'delay', '#lad [data-p="1,0,12"]');

  // 自己保持を、説明の手順どおりに作る
  const lad = async n => { const v = await box(g, '#v-lad'), t = await box(g, '#ins'); await shot(g, n, { x: t.x, y: t.y, width: v.width, height: v.y + 270 - t.y }); };
  await g.click('#new'); await g.click('#lad [data-p="0,0,0"]'); await g.click('[data-a=no]'); await g.fill('#in', '始動'); await g.locator('#in').blur(); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'X0'); await lad('b1');
  await g.click('[data-a=or]'); await g.selectOption('#dl', 'Y'); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'Y0'); await lad('b2');
  await g.click('#lad [data-p="0,0,1"]'); await g.click('[data-a=nc]'); await g.selectOption('#dn', '1'); await g.fill('#in', '停止'); await g.locator('#in').blur(); await lad('b3');
  await g.click('[data-a=coil]'); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'Y0'); await lad('b4');
  await g.click('#lad [data-p="0,0,2"]'); await tapKey(g, '1'); A(await on(g, 'Y0'), '自己保持'); await tapKey(g, '2'); A(!(await on(g, 'Y0')), '停止');
  // つづき: タイマを足す
  await g.click('[data-a=add]'); await g.click('[data-a=no]'); await g.selectOption('#dl', 'Y'); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'Y0'); await g.click('[data-a=timer]'); await g.fill('#ip', '2'); await g.locator('#ip').blur();
  await g.click('[data-a=add]'); await g.click('[data-a=no]'); await g.selectOption('#dl', 'T'); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'T0'); await g.click('[data-a=lamp]'); A.equal(await g.inputValue('#dl') + await g.inputValue('#dn'), 'Y1');
  await g.click('#lad [data-p="0,0,2"]'); await tapKey(g, '1'); A(!(await on(g, 'Y1'))); await g.waitForTimeout(2300); A(await on(g, 'Y1'), 'タイマ'); await g.evaluate(() => document.activeElement.blur());
  const v = await box(g, '#views'); await shot(g, 'timer', v); await shot(g, 'chart', await box(g, '#p-op')); await tapKey(g, '2'); A(!(await on(g, 'Y1')));

  // お題
  await g.click('[data-id=q-fr]'); await g.setViewportSize({ width: 1000, height: 860 }); await g.click('#hint'); await g.click('#judge'); A(await g.locator('#res .ng').count()); const s = await box(g, '#say'); await shot(g, 'task', s);
  await g.click('#lad [data-p="0,0,12"]'); await g.click('#ot [data-v=lint]'); A.match(await g.textContent('#p-lint'), /電気が来るのは/);
  // iPadの縦
  const p = await page(820, 1106, { hasTouch: true, isMobile: true }); await p.tap('#theme'); await shot(p, 'dark'); 
  await p.evaluate(s => document.head.append(Object.assign(document.createElement('script'), { textContent: s })), fs.readFileSync(path.join(root, 'qrcode.js'), 'utf8'));
  const qr = await p.evaluate(u => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }, URL_);

  const q = await b.newPage({ viewport: { width: 400, height: 400 } }); await q.setContent(`<body style="margin:0">${qr.replace('<svg', '<svg style="width:400px;height:400px;display:block"')}</body>`); await shot(q, 'qr');
  fs.writeFileSync(path.join(root, '取扱説明書.docx'), await require('./text.js')(img, URL_));
  await b.close(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
