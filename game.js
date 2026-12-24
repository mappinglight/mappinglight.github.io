{
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const SITE = 'https://mappinglight.github.io/';

// light colours, in the order they enter the game. Each one also has its own shape.
const COL = [[52, 146, 255], [255, 146, 56], [255, 112, 172], [170, 122, 255]];
const GOLD = [255, 210, 122], WHITE = [246, 245, 247];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const NP = 10;
const RANKS = [[0, 'Étincelle'], [1500, 'Lanterne'], [5000, 'Projecteur'], [12000, 'Maître de la lumière'], [25000, 'Légende du Bardo']];

// ---------- saved data
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let best = +store.get('ml3_best', 0) || 0;
let got = store.get('ml3_got', []); if (!Array.isArray(got)) got = [];
got = got.filter(i => Number.isInteger(i) && i >= 0 && i < NP);
let tot = +store.get('ml3_tot', 0) || 0, skin = clamp(+store.get('ml3_skin', 0) || 0, 0, 4);
const SKINS = [[0, 'Bol'], [60, 'Couffin'], [250, 'Lanterne'], [600, 'Croissant'], [1200, 'Diamant']];
const skinsOpen = () => SKINS.filter(k => tot >= k[0]).length;
const dNow = new Date(), day = dNow.getFullYear() * 372 + dNow.getMonth() * 31 + dNow.getDate();
const MIS = [['combo', 20, 'fais un combo de 20'], ['gold', 3, 'attrape 3 lumières dorées en une partie'], ['near', 12, 'frôle 12 mauvaises lumières en une partie'], ['level', 6, 'atteins le niveau 6'], ['score', 3000, 'dépasse 3 000 points'], ['perf', 40, 'fais 40 « Parfait » en une partie']][day % 6];
let misDone = store.get('ml3_mis', 0) === day;
const duel = clamp(parseInt(new URLSearchParams(location.search).get('d'), 10) || 0, 0, 9999999);

// ---------- layout
const cv = $('c'), cx = cv.getContext('2d');
let W, H, D, FW, X0, U, PX, PY, PR, BY, BY0;
function size() {
  D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * D; cv.height = H * D;
  FW = Math.min(W, H * .64); X0 = (W - FW) / 2; U = FW / 390;
  PX = W / 2; PR = Math.min(FW * .4, H * .215); PY = H * .385; BY0 = H * .7; BY = BY0;
  makeSprites(); if (photos[pi]) prepPhoto(true);
}

// ---------- light sprites
let SP = [], SPP = [], SPG, SPX, SPH;
const POW = [['mag', 'Aimant', 6], ['slow', 'Ralenti', 4], ['shield', 'Bouclier', 0], ['big', 'Grand panier', 7]];
function shape(g, k, r) {
  g.beginPath();
  if (k === 0) g.arc(0, 0, r * .62, 0, TAU);
  else if (k === 1) { g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); }
  else if (k === 2) { g.moveTo(0, -r * .9); g.lineTo(r * .9, r * .65); g.lineTo(-r * .9, r * .65); }
  else g.rect(-r * .62, -r * .62, r * 1.24, r * 1.24);
  g.closePath();
}
function sprite(col, draw) {
  const r = 18 * U, s = Math.ceil(r * 5 * D), c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); g.scale(D, D); g.translate(s / D / 2, s / D / 2);
  if (col) {
    const h = g.createRadialGradient(0, 0, r * .6, 0, 0, r * 2.4); h.addColorStop(0, css(col, .55)); h.addColorStop(.4, css(col, .16)); h.addColorStop(1, css(col, 0));
    g.fillStyle = h; g.beginPath(); g.arc(0, 0, r * 2.4, 0, TAU); g.fill();
    const b = g.createRadialGradient(-r * .3, -r * .35, r * .05, 0, 0, r); b.addColorStop(0, css(col.map(v => v + (255 - v) * .6))); b.addColorStop(.55, css(col)); b.addColorStop(1, css(col.map(v => v * .62)));
    g.fillStyle = b; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.strokeStyle = css(col.map(v => v + (255 - v) * .7), .95); g.lineWidth = 1.6 * U; g.stroke();
  }
  draw(g, r); return c;
}
function makeSprites() {
  SP = COL.map((c, k) => sprite(c, (g, r) => { g.fillStyle = 'rgba(255,255,255,.95)'; shape(g, k, r * .5); g.fill(); }));
  const xx = (g, r, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-r * .4, -r * .4); g.lineTo(r * .4, r * .4); g.moveTo(r * .4, -r * .4); g.lineTo(-r * .4, r * .4); g.stroke(); };
  SPG = sprite(GOLD, (g, r) => { g.fillStyle = '#3a2408'; for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(a * i * r * .17, b * i * r * .13, r * .075, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(0, -r * .16); g.lineTo(r * .22, 0); g.lineTo(0, r * .16); g.lineTo(-r * .22, 0); g.fill(); });
  SPH = sprite(WHITE, (g, r) => { g.fillStyle = '#E8406A'; g.beginPath(); g.moveTo(0, r * .5); g.bezierCurveTo(-r * .9, -r * .1, -r * .45, -r * .65, 0, -r * .2); g.bezierCurveTo(r * .45, -r * .65, r * .9, -r * .1, 0, r * .5); g.fill(); });
  SPP = ['mag', 'slow', 'shield', 'big'].map(k => sprite([225, 232, 255], (g, r) => { g.fillStyle = '#101018'; g.beginPath(); g.arc(0, 0, r * .8, 0, TAU); g.fill(); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 2.4 * U; g.lineCap = g.lineJoin = 'round'; const q = r * .4; g.beginPath();
    if (k === 'mag') { g.moveTo(-q, -q); g.lineTo(-q, 0); g.arc(0, 0, q, Math.PI, 0, true); g.lineTo(q, -q); }
    else if (k === 'slow') { g.arc(0, 0, q * 1.1, 0, TAU); g.moveTo(0, -q * .6); g.lineTo(0, 0); g.lineTo(q * .5, q * .2); }
    else if (k === 'shield') { g.moveTo(0, -q * 1.15); g.lineTo(q, -q * .7); g.quadraticCurveTo(q, q * .7, 0, q * 1.2); g.quadraticCurveTo(-q, q * .7, -q, -q * .7); g.closePath(); }
    else { g.moveTo(-q * 1.2, 0); g.lineTo(q * 1.2, 0); g.moveTo(-q * .7, -q * .5); g.lineTo(-q * 1.2, 0); g.lineTo(-q * .7, q * .5); g.moveTo(q * .7, -q * .5); g.lineTo(q * 1.2, 0); g.lineTo(q * .7, q * .5); }
    g.stroke(); }));
  SPX = sprite(null, (g, r) => { g.fillStyle = '#15151d'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.setLineDash([4 * U, 4 * U]); g.strokeStyle = 'rgba(255,90,90,.9)'; g.lineWidth = 2 * U; g.stroke(); g.setLineDash([]); xx(g, r * .8, 'rgba(255,90,90,.95)', 2.6 * U); });
}

