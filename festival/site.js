{
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const DPR = () => Math.min(2, devicePixelRatio || 1);

// ---------- WebGL : un petit moteur pour deux images, la nuit et les bulles
function gl2(cv, fs, keep) {
  const g = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false, alpha: !!keep, preserveDrawingBuffer: !!keep }); if (!g) return null;
  const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); return o; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}')); g.attachShader(p, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;out vec4 o;' + fs)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
  const loc = {}; g.u = (n, ...v) => { const l = n in loc ? loc[n] : loc[n] = g.getUniformLocation(p, n); g['uniform' + v.length + 'f'](l, ...v); };
  g.tex = im => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; };
  g.go = () => g.drawArrays(g.TRIANGLES, 0, 3); return g;
}
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// ---------- la nuit : la cour du Bardo en points, un cercle de lumière la rallume
const NUIT = `uniform sampler2D T;uniform vec2 R,C;uniform float r,P,a,D,S,B;
vec3 pal(float t){vec3 c[8]=vec3[8](vec3(.235,.596,1.),vec3(.478,.573,1.),vec3(.647,.529,.925),vec3(.878,.541,.667),vec3(.839,.463,.22),vec3(.894,.408,.298),vec3(.878,.541,.667),vec3(.647,.529,.925));t=fract(t)*8.;int i=int(t);return mix(c[i],c[(i+1)%8],smoothstep(0.,1.,fract(t)));}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D;vec2 q=(floor(p/P)+.5)*P;vec2 uv=.5+(q-vec2(R.x*.5,B))/S;
float l=textureLod(T,uv,log2(900.*P/S)).r,v=pow(clamp((l-.2)/.7,0.,1.),1.05);vec2 e=q-C;float d=length(e)/r;
float in_=smoothstep(1.,.8,d),ha=smoothstep(1.75,.98,d);float f=smoothstep(.02,.14,q.y/R.y)*smoothstep(B/R.y+.62*r/R.y+.2,B/R.y+.4*r/R.y,q.y/R.y);
float rad=P*mix((.05+.2*v)+.05*ha,.07+.41*pow(v,.8),in_);
vec3 w=vec3(.965,.961,.969),k=mix(w,pal(atan(e.y,e.x)/6.2832+.5+a),smoothstep(.05,.92,d));k*=mix(.3+.4*ha*ha,.78+.22*v,in_)*mix(f,1.,in_)*smoothstep(.035,.13,q.y/R.y);
float m=smoothstep(rad+.6/D,rad-.6/D,length(p-q));vec2 h=p-C;float gl=exp(-dot(h,h)/(r*r*1.5));vec3 bg=vec3(.0157,.0157,.0235)+pal(atan(h.y,h.x)/6.2832+.5+a)*gl*.1;
o=vec4(mix(bg,k,m),1.);}`;
{
  const cv = $('nuit'), g = gl2(cv, NUIT), hero = cv.parentElement; let W, H, ready = false, vis = true, px = -1, py = 0, hold = 0, cx, cy;
  const size = () => { W = hero.clientWidth; H = hero.clientHeight; const d = DPR(); cv.width = W * d; cv.height = H * d; if (g) g.viewport(0, 0, cv.width, cv.height); };
  const draw = t => {
    const sl = $('slog').getBoundingClientRect().top - hero.getBoundingClientRect().top, top = W > 900 ? 0 : 50, free = sl - top, r = Math.min(W * .4, free * .56), by = top + free * .5, P = clamp(r / 27, 4.8, 8.5), s = calm ? .6 : t * TAU / 15;
    let tx = W / 2 + Math.sin(s) * Math.min(W * .27, W / 2 - r * .75), ty = by + Math.sin(s) * Math.cos(s) * free * .14; if (hold > 0) { tx = px; ty = clamp(py, top + r * .5, sl - r * .55); }
    if (cx === undefined) { cx = tx; cy = ty; } cx += (tx - cx) * .07; cy += (ty - cy) * .07;
    g.u('R', W, H); g.u('C', cx, cy); g.u('r', r); g.u('P', P); g.u('a', calm ? 0 : t / 15); g.u('D', cv.width / W); g.u('S', Math.max(W * 1.02, free * 1.25)); g.u('B', by); g.go();
  };
  if (g) {
    size(); addEventListener('resize', () => { size(); if (calm && ready) draw(0); }); load('nuit.jpg').then(i => { g.tex(i); ready = true; if (calm) document.fonts.ready.then(() => draw(0)); });
    hero.addEventListener('pointermove', e => { const b = hero.getBoundingClientRect(); px = e.clientX - b.left; py = e.clientY - b.top; hold = 2.2; }); hero.addEventListener('pointerleave', () => { hold = 0; });
    new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe(hero); let lt = 0;
    if (!calm) requestAnimationFrame(function f(t) { t /= 1000; hold -= Math.min(.1, t - lt); lt = t; if (ready && vis) draw(t); requestAnimationFrame(f); });
    window.__still = (x, y) => { cx = undefined; hold = 9; px = x; py = y; };
  } else hero.style.background = 'radial-gradient(circle at 50% 38%,#2a2550,#040406 60%)';
}

