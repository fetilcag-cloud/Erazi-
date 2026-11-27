// Ərazi Ustası - server tərəfi oyun məntiqi (asılılıq yoxdur)
const GW = 224, GH = 150, N = GW * GH, TAU = Math.PI * 2, rnd = Math.random;
const DEF_NAMES = ["Aslan", "Rəşad", "Leyla", "Kamran", "Aysel", "Tural", "Nigar", "Elvin"];
function createGame(hard) {
const own = new Uint8Array(N), trl = new Uint8Array(N), cnt = new Int32Array(9);
const chO = [], chT = [], mO = new Uint8Array(N), mT = new Uint8Array(N);
const names = DEF_NAMES.slice();
const E = DEF_NAMES.map((_, i) => ({
  id: i + 1, x: 0, y: 0, h: 0, ci: 0, bs: hard ? 10 : 7.2, sp: 7.2, trail: [], alive: false, rt: 0,
  wp: [], hx: 0, hy: 0, sg: 1, conn: null, des: null, tr: 3.8
}));
const adiff = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
const turn = (e, des, tr, dt) => { e.h += Math.max(-tr * dt, Math.min(tr * dt, adiff(des - e.h))); };

function setOwn(i, v) {
  const p = own[i]; if (p === v) return;
  if (p) cnt[p]--; if (v) cnt[v]++;
  own[i] = v; if (!mO[i]) { mO[i] = 1; chO.push(i); }
}
function setTrl(i, v) { trl[i] = v; if (!mT[i]) { mT[i] = 1; chT.push(i); } }

function spawnE(e) {
  for (let k = 0; k < 4000; k++) {
    const x = 12 + (rnd() * (GW - 24) | 0), y = 12 + (rnd() * (GH - 24) | 0);
    let ok = true;
    for (let a = -8; a <= 8 && ok; a++) for (let b = -8; b <= 8; b++) {
      const j = (y + b) * GW + x + a; if (own[j] || trl[j]) { ok = false; break; }
    }
    if (ok) for (const o of E) if (o !== e && o.alive && Math.hypot(o.x - x, o.y - y) < 14) { ok = false; break; }
    if (!ok) continue;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) setOwn((y + b) * GW + x + a, e.id);
    e.x = x + 0.5; e.y = y + 0.5; e.h = rnd() * TAU; e.ci = y * GW + x;
    e.trail = []; e.wp = []; e.hx = x; e.hy = y; e.sg = rnd() < 0.5 ? 1 : -1; e.alive = true;
    return true;
  }
  e.rt = 1.5; return false;
}
function kill(e, by) {
  if (!e.alive) return;
  const to = by && by.alive && by !== e ? by.id : 0;
  for (const i of e.trail) { setTrl(i, 0); if (to) setOwn(i, to); }
  e.trail = [];
  for (let i = 0; i < N; i++) if (own[i] === e.id) setOwn(i, to);
  e.alive = false;
  e.rt = e.conn ? 2.5 : (hard ? 1.5 + rnd() : 3 + rnd() * 3);
}
function capture(e) {
  for (const i of e.trail) { setOwn(i, e.id); setTrl(i, 0); }
  e.trail = [];
  const seen = new Uint8Array(N), q = [];
  const push = i => { if (!seen[i] && own[i] !== e.id) { seen[i] = 1; q.push(i); } };
  for (let x = 0; x < GW; x++) { push(x); push((GH - 1) * GW + x); }
  for (let y = 0; y < GH; y++) { push(y * GW); push(y * GW + GW - 1); }
  while (q.length) {
    const i = q.pop(), x = i % GW, y = (i / GW) | 0;
    if (x > 0) push(i - 1); if (x < GW - 1) push(i + 1);
    if (y > 0) push(i - GW); if (y < GH - 1) push(i + GW);
  }
  for (let i = 0; i < N; i++) if (!seen[i] && own[i] !== e.id) setOwn(i, e.id);
}
function enter(e, i) {
  const t = trl[i];
  if (t && t !== e.id) kill(E[t - 1], e);
  else if (t === e.id) {
    const k = e.trail.lastIndexOf(i);
    if (k >= 0 && k < e.trail.length - 6) { kill(e); return; }
  }
  if (!e.alive) return;
  if (own[i] === e.id) {
    if (e.trail.length) capture(e);
    e.hx = i % GW; e.hy = (i / GW) | 0;
  } else if (!trl[i]) { setTrl(i, e.id); e.trail.push(i); }
}
function move(e, dt) {
  let d = e.sp * dt;
  while (d > 0 && e.alive) {
    const s = Math.min(0.28, d); d -= s;
    e.x = Math.min(GW - 0.5, Math.max(0.5, e.x + Math.cos(e.h) * s));
    e.y = Math.min(GH - 0.5, Math.max(0.5, e.y + Math.sin(e.h) * s));
    const i = (e.y | 0) * GW + (e.x | 0);
    if (i !== e.ci) { e.ci = i; enter(e, i); }
  }
}