// ---------- photos drawn dot by dot
const photos = []; let pi = 0, dots = [], lit = 0, rc = document.createElement('canvas'), rg = rc.getContext('2d');
for (let i = 0; i < NP; i++) { const im = new Image(); im.onload = () => { photos[i] = im; if (i === pi && !dots.length && W) prepPhoto(); }; im.src = 'p' + String(i).padStart(2, '0') + '.jpg'; }
function pickPhoto() { const left = []; for (let i = 0; i < NP; i++) if (!got.includes(i)) left.push(i); return left.length ? left[0] : (pi + 1 + Math.floor(Math.random() * (NP - 1))) % NP; }
function prepPhoto(keep) {
  const im = photos[pi], n = 50, k = keep && dots.length ? lit / dots.length : 0; dots = []; lit = 0;
  rc.width = rc.height = Math.ceil(PR * 2 * D); rg.setTransform(D, 0, 0, D, 0, 0);
  if (!im) return;
  const t = document.createElement('canvas'); t.width = t.height = n; const tg = t.getContext('2d', { willReadFrequently: true }); tg.drawImage(im, 0, 0, n, n);
  const d = tg.getImageData(0, 0, n, n).data, p = PR * 2 / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) * p, y = (j + .5) * p; if (Math.hypot(x - PR, y - PR) > PR - p * .4) continue;
    const o = (j * n + i) * 4, m = Math.max(d[o], d[o + 1], d[o + 2]) / 255, b = m > .02 ? Math.min(1, m * 1.25 + .1) / m : 1;
    dots.push([x, y, p * (.12 + .38 * Math.pow(m, .7)), `rgb(${Math.min(255, d[o] * b) | 0},${Math.min(255, d[o + 1] * b) | 0},${Math.min(255, d[o + 2] * b) | 0})`, Math.random()]);
  }
  dots.sort((a, b) => a[4] - b[4]);
  rg.fillStyle = 'rgba(242,240,235,.13)'; for (const q of dots) { rg.beginPath(); rg.arc(q[0], q[1], p * .1, 0, TAU); rg.fill(); }
  lightTo(k);
}
function lightTo(f) { const to = Math.floor(dots.length * clamp(f, 0, 1)); for (; lit < to; lit++) { const q = dots[lit]; rg.fillStyle = q[3]; rg.beginPath(); rg.arc(q[0], q[1], q[2], 0, TAU); rg.fill(); } }

// ---------- sound
let AC, out, nb, muted = false, stepI = 0, stepT = 0;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const cp = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = muted ? 0 : .75; out.connect(cp).connect(AC.destination);
    nb = AC.createBuffer(1, AC.sampleRate * .2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (AC.state !== 'running') AC.resume().catch(() => {});
}
function tone(f, d, type, v, t = AC ? AC.currentTime : 0, to = 0) {
  if (!AC || AC.state !== 'running') return; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
}
function tick(t, f, v, d) { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + d + .01); }
const PENTA = [0, 3, 5, 7, 10], note = i => 293.66 * Math.pow(2, (PENTA[i % 5] + 12 * Math.floor(i / 5)) / 12);
const BASS = [0, , 0, , 7, , 5, 0, , 0, , 3, 5, , 3, ,];
function music() {                       // hand drum, metal castanets and a plucked bass
  if (!AC || AC.state !== 'running' || (mode !== 'play' && mode !== 'show')) { stepT = 0; return; }
  if (stepT < AC.currentTime) stepT = AC.currentTime + .05;
  while (stepT < AC.currentTime + .22) {
    const s = stepI % 16, q = 60 / Math.min(150, 100 + level * 5) / 4;
    if (s === 0 || s === 6 || s === 8) tone(120, .24, 'sine', .55, stepT, 45);
    if (s % 4 !== 1 && level > 1) tick(stepT, 3600, s % 4 === 0 ? .32 : .17, .045);
    if (s === 4 || s === 12) tick(stepT, 1700, .4, .09);
    if (BASS[s] !== undefined) tone(73.42 * Math.pow(2, BASS[s] / 12), .22, 'triangle', .34, stepT);
    if (fever > 0 && s % 2 === 0) tone(note(5 + (stepI / 2) % 8 | 0), .12, 'square', .035, stepT);
    stepT += q; stepI++;
  }
}
setInterval(music, 60);
const sCatch = (c, p) => { const f = note(Math.min(c, 14)); tone(f, .28, 'triangle', .3); if (p) tone(f * 2, .2, 'sine', .12); };
const sBad = () => { tone(150, .4, 'sawtooth', .2, undefined, 50); if (AC) tick(AC.currentTime, 500, .5, .2); };
const sUp = () => [0, 2, 4, 5, 7, 9].forEach((k, i) => AC && tone(note(k), .35, 'triangle', .22, AC.currentTime + i * .07));
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? '×' : '♪'; if (out) out.gain.value = muted ? 0 : .75; };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

// ---------- state
let mode = 'idle', gt = 0, score = 0, shown = 0, lives = 3, level = 1, fill = 0, need = 8, combo = 0, lost = 0, orbs = [], parts = [], txt = [], rings = [];
let cur = 0, nxt = 0, chg = 1e9, spawnT = 0, fever = 0, goldT = 14, shake = 0, slow = 0, flash = 0, hurt = 0, safe = 0, showT = 0, lastX = 0, lastBad = 0, beat = false, news = [], blend = 0, basketC = COL[0].slice(), firstMove = false;
let mag = 0, sloT = 0, shield = false, big = 0, powT = 9, last = false, revived = false, caught = 0, st = {}, fy = null, stop = 0;
const isGood = o => 'ghrp'.includes(o.k) || (o.k === 'c' && (fever > 0 || o.col === cur));
function stat(k, v) { st[k] = Math.max(st[k] || 0, v); if (!misDone && k === MIS[0] && st[k] >= MIS[1]) { misDone = true; store.set('ml3_mis', day); caught += 50; say('Mission du jour', 'réussie : +50 lumières', 1.8); sUp(); } }
const ban = { t: 0, a: '', b: '' };
const B = { x: 0, v: 0, tx: 0, sq: 0, tilt: 0 };
const nCol = () => level < 2 ? 1 : level < 4 ? 2 : level < 7 ? 3 : 4;
const fallT = () => Math.max(.74, 2.5 * Math.pow(.865, level - 1));
const gap = () => Math.max(.22, .78 * Math.pow(.88, level - 1));
const chgEvery = () => Math.max(3, 8.5 - level * .6);
const bw = () => FW * Math.max(.155, .205 - level * .005) * (big > 0 ? 1.6 : 1);
const mult = () => combo >= 45 ? 5 : combo >= 30 ? 4 : combo >= 18 ? 3 : combo >= 8 ? 2 : 1;
const goalScore = () => duel > 0 && score < duel ? duel : best;
function say(a, b, t = 1.5) { ban.a = a; ban.b = b; ban.t = t; }