// ---------- les bulles : des points, puis la photo nette quand on arrive dessus
const BUL = `uniform sampler2D T;uniform vec2 L,I;uniform float N,D,m;
void main(){vec2 p=vec2(gl_FragCoord.x,N-gl_FragCoord.y)/N;vec2 s=I.x>I.y?vec2(I.y/I.x,1.):vec2(1.,I.x/I.y);float n=62.;vec2 q=(floor(p*n)+.5)/n;
vec3 c=textureLod(T,.5+(q-.5)*s,log2(min(I.x,I.y)/n)).rgb,z=textureLod(T,.5+(p-.5)*s,max(0.,log2(min(I.x,I.y)/N))).rgb;float l=max(c.r,max(c.g,c.b));
float g=clamp(m*1.5-length(p-L)*.55,0.,1.);g=max(g,smoothstep(.34,.12,length(p-L))*step(.001,m));
float r=(.1+.4*pow(l,.7))/n,k=smoothstep(r+.7/N,r-.7/N,length(p-q));vec3 d=mix(vec3(.016,.016,.026),min(vec3(1.),c*1.25+.03),k);
o=vec4(mix(d,z,smoothstep(0.,1.,g)),smoothstep(.5,.5-1.5/N,length(p-.5)));}`;
{
  const src = document.createElement('canvas'), g = gl2(src, BUL, true), all = [...document.querySelectorAll('.b')].map(el => ({ el, m: 0, lx: .5, ly: .5, tx: .5, ty: .5, vis: false, drawn: -1 }));
  for (const b of all) b.el.style.setProperty('--h', b.el.dataset.c);
  const plain = b => { const i = new Image(); i.src = b.el.dataset.img; i.alt = ''; b.el.appendChild(i); };
  if (!g || calm) all.forEach(plain); else {
    const near = new IntersectionObserver(es => es.forEach(e => { const b = all.find(x => x.el === e.target); b.vis = e.isIntersecting; if (b.vis && !b.cv) { b.cv = document.createElement('canvas'); b.el.appendChild(b.cv); b.c2 = b.cv.getContext('2d'); load(b.el.dataset.img).then(i => { b.w = i.width; b.hh = i.height; b.t = g.tex(i); }).catch(() => {}); } }), { rootMargin: '60% 0px' });
    for (const b of all) { near.observe(b.el); b.el.addEventListener('pointermove', e => { const r = b.el.getBoundingClientRect(); b.tx = (e.clientX - r.left) / r.width; b.ty = (e.clientY - r.top) / r.height; }); }
    requestAnimationFrame(function f(t) {
      const vh = innerHeight; for (const b of all) {
        if (!b.vis || !b.t) continue; const r = b.el.getBoundingClientRect(); if (r.bottom < -40 || r.top > vh + 40) continue;
        const mid = r.top + r.height / 2, want = clamp((vh * 1.02 - mid) / (vh * .42), 0, 1); b.m += (Math.max(b.m, want) - b.m) * .06; b.lx += (b.tx - b.lx) * .08; b.ly += (b.ty - b.ly) * .08;
        const n = Math.min(1100, Math.round(r.width * DPR())), sig = b.m.toFixed(3) + b.lx.toFixed(3) + b.ly.toFixed(3) + n; if (sig === b.drawn) continue; b.drawn = sig;
        if (b.cv.width !== n) b.cv.width = b.cv.height = n; if (src.width !== n) { src.width = src.height = n; g.viewport(0, 0, n, n); }
        g.bindTexture(g.TEXTURE_2D, b.t); g.u('I', b.w, b.hh); g.u('N', n); g.u('m', b.m > .985 ? 1.2 : b.m * 1.2); g.u('L', b.lx, b.ly); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.go(); b.c2.clearRect(0, 0, n, n); b.c2.drawImage(src, 0, 0);
      } requestAnimationFrame(f);
    });
  }
}