function aiHard(e, dt) {
  const inH = own[e.ci] === e.id;
  let threat = e.trail.length > 150;
  if (!threat && e.trail.length > 3) {
    for (const o of E) {
      if (o === e || !o.alive || Math.hypot(o.x - e.x, o.y - e.y) > 40) continue;
      for (let k = 0; k < e.trail.length; k += 3) {
        const c = e.trail[k];
        if (Math.abs(c % GW - o.x) + Math.abs(((c / GW) | 0) - o.y) < 10) { threat = true; break; }
      }
      if (threat) break;
    }
  }
  let tgt = null;
  if (!threat) {
    let bd = 45;
    for (const o of E) {
      if (o === e || !o.alive || !o.trail.length) continue;
      for (let k = 0; k < o.trail.length; k += 2) {
        const c = o.trail[k], cx = c % GW + 0.5, cy = ((c / GW) | 0) + 0.5, d = Math.hypot(cx - e.x, cy - e.y);
        if (d < bd) { bd = d; tgt = [cx, cy]; }
      }
    }
  }
  let des = e.h;
  if (threat) { e.wp = []; des = Math.atan2(e.hy + 0.5 - e.y, e.hx + 0.5 - e.x); }
  else if (tgt) { e.wp = []; des = Math.atan2(tgt[1] - e.y, tgt[0] - e.x); }
  else {
    if (inH && !e.trail.length && !e.wp.length) {
      const th = rnd() * TAU, L = 18 + rnd() * 45;
      const cl = (v, m) => Math.min(m - 6, Math.max(6, v));
      e.wp = [
        [cl(e.x + Math.cos(th) * L, GW), cl(e.y + Math.sin(th) * L, GH)],
        [cl(e.x + Math.cos(th + 1.25) * L * 0.9, GW), cl(e.y + Math.sin(th + 1.25) * L * 0.9, GH)],
        [e.hx + 0.5, e.hy + 0.5]
      ];
    }
    const w = e.wp[0];
    if (w) { des = Math.atan2(w[1] - e.y, w[0] - e.x); if (Math.hypot(w[0] - e.x, w[1] - e.y) < 2.5) e.wp.shift(); }
    else if (!inH) des = Math.atan2(e.hy + 0.5 - e.y, e.hx + 0.5 - e.x);
  }
  for (const d of [2.5, 5]) {
    const a = (e.x + Math.cos(e.h) * d) | 0, b = (e.y + Math.sin(e.h) * d) | 0;
    if (a < 2 || b < 2 || a >= GW - 2 || b >= GH - 2) { des = Math.atan2(GH / 2 - e.y, GW / 2 - e.x); break; }
    const j = b * GW + a;
    if (trl[j] === e.id && e.trail.lastIndexOf(j) < e.trail.length - 6) { des = e.h + e.sg * 1.7; break; }
  }
  turn(e, des, 5, dt);
}