function spawn() {
  const T = fallT() * rand(.94, 1.06), arr = gt + T, tgt = arr > chg ? nxt : cur, bwid = bw(), r = 18 * U, L = X0 + r + 6, R = X0 + FW - r - 6;
  let k = 'c', col = tgt;
  const u = Math.random(), hard = Math.min(.46, level < 2 ? 0 : .2 + level * .035);
  if (fever > 0) col = Math.floor(Math.random() * 4);
  else if (goldT <= 0) { k = 'g'; goldT = rand(17, 24); }
  else if (powT <= 0 && level > 1) { powT = rand(15, 22); if (lives < 3 && Math.random() < .3) k = 'h'; else { k = 'p'; col = Math.floor(Math.random() * POW.length); } }
  else if (level > 2 && u < .03 + Math.min(.13, level * .018)) k = 'x';
  else if (Math.random() < hard) { const o = []; for (let i = 0; i < nCol(); i++) if (i !== tgt) o.push(i); if (o.length) col = o[Math.floor(Math.random() * o.length)]; }
  const good = 'ghp'.includes(k) || (k === 'c' && (col === tgt || fever > 0));
  let x = 0;                                             // always leave a fair way through
  for (let i = 0; i < 14; i++) { x = rand(L, R); if (good ? Math.abs(x - lastX) < FW * .55 && Math.abs(x - lastBad) > bwid * .5 + r * 1.7 : Math.abs(x - lastX) > bwid * .5 + r * 1.7) break; }
  if (good) lastX = x; else lastBad = x;
  const sway = level > 4 && fever <= 0 && Math.random() < .35 ? rand(14, 30) * U : 0;
  orbs.push({ k, col, x, x0: x, y: -r * 2, vy: (BY + r * 2) / T, r, sway, ph: rand(0, 6), a: 0 });
}
function burst(x, y, c, n, v = 1) { for (let i = 0; i < n && parts.length < 420; i++) { const a = rand(0, TAU), s = rand(60, 380) * U * v; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90 * U, r: rand(1.4, 4) * U, c: Math.random() < .3 ? WHITE : c, l: 1, d: rand(.4, .95) }); } }
function pop(x, y, t, c, s = 1) { txt.push({ x, y, t, c, l: 1, s }); }
function add(p) { score += p; stat('score', score); const g = goalScore(); if (!beat && g > 0 && score > g) { beat = true; hud(); const d = g === duel; say(d ? 'Défi gagné !' : 'Record battu !', 'continue', 1.6); sUp(); for (let i = 0; i < 3; i++) burst(rand(X0, X0 + FW), H * .4, GOLD, 26, 1.3); } }