// ---------- slogan et chiffre calés de marge à marge
function fit() {
  const mc = document.createElement('canvas').getContext('2d'); mc.font = '100px Jom'; mc.direction = 'rtl'; mc.textAlign = 'center'; const mt = mc.measureText('النور مور لفطور'), ink = [mt.actualBoundingBoxLeft, mt.actualBoundingBoxRight], adv = mt.width;
  const s = $('slog'), box = s.parentElement, w = document.documentElement.clientWidth - 2 * parseFloat(getComputedStyle(box.parentElement).paddingLeft); box.style.fontSize = '100px'; const k = ink[0] + ink[1], z = Math.min(w / k * 100, box.parentElement.clientHeight * .5); box.style.fontSize = z + 'px'; s.style.transform = `translateX(${(ink[0] - ink[1]) / 2 * z / 100}px)`;
  const n = $('num'), p = n.parentElement; p.style.fontSize = '100px'; p.style.fontSize = w / n.getBoundingClientRect().width * 100 + 'px';
}
document.fonts.ready.then(fit); Promise.all([document.fonts.load('40px Jom', 'نور'), document.fonts.load('40px Unbounded')]).then(fit); addEventListener('resize', fit);

// ---------- dix soirs
let ar = false; const K = ['60,152,255', '96,150,255', '122,146,255', '144,139,246', '165,135,236', '196,136,200', '224,138,170', '228,121,120', '228,104,76', '214,118,56'];
const now = new Date(), today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5), D0 = Math.floor(Date.UTC(2027, 1, 11) / 864e5);
function nights() {
  const loc = ar ? 'ar-DZ' : 'fr-FR'; $('ten').innerHTML = K.map((k, i) => { const d = new Date(Date.UTC(2027, 1, 11 + i, 12)), t = today - D0; return `<li class="${t === i ? 'on' : ''}"><i style="--k:${k};--d:${(.09 + i * .041).toFixed(3)};--g:${(i / 9).toFixed(2)}"></i><b>${11 + i}</b><span>${d.toLocaleDateString(loc, { weekday: 'long', timeZone: 'UTC' })}</span></li>`; }).join('');
  const n = D0 - today, c = $('count'); if (n > 0) c.textContent = ar ? (n === 1 ? 'غدًا يضيء الباردو.' : n === 2 ? 'بعد يومين يضيء الباردو.' : 'بعد ' + n + (n <= 10 ? ' أيام' : ' يومًا') + ' يضيء الباردو.') : n === 1 ? 'Demain, le Bardo s’allume.' : 'Le Bardo s’allume dans ' + n + ' jours.'; else if (n > -10) c.textContent = ar ? 'الليلة، السهرة ' + (1 - n) + ' من 10.' : 'C’est ce soir. Soir ' + (1 - n) + ' sur 10.'; else c.textContent = ar ? 'شكرًا. إلى طبعة قادمة.' : 'Merci. À la prochaine édition.';
}

// ---------- français / arabe
const tr = [...document.querySelectorAll('[data-ar]')]; tr.forEach(e => { e.fr = e.innerHTML; });
function lang(v) { ar = v; const h = document.documentElement; h.lang = v ? 'ar' : 'fr'; h.dir = v ? 'rtl' : 'ltr'; tr.forEach(e => { e.innerHTML = v ? e.dataset.ar : e.fr; }); const b = $('lang'); b.textContent = v ? 'Français' : 'عربي'; b.lang = v ? 'fr' : 'ar'; nights(); try { localStorage.setItem('ml_lang', v ? 'ar' : 'fr'); } catch (e) {} }
let start = /^ar/.test(location.hash.slice(1)); try { start = start || localStorage.getItem('ml_lang') === 'ar'; } catch (e) {} lang(start);
$('lang').onclick = () => { const a = document.elementFromPoint(innerWidth / 2, innerHeight / 3)?.closest('section,header'), y = a ? a.getBoundingClientRect().top : 0; lang(!ar); fit(); if (a) scrollTo({ top: scrollY + a.getBoundingClientRect().top - y, behavior: 'instant' }); };
new IntersectionObserver(e => $('nav').classList.toggle('top', e[0].intersectionRatio > .35), { threshold: [0, .35, .5, 1] }).observe($('haut'));

