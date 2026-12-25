// 画面。計算は engine.js、例題は lessons.js
{
const E = window.Engine, L = window.Lessons, { COLS } = E;
const $ = i => document.getElementById(i);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clone = o => JSON.parse(JSON.stringify(o));
const KEY = 'ladder-ide-1';

let P, lid = 'hold', sel = { i: 0, r: 0, c: 0 }, S = E.newState(), pressed = {}, running = true;
let view = 'both', ori = 'v', tab = 'op', undo = [], redo = [], hist = [], results = null, hint = false, sig = '', editing = false;
const zoom = { lad: 1, seq: 1 }, ZMIN = .2, ZMAX = 3;
const lesson = () => L.examples.concat(L.tasks).find(x => x.id === lid);
const isTask = () => L.tasks.some(x => x.id === lid);

try {
  const j = JSON.parse(localStorage.getItem(KEY));
  if (j) { P = E.normalize(j.p); lid = j.lid; if (j.ori === 'h') ori = 'h'; if (['both', 'lad', 'seq'].includes(j.view)) view = j.view; for (const k in zoom) if (j.zoom?.[k] >= ZMIN && j.zoom[k] <= ZMAX) zoom[k] = j.zoom[k]; }
} catch { /* 保存が読めないときは例題から */ }
P = P || clone(lesson().p);
editing = isTask() || !lesson();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ p: P, lid, ori, view, zoom })); } catch { /* 保存できない環境 */ } };