function ai(e, dt) {
  if (hard) return aiHard(e, dt);
  const inH = own[e.ci] === e.id;
  if (inH && !e.trail.length && !e.wp.length) {
    const th = rnd() * TAU, L = 14 + rnd() * 40;
    const cl = (v, m) => Math.min(m - 6, Math.max(6, v));
    e.wp = [
      [cl(e.x + Math.cos(th) * L, GW), cl(e.y + Math.sin(th) * L, GH)],
      [cl(e.x + Math.cos(th + 1.25) * L * 0.9, GW), cl(e.y + Math.sin(th + 1.25) * L * 0.9, GH)],
      [e.hx + 0.5, e.hy + 0.5]
    ];
  }
  let des = e.h; const w = e.wp[0];
  if (w) { des = Math.atan2(w[1] - e.y, w[0] - e.x); if (Math.hypot(w[0] - e.x, w[1] - e.y) < 2.5) e.wp.shift(); }
  else if (!inH) des = Math.atan2(e.hy + 0.5 - e.y, e.hx + 0.5 - e.x);
  for (const d of [2.5, 5]) {
    const a = (e.x + Math.cos(e.h) * d) | 0, b = (e.y + Math.sin(e.h) * d) | 0;
    if (a < 2 || b < 2 || a >= GW - 2 || b >= GH - 2) { des = Math.atan2(GH / 2 - e.y, GW / 2 - e.x); break; }
    const j = b * GW + a;
    if (trl[j] === e.id && e.trail.lastIndexOf(j) < e.trail.length - 6) { des = e.h + e.sg * 1.7; break; }
  }
  turn(e, des, 2.8, dt);
}
function tick(dt) {
  for (const e of E) {
    if (!e.alive) { if ((e.rt -= dt) <= 0) spawnE(e); continue; }
    e.sp = e.bs * (1 + Math.min(0.35, cnt[e.id] / N * 1.2));
    if (e.conn) { if (e.des != null) turn(e, e.des, e.tr, dt); }
    else ai(e, dt);
    move(e, dt);
  }
  for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) {
    const p = E[a], q = E[b];
    if (p.alive && q.alive && Math.hypot(p.x - q.x, p.y - q.y) < 1.1 && own[p.ci] !== p.id && own[q.ci] !== q.id) { kill(p); kill(q); }
  }
}
const entsMsg = () => E.map(e => [+e.x.toFixed(2), +e.y.toFixed(2), +e.h.toFixed(2), e.alive ? 1 : 0]);
function fullMsg() {
  const a = new Array(N); for (let i = 0; i < N; i++) a[i] = own[i];
  const r = []; for (let i = 0; i < N; i++) if (trl[i]) r.push(i, trl[i]);
  return { own: a.join(""), trl: r, e: entsMsg() };
}
function snapMsg() {
  let m;
  if (chO.length > 3000 || chT.length > 3000) m = Object.assign({ t: "f" }, fullMsg());
  else {
    const o = [], r = [];
    for (const i of chO) o.push(i, own[i]);
    for (const i of chT) r.push(i, trl[i]);
    m = { t: "s", o, r, e: entsMsg() };
  }
  for (const i of chO) mO[i] = 0; for (const i of chT) mT[i] = 0;
  chO.length = 0; chT.length = 0;
  return m;
}
function join(conn) {
  const e = E.find(x => !x.conn); if (!e) return null;
  e.conn = conn; e.des = null; e.bs = 8.2; names[e.id - 1] = "Oyunçu" + e.id;
  if (e.alive) kill(e); spawnE(e); e.rt = 0;
  return e;
}
function leave(e) { e.conn = null; e.des = null; e.bs = hard ? 10 : 7.2; names[e.id - 1] = DEF_NAMES[e.id - 1]; }
E.forEach(spawnE);
return { E, names, tick, snapMsg, fullMsg, join, leave };
}
module.exports = createGame;