// ---------- aperçu du jeu
{
  const cv = $('jeu'), c = cv.getContext('2d'), C = [[60, 152, 255], [255, 146, 56], [224, 138, 170], [165, 135, 236]], css = (k, a) => `rgba(${k},${a})`; let W, H, orbs = [], P = [], sp = 0, x = .5, col = 0, ct = 0, sq = 0, vis = false, lt = 0, k = C[0].slice();
  const size = () => { const d = DPR(); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }; size(); addEventListener('resize', size);
  const step = dt => {
    const u = W / 420, by = H * .78, r = 19 * u, bw = 92 * u; ct += dt; if (ct > 4.2) { ct = 0; col = (col + 1) % 4; } sp -= dt; if (sp < 0) { sp = .5; orbs.push({ x: .1 + Math.random() * .8, y: -r, c: Math.random() < .5 ? col : Math.floor(Math.random() * 4) }); }
    let t = null; for (const o of orbs) if (o.c === col && o.y < by && (!t || o.y > t.y)) t = o; if (t) x += (t.x - x) * Math.min(1, dt * 5); sq = Math.max(0, sq - dt * 5); for (let i = 0; i < 3; i++) k[i] += (C[col][i] - k[i]) * Math.min(1, dt * 10);
    c.clearRect(0, 0, W, H); const X = x * W, q = c.createLinearGradient(0, H * .1, 0, by); q.addColorStop(0, css(k, 0)); q.addColorStop(1, css(k, .2)); c.fillStyle = q; c.fillRect(X - bw / 2, H * .1, bw, by - H * .1);
    for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i], y0 = o.y, ox = o.x * W; o.y += dt * H * .36; if (y0 < by && o.y >= by && Math.abs(ox - X) < bw * .6 && o.c === col) { sq = 1; for (let j = 0; j < 16; j++) { const a = Math.random() * TAU, s = (40 + Math.random() * 190) * u; P.push({ x: ox, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, l: 1, c: C[o.c] }); } orbs.splice(i, 1); continue; } if (o.y > H + r * 2) { orbs.splice(i, 1); continue; }
      const f = clamp((H - o.y) / (H * .14), 0, 1) * clamp(o.y / (H * .1), 0, 1), z = c.createRadialGradient(ox, o.y, r * .5, ox, o.y, r * 2.3); z.addColorStop(0, css(C[o.c], .55 * f)); z.addColorStop(1, css(C[o.c], 0)); c.fillStyle = z; c.beginPath(); c.arc(ox, o.y, r * 2.3, 0, TAU); c.fill(); c.fillStyle = css(C[o.c], f); c.beginPath(); c.arc(ox, o.y, r, 0, TAU); c.fill(); c.fillStyle = css([255, 255, 255], .9 * f); c.beginPath(); c.arc(ox, o.y, r * .3, 0, TAU); c.fill(); }
    const h = bw * .56, z = c.createRadialGradient(X, by + h * .4, 0, X, by + h * .4, bw * 1.2); z.addColorStop(0, css(k, .5)); z.addColorStop(1, css(k, 0)); c.fillStyle = z; c.fillRect(X - bw * 1.2, by - bw, bw * 2.4, bw * 2.4);
    c.save(); c.translate(X, by); c.scale(1 + sq * .14, 1 - sq * .18); const rx = bw / 2; c.beginPath(); c.moveTo(-rx, 0); c.bezierCurveTo(-rx * .96, h * .95, -rx * .42, h, 0, h); c.bezierCurveTo(rx * .42, h, rx * .96, h * .95, rx, 0); c.fillStyle = css(k, 1); c.fill(); c.beginPath(); c.ellipse(0, 0, rx, bw * .1, 0, 0, TAU); c.fillStyle = '#08080e'; c.fill(); c.lineWidth = 3.4 * u; c.strokeStyle = '#F6F5F7'; c.stroke(); c.restore();
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.l -= dt * 1.5; if (p.l <= 0) { P.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; c.fillStyle = css(p.c, p.l); c.beginPath(); c.arc(p.x, p.y, 2.6 * u, 0, TAU); c.fill(); }
  };
  for (let i = 0; i < 90; i++) step(1 / 30); if (!calm) { new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe(cv); requestAnimationFrame(function f(t) { const d = clamp((t - lt) / 1000, 0, .05); lt = t; if (vis) step(d); requestAnimationFrame(f); }); }
}
}