/* ---------- 編集 ---------- */
const lastCol = () => E.shown(P) - 1;
const cellAt = s => { const w = P.rungs[s.i]?.rows[s.r]; return !w ? null : s.c === COLS ? w.o : w.c[s.c]; };
function fixSel() {
  sel.i = Math.max(0, Math.min(sel.i, P.rungs.length - 1));
  sel.r = Math.max(0, Math.min(sel.r, P.rungs[sel.i].rows.length - 1));
  if (sel.c < COLS) sel.c = Math.min(sel.c, lastCol());
}
function edit(fn) {
  const before = JSON.stringify({ p: P, lid });
  if (fn() === false) return;
  if (JSON.stringify({ p: P, lid }) !== before) { undo.push(before); if (undo.length > 100) undo.shift(); redo = []; }
  results = null; changed();
}
function changed() { fixSel(); E.dropStale(P, S); if (!running) S.flow = null; E.readInputs(P, S, pressed); keep(); drawAll(); }
function travel(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify({ p: P, lid }));
  const j = JSON.parse(from.pop()), other = j.lid !== lid; P = j.p; lid = j.lid; results = null;
  if (other) resetSim(); changed();
}
function resetSim() { S = E.newState(); pressed = {}; hist = []; E.readInputs(P, S, pressed); }
function open(p, id) {
  edit(() => { P = clone(p); lid = id; sel = { i: 0, r: 0, c: 0 }; resetSim(); });
  hint = false; editing = isTask() || !lesson(); if (innerWidth <= 1200) fold(true); drawAll();
}
const freeCoil = L => { const u = new Set(P.rungs.flatMap(g => g.rows.map(w => w.o?.d))); for (let n = 0; n < E.LIMIT[L]; n++) if (!u.has(L + n)) return L + n; return L + '0'; };
// どこにもつながらない縦線と、からの行を片づける
function tidy(g) {
  for (let r = g.rows.length - 1; r > 0; r--) {
    const w = g.rows[r];
    if (w.o || w.c.some(Boolean)) continue;
    const last = r === g.rows.length - 1;
    g.rows[r - 1].v = g.rows[r - 1].v.map((x, c) => !last && x && w.v[c] ? 1 : 0);
    g.rows.splice(r, 1);
  }
  const side = (r, c) => { const w = g.rows[r]; return !!(w.c[c - 1] || (c < COLS ? w.c[c] : w.o)); };
  for (let go = true; go;) {
    go = false;
    for (let r = 0; r < g.rows.length - 1; r++) for (let c = 1; c <= COLS; c++) if (g.rows[r].v[c]) {
      const up = side(r, c) || (r > 0 && g.rows[r - 1].v[c]), dn = side(r + 1, c) || g.rows[r + 1].v[c];
      if (!up || !dn) { g.rows[r].v[c] = 0; go = true; }
    }
  }
}
const actions = {
  no: g => put(g, 'no'), nc: g => put(g, 'nc'),
  w(g, w) { if (sel.c === COLS) return false; if (sel.c === lastCol()) { for (let c = sel.c; c < COLS; c++) w.c[c] = { t: 'w' }; sel.c = COLS; } else w.c[sel.c++] = { t: 'w' }; },
  coil: (g, w) => load(g, w, 'mc'), motor: (g, w) => load(g, w, 'm'), lamp: (g, w) => load(g, w, 'sl'), timer: (g, w) => load(g, w, 'tlr'),
  ser(g, w) {
    let c = sel.c;
    // コイルを選んでいるときは、その行の最後の接点のとなりに足す
    if (c === COLS) { c = COLS - 1; while (c > 0 && !w.c[c]?.d) c--; if (!w.c[c]?.d) { sel.c = 0; return put(g, 'no'); } }
    if (!w.c[c]?.d) { sel.c = c; return put(g, 'no', nextX(g)); }
    const d = nextX(g), p = E.series(g, sel.r, c, { t: 'no', d });
    if (p < 0) return say(`直列は${COLS}個までです`);
    E.dev(P, d); sel.c = p;
  },
  or(g) {
    if (sel.c === COLS) return say('並列にしたい接点を選んでから押してください');
    if (g.rows.length >= 8) return say('1つの回路は8行までです');
    const n = E.newRow(), a = g.rows[sel.r], d = cellAt(sel)?.d || 'X0';
    n.v = a.v.slice(); E.dev(P, d); n.c[sel.c] = { t: 'no', d };
    if (sel.c > 0) a.v[sel.c] = 1; a.v[sel.c + 1] = 1;
    g.rows.splice(sel.r + 1, 0, n); sel.r++;
  },
  v(g, w) {
    const c = sel.c >= lastCol() ? COLS : sel.c + 1;
    if (sel.r === g.rows.length - 1) { if (g.rows.length >= 8) return say('1つの回路は8行までです'); g.rows.push(E.newRow()); }
    w.v[c] = w.v[c] ? 0 : 1; if (!w.v[c]) tidy(g);
  },
  del(g, w) {
    if (sel.c === COLS) w.o = null;
    else if (sel.r === 0 && w.c[sel.c]?.d) w.c[sel.c] = { t: 'w' };
    else for (let c = sel.c, end = sel.c === lastCol() ? COLS : c + 1; c < end; c++) w.c[c] = null;
    tidy(g);
  },
  add() { if (P.rungs.length >= 60) return say('回路は60個までです'); P.rungs.splice(sel.i + 1, 0, E.newRung()); sel = { i: sel.i + 1, r: 0, c: 0 }; },
  cut() { P.rungs.splice(sel.i, 1); if (!P.rungs.length) P.rungs.push(E.newRung()); sel.r = 0; },
  up() { move(-1); }, down() { move(1); }
};
// 負荷を置く。同じ仲間（YどうしやTどうし）なら番号はそのままで、種類だけを変える
function load(g, w, k) {
  sel.c = COLS;
  const L = k === 'tlr' ? 'T' : 'Y', now = w.o?.d[0];
  if (now === L) E.dev(P, w.o.d).k = k;
  else if (now !== 'M' || k !== 'mc') {
    const d = freeCoil(L); if (!used().includes(d)) delete P.devs[d];
    E.dev(P, d).k = k; w.o = { t: 'out', d };
  }
  for (let c = COLS - 1; c >= 0 && !w.c[c] && !(g.rows[sel.r].v[c + 1] || g.rows[sel.r - 1]?.v[c + 1]); c--) w.c[c] = { t: 'w' };
}
// この回路でまだ使っていない入力。インターロックの接点などを足すときの、最初の番号
const nextX = g => { const u = new Set(g.rows.flatMap(w => w.c.map(e => e?.d))); for (let n = 0; n < E.LIMIT.X; n++) if (!u.has('X' + n)) return 'X' + n; return 'X0'; };
function put(g, t, d0 = 'X0') {
  const w = g.rows[sel.r];
  if (sel.c === COLS) return say('右はしはコイルの場所です。接点は、左のマスに置いてください');
  const d = w.c[sel.c]?.d || d0; E.dev(P, d); w.c[sel.c] = { t, d };
}
function move(n) { const j = sel.i + n; if (j < 0 || j >= P.rungs.length) return; const [g] = P.rungs.splice(sel.i, 1); P.rungs.splice(j, 0, g); sel.i = j; }
const act = a => { edit(() => actions[a](P.rungs[sel.i], P.rungs[sel.i].rows[sel.r])); $('lad').querySelector('.pick1')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
let sayT = 0;
function say(m) { $('stat').textContent = m; sayT = Date.now() + 5000; return false; }
function arrow(k) {
  if (k === 'ArrowLeft') sel.c = sel.c === COLS ? lastCol() : Math.max(0, sel.c - 1);
  if (k === 'ArrowRight') sel.c = sel.c >= lastCol() ? COLS : sel.c + 1;
  if (k === 'ArrowDown') { if (sel.r < P.rungs[sel.i].rows.length - 1) sel.r++; else if (sel.i < P.rungs.length - 1) { sel.i++; sel.r = 0; } }
  if (k === 'ArrowUp') { if (sel.r > 0) sel.r--; else if (sel.i > 0) { sel.i--; sel.r = P.rungs[sel.i].rows.length - 1; } }
  drawIns(); drawPics();
  $('lad').querySelector('.pick1')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ---------- 図を描く ---------- */
const ln = (x1, y1, x2, y2, on, k = '') => `<line class="w ${on ? 'on' : ''} ${k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
// 電流の粒。座標にそろえて並べ、線のつなぎ目でも流れが途切れないようにする。i の符号が向き
const fl = (x1, y1, x2, y2, i) => {
  if (!i || !showFlow) return '';
  if (i < 0) [x1, y1, x2, y2] = [x2, y2, x1, y1];
  const a = x1 === x2 ? y1 : x1, fwd = x1 === x2 ? y2 > y1 : x2 > x1;
  return `<line class="fl" style="--o:${(((fwd ? a : -a) % 16) + 16) % 16}px" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
};
let showFlow = true;
const memo = new Map(), none = { h: [], v: [], o: [] };
function amps(g, i) {
  const f = S.flow?.[i]; if (!f || f.on.length !== g.rows.length) return none;
  const k = JSON.stringify([f, g.rows]); let m = memo.get(i);
  if (m?.k !== k) memo.set(i, m = { k, a: E.currents(g, f) });
  return m.a;
}
const phase = () => `--ph:-${Math.round(performance.now() % 700)}ms`;
const tx = (x, y, s, k = 's', a = 'middle') => `<text x="${x}" y="${y}" class="${k}" text-anchor="${a}">${esc(s)}</text>`;
const short = (s, n = 6) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const secs = v => (v / 1000).toFixed(1);
const selDev = () => cellAt(sel)?.d;
const isSel = (i, r, c) => sel.i === i && sel.r === r && sel.c === c;
const amount = d => d[0] === 'T' ? `${secs(S.acc[d] || 0)}/${secs(E.dev(P, d).p * 100)}秒` : d[0] === 'C' ? `${S.cnt[d] || 0}/${E.dev(P, d).p}回` : '';
const live = (i, r, c) => !!S.flow?.[i]?.on[r]?.[c];
const closed = (i, r, c, e) => S.flow?.[i]?.seen[r] ? S.flow[i].seen[r][c] : E.conduct(e, S.bits);
const joints = (g, r, c) => { const w = g.rows[r]; return !!w.c[c - 1] + !!(c < COLS ? w.c[c] : w.o) + !!w.v[c] + !!(r > 0 && g.rows[r - 1].v[c]); };
const hit = (i, r, c, x, y, w, h) => `<rect class="hit" data-p="${i},${r},${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

// 100% は、図の場所の幅に合わせた大きさ。--z はその何倍かで、CSSの変数なので描き直しても変わらない
const wide = (W, min) => `width:calc(clamp(${Math.round(W * min)}px,100%,${Math.round(W * 1.25)}px)*var(--z));height:auto;`;
function drawLadder() {
  const n = E.shown(P), cw = 74, ch = 74, x0 = 30, xc = x0 + n * cw, W = xc + 92, D = selDev();
  let y = 6, o = '';
  P.rungs.forEach((g, i) => {
    const top = y, I = amps(g, i); let fo = ''; y += 24;
    o += tx(x0 + 8, top + 16, g.note || `回路${i + 1}`, 'note', 'start') + tx(13, y + 40, i + 1);
    g.rows.forEach((w, r) => {
      const Y = y + r * ch + 35;
      for (let c = 0; c < n; c++) {
        const x = x0 + c * cw, e = w.c[c], a = live(i, r, c), b = a && closed(i, r, c, e), m = x + cw / 2;
        if (e?.d && e.d === D) o += `<rect class="same" x="${x + 4}" y="${Y - 29}" width="${cw - 8}" height="58"/>`;
        if (!e) o += `<circle class="pt" cx="${m}" cy="${Y}" r="2"/>`;
        else if (e.t === 'w') o += ln(x, Y, x + cw, Y, a);
        else {
          const k = closed(i, r, c, e);
          o += ln(x, Y, m - 8, Y, a) + ln(m + 8, Y, x + cw, Y, b) + ln(m - 8, Y - 12, m - 8, Y + 12, k && running) + ln(m + 8, Y - 12, m + 8, Y + 12, k && running);
          if (e.t === 'nc') o += ln(m - 13, Y + 13, m + 13, Y - 13, k && running);
          o += tx(m, Y - 16, e.d, 'd') + tx(m, Y + 27, short(E.dev(P, e.d).n, 5));
        }
        fo += fl(x, Y, x + cw, Y, I.h[r]?.[c]);
        if (isSel(i, r, c)) o += `<rect class="pick1" x="${x + 2}" y="${Y - 30}" width="${cw - 4}" height="60"/>`;
        o += hit(i, r, c, x, Y - 35, cw, ch);
      }
      for (let c = 1; c <= COLS; c++) {
        if (c >= n && c < COLS) continue;
        const x = x0 + Math.min(c, n) * cw;
        if (w.v[c]) { o += ln(x, Y, x, Y + ch, live(i, r, c)); fo += fl(x, Y, x, Y + ch, I.v[r]?.[c]); }
        if (joints(g, r, c) > 2) o += `<circle class="dot ${live(i, r, c) ? 'on' : ''}" cx="${x}" cy="${Y}" r="3.5"/>`;
      }
      const m = xc + 46;
      if (w.o) {
        const d = w.o.d, on = live(i, r, COLS), hot = !!S.bits[d];
        if (d === D) o += `<rect class="same" x="${xc + 4}" y="${Y - 29}" width="86" height="58"/>`;
        o += ln(xc, Y, m - 20, Y, on) + ln(m + 20, Y, W, Y, on) + `<circle class="w f ${hot && running ? 'on' : ''}" cx="${m}" cy="${Y}" r="15"/>`;
        o += `<rect class="f" x="${m - 8}" y="${Y - 18}" width="16" height="36"/>` + ln(m - 20, Y, m - 15, Y, on) + ln(m + 15, Y, m + 20, Y, on);
        fo += fl(xc, Y, m - 17, Y, I.o[r]) + fl(m + 17, Y, W, Y, I.o[r]);
        const op = w.o.t === 'set' ? 'S' : w.o.t === 'rst' ? 'R' : d[0] === 'T' || d[0] === 'C' ? d[0] : '';
        if (op) o += tx(m, Y + 5, op, 'd');
        o += tx(m, Y - 18, d, 'd' + (hot && running ? ' on' : '')) + tx(m, Y + 28, (w.o.t === 'out' && amount(d)) || short(E.dev(P, d).n));
      } else o += `<circle class="pt" cx="${m}" cy="${Y}" r="2"/>`;
      if (isSel(i, r, COLS)) o += `<rect class="pick1" x="${xc + 2}" y="${Y - 30}" width="88" height="60"/>`;
      o += hit(i, r, COLS, xc, Y - 35, 92, ch);
    });
    o += fo; y += g.rows.length * ch + 12;
  });
  return `<svg viewBox="0 0 ${W + 6} ${y}" style="${wide(W, n > 6 ? .74 : .66)}${phase()}">${ln(x0, 22, x0, y - 6, running)}${ln(W, 22, W, y - 6)}${o}</svg>`;
}

// シーケンス図の記号。流れの向きを +x、縦書きの左側を -y として描き、向きに合わせて回す
function contactSym(e, dv, shut, a, b, half) {
  const nc = (e.t === 'nc') !== (dv.w === 'b');
  const tip = nc ? (shut ? 7 : 15) : (shut ? -5 : -14);
  const mid = tip * .5;
  let o = ln(-half, 0, -12, 0, a) + ln(14, 0, half, 0, b) + (nc ? ln(-12, 0, -12, 9, a) : '') + ln(14, 0, -14, tip, a && shut) + [-12, 14].map(x => `<circle class="dot ${(x < 0 ? a : b) ? 'on' : ''}" cx="${x}" r="2.6"/>`).join('');
  if (dv.k === 'bs') o += ln(0, mid, 0, -20, 0, 'dash') + `<path class="w" d="M-7-15V-20H7V-15"/>`;
  if (dv.k === 'cos') o += ln(0, mid, 0, -20, 0, 'dash') + `<path class="w" d="M-7-15V-20H7V-25"/>`;
  if (dv.k === 'ls') o += `<path class="w" d="M-7 ${tip * .75 - 1}L0 ${mid - 10}L4 ${tip * .36 - 1}"/>`;
  if (dv.k === 'tlr') o += ln(-2, mid, -2, -16) + ln(3, mid, 3, -16) + `<path class="w" d="M-9-12Q.5-22 10-12"/>`;
  return o;
}
function coilSym(o, k, on, a, half) {
  const box = `<rect class="w f ${on ? 'on' : ''}" x="-10" y="-17" width="20" height="34"/>`;
  let s = ln(-half, 0, -10, 0, a) + ln(10, 0, half, 0, a);
  if (o.t !== 'out') return s + box;
  if (k === 'sl') return s + `<circle class="w f ${on ? 'on' : ''}" r="13"/>` + ln(-9, -9, 9, 9, on) + ln(-9, 9, 9, -9, on) + ln(-13, 0, -10, 0, a) + ln(10, 0, 13, 0, a);
  if (k === 'm') return s + `<circle class="w f ${on ? 'on' : ''}" r="15"/>`;
  if (k === 'bz') return ln(-half, 0, -8, 0, a) + ln(8, 0, half, 0, a) + ln(-8, 0, -8, 8, a) + ln(8, 0, 8, 8, a) + `<path class="w f ${on ? 'on' : ''}" d="M-15 8H15A15 15 0 0 1-15 8Z"/>`;
  if (k === 'tlr') s += `<rect class="w f" x="-10" y="-31" width="20" height="14"/>` + ln(-10, -31, 10, -17) + ln(-10, -17, 10, -31);
  if (k === 'sv') s += `<path class="w" d="M-6-17V-26H6V-17"/>`;
  return s + box;
}
function drawSeq() {
  const V = ori === 'v', step = V ? 80 : 104, pitch = V ? 112 : 104, D = selDev(), half = step / 2, cs = V ? 84 : 96, bus = V ? 34 : 40;
  // どの行でも横線だけの列は、つめて描く
  const show = [];
  for (let c = 0; c < COLS; c++) show[c] = P.rungs.some(g => g.rows.some((w, r) => w.c[c]?.d || (!w.c[c] && c > 0 && (w.c[c - 1] || w.v[c] || g.rows[r - 1]?.v[c]) && ((c < COLS - 1 && w.c[c + 1]) || w.v[c + 1] || g.rows[r - 1]?.v[c + 1]))));
  if (!show.some(Boolean)) show[0] = true;
  const at = [bus]; for (let c = 0; c < COLS; c++) at[c + 1] = at[c] + (show[c] ? step : 0);
  const end = at[COLS] + cs;
  const pt = (al, ac) => V ? [ac, al] : [al, ac];
  const seg = (al1, ac1, al2, ac2, on) => ln(...pt(al1, ac1), ...pt(al2, ac2), on);
  const place = (al, ac, s) => { const [x, y] = pt(al, ac); return `<g transform="${V ? `matrix(0 1 1 0 ${x} ${y})` : `matrix(1 0 0 -1 ${x} ${y})`}">${s}</g>`; };
  const box = (al, ac, len, k) => { const [x, y] = pt(al - len / 2, ac - (V ? 34 : pitch / 2)); const q = ''; return V ? `<rect class="${k}" x="${x}" y="${y}" width="${pitch - 4}" height="${len}" ${q}/>` : `<rect class="${k}" x="${x}" y="${y}" width="${len}" height="${pitch - 4}" ${q}/>`; };
  const hitS = (i, r, c, al, ac, len) => { const [x, y] = pt(al - len / 2, ac - (V ? 34 : pitch / 2)); return V ? hit(i, r, c, x, y, pitch - 4, len) : hit(i, r, c, x, y, len, pitch - 4); };
  const label = (al, ac, a, b, n, on, up = 0) => {
    const [x, y] = pt(al, ac), k = 'd' + (on ? ' on' : '');
    if (V) return tx(x + 21, y - 9, a, k, 'start') + tx(x + 21, y + 6, b, 's', 'start') + (n ? tx(x + 21, y + 21, short(n, 5), 's', 'start') : '');
    return tx(x, y - 34 - up + (n ? 0 : 12), a + ' ' + b, k) + (n ? tx(x, y - 18 - up, short(n)) : '');
  };
  const flow = (al1, ac1, al2, ac2, i) => fl(...pt(al1, ac1), ...pt(al2, ac2), i);
  let ac = V ? 62 : 72, o = '', fo = '', farP = 0, farN = 0;
  P.rungs.forEach((g, i) => {
    const I = amps(g, i);
    g.rows.forEach((w, r) => {
      const A = ac + r * pitch;
      if (I.h[r]?.[0]) farP = A; if (I.o[r]) farN = A;
      for (let c = 0; c < COLS; c++) {
        const e = w.c[c]; if (!e) continue;
        const a = live(i, r, c), k = closed(i, r, c, e);
        if (show[c]) fo += flow(at[c], A, at[c + 1], A, I.h[r]?.[c]);
        if (!e.d) { if (show[c]) o += seg(at[c], A, at[c + 1], A, a); continue; }
        const m = at[c] + half, dv = E.dev(P, e.d);
        if (e.d === D) o += box(m, A, step - 6, 'same');
        o += place(m, A, contactSym(e, dv, k, a, a && k, half));
        if (isSel(i, r, c)) o += box(m, A, step - 4, 'pick1');
        o += label(m, A, E.sym(P, e.d), e.d, dv.n) + hitS(i, r, c, m, A, step);
      }
      if (w.v[0] === undefined) return;
      for (let c = 1; c <= COLS; c++) {
        if (w.v[c]) { o += seg(at[c], A, at[c], A + pitch, live(i, r, c)); fo += flow(at[c], A, at[c], A + pitch, I.v[r]?.[c]); }
        if (joints(g, r, c) > 2) { const [x, y] = pt(at[c], A); o += `<circle class="dot ${live(i, r, c) ? 'on' : ''}" cx="${x}" cy="${y}" r="3.5"/>`; }
      }
      if (w.o) {
        const m = at[COLS] + cs / 2, d = w.o.d, dv = E.dev(P, d), on = live(i, r, COLS), hot = running && (w.o.t === 'out' ? !!S.flow && on : on);
        if (d === D) o += box(m, A, cs - 8, 'same');
        o += place(m, A, coilSym(w.o, dv.k, hot, on, cs / 2));
        fo += flow(at[COLS], A, m - 17, A, I.o[r]) + flow(m + 17, A, end, A, I.o[r]);
        if (w.o.t === 'out' && dv.k === 'm') { const [x, y] = pt(m, A); o += tx(x, y + 5, 'M', 'd'); }
        if (w.o.t !== 'out') { const [x, y] = pt(m, A); o += tx(x, y + 5, w.o.t === 'set' ? 'S' : 'R', 'd'); }
        if (isSel(i, r, COLS)) o += box(m, A, cs - 6, 'pick1');
        o += label(m, A, E.sym(P, d), d, (w.o.t === 'out' && d[0] === 'T' && secs(dv.p * 100) + '秒') || (w.o.t === 'out' && d[0] === 'C' && dv.p + '回') || dv.n, hot, dv.k === 'sv' ? 14 : 5) + hitS(i, r, COLS, m, A, cs);
      }
    });
    ac += g.rows.length * pitch + 12;
  });
  const far = ac - pitch + (V ? 90 : 44), W = V ? far + 14 : end + 34, H = V ? end + 26 : far + 6;
  const [px, py] = pt(bus, 26), [nx, ny] = pt(end, 26);
  const names = V ? tx(12, bus + 5, 'P', 'd') + tx(12, end + 5, 'N', 'd') : tx(bus, 15, 'P', 'd') + tx(end, 15, 'N', 'd');
  return `<svg viewBox="0 0 ${W} ${H}" style="${wide(W, .8)}${phase()}">${ln(px, py, ...pt(bus, far), running)}${ln(nx, ny, ...pt(end, far))}${names}${o}${farP ? flow(bus, 26, bus, farP, 1) : ''}${farN ? flow(end, farN, end, 26, 1) : ''}${fo}</svg>`;
}
function drawPics() {
  if (view !== 'seq') $('lad').innerHTML = drawLadder();
  if (view !== 'lad') $('seq').innerHTML = drawSeq();
}

/* ---------- 選んだ部品の設定 ---------- */
function devPick(d, letters) {
  const n = E.LIMIT[d[0]];
  return `<label>デバイス <select id="dl" aria-label="デバイスの種類">${letters.map(k => `<option ${k === d[0] ? 'selected' : ''}>${k}</option>`).join('')}</select></label><select id="dn" aria-label="デバイスの番号">${Array.from({ length: n }, (_, k) => `<option ${k === +d.slice(1) ? 'selected' : ''}>${k}</option>`).join('')}</select>`;
}
const fields = (d, pre) => {
  const v = E.dev(P, d), ks = Object.entries(E.KINDS[d[0]]);
  let o = `<label>名前 <input type="text" maxlength="12" id="${pre}n" data-f="n" data-d="${d}" value="${esc(v.n)}"></label>`;
  if (ks.length > 1) o += `<label>部品 <select id="${pre}k" data-f="k" data-d="${d}">${ks.map(([k, n]) => `<option value="${k}" ${k === v.k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  if (d[0] === 'X') o += `<label>配線 <select id="${pre}w" data-f="w" data-d="${d}"><option value="a">a接点</option><option value="b" ${v.w === 'b' ? 'selected' : ''}>b接点</option></select></label>`;
  if (d[0] === 'T') o += `<label>設定 <input type="number" min="0.1" max="999" step="0.1" id="${pre}p" data-f="p" data-d="${d}" value="${v.p / 10}"> 秒</label>`;
  if (d[0] === 'C') o += `<label>設定 <input type="number" min="1" max="9999" step="1" id="${pre}p" data-f="p" data-d="${d}" value="${v.p}"> 回</label>`;
  return o;
};
function drawIns() {
  const e = cellAt(sel), where = `回路${sel.i + 1}・${sel.r + 1}行目`, g = P.rungs[sel.i];
  let o = '';
  if (e?.d) {
    const coil = sel.c === COLS;
    o = `<b>${coil ? 'コイル' : e.t === 'no' ? 'a接点' : 'b接点'}</b>` + devPick(e.d, coil ? ['Y', 'M', 'T', 'C'] : ['X', 'Y', 'M', 'T', 'C']);
    if (coil) o += `<label>命令 <select id="op">${(/[TC]/.test(e.d[0]) ? [['out', 'OUT'], ['rst', 'RST（戻す）']] : [['out', 'OUT（ふつう）'], ['set', 'SET（入れたまま）'], ['rst', 'RST（戻す）']]).map(([k, n]) => `<option value="${k}" ${k === e.t ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    o += fields(e.d, 'i');
  } else o = `<span>${where}の${sel.c === COLS ? 'コイルの場所' : e ? '横線' : '空きマス'}です。</span>`;
  o += `<label title="回路のメモ">メモ <input type="text" id="gn" maxlength="60" value="${esc(g.note)}"></label>`;
  $('ins').innerHTML = o;
}
function setDev(d) { edit(() => { const e = cellAt(sel); E.dev(P, d); e.d = d; if (/[TC]/.test(d[0]) && e.t === 'set') e.t = 'out'; }); }
document.addEventListener('change', ev => {
  const t = ev.target, f = t.dataset?.f;
  if (t.id === 'dl') setDev(t.value + Math.min(+$('dn').value, E.LIMIT[t.value] - 1));
  else if (t.id === 'dn') setDev($('dl').value + t.value);
  else if (t.id === 'op') edit(() => { cellAt(sel).t = t.value; });
  else if (t.id === 'gn') edit(() => { P.rungs[sel.i].note = t.value; });
  else if (f) edit(() => {
    const v = E.dev(P, t.dataset.d);
    if (f === 'p') { const n = Math.round(+t.value * (t.dataset.d[0] === 'T' ? 10 : 1)); if (n >= 1 && n <= 9999) v.p = n; } else v[f] = t.value;
  });
});

/* ---------- 操作盤・タイムチャート ---------- */
const used = () => { const s = new Set(); P.rungs.forEach(g => g.rows.forEach(w => { w.c.forEach(e => e?.d && s.add(e.d)); if (w.o) s.add(w.o.d); })); return [...s].sort((a, b) => 'XMTCY'.indexOf(a[0]) - 'XMTCY'.indexOf(b[0]) || a.slice(1) - b.slice(1)); };
const icon = {
  bs: '<circle class="ring" cx="24" cy="24" r="21"/><circle class="cap" cx="24" cy="24" r="14"/>',
  cos: '<circle class="ring" cx="24" cy="24" r="21"/><rect class="cap knob" x="19" y="6" width="10" height="36" rx="5"/>',
  ls: '<rect class="ring" x="8" y="20" width="32" height="24" rx="4"/><path d="M24 20L36 8" stroke="var(--sub)" stroke-width="3"/><circle class="cap" cx="36" cy="9" r="6"/>',
  sl: '<circle class="halo" cx="24" cy="24" r="24"/><circle class="lamp" cx="24" cy="24" r="16"/>',
  mc: '<path d="M4 24H12M36 24H44" stroke="var(--sub)" stroke-width="3"/><rect class="lamp" x="10" y="8" width="28" height="32" rx="4"/><path d="M15 27q3-13 6 0t6 0t6 0" fill="none" stroke="var(--sub)" stroke-width="2.5"/>',
  m: '<circle class="lamp" cx="24" cy="24" r="21"/><path class="fan" fill="var(--sub)" d="M24 24C14 18 18 6 26 8C30 14 28 20 24 24C34 18 42 26 38 33C31 34 26 29 24 24C24 36 12 38 10 30C13 24 19 23 24 24Z"/>',
  bz: '<circle class="halo" cx="24" cy="24" r="24"/><path class="lamp" d="M8 20h8l12-10v28L16 28H8Z"/><path d="M33 17q6 7 0 14M38 12q10 12 0 24" fill="none" stroke="var(--sub)" stroke-width="2"/>',
  tlr: '<circle class="lamp" cx="24" cy="24" r="16"/><path d="M24 14V24L30 28" fill="none" stroke="var(--sub)" stroke-width="2.5" stroke-linecap="round"/><circle class="arc" cx="24" cy="24" r="21" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 24 24)"/>',
  ct: '<rect class="lamp" x="7" y="13" width="34" height="22" rx="4"/><path d="M18 13V35M30 13V35" stroke="var(--sub)" stroke-width="2"/>',
  sv: '<path class="lamp" d="M6 22L24 32L6 42ZM42 22L24 32L42 42Z"/><path class="lamp" d="M16 5h16v13H16Z"/><path d="M24 18V32" stroke="var(--sub)" stroke-width="2"/>'
};
icon.r = icon.mc;
let latch = false;
function drawBoard() {
  const u = used(), xs = u.filter(d => d[0] === 'X'), ys = u.filter(d => d[0] !== 'X');
  const card = (d, n) => { const v = E.dev(P, d), t = d[0] === 'X' ? 'button' : 'div'; return `<${t} class="dv" data-o="${d}" title="${esc(v.n)}"><svg viewBox="0 0 48 48" aria-hidden="true">${icon[v.k]}</svg><b>${d} ${E.sym(P, d)}</b><span>${esc(v.n)}${n && n < 10 ? `（${n}）` : ''}</span>${/[TC]/.test(d[0]) ? '<span data-amt></span>' : ''}</${t}>`; };
  $('board').innerHTML = (xs.length ? `<div class="grp"><h3>入力<span class="kb">（数字キーでも押せます）</span></h3><div>` + xs.map((d, i) => card(d, i + 1)).join('') + '</div></div>' : '') + [['コイル', ['mc', 'r']], ['モーター', ['m']], ['ランプ', ['sl']], ['タイマ', ['tlr']], ['そのほか', ['bz', 'sv', 'ct']]].map(([h, ks]) => { const l = ys.filter(d => ks.includes(P.devs[d].k)); return l.length ? `<div class="grp"><h3>${h}</h3><div>${l.map(d => card(d)).join('')}</div></div>` : ''; }).join('') || '<p class="empty">接点やコイルを置くと、ここにボタンとランプが並びます。</p>';
  lightBoard();
}
function lightBoard() {
  for (const n of $('board').querySelectorAll('[data-o]')) {
    const d = n.dataset.o, on = d[0] === 'X' ? !!pressed[d] : !!S.bits[d];
    n.classList.toggle('on', on); const q = n.querySelector('[data-amt]');
    if (q) q.textContent = amount(d);
    n.querySelector('.arc')?.setAttribute('stroke-dasharray', `${(S.acc[d] || 0) / (E.dev(P, d).p * 100) * 100} 100`);
    if (d[0] === 'X') n.setAttribute('aria-pressed', on);
  }
}
$('latch').addEventListener('change', e => { latch = e.target.checked; if (!latch) { for (const d in pressed) if (P.devs[d]?.k === 'bs') pressed[d] = false; } drawLive(); });
const momentary = d => P.devs[d]?.k === 'bs' && !latch;
function press(d, down) {
  if (momentary(d)) pressed[d] = down; else if (down) pressed[d] = !pressed[d]; else return;
  if (down && !running) say('いまは一時停止中です。「運転」か「1スキャン」を押すと回路が動きます');
  E.readInputs(P, S, pressed); drawLive();
}
$('flow').onchange = e => { showFlow = e.target.checked; drawPics(); };
const holding = new Map();
$('board').addEventListener('pointerdown', e => { const b = e.target.closest('button[data-o]'); if (!b || e.button) return; holding.set(e.pointerId, b.dataset.o); press(b.dataset.o, true); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const d = holding.get(e.pointerId); if (d) { holding.delete(e.pointerId); press(d, false); } });
addEventListener('blur', () => { holding.clear(); for (const d in pressed) if (momentary(d)) pressed[d] = false; });

const SPAN = 12000;
function record() {
  hist.push({ t: S.t, b: { ...S.bits } });
  while (hist.length > 2 && hist[1].t < S.t - SPAN) hist.shift();
}
function drawChart() {
  const el = $('chart'); if (tab !== 'op' || !el.clientWidth) return;
  const W = Math.max(260, el.clientWidth - 28), x0 = 92, rh = 27, u = used(), H = u.length * rh + 24, t1 = Math.max(SPAN, S.t), X = t => x0 + (t - t1 + SPAN) / SPAN * (W - x0 - 6);
  let o = '';
  for (let s = Math.ceil((t1 - SPAN) / 2000) * 2000; s <= t1; s += 2000) o += `<line x1="${X(s)}" x2="${X(s)}" y1="0" y2="${H - 20}" stroke="var(--line)"/>` + (X(s) < W - 20 ? tx(X(s), H - 4, s / 1000 + '秒') : '');
  u.forEach((d, i) => {
    const y = i * rh + 19; let p = '', last = null, x = 0;
    for (const h of hist) { const v = !!h.b[d]; x = Math.max(x0, X(h.t)); if (last === null) p = `M${x} ${y - (v ? 14 : 0)}`; else if (v !== last) p += `H${x}V${y - (v ? 14 : 0)}`; last = v; }
    if (last !== null) p += `H${X(S.t)}`;
    o += tx(0, y - 2, `${d} ${short(E.dev(P, d).n, 5)}`, 's', 'start') + `<path d="${p}" class="w" style="stroke-width:2.2;stroke:var(--key)"/>`;
  });
  el.innerHTML = u.length ? `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="タイムチャート">${o}</svg>` : '';
}

/* ---------- 気づき・デバイス・説明 ---------- */
let lints = [];
function drawLint() {
  lints = E.lint(P); if (S.sneak >= 0) lints.push({ i: S.sneak, r: 0, c: 0, m: `回路${S.sneak + 1}：本物の配線では、電気が逆向きに回りこんでコイルが動きます。PLCのラダーは左から右にしか流れないので、ここは動きがちがいます` });
  const e = cellAt(sel); let why = '';
  if (sel.c === COLS && e) {
    const q = E.paths(P.rungs[sel.i], sel.r).slice(0, 6), nm = d => d + (P.devs[d].n ? `（${P.devs[d].n}）` : '');
    if (q.length) why = `<p style="margin:10px 18px 0"><b>${esc(nm(e.d))} のコイルに電気が来るのは</b><br>${q.map(t => t.length ? t.map(c => `${esc(nm(c.d))}が${c.t === 'no' ? 'ON' : 'OFF'}`).join('、かつ ') : 'いつも').join('<br>または ')}</p>`;
  }
  $('p-lint').innerHTML = why + (lints.length ? `<ul class="lints">${lints.map((l, k) => `<li><button data-l="${k}" class="${l.bad ? 'bad' : ''}">${esc(l.m)}</button></li>`).join('')}</ul>` : '<p class="empty">気になるところは見つかりませんでした。コイルを選ぶと、ONになる条件を言葉で説明します。</p>');
  $('ot').querySelector('[data-v=lint]').textContent = '気づき' + (lints.length ? ` ${lints.length}` : '');
}
function drawDev() {
  $('p-dev').innerHTML = `<table class="grid"><thead><tr><th>デバイス</th><th>設定</th><th>いま</th></tr></thead><tbody>${used().map(d => `<tr><td><b>${d}</b> ${E.sym(P, d)}</td><td><div style="display:flex;flex-wrap:wrap;gap:4px 12px">${fields(d, 'd' + d)}</div></td><td data-now="${d}"></td></tr>`).join('')}</tbody></table>`;
  nowDev();
}
function nowDev() { for (const n of $('p-dev').querySelectorAll('[data-now]')) { const d = n.dataset.now, on = !!S.bits[d]; n.className = on ? 'on' : ''; n.textContent = (on ? 'ON ' : 'OFF ') + amount(d); } }
function drawSay() {
  const l = lesson(), q = isTask();
  $('say').hidden = !l; $('now').textContent = l ? l.name : 'じぶんの回路';
  if (!l) return;
  $('say').innerHTML = `<p>${l.text}</p>` + (q ? (hint ? `<p class="try">${l.hint}</p>` : '') + `<div class="acts"><button id="judge" class="go">答え合わせ</button><button id="hint">${hint ? 'ヒントをかくす' : 'ヒント'}</button><button id="ans">解答例を見る</button></div>` + (results ? `<ul id="res">${results.map(r => `<li class="${r.ok ? 'ok' : 'ng'}">${r.ok ? '○' : '×'} ${r.say}</li>`).join('')}</ul><p><b>${results.every(r => r.ok) ? 'ぜんぶ○です。よくできました！' : '×のところまで、もう一歩です。操作盤で同じ動きを試してみましょう。'}</b></p>` : '') : `<p class="try">${l.tryit}</p>`);
}
function drawSide() {
  const b = x => `<button data-id="${x.id}" aria-current="${x.id === lid}">${x.name}</button>`;
  $('l-ex').innerHTML = L.examples.map(b).join(''); $('l-q').innerHTML = L.tasks.map(b).join('');
}
function drawTabs() {
  for (const b of $('vt').children) b.setAttribute('aria-selected', b.dataset.v === view);
  for (const b of $('ot').children) b.setAttribute('aria-selected', b.dataset.v === tab);
  $('v-lad').hidden = view === 'seq'; $('v-seq').hidden = view === 'lad';
  for (const k of ['op', 'lint', 'dev']) $('p-' + k).hidden = k !== tab;
  $('ori').textContent = ori === 'v' ? '横書き' : '縦書き';
  $('run').textContent = running ? '一時停止' : '運転';
  $('work').classList.toggle('editing', editing); $('views').classList.toggle('stop', !running); $('ed').setAttribute('aria-pressed', editing); $('ed').textContent = editing ? '編集を閉じる' : '編集する'; $('ori').hidden = view === 'lad';
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
}
function drawStat() {
  if (Date.now() < sayT) return;
  $('stat').textContent = `${running ? '運転中' : '一時停止中'}　${secs(S.t)}秒　${S.scan}スキャン` + (S.sneak >= 0 ? '　回りこみがあります（「気づき」へ）' : '');
}
function drawAll() { sig = ''; drawTabs(); drawSide(); drawSay(); drawIns(); drawPics(); drawBoard(); drawLint(); drawDev(); drawChart(); drawStat(); }
let lastSneak = -1;
function drawLive() {
  const s = JSON.stringify([S.bits, S.acc, S.cnt, S.flow, pressed, running]);
  if (s !== sig) { sig = s; drawPics(); lightBoard(); nowDev(); }
  if (S.sneak !== lastSneak) { lastSneak = S.sneak; drawLint(); }
}

/* ---------- 動かす ---------- */
let n = 0;
const tick = dt => { E.scan(P, S, pressed, dt); record(); };
setInterval(() => { if (running) { tick($('slow').checked ? 10 : 50); drawLive(); if (++n % 2 === 0) drawChart(); } if (n % 4 === 0 || !running) drawStat(); }, 50);
$('run').onclick = () => { running = !running; sayT = 0; drawTabs(); drawLive(); drawStat(); };
$('step').onclick = () => { running = false; tick(50); drawTabs(); drawLive(); drawChart(); say(`1スキャンだけ進めました（${S.scan}回目）`); };
$('reset').onclick = () => { resetSim(); drawAll(); say('動きを最初に戻しました。回路はそのままです'); };
$('undo').onclick = () => travel(undo, redo); $('redo').onclick = () => travel(redo, undo);

/* ---------- ボタンとキー ---------- */
const fold = f => { $('side').classList.toggle('folded', f); $('menu').setAttribute('aria-expanded', !f); };
$('menu').onclick = () => fold(!$('side').classList.contains('folded'));
if (innerWidth <= 1200) fold(true);
$('side').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { const l = L.examples.concat(L.tasks).find(x => x.id === b.dataset.id); open(l.p, l.id); say('開きました。前の回路は「戻る」でもどせます'); } };
$('new').onclick = () => { open({ name: '', devs: {}, rungs: [E.newRung()] }, ''); say('新しい回路です。マスを選んで、接点やコイルを置いてみましょう'); };
$('vt').onclick = e => { if (e.target.dataset.v) { view = e.target.dataset.v; keep(); drawTabs(); drawPics(); } };
$('ot').onclick = e => { if (e.target.dataset.v) { tab = e.target.dataset.v; drawTabs(); drawLint(); drawChart(); } };
$('ed').onclick = () => { editing = !editing; drawTabs(); };
// ボタンには、押したあとの色の名前を出す
const drawTheme = () => { const d = document.documentElement.dataset.theme === 'dark', n = d ? 'ホワイト' : 'ダーク'; $('theme').querySelector('span').textContent = n; $('theme').title = n + 'モードにする'; $('theme').setAttribute('aria-label', n + 'モードにする'); };
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
addEventListener('theme', drawTheme); drawTheme();
$('ori').onclick = () => { ori = ori === 'v' ? 'h' : 'v'; keep(); drawTabs(); drawPics(); };
$('edit').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };
$('say').onclick = e => {
  if (e.target.id === 'judge') { results = E.runTest(clone(P), lesson().steps, lesson().ban); drawSay(); }
  if (e.target.id === 'hint') { hint = !hint; drawSay(); }
  if (e.target.id === 'ans') { edit(() => { P = clone(lesson().sol); resetSim(); }); say('解答例です。「戻る」で自分の回路にもどれます'); }
};
$('p-lint').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { const l = lints[b.dataset.l]; sel = { i: l.i, r: l.r, c: l.c }; drawIns(); drawPics(); $('lad').querySelector('.pick1')?.scrollIntoView({ block: 'nearest' }); } };
// 指でスクロールしたときは選ばず、ちょんと触れたときだけ選ぶ
let down = null;
for (const id of ['lad', 'seq']) {
  $(id).addEventListener('pointerdown', e => { down = e.button ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  $(id).addEventListener('pointerup', e => {
    if (!down || down.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    const h = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-p]'); if (!h) return;
    const [i, r, c] = h.dataset.p.split(',').map(Number); sel = { i, r, c }; drawIns(); drawPics(); drawLint();
  });
}
// 図の拡大・縮小。(x, y) は画面上の位置で、そこにある部品が動かないようにする
const showZoom = k => { $(k).style.setProperty('--z', zoom[k]); document.querySelector(`[data-z=${k}] .pc`).textContent = Math.round(zoom[k] * 100) + '%'; };
function setZoom(k, z, x, y) {
  const el = $(k), s = () => el.querySelector('svg').getBoundingClientRect(), b = el.getBoundingClientRect(), a = s();
  x ??= b.left + el.clientWidth / 2; y ??= b.top + el.clientHeight / 2;
  const fx = (x - a.left) / a.width, fy = (y - a.top) / a.height;
  zoom[k] = Math.min(ZMAX, Math.max(ZMIN, z)); showZoom(k);
  const n = s(); el.scrollLeft += n.left + fx * n.width - x; el.scrollTop += n.top + fy * n.height - y;
}
function fitZoom(k) {
  const el = $(k), a = el.querySelector('svg').getBoundingClientRect(), c = getComputedStyle(el), px = p => parseFloat(c[p]);
  const w = el.offsetWidth - px('paddingLeft') - px('paddingRight'), h = el.offsetHeight - px('paddingTop') - px('paddingBottom');
  setZoom(k, Math.min(1, Math.floor(Math.min(w / a.width, h / a.height) * zoom[k] * 100) / 100)); el.scrollTo(0, 0);
}
for (const k of ['lad', 'seq']) {
  const el = $(k); let pinch = null; showZoom(k);
  document.querySelector(`[data-z=${k}]`).onclick = e => {
    const s = e.target.closest('button')?.dataset.s, z = zoom[k]; if (!s) return;
    if (s === 'fit') fitZoom(k); else { const n = s === 'one' ? 1 : s === 'in' ? z * 1.25 : z / 1.25; setZoom(k, (z - 1) * (n - 1) < -1e-6 || Math.abs(n - 1) < .02 ? 1 : n); }
    keep();
  };
  el.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(k, zoom[k] * Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * .01), e.clientX, e.clientY); keep(); }, { passive: false });
  // 運転中は図が描き直されて、触った部品が画面から消えることがある。そのため、動きは触った部品そのものから受けとる
  const ids = new Set();
  const two = e => { const [p, q] = [...e.touches].filter(t => ids.has(t.identifier)); return q && { d: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) || 1, x: (p.clientX + q.clientX) / 2, y: (p.clientY + q.clientY) / 2 }; };
  const move = e => {
    const t = pinch && two(e); if (!t) return;
    if (e.cancelable) e.preventDefault();
    setZoom(k, pinch.z * t.d / pinch.d, pinch.x, pinch.y); el.scrollLeft += pinch.x - t.x; el.scrollTop += pinch.y - t.y; pinch.x = t.x; pinch.y = t.y;
  };
  const done = e => { for (const t of e.changedTouches) ids.delete(t.identifier); if (pinch && !two(e)) { pinch = null; keep(); } };
  el.addEventListener('touchstart', e => {
    if (e.touches.length === 1) ids.clear();
    for (const t of e.changedTouches) { ids.add(t.identifier); t.target.addEventListener('touchmove', move, { passive: false }); t.target.addEventListener('touchend', done); t.target.addEventListener('touchcancel', done); }
    const t = two(e); if (!t) return;
    down = null; pinch = { z: zoom[k], ...t }; if (e.cancelable) e.preventDefault();
  }, { passive: false });
  el.addEventListener('gesturestart', e => e.preventDefault());
}
const KEYS = { a: 'no', b: 'nc', w: 'w', o: 'coil', m: 'motor', l: 'lamp', t: 'timer', s: 'ser', p: 'or', v: 'v', Delete: 'del', Backspace: 'del' };
const typing = t => t.matches?.('input:not([type=checkbox]),select,textarea') || t.closest?.('dialog');
const digits = {};
addEventListener('keydown', e => {
  if (typing(e.target)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); travel(undo, redo); } else if (k === 'y' || k === 'z') { e.preventDefault(); travel(redo, undo); }
    return;
  }
  if (e.altKey) return;
  const op = e.target.closest?.('button[data-o]');
  if (op && (k === ' ' || k === 'Enter')) { e.preventDefault(); if (!e.repeat) { digits[k] = op.dataset.o; press(op.dataset.o, true); } return; }
  if (/^[1-9]$/.test(k)) { const d = used().filter(x => x[0] === 'X')[k - 1]; if (d && !e.repeat) { digits[k] = d; press(d, true); } return; }
  if (!e.target.closest?.('#board,aside,[role=tablist]')) {
    if (k.startsWith('Arrow')) { e.preventDefault(); arrow(k); drawLint(); } else if (KEYS[k]) { e.preventDefault(); act(KEYS[k]); }
  }
});
addEventListener('keyup', e => { const k = e.key; if (digits[k]) { press(digits[k], false); delete digits[k]; } });
$('sp').addEventListener('pointerdown', e => {
  const y = e.clientY, h = $('out').offsetHeight, s = $('sp'); s.setPointerCapture(e.pointerId);
  s.onpointermove = m => { $('out').style.height = Math.max(120, h + y - m.clientY) + 'px'; };
  s.onpointerup = s.onpointercancel = () => { s.onpointermove = null; drawChart(); };
});
/* ---------- 保存・開く・配る ---------- */
// claude.ai の中では、ダウンロードもリンクも使えないので出さない。パソコンのファイルを直接開いたときは、保存だけ使える
const own = self === top && location.protocol.startsWith('http');
for (const n of document.querySelectorAll('.own')) n.hidden = !own;
$('save').hidden = self !== top;
const b64 = u => btoa(Array.from(u, c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
async function makeLink() {
  const base = location.href.split('#')[0], l = lesson();
  if (l && JSON.stringify(l.p) === JSON.stringify(P)) return base + '#l=' + lid;
  const u = new TextEncoder().encode(JSON.stringify(P));
  return base + (self.CompressionStream ? '#z=' + b64(await pipe(u, new CompressionStream('deflate-raw'))) : '#j=' + b64(u));
}
async function readLink() {
  const m = location.hash.match(/^#([lzj])=([\w-]+)$/); if (!m) return;
  try {
    if (m[1] === 'l') { const l = L.examples.concat(L.tasks).find(x => x.id === m[2]); if (!l) throw 0; open(l.p, l.id); }
    else {
      let u = unb64(m[2]); if (m[1] === 'z') u = await pipe(u, new DecompressionStream('deflate-raw'));
      open(E.normalize(JSON.parse(new TextDecoder().decode(u))), '');
    }
    say('配られた回路を開きました。前の回路は「戻る」でもどせます');
  } catch { say('リンクの回路を読めませんでした。リンクが途中で切れていないか、見てみてください'); }
  history.replaceState(null, '', location.href.split('#')[0]);
}
if (own) { addEventListener('hashchange', readLink); readLink(); }
const flash = (b, m) => { const o = b.dataset.o || (b.dataset.o = b.textContent); b.textContent = m; setTimeout(() => b.textContent = o, 1500); };
async function copy(b, field) { try { await navigator.clipboard.writeText(field.value); flash(b, 'コピーしました'); } catch { field.select(); $('msg').textContent = '文字を選んだので、そのままコピーしてください'; } }
$('file').onclick = async () => {
  $('txt').value = JSON.stringify(P); $('msg').textContent = ''; $('d-file').showModal();
  if (!own) return;
  $('url').value = await makeLink();
  try { const q = qrcode(0, 'L'); q.addData($('url').value); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); }
  catch { $('qr').textContent = '回路が大きいので、QRコードにできません。リンクかファイルで配ってください'; }
};
$('save').onclick = () => {
  const a = document.createElement('a'), d = new Date(); a.href = URL.createObjectURL(new Blob([JSON.stringify(P)], { type: 'application/json' }));
  a.download = `${lesson()?.name || '回路'}_${d.getMonth() + 1}月${d.getDate()}日.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('pickf').onclick = () => $('fi').click();
function loadText(t) { try { open(E.normalize(JSON.parse(t)), ''); $('d-file').close(); say('開きました'); } catch { $('msg').textContent = '回路のデータとして読めませんでした。ファイルや文字がまちがっていないか、見てみてください'; } }
$('fi').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f && f.size > 1e6) $('msg').textContent = '回路のファイルではないようです'; else if (f) loadText(await f.text()); };
$('copy').onclick = () => copy($('copy'), $('txt')); $('curl').onclick = () => copy($('curl'), $('url'));
$('load').onclick = () => loadText($('txt').value);
if (own && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
$('help').onclick = () => $('d-help').showModal();
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('keys').innerHTML = [['矢印', 'マスを移動'], ['2本指 / Ctrl＋ホイール', '図を拡大・縮小'], ['A / B', 'a接点 / b接点を置く'], ['W', '横線を置く'], ['O / M / L / T', 'コイル / モーター / ランプ / タイマを置く'], ['S', '選んだ接点のとなりに、直列で接点を足す'], ['P', '選んだ接点と並列に、もう1つ接点を足す'], ['V', '選んだマスの右側に、下への縦線を引く・消す'], ['Delete', '消す'], ['1〜9', '入力ボタンを左から順に押す'], ['Ctrl + Z / Y', '戻る / 進む']].map(([a, b]) => `<div><dt><b>${a}</b></dt><dd>${b}</dd></div>`).join('');
const chartWatch = new ResizeObserver(drawChart); chartWatch.observe($('chart'));
E.readInputs(P, S, pressed); drawAll();
}