function hit(o) {
  B.sq = 1;
  const top = BY - 12 * U;
  if (o.k === 'h') { lives = Math.min(3, lives + 1); hud(); sUp(); pop(o.x, top, '+1 vie', '#FF9DB5', 1.2); burst(o.x, top, [255, 120, 150], 26); return; }
  if (o.k === 'p') { const p = POW[o.col]; if (p[0] === 'mag') mag = p[2]; else if (p[0] === 'slow') sloT = p[2]; else if (p[0] === 'big') big = p[2]; else shield = true; sUp(); buzz(20); pop(o.x, top, p[1], '#fff', 1.2); burst(o.x, top, WHITE, 26); return; }
  if (o.k === 'r') { last = false; revived = true; lives = 1; fever = 4; combo = 0; safe = 1; flash = 1; hud(); sUp(); buzz([20, 30, 60]); burst(o.x, top, GOLD, 80, 1.5); say('Sauvé !', 'ça repart', 1.4); return; }
  if (o.k === 'g') { fever = 6; combo++; stat('gold', (st.gold || 0) + 1); add(100 * mult()); sUp(); flash = .6; say('Pluie de lumière', 'attrape tout', 1.3); burst(o.x, top, GOLD, 60, 1.4); buzz(30); return; }
  if (o.k === 'c' && (fever > 0 || o.col === cur)) {
    combo++; lost = 0; caught++; stop = .018; stat('combo', combo);
    const perf = Math.abs(o.x - B.x) < bw() * .17, p = Math.round(10 * mult() * (perf ? 1.5 : 1) * (fever > 0 ? 2 : 1)); add(p); if (perf) stat('perf', (st.perf || 0) + 1);
    fill = Math.min(need, fill + 1); lightTo(fill / need);
    sCatch(combo, perf); buzz(8); burst(o.x, top, COL[o.col], perf ? 22 : 12); rings.push({ x: B.x, y: BY, r: bw() * .5, l: 1, c: COL[o.col] });
    pop(o.x, top - 14 * U, (perf ? 'Parfait +' : '+') + p, css(COL[o.col].map(v => v + (255 - v) * .35)), perf ? 1.25 : 1);
    if ([8, 18, 30, 45].includes(combo)) { say('Combo ×' + mult(), '', .9); tone(note(9), .5, 'triangle', .2); }
    if (fill >= need) reveal();
    return;
  }
  if (safe > 0) return;
  hurtMe(o.x, top, o.k === 'x' ? 'Éteinte' : 'Mauvaise couleur');
}
function hurtMe(x, y, why) {
  if (shield) { shield = false; safe = .8; shake = .4; combo = Math.floor(combo / 2); pop(x, y - 20 * U, 'Protégé', '#fff', 1.1); burst(x, y, WHITE, 40, 1.2); rings.push({ x: B.x, y: BY, r: bw() * .7, l: 1.4, c: WHITE }); tone(500, .3, 'triangle', .25, undefined, 250); return; }
  lives--; combo = 0; lost = 0; safe = 1; shake = 1; slow = .5; hurt = 1; sBad(); buzz([40, 40, 60]); hud(); pop(clamp(x, X0 + 90 * U, X0 + FW - 90 * U), y - 20 * U, why, '#FF8A8A', 1.1); burst(x, y, [255, 90, 90], 30);
  if (lives <= 0) {
    if (revived || level < 2) { over(); return; }
    last = true; revived = true; orbs = []; mag = sloT = big = fever = 0; say('Dernière chance', 'attrape la lumière dorée', 2);
    let gx = rand(X0 + 40 * U, X0 + FW - 40 * U); if (Math.abs(gx - B.x) < FW * .3) gx = B.x < W / 2 ? X0 + FW * .82 : X0 + FW * .18;
    orbs.push({ k: 'r', col: 0, x: gx, x0: gx, y: -90 * U, vy: (BY + 90 * U) / 1.5, r: 18 * U, sway: 0, ph: 0, a: 0 });
  }
}
function reveal() {
  mode = 'show'; showT = 0; flash = 1; fever = 0; add(100 * level); sUp(); mag = 0; buzz([20, 30, 20]);
  for (const o of orbs) burst(o.x, o.y, o.k === 'c' ? COL[o.col] : GOLD, 8); orbs = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; burst(PX + Math.cos(a) * PR, PY + Math.sin(a) * PR, COL[i % 4], 20, 1.2); }
  if (!got.includes(pi)) { got.push(pi); news.push(pi); store.set('ml3_got', got); say('Projection débloquée', got.length + ' sur ' + NP, 2.2); } else say('Bardo rallumé', '+' + fmt(100 * level) + ' points', 2.2);
}
function nextLevel() {
  level++; fill = 0; need = Math.min(34, 6 + level * 3); mode = 'play'; pi = pickPhoto(); prepPhoto();
  cur = level === 2 ? 1 : (cur + 1 + Math.floor(Math.random() * (nCol() - 1))) % nCol(); chg = level > 2 ? gt + chgEvery() : 1e9; pickNext(); spawnT = .35; safe = .6; hud(); stat('level', level);
  say('Niveau ' + level, level === 2 ? 'ton panier change de couleur' : level === 3 ? 'il change en pleine partie' : level === 4 || level === 7 ? 'nouvelle couleur' : level % 4 === 1 ? 'bonus : attrape tout' : 'plus vite', 1.5);
  if (level % 4 === 1) { fever = 6; flash = .5; }
}
function pickNext() { nxt = nCol() < 2 ? cur : (cur + 1 + Math.floor(Math.random() * (nCol() - 1))) % nCol(); }
function hud() { $('lvl').textContent = 'Niveau ' + level; [...$('lives').children].forEach((e, i) => e.className = i < lives ? '' : 'off'); const g = goalScore(); $('target').textContent = beat ? 'nouveau record' : g > 0 ? (g === duel ? 'défi : ' : 'record : ') + fmt(g) : ''; }

function begin() {
  audio(); $('start').classList.add('hide'); $('end').classList.add('hide'); $('hud').classList.add('on');
  score = shown = combo = lost = fill = fever = hurt = slow = mag = sloT = big = caught = 0; shield = last = revived = false; st = {}; powT = 7; BY = BY0; fy = null; cv.style.cursor = 'none'; lives = 3; level = 1; need = 6; orbs = []; txt = []; cur = 0; nxt = 0; chg = 1e9; goldT = 12; spawnT = .9; safe = 0; beat = false; news = []; lastX = B.x = B.tx = W / 2; lastBad = -999; firstMove = false;
  pi = pickPhoto(); prepPhoto(); mode = 'play'; stepI = 0; hud(); say('À toi', 'glisse ton pouce en bas', 1.6);
}
function over() {
  mode = 'over'; last = false; slow = .8; cv.style.cursor = '';
  const k0 = skinsOpen(); tot += caught; store.set('ml3_tot', tot); const k1 = skinsOpen(); if (k1 > k0) { skin = k1 - 1; store.set('ml3_skin', skin); } orbs.forEach(o => { o.vy *= .3; }); tone(300, 1.2, 'triangle', .25, undefined, 60);
  const old = best, rec = score > best; if (rec) { best = score; store.set('ml3_best', best); }
  const nr = RANKS.find(r => r[0] > score);
  $('final').textContent = fmt(score); $('rank').textContent = RANKS.filter(r => score >= r[0]).pop()[1];
  let g = '';
  if (duel && score > duel) g = 'Défi gagné ! Renvoie-le.';
  else if (duel) g = 'Encore ' + fmt(duel - score + 1) + ' points pour gagner le défi';
  else if (rec) g = 'Nouveau record !' + (nr ? ' Encore ' + fmt(nr[0] - score) + ' pour « ' + nr[1] + ' »' : '');
  else if (old - score < Math.max(300, old * .25)) g = 'À ' + fmt(old - score) + ' points de ton record';
  else if (nr) g = 'Encore ' + fmt(nr[0] - score) + ' points pour « ' + nr[1] + ' »';
  $('goal').textContent = g; album(1); skins(1); mission(); card = null;
  const nk = SKINS[k1]; $('lights').textContent = k1 > k0 ? 'Nouveau panier : ' + SKINS[skin][1] + ' !' : nk ? '+' + caught + ' lumières · encore ' + (nk[0] - tot) + ' pour le panier « ' + nk[1] + ' »' : '+' + caught + ' lumières · ' + fmt(tot) + ' au total';
  setTimeout(() => { $('hud').classList.remove('on'); $('end').classList.remove('hide'); $('end').scrollTop = 0; mode = 'idle'; makeCard(); }, 800);
}
function album(n) {
  const e = $('col' + n); e.textContent = '';
  for (let i = 0; i < NP; i++) { const d = document.createElement('i'); if (got.includes(i)) { d.className = 'got' + (n && news.includes(i) ? ' new' : ''); d.style.backgroundImage = `url(p${String(i).padStart(2, '0')}.jpg)`; } e.appendChild(d); }
  $('colT' + n).textContent = got.length >= NP ? 'Collection complète : tu as rallumé tout le Bardo' : got.length ? got.length + ' projections sur ' + NP + ' débloquées' : NP + ' projections du Bardo à débloquer';
}

