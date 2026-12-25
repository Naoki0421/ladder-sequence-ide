// ラダーの計算まわり（画面には触らない）。ブラウザでも Node でも動く。
(function (g) {
  const COLS = 12; // 1行に置ける接点の数。右の使っていない横線は、画面では省いて見せる
  const LIMIT = { X: 8, Y: 8, M: 16, T: 8, C: 8 };
  const PREFIX = { bs: 'BS', cos: 'COS', ls: 'LS', mc: 'MC', m: 'MTR', sl: 'SL', bz: 'BZ', sv: 'SV', r: 'R', tlr: 'TLR', ct: 'CT' };
  const KINDS = {
    X: { bs: '押しボタン', cos: '切換スイッチ', ls: 'リミットスイッチ' },
    Y: { mc: 'コイル（電磁接触器）', m: 'モーター', sl: 'ランプ', bz: 'ブザー', sv: '電磁弁' },
    M: { r: '補助リレー' }, T: { tlr: 'タイマ' }, C: { ct: 'カウンタ' }
  };
  const defKind = { X: 'bs', Y: 'mc', M: 'r', T: 'tlr', C: 'ct' };
  const validDev = d => typeof d === 'string' && /^[XYMTC]\d{1,2}$/.test(d) && +d.slice(1) < LIMIT[d[0]];
  const newDev = d => {
    const o = { n: '', k: defKind[d[0]] };
    if (d[0] === 'X') o.w = 'a';
    if (d[0] === 'T') o.p = 30;
    if (d[0] === 'C') o.p = 3;
    return o;
  };
  const newRow = () => ({ c: Array(COLS).fill(null), v: Array(COLS + 1).fill(0), o: null });
  const newRung = () => { const r = newRow(); r.c = r.c.map(() => ({ t: 'w' })); return { note: '', rows: [r] }; };
  const dev = (p, d) => p.devs[d] || (p.devs[d] = newDev(d));
  const sym = (p, d) => PREFIX[dev(p, d).k] + (+d.slice(1) + 1);

  // 外から来たデータを、知っている形だけに整える
  function normalize(j) {
    if (!j || !Array.isArray(j.rungs)) throw new Error('回路のデータではないようです');
    const p = { v: 1, name: String(j.name || '').slice(0, 40), devs: {}, rungs: [] };
    for (const d of Object.keys(j.devs || {})) if (validDev(d)) {
      const s = j.devs[d] || {}, o = newDev(d);
      o.n = String(s.n || '').slice(0, 12);
      if (Object.hasOwn(KINDS[d[0]], s.k)) o.k = s.k;
      if (d[0] === 'X') o.w = s.w === 'b' ? 'b' : 'a';
      if ('p' in o && s.p >= 1 && s.p <= 9999) o.p = Math.round(s.p);
      p.devs[d] = o;
    }
    for (const r of j.rungs.slice(0, 60)) {
      const rung = { note: String(r.note || '').slice(0, 60), rows: [] };
      for (const w of (r.rows || []).slice(0, 8)) {
        const row = newRow();
        for (let c = 0; c < COLS; c++) {
          const e = w.c && w.c[c];
          if (e && e.t === 'w') row.c[c] = { t: 'w' };
          else if (e && (e.t === 'no' || e.t === 'nc') && validDev(e.d)) { row.c[c] = { t: e.t, d: e.d }; dev(p, e.d); }
        }
        for (let c = 1; c <= COLS; c++) row.v[c] = w.v && w.v[c] ? 1 : 0;
        const o = w.o;
        if (o && ['out', 'set', 'rst'].includes(o.t) && validDev(o.d) && o.d[0] !== 'X') { row.o = { t: o.t, d: o.d }; dev(p, o.d); }
        // 接点が6個までだったころのデータは、右へのばす
        if (w.c && w.c.length === 6) {
          if (row.c[5]) for (let c = 6; c < COLS; c++) row.c[c] = { t: 'w' };
          if (row.v[6]) { row.v[6] = 0; row.v[COLS] = 1; }
        }
        rung.rows.push(row);
      }
      if (rung.rows.length) { rung.rows.at(-1).v.fill(0); p.rungs.push(rung); }
    }
    if (!p.rungs.length) p.rungs.push(newRung());
    return p;
  }

  const newState = () => ({ bits: {}, acc: {}, cnt: {}, prev: {}, flow: null, scan: 0, t: 0, sneak: -1 });
  const conduct = (e, bits) => !!e && (e.t === 'w' || !!bits[e.d] === (e.t === 'no'));

  // 1回路ぶんの電気の通り道。both=false は左→右だけ（PLC）、true は両方向（実際の電線）
  function flowRung(rung, bits, both) {
    const R = rung.rows.length, on = rung.rows.map(() => Array(COLS + 1).fill(false));
    on.forEach(r => r[0] = true);
    const spread = c => {
      for (let r = 0; r < R - 1; r++) if (rung.rows[r].v[c] && on[r][c]) on[r + 1][c] = true;
      for (let r = R - 2; r >= 0; r--) if (rung.rows[r].v[c] && on[r + 1][c]) on[r][c] = true;
    };
    for (let c = 1; c <= COLS; c++) {
      for (let r = 0; r < R; r++) if (on[r][c - 1] && conduct(rung.rows[r].c[c - 1], bits)) on[r][c] = true;
      spread(c);
    }
    if (both) for (let again = true; again;) {
      const before = on.flat().filter(Boolean).length;
      for (let c = COLS; c >= 1; c--) {
        for (let r = 0; r < R; r++) if (conduct(rung.rows[r].c[c - 1], bits) && (on[r][c] || on[r][c - 1])) on[r][c] = on[r][c - 1] = true;
        spread(c);
      }
      again = on.flat().filter(Boolean).length > before;
    }
    return on;
  }

  // 入力を読む：押す/入れる と、配線（a/b）から X のON/OFFが決まる
  function readInputs(p, s, pressed) {
    for (const d in p.devs) if (d[0] === 'X') s.bits[d] = !!pressed[d] !== (p.devs[d].w === 'b');
  }

  function scan(p, s, pressed, dt) {
    readInputs(p, s, pressed);
    s.flow = []; s.sneak = -1;
    p.rungs.forEach((rung, i) => {
      const on = flowRung(rung, s.bits, false);
      const seen = rung.rows.map(w => w.c.map(e => conduct(e, s.bits)));
      if (s.sneak < 0) {
        const b = flowRung(rung, s.bits, true);
        if (rung.rows.some((w, r) => w.o && b[r][COLS] && !on[r][COLS])) s.sneak = i;
      }
      s.flow.push({ on, seen });
      rung.rows.forEach((w, r) => {
        const o = w.o, pw = on[r][COLS];
        if (!o) return;
        const d = o.d, k = d[0], P = dev(p, d).p;
        if (o.t === 'rst') { if (pw) { s.bits[d] = false; s.acc[d] = 0; s.cnt[d] = 0; } }
        else if (o.t === 'set' && k !== 'T' && k !== 'C') { if (pw) s.bits[d] = true; }
        else if (k === 'T') {
          s.acc[d] = pw ? Math.min((s.acc[d] || 0) + dt, P * 100) : 0;
          s.bits[d] = pw && s.acc[d] >= P * 100;
        } else if (k === 'C') {
          if (pw && !s.prev[d]) s.cnt[d] = Math.min((s.cnt[d] || 0) + 1, P);
          s.prev[d] = pw;
          s.bits[d] = (s.cnt[d] || 0) >= P;
        } else s.bits[d] = pw;
      });
    });
    s.scan++; s.t += dt;
  }

  // 1回路の電流。接点と線は小さな抵抗、負荷は抵抗1とみなして、節点の電圧を解く
  // 返り値は h=横（右向きが+）、v=縦（下向きが+）、o=負荷
  function currents(rung, f) {
    const { on, seen } = f, R = rung.rows.length, id = {}, G = [], GW = 1000, GV = 10000;
    const h = rung.rows.map(() => Array(COLS).fill(0)), v = rung.rows.map(() => Array(COLS + 1).fill(0)), o = Array(R).fill(0);
    const loads = rung.rows.map((w, r) => !!(w.o && on[r]?.[COLS]));
    if (!loads.some(Boolean)) return { h, v, o };
    let n = 0;
    for (let r = 0; r < R; r++) for (let c = 1; c <= COLS; c++) if (on[r][c]) id[r + ',' + c] = n++;
    for (let i = 0; i < n; i++) G.push(new Float64Array(n + 1));
    const at = (r, c) => id[r + ',' + c];
    const cell = (r, c) => seen[r][c] && on[r][c] && on[r][c + 1], link = (r, c) => rung.rows[r].v[c] && r < R - 1 && on[r][c] && on[r + 1][c];
    const join = (a, b, g) => { G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g; };
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < COLS; c++) if (cell(r, c)) { if (c) join(at(r, c), at(r, c + 1), GW); else { const a = at(r, 1); G[a][a] += GW; G[a][n] += GW; } }
      for (let c = 1; c <= COLS; c++) if (link(r, c)) join(at(r, c), at(r + 1, c), GV);
      if (loads[r]) G[at(r, COLS)][at(r, COLS)] += 1;
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const k = G[j][i] / G[i][i]; if (k) for (let m = i; m <= n; m++) G[j][m] -= k * G[i][m];
    }
    const V = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) { let t = G[i][n]; for (let j = i + 1; j < n; j++) t -= G[i][j] * V[j]; V[i] = t / G[i][i]; }
    const volt = (r, c) => c ? V[at(r, c)] : 1, cut = x => Math.abs(x) < .02 ? 0 : x;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < COLS; c++) if (cell(r, c)) h[r][c] = cut((volt(r, c) - volt(r, c + 1)) * GW);
      for (let c = 1; c <= COLS; c++) if (link(r, c)) v[r][c] = cut((volt(r, c) - volt(r + 1, c)) * GV);
      if (loads[r]) o[r] = volt(r, COLS);
    }
    return { h, v, o };
  }

  // 画面に出す列の数。右はしの、どの行も同じ（横線だけ・空きだけ）列を省く。6列より減らさない
  function shown(p) {
    const same = (a, b) => (!a && !b) || (a?.t === 'w' && b?.t === 'w');
    let n = COLS;
    while (n > 6 && p.rungs.every(g => g.rows.every(w => same(w.c[n - 1], w.c[n - 2]) && !w.v[n - 1]))) n--;
    return n;
  }

  // 接点 (r, c) のすぐ右に、直列で接点を足す。並列の中なら、その枝の中に入る。入らなければ -1
  function series(g, r, c, e) {
    const p = c + 1, w = g.rows[r], free = p < COLS && w.c[p]?.t === 'w' && !w.v[p] && !(r > 0 && g.rows[r - 1].v[p]);
    if (free) { w.c[p] = e; return p; }
    if (p >= COLS || g.rows.some(x => x.v[COLS - 1] || x.c[COLS - 1]?.d || !x.c[COLS - 1] !== !x.c[COLS - 2])) return -1;
    g.rows.forEach((x, k) => {
      x.c.splice(p, 0, k === r ? e : x.c[c] ? { t: 'w' } : null); x.c.pop();
      x.v = [...x.v.slice(0, p), 0, ...x.v.slice(p, COLS - 1), x.v[COLS]];
    });
    return p;
  }

  const drivers = p => {
    const m = {};
    p.rungs.forEach((g, i) => g.rows.forEach((w, r) => { if (w.o) (m[w.o.d] = m[w.o.d] || []).push({ i, r, t: w.o.t }); }));
    return m;
  };

  // 編集後、もうコイルがないデバイスの状態を消す
  function dropStale(p, s) {
    const m = drivers(p);
    for (const d in s.bits) if (d[0] !== 'X' && !m[d]) { delete s.bits[d]; delete s.acc[d]; delete s.cnt[d]; delete s.prev[d]; }
  }

  // コイルまでの道すじをぜんぶ挙げる（ONになる条件の説明用）
  function paths(rung, r0) {
    const out = [], R = rung.rows.length;
    const go = (r, c, terms, seen) => {
      if (out.length > 40) return;
      const key = r + ',' + c;
      if (seen.has(key)) return;
      seen = new Set(seen).add(key);
      if (c === 0) { out.push(terms); return; }
      const e = rung.rows[r].c[c - 1];
      if (e) go(r, c - 1, e.t === 'w' ? terms : [e, ...terms], new Set(seen));
      if (r > 0 && rung.rows[r - 1].v[c]) go(r - 1, c, terms, seen);
      if (r < R - 1 && rung.rows[r].v[c]) go(r + 1, c, terms, seen);
    };
    go(r0, COLS, [], new Set());
    return out;
  }

  function lint(p) {
    const L = [], m = drivers(p), used = {};
    p.rungs.forEach((g, i) => {
      let contact = false, coil = false;
      g.rows.forEach((w, r) => {
        w.c.forEach((e, c) => { if (e && e.d) { contact = true; (used[e.d] = used[e.d] || []).push({ i, r, c }); } });
        if (w.o) {
          coil = true;
          const q = paths(g, r);
          if (!q.length) L.push({ bad: 1, i, r, c: COLS, m: `回路${i + 1}：${w.o.d} のコイルが、左の母線までつながっていません` });
          else if (q.some(t => !t.length)) L.push({ i, r, c: COLS, m: `回路${i + 1}：接点を通らない道があるので、${w.o.d} にはいつも電気が来ます` });
        }
      });
      if (contact && !coil) L.push({ bad: 1, i, r: 0, c: COLS, m: `回路${i + 1}：右はしにコイルがありません` });
    });
    for (const d in m) {
      const outs = m[d].filter(x => x.t === 'out');
      if (outs.length > 1) L.push({ bad: 1, i: outs[1].i, r: outs[1].r, c: COLS, m: `${d} のコイルが${outs.length}か所にあります（二重コイル）。あとの回路の結果で上書きされます` });
      if (m[d].some(x => x.t === 'set') && !m[d].some(x => x.t === 'rst')) L.push({ i: m[d][0].i, r: m[d][0].r, c: COLS, m: `${d} は SET したあと、戻す RST がありません` });
    }
    for (const d in used) {
      const u = used[d][0];
      if (d[0] !== 'X' && !m[d]) L.push({ bad: 1, ...u, m: `${d} の接点がありますが、${d} のコイルがどこにもありません` });
      if (d[0] === 'Y' && dev(p, d).k !== 'mc') L.push({ ...u, m: `実物の${KINDS.Y[dev(p, d).k]}（${d}）には接点がありません。リレーで組むときは、補助リレーをはさみます` });
    }
    return L;
  }

  // お題の答え合わせ
  function runTest(p, steps, ban) {
    const s = newState(), pressed = {}, res = [];
    scan(p, s, pressed, 50); scan(p, s, pressed, 50);
    for (const st of steps) {
      let both = false; // 同時に入ってはいけない組が、一瞬でも両方入ったか
      Object.assign(pressed, st.set || {});
      for (let t = 0; t < (st.wait || 200); t += 50) { scan(p, s, pressed, 50); if (ban && ban.every(d => s.bits[d])) both = true; }
      const ok = !both && Object.entries(st.want).every(([d, v]) => !!s.bits[d] === !!v);
      res.push({ ok, say: st.say });
    }
    return res;
  }

  // 例題を書くための短い記法  "X0 /X1 (Y0)"  '-'=横線 '.'=空き  links=縦線を下ろす位置
  function build(name, devs, rungs) {
    const p = { name, devs: {}, rungs: [] };
    for (const d in devs) { const [n, k, x] = devs[d]; p.devs[d] = { n, k, w: x, p: x }; }
    for (const [note, ...rows] of rungs) p.rungs.push({
      note, rows: rows.map(([s, links = []]) => {
        const w = newRow(), m = s.match(/\((?:([SR]) )?(\w+)\)/);
        s.replace(/\(.*\)/, '').trim().split(/\s+/).filter(Boolean).forEach((t, c) => {
          w.c[c] = t === '.' ? null : t === '-' ? { t: 'w' } : t[0] === '/' ? { t: 'nc', d: t.slice(1) } : { t: 'no', d: t };
        });
        if (m) {
          w.o = { t: m[1] === 'S' ? 'set' : m[1] === 'R' ? 'rst' : 'out', d: m[2] };
          for (let c = COLS - 1; c >= 0 && !w.c[c]; c--) w.c[c] = { t: 'w' };
        }
        links.forEach(c => w.v[c] = 1);
        return w;
      })
    });
    return normalize(p);
  }

  g.Engine = { COLS, LIMIT, KINDS, validDev, newRow, newRung, dev, sym, normalize, newState, conduct, readInputs, scan, currents, shown, series, dropStale, paths, lint, runTest, build };
  if (typeof module !== 'undefined') module.exports = g.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