function skins(n) {
  const e = $('sk' + n); e.textContent = ''; const open = skinsOpen();
  SKINS.forEach((k, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 112; const g = c.getContext('2d'); g.translate(56, 40); drawSkin(g, i, 74, i < open ? COL[i % 4] : [90, 90, 104], i < open ? .75 : 0, 0, 1.3, i < open ? '#F6F5F7' : '#5a5a68');
    b.className = i >= open ? 'lock' : i === skin ? 'sel' : ''; b.setAttribute('aria-label', 'Panier ' + k[1] + (i >= open ? ', à ' + k[0] + ' lumières' : '')); b.appendChild(c); if (i >= open) { const t = document.createElement('span'); t.textContent = fmt(k[0]); b.appendChild(t); }
    b.onclick = () => { if (i >= skinsOpen()) return; skin = i; store.set('ml3_skin', i); skins(0); skins(1); }; e.appendChild(b); });
}
function mission() { for (const n of [0, 1]) { $('mis' + n).textContent = misDone ? 'Mission du jour réussie. Reviens demain !' : 'Mission du jour : ' + MIS[2]; $('mis' + n).className = 'mis' + (misDone ? ' ok' : ''); } }

// ---------- share: a story-size picture and a challenge link
let card = null;
async function makeCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'), i = news.length ? news[news.length - 1] : got.length ? got[got.length - 1] : 0;
  g.fillStyle = '#040406'; g.fillRect(0, 0, 1080, 1920);
  let r = g.createRadialGradient(540, 760, 200, 540, 760, 950); r.addColorStop(0, 'rgba(165,135,236,.5)'); r.addColorStop(1, 'rgba(4,4,6,0)'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
  if (photos[i]) { g.save(); g.beginPath(); g.arc(540, 700, 400, 0, TAU); g.clip(); g.drawImage(photos[i], 140, 300, 800, 800); g.restore(); r = g.createLinearGradient(140, 300, 940, 1100); COL.forEach((k, n) => r.addColorStop(n / 3, css(k))); g.strokeStyle = r; g.lineWidth = 8; g.beginPath(); g.arc(540, 700, 400, 0, TAU); g.stroke(); }
  g.textAlign = 'center'; g.fillStyle = '#F2F0EB'; g.font = '400 44px Unbounded, sans-serif'; g.fillText($('rank').textContent, 540, 1220);
  g.font = '500 150px Unbounded, sans-serif'; g.fillText(fmt(score), 540, 1370);
  g.font = '400 40px Unbounded, sans-serif'; g.fillStyle = '#FFD27A'; g.fillText('Tu fais mieux ?', 540, 1455);
  const l = document.querySelector('.logo'); if (l.naturalWidth) { const h = 250 * l.naturalHeight / l.naturalWidth; g.drawImage(l, 415, 1510, 250, h); }
  g.fillStyle = 'rgba(242,240,235,.75)'; g.font = '400 27px Unbounded, sans-serif'; g.fillText('Musée National du Bardo, Alger · 11–20 février 2027', 540, 1795); g.fillText('mappinglight.github.io', 540, 1845);
  card = await new Promise(k => c.toBlob(k, 'image/jpeg', .9));
}
$('share').onclick = async () => {
  const url = SITE + '?d=' + score, text = `J’ai fait ${fmt(score)} sur Attrape la lumière. Tu fais mieux ? ${url}`;
  const f = card && window.File ? new File([card], 'mapping-light.jpg', { type: 'image/jpeg' }) : null;
  try {
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; }
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
  if (card) { $('picI').src = URL.createObjectURL(card); $('picT').textContent = (ok ? 'Lien du défi copié. ' : '') + 'Garde le doigt sur l’image pour l’enregistrer, puis mets-la en story.'; $('pic').style.display = 'flex'; }
  else { $('share').textContent = ok ? 'Lien copié' : 'Fais une capture'; setTimeout(() => $('share').textContent = 'Défier un ami', 2000); }
};
$('picX').onclick = () => { $('pic').style.display = 'none'; URL.revokeObjectURL($('picI').src); };

// ---------- input: slide anywhere, the basket follows the finger's movement
let pid = null, lx = 0; const keys = {};
cv.addEventListener('pointerdown', e => { e.preventDefault(); if (AC && AC.state !== 'running') audio(); pid = e.pointerId; lx = e.clientX; if (e.pointerType !== 'mouse') fy = e.clientY; try { cv.setPointerCapture(pid); } catch (x) {} if (e.pointerType === 'mouse') B.tx = e.clientX; });
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { B.tx = e.clientX; firstMove = true; } else if (e.pointerId === pid) { B.tx += (e.clientX - lx) * 1.45; lx = e.clientX; fy = e.clientY; firstMove = true; const h = bw() * .4; B.tx = clamp(B.tx, X0 + h, X0 + FW - h); } });
const up = e => { if (e.pointerId === pid) pid = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { keys[e.key] = 1; firstMove = true; } }); addEventListener('keyup', e => { keys[e.key] = 0; });

// ---------- update
function update(rdt) {
  if (slow > 0) slow -= rdt;
  if (stop > 0) { stop -= rdt; rdt *= .25; }
  const dt = rdt * (slow > 0 ? .35 : sloT > 0 ? .55 : 1), prim = BY - 4 * U;
  if (mode === 'play') { mag = Math.max(0, mag - rdt); sloT = Math.max(0, sloT - rdt); big = Math.max(0, big - rdt); powT -= rdt; }
  BY += ((fy === null ? BY0 : clamp(fy - 105 * U, H * .5, BY0)) - BY) * Math.min(1, rdt * 10);
  ban.t -= rdt; flash = Math.max(0, flash - rdt * 1.6); shake = Math.max(0, shake - rdt * 2.6); hurt = Math.max(0, hurt - rdt * 1.6); safe -= dt; B.sq = Math.max(0, B.sq - rdt * 5);
  shown += (score - shown) * Math.min(1, rdt * 12); if (score - shown < .6) shown = score;
  if (mode === 'play' || mode === 'show') $('score').textContent = fmt(shown);
  if (keys.ArrowLeft) B.tx -= FW * 1.5 * rdt; if (keys.ArrowRight) B.tx += FW * 1.5 * rdt;
  const h = bw() * .4; B.tx = clamp(B.tx, X0 + h, X0 + FW - h); const px = B.x; B.x += (B.tx - B.x) * Math.min(1, rdt * 26); B.v = (B.x - px) / Math.max(rdt, .001); B.tilt += (clamp(B.v / FW * .13, -.28, .28) - B.tilt) * Math.min(1, rdt * 14);
  const tc = fever > 0 ? COL[Math.floor(performance.now() / 110) % 4] : COL[cur]; for (let i = 0; i < 3; i++) basketC[i] += (tc[i] - basketC[i]) * Math.min(1, rdt * 14);
  if (mode === 'play') {
    gt += dt; spawnT -= dt; goldT -= dt;
    if (fever > 0) { fever -= dt; chg += dt; if (fever <= 0) { fever = 0; for (const o of orbs) if (o.k === 'c') o.col = cur; } }
    if (gt >= chg) { cur = nxt; pickNext(); chg = gt + chgEvery(); rings.push({ x: B.x, y: BY, r: bw() * .5, l: 1.4, c: COL[cur] }); burst(B.x, BY, COL[cur], 18); tone(note(7), .2, 'square', .06); safe = Math.max(safe, .25); }
    if (last) chg += dt; else if (spawnT <= 0) { spawn(); spawnT = fever > 0 ? .15 : gap() * rand(.88, 1.12); }
  } else if (mode === 'show') { showT += rdt; if (showT > 2.3) nextLevel(); }
  else if (mode === 'idle') { spawnT -= dt; if (spawnT <= 0 && orbs.length < 9) { orbs.push({ k: 'c', col: Math.floor(Math.random() * 4), x: rand(X0, X0 + FW), x0: 0, y: -40, vy: rand(50, 100) * U, r: 18 * U, sway: 0, ph: 0, a: 0, idle: 1 }); orbs[orbs.length - 1].x0 = orbs[orbs.length - 1].x; spawnT = .7; } }
  const rim = BY - 4 * U, half = bw() / 2;
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i], y0 = o.y; o.a = Math.min(1, o.a + dt * 5); o.y += o.vy * dt; o.x = clamp(o.x0 + Math.sin(gt * 2.6 + o.ph) * o.sway, X0 + o.r, X0 + FW - o.r);
    if (mag > 0 && mode === 'play' && isGood(o) && o.y > BY - H * .34) { o.sway *= .9; o.x0 += (B.x - o.x0) * Math.min(1, dt * 9); }
    if (mode === 'play' && !o.idle && y0 < prim && o.y >= rim) {
      const good = isGood(o);
      if (Math.abs(o.x - B.x) < half + o.r * (good ? .6 : -.2)) { orbs.splice(i, 1); hit(o); if (mode !== 'play' || last) break; continue; }
      if (o.k === 'r') { last = false; orbs.splice(i, 1); burst(o.x, BY, GOLD, 30); over(); break; }
      if (!good && Math.abs(o.x - B.x) < half + o.r * 1.2) { const p = 5 * mult(); add(p); stat('near', (st.near || 0) + 1); pop(o.x, BY - 8 * U, 'frôlé +' + p, 'rgba(255,255,255,.9)', .85); if (AC && AC.state === 'running') tick(AC.currentTime, 5200, .3, .07); }
      if (good && o.k === 'c' && fever <= 0) { combo = 0; lost++; pop(o.x, BY - 10 * U, 'raté', 'rgba(242,240,235,.6)', .8); if (lost >= 4) { hurtMe(o.x, BY, 'Trop de lumières perdues'); if (mode !== 'play' || last) break; } }
    }
    if (o.y > H + 60) orbs.splice(i, 1);
  }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(.05, dt); p.vy = p.vy * Math.pow(.05, dt) + 520 * U * dt; p.l -= dt / p.d; if (p.l <= 0) parts.splice(i, 1); }
  for (let i = txt.length - 1; i >= 0; i--) { txt[i].l -= rdt * 1.25; if (txt[i].l <= 0) txt.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { rings[i].l -= rdt * 2.6; rings[i].r += 240 * U * rdt; if (rings[i].l <= 0) rings.splice(i, 1); }
}

// ---------- baskets
function skinPath(g, k, rx, bh) {
  g.beginPath(); g.moveTo(-rx, 0);
  if (k === 0) { g.bezierCurveTo(-rx * .96, bh * .95, -rx * .42, bh, 0, bh); g.bezierCurveTo(rx * .42, bh, rx * .96, bh * .95, rx, 0); }
  else if (k === 1) { g.quadraticCurveTo(-rx * .98, bh * .6, -rx * .72, bh); g.lineTo(rx * .72, bh); g.quadraticCurveTo(rx * .98, bh * .6, rx, 0); }
  else if (k === 2) { g.lineTo(-rx * .92, bh * .45); g.lineTo(-rx * .5, bh * .95); g.lineTo(-rx * .2, bh * 1.12); g.lineTo(rx * .2, bh * 1.12); g.lineTo(rx * .5, bh * .95); g.lineTo(rx * .92, bh * .45); g.lineTo(rx, 0); }
  else if (k === 3) { g.bezierCurveTo(-rx * 1.12, bh * 1.35, rx * 1.12, bh * 1.35, rx, 0); g.bezierCurveTo(rx * .7, bh * .3, -rx * .7, bh * .3, -rx, 0); }
  else { g.lineTo(-rx * .8, bh * .3); g.lineTo(0, bh * 1.15); g.lineTo(rx * .8, bh * .3); g.lineTo(rx, 0); }
}
function drawSkin(g, k, w, c, f, wave, u, rim, tilt = 0) {
  const rx = w / 2, ry = w * .1, bh = w * .56, hi = v => c.map(x => x + (255 - x) * v);
  if (k === 1) { g.strokeStyle = css(hi(.35)); g.lineWidth = 2.6 * u; g.beginPath(); g.moveTo(-rx * .72, 0); g.bezierCurveTo(-rx * .6, -bh * .75, rx * .6, -bh * .75, rx * .72, 0); g.stroke(); }
  g.fillStyle = 'rgba(8,8,14,.95)'; if (k !== 3) { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); } skinPath(g, k, rx, bh); g.closePath(); g.fill(); g.fillStyle = css(c, .55); g.fill();
  g.save(); skinPath(g, k, rx, bh); g.closePath(); g.clip();
  if (f > 0) { const ly = bh * 1.1 * (1 - f * .95), lg = g.createLinearGradient(0, ly, 0, bh); lg.addColorStop(0, css(hi(.6))); lg.addColorStop(.35, css(hi(.12))); lg.addColorStop(1, css(c)); g.fillStyle = lg; g.beginPath(); g.moveTo(-rx, bh * 1.2); for (let i = 0; i <= 10; i++) { const x = -rx + w * i / 10; g.lineTo(x, ly + Math.sin(wave + i * .9) * 1.8 * u - x * tilt * .9); } g.lineTo(rx, bh * 1.2); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.1 * u;
  if (k === 1) { g.beginPath(); for (let i = -7; i <= 7; i++) { g.moveTo(i * rx * .2 - bh, 0); g.lineTo(i * rx * .2 + bh * .2, bh * 1.2); g.moveTo(i * rx * .2 + bh, 0); g.lineTo(i * rx * .2 - bh * .2, bh * 1.2); } g.stroke(); }
  if (k === 2) { g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = -4; i <= 4; i++) for (const y of [.18, .8]) { g.beginPath(); g.arc(i * rx * .2, bh * y, 1.5 * u, 0, TAU); g.fill(); } }
  if (k === 4) { g.beginPath(); g.moveTo(-rx * .8, bh * .3); g.lineTo(rx * .8, bh * .3); g.moveTo(-rx * .35, bh * .3); g.lineTo(0, bh * 1.15); g.lineTo(rx * .35, bh * .3); g.stroke(); }
  g.restore();
  g.lineJoin = 'round'; skinPath(g, k, rx, bh); g.lineWidth = 2.2 * u; g.strokeStyle = css(hi(.5)); g.stroke();
  g.lineWidth = 3.4 * u; g.strokeStyle = rim; g.beginPath(); if (k === 3) { g.moveTo(-rx, 0); g.bezierCurveTo(-rx * .7, bh * .3, rx * .7, bh * .3, rx, 0); } else g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.stroke();
}

// ---------- draw
function basket(now) {
  const w = bw(), rx = w / 2, bh = w * .56, c = basketC, warn = mode === 'play' && fever <= 0 && chg - gt < 1.3 && nCol() > 1 && !last;
  // light cone, shows the catching zone
  const g = cx.createLinearGradient(0, BY - H * .4, 0, BY); g.addColorStop(0, css(c, 0)); g.addColorStop(1, css(c, .17)); cx.fillStyle = g;
  cx.beginPath(); cx.moveTo(B.x - rx, BY); cx.lineTo(B.x - rx * 1.12, BY - H * .4); cx.lineTo(B.x + rx * 1.12, BY - H * .4); cx.lineTo(B.x + rx, BY); cx.fill();
  cx.save(); cx.translate(B.x, BY); cx.rotate(B.tilt); cx.scale(1 + B.sq * .16, 1 - B.sq * .2); if (safe > .3 && Math.floor(now * 12) % 2) cx.globalAlpha = .45;
  const hl = cx.createRadialGradient(0, bh * .4, rx * .3, 0, bh * .4, rx * 2.4); hl.addColorStop(0, css(c, .6)); hl.addColorStop(1, css(c, 0)); cx.fillStyle = hl; cx.beginPath(); cx.arc(0, bh * .4, rx * 2.4, 0, TAU); cx.fill();
  drawSkin(cx, skin, w, c, mode === 'show' ? 1 : fill / need, now * 6, U, warn && Math.floor(now * 9) % 2 ? css(COL[nxt]) : '#F6F5F7', B.tilt);
  if (fever <= 0) { cx.translate(0, bh * .52); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 5 * D; shape(cx, cur, w * .15); cx.fill(); cx.shadowBlur = 0; cx.translate(0, -bh * .52); }
  if (shield) { cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2 * U; cx.setLineDash([7 * U, 5 * U]); cx.lineDashOffset = -now * 30; cx.beginPath(); cx.ellipse(0, bh * .35, rx * 1.35, bh * 1.15, 0, 0, TAU); cx.stroke(); cx.setLineDash([]); }
  cx.restore();
  if (warn) { const k = clamp(1 - (chg - gt) / 1.3, 0, 1); cx.lineCap = 'round'; cx.lineWidth = 5 * U; cx.strokeStyle = 'rgba(255,255,255,.18)'; cx.beginPath(); cx.arc(B.x, BY + bh * .4, rx * 1.45, 0, TAU); cx.stroke(); cx.strokeStyle = css(COL[nxt]); cx.beginPath(); cx.arc(B.x, BY + bh * .4, rx * 1.45, -Math.PI / 2, -Math.PI / 2 + TAU * k); cx.stroke(); }
}
function label(t, x, y, px, c, a = 1, wt = 400) { cx.globalAlpha = a; cx.font = `${wt} ${px}px Unbounded, sans-serif`; cx.fillStyle = c; cx.fillText(t, x, y); cx.globalAlpha = 1; }
function draw(now) {
  cx.setTransform(D, 0, 0, D, 0, 0); cx.fillStyle = '#040406'; cx.fillRect(0, 0, W, H); cx.textAlign = 'center';
  if (shake > 0) cx.translate(rand(-9, 9) * shake * U, rand(-9, 9) * shake * U);
  const g = cx.createRadialGradient(PX, PY, 0, PX, PY, H * .62), c = basketC; g.addColorStop(0, css(c, .2 + flash * .3)); g.addColorStop(1, css(c, 0)); cx.fillStyle = g; cx.fillRect(-20, -20, W + 40, H + 40);
  // the photo being lit
  const s = mode === 'show' ? 1 + .05 * Math.sin(Math.min(1, showT * 3) * Math.PI) : 1, out_ = mode === 'show' ? clamp((2.3 - showT) * 4, 0, 1) : 1;
  cx.save(); cx.translate(PX, PY); cx.scale(s, s); cx.globalAlpha = (mode === 'show' ? 1 : mode === 'idle' ? .35 : .62) * out_; if (rc.width) cx.drawImage(rc, -PR, -PR, PR * 2, PR * 2);
  if (mode === 'show' && photos[pi]) { cx.globalAlpha = clamp(showT * 2.6, 0, 1) * out_; cx.beginPath(); cx.arc(0, 0, PR, 0, TAU); cx.save(); cx.clip(); cx.drawImage(photos[pi], -PR, -PR, PR * 2, PR * 2); cx.restore(); cx.lineWidth = 3 * U; const rr = cx.createLinearGradient(-PR, -PR, PR, PR); COL.forEach((k, i) => rr.addColorStop(i / 3, css(k))); cx.strokeStyle = rr; cx.beginPath(); cx.arc(0, 0, PR, 0, TAU); cx.stroke(); }
  cx.restore(); cx.globalAlpha = 1;
  if (mode === 'play') { cx.lineWidth = 3 * U; cx.strokeStyle = 'rgba(242,240,235,.1)'; cx.beginPath(); cx.arc(PX, PY, PR + 7 * U, 0, TAU); cx.stroke(); cx.strokeStyle = css(c); cx.lineCap = 'round'; cx.beginPath(); cx.arc(PX, PY, PR + 7 * U, -Math.PI / 2, -Math.PI / 2 + TAU * fill / need); if (fill) cx.stroke(); }
  if (last) { cx.fillStyle = 'rgba(4,4,6,.6)'; cx.fillRect(-20, -20, W + 40, H + 40); }
  // falling lights
  const q = 45 * U;
  for (const o of orbs) {
    cx.globalAlpha = o.a * (o.idle ? .4 : 1); const oc = o.k === 'c' ? COL[o.col] : o.k === 'g' || o.k === 'r' ? GOLD : o.k === 'h' || o.k === 'p' ? WHITE : null;
    if (oc) { const l = Math.min(110 * U, o.vy * .17), tg = cx.createLinearGradient(0, o.y - l, 0, o.y); tg.addColorStop(0, css(oc, 0)); tg.addColorStop(1, css(oc, .5)); cx.fillStyle = tg; cx.beginPath(); cx.moveTo(o.x, o.y - l); cx.lineTo(o.x + o.r * .8, o.y); cx.lineTo(o.x - o.r * .8, o.y); cx.fill(); }
    cx.drawImage(o.k === 'c' ? SP[o.col] : o.k === 'g' || o.k === 'r' ? SPG : o.k === 'h' ? SPH : o.k === 'p' ? SPP[o.col] : SPX, o.x - q, o.y - q, q * 2, q * 2);
  }
  cx.globalAlpha = 1;
  if (mode === 'play' && level === 2) for (const o of orbs) if (o.k === 'c' && o.col === cur) { cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = 2 * U; cx.beginPath(); cx.arc(o.x, o.y, o.r * (1.35 + .12 * Math.sin(now * 8)), 0, TAU); cx.stroke(); }
  if (mode === 'play' || mode === 'show' || mode === 'over') basket(now);
  for (const r of rings) { cx.globalAlpha = clamp(r.l, 0, 1) * .7; cx.strokeStyle = css(r.c); cx.lineWidth = 2.5 * U; cx.beginPath(); cx.ellipse(r.x, r.y, r.r, r.r * .3, 0, 0, TAU); cx.stroke(); }
  cx.globalCompositeOperation = 'lighter'; for (const p of parts) { cx.globalAlpha = p.l; cx.fillStyle = css(p.c); cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, TAU); cx.fill(); } cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
  for (const t of txt) label(t.t, t.x, t.y - (1 - t.l) * 46 * U, 17 * U * t.s, t.c, clamp(t.l * 2, 0, 1), 500);
  if (mode === 'play' && mult() > 1) label('×' + mult() * (fever > 0 ? 2 : 1), B.x, BY + bw() * .56 + 26 * U, 21 * U, '#F6F5F7', 1, 500);
  if (mode === 'play' || mode === 'show') {
    const y = Math.min(H - 70 * U, BY0 + 135 * U), w = FW * .56, k = (B.x - W / 2) / FW * w * 1.1; cx.lineCap = 'round'; cx.strokeStyle = 'rgba(242,240,235,.16)'; cx.lineWidth = 5 * U; cx.beginPath(); cx.moveTo(W / 2 - w / 2, y); cx.lineTo(W / 2 + w / 2, y); cx.stroke();
    cx.fillStyle = css(c); cx.beginPath(); cx.arc(W / 2 + k, y, 9 * U, 0, TAU); cx.fill(); if (!firstMove) label('glisse ici', W / 2, y + 34 * U, 13 * U, 'rgba(242,240,235,.75)', .6 + .4 * Math.sin(now * 5));
    let py = PY + PR + 26 * U; for (const [v, m, n] of [[mag, 6, 'Aimant'], [sloT, 4, 'Ralenti'], [big, 7, 'Grand panier'], [fever, 6, 'Tout ×2']]) if (v > 0) { const bwid = 96 * U; cx.strokeStyle = 'rgba(242,240,235,.2)'; cx.lineWidth = 3 * U; cx.beginPath(); cx.moveTo(X0 + FW - 18 * U - bwid, py); cx.lineTo(X0 + FW - 18 * U, py); cx.stroke(); cx.strokeStyle = '#F6F5F7'; cx.beginPath(); cx.moveTo(X0 + FW - 18 * U - bwid * clamp(v / m, 0, 1), py); cx.lineTo(X0 + FW - 18 * U, py); cx.stroke(); cx.textAlign = 'right'; label(n, X0 + FW - 18 * U, py - 7 * U, 11 * U, 'rgba(242,240,235,.9)'); cx.textAlign = 'center'; py += 27 * U; }
  }
  if (ban.t > 0 && mode !== 'idle') { const a = clamp(ban.t * 4, 0, 1), y = mode === 'show' ? PY + PR + 44 * U : PY - PR - 34 * U; cx.shadowColor = '#040406'; cx.shadowBlur = 16 * D; label(ban.a, W / 2, y, 25 * U, '#F6F5F7', a, 500); if (ban.b) label(ban.b, W / 2, y + 23 * U, 13 * U, 'rgba(242,240,235,.85)', a); cx.shadowBlur = 0; }
  if (flash > 0) { cx.fillStyle = css(WHITE, flash * .22); cx.fillRect(-20, -20, W + 40, H + 40); }
  if (hurt > 0) { const v = cx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .7); v.addColorStop(0, 'rgba(255,60,60,0)'); v.addColorStop(1, `rgba(255,60,60,${hurt * .5})`); cx.fillStyle = v; cx.fillRect(-20, -20, W + 40, H + 40); }
}

let lastT = performance.now();
function loop(t) { const dt = clamp((t - lastT) / 1000, 0, .04); lastT = t; update(dt); draw(t / 1000); requestAnimationFrame(loop); }
pi = pickPhoto(); size(); addEventListener('resize', size); B.x = B.tx = W / 2;
album(0); skins(0); mission(); if (duel) { $('duel').hidden = false; $('duel').textContent = 'Défi : bats ' + fmt(duel) + ' points'; }
$('play').onclick = begin; $('again').onclick = begin;
document.addEventListener('visibilitychange', () => { if (AC) (document.hidden ? AC.suspend() : AC.resume()).catch(() => {}); if (!document.hidden) { lastT = performance.now(); if (mode === 'play') slow = 1; } });
requestAnimationFrame(loop);
/*TEST*/
}
