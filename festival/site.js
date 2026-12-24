{
const $ = i => document.getElementById(i), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let qual = 1; const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2, ramp = (v, a, b) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, small = () => innerWidth < 760, DPR = m => Math.min(m || 2, devicePixelRatio || 1) * qual;
const frames = []; let clock = 0;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const seen = (el, margin) => { const o = { on: false }; new IntersectionObserver(e => { o.on = e[e.length - 1].isIntersecting; }, { rootMargin: margin || '0px' }).observe(el); return o; };
const mouse = { x: -9999, y: -9999, t: -99 }; addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = clock; }, { passive: true }); addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = clock; }, { passive: true });

// ---------- WebGL
const TRI = '#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}';
const PAL = `vec3 pal(float t){vec3 c[8]=vec3[8](vec3(.235,.596,1.),vec3(.478,.573,1.),vec3(.647,.529,.925),vec3(.878,.541,.667),vec3(.839,.463,.22),vec3(.894,.408,.298),vec3(.878,.541,.667),vec3(.647,.529,.925));t=fract(t)*8.;int i=int(t);return mix(c[i],c[(i+1)%8],smoothstep(0.,1.,fract(t)));}`;
// la projection coule sur la pierre : seules les zones éclairées et colorées bougent, fenêtres et silhouettes restent fixes
const VIE = `float mx(vec3 c){return max(c.r,max(c.g,c.b));}float mn(vec3 c){return min(c.r,min(c.g,c.b));}
vec3 vie(sampler2D S,vec2 u,float lod,float t,float fl){vec3 b=textureLod(S,u,lod).rgb;if(fl<.01)return b;vec3 w=textureLod(S,u,max(lod,4.)).rgb;float k=smoothstep(.12,.5,mx(b))*smoothstep(.18,.5,mx(w)-mn(w))*fl;
vec2 v=u*7.;vec2 d=vec2(sin(v.y*1.3+t*.35)+sin(v.x*.7+v.y*2.1-t*.22),cos(v.x*1.1-t*.28)+sin(v.y*.9+v.x*1.7+t*.31))*.034;float p=fract(t*.17),q=fract(p+.5);
vec3 f=mix(textureLod(S,u-d*(p-.5),lod).rgb,textureLod(S,u-d*(q-.5),lod).rgb,abs(2.*p-1.));f*=1.+.42*sin(dot(u,vec2(5.,9.))-t*1.5+sin(u.x*8.+t*.6));return mix(b,f,k);}`;
function gl2(cv, fs, o = {}) {
  const g = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false, alpha: !!o.alpha, preserveDrawingBuffer: !!o.keep }); if (!g) return null;
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, o.vs || TRI)); g.attachShader(p, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;out vec4 o;' + fs)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
  const loc = {}; g.at = n => n in loc ? loc[n] : loc[n] = g.getUniformLocation(p, n); g.u = (n, ...v) => g['uniform' + v.length + 'f'](g.at(n), ...v); g.p = p;
  g.tex = im => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT); return { t, w: im.width, h: im.height }; };
  g.go = () => g.drawArrays(g.TRIANGLES, 0, 3); return g;
}
const canGL = !!document.createElement('canvas').getContext('webgl2'), live = canGL && !calm; if (live) root.classList.add('live');
// avancée d'une scène épinglée, lissée
function pin(sec) { const o = { p: 0, raw: 0 }; o.up = dt => { const r = sec.getBoundingClientRect(), n = r.height - innerHeight; o.raw = clamp(-r.top / n, -.2, 1.2); if (Math.abs(o.raw - o.p) > .5) o.p = o.raw; o.p += (o.raw - o.p) * (1 - Math.exp(-dt * 9)); return o.p; }; return o; }

// ---------- la nuit : la cour du Bardo en points, un cercle de lumière la rallume
const NUIT = `uniform sampler2D T;uniform vec2 R,C;uniform float r,P,a,D,S,B,k0;uniform vec4 Q[4];${PAL}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D;vec2 q=(floor(p/P)+.5)*P;vec2 uv=.5+(q-vec2(R.x*.5,B))/S;
float l=textureLod(T,uv,log2(900.*P/S)).r,v=pow(clamp((l-.2)/.7,0.,1.),1.05);vec2 e=q-C;float d=length(e)/r;
float wv=0.;for(int i=0;i<4;i++){float x=length(q-Q[i].xy)-Q[i].z*430.;wv+=exp(-x*x/1500.)*Q[i].w*exp(-Q[i].z*1.15);}
float in_=smoothstep(1.,.8,d),ha=smoothstep(1.75,.98,d);float f=smoothstep(.02,.14,q.y/R.y)*smoothstep(B/R.y+.62*r/R.y+.2,B/R.y+.4*r/R.y,q.y/R.y);
float rad=P*mix((.05+.2*v)+.05*ha,.07+.41*pow(v,.8),in_);rad+=P*wv*(.06+.34*v)*f;rad=min(rad,P*.52);
vec3 w=vec3(.965,.961,.969),h=pal(atan(e.y,e.x)/6.2832+.5+a),k=mix(w,h,smoothstep(.05,.92,d));k*=mix(.3+.4*ha*ha,.78+.22*v,in_)*mix(f,1.,in_);k+=h*wv*.8*f*(1.-in_);
k*=smoothstep(.035,.13,q.y/R.y)*smoothstep(0.,.35,k0*3.4-length(e)/R.y);
float m=smoothstep(rad+.6/D,rad-.6/D,length(p-q));vec2 y=p-C;float gl=exp(-dot(y,y)/(r*r*1.5));vec3 bg=vec3(.0157,.0157,.0235)+pal(atan(y.y,y.x)/6.2832+.5+a)*gl*.11*k0;
o=vec4(mix(bg,k,m),1.);}`;
{
  const cv = $('nuit'), g = gl2(cv, NUIT), hero = cv.parentElement, vis = seen(hero), words = $$('#slog i'); let W, H, ready = false, cx, cy, born = 0, fixed = null; const Q = new Float32Array(16), rip = []; let auto = 3.2, auto2 = 0;
  const size = () => { W = hero.clientWidth; H = hero.clientHeight; const d = DPR(); cv.width = W * d; cv.height = H * d; if (g) g.viewport(0, 0, cv.width, cv.height); };
  const draw = (t, dt) => {
    const hb = hero.getBoundingClientRect(), sl = $('slog').getBoundingClientRect().top - hb.top, top = W > 900 ? 0 : 50, free = sl - top, k0 = calm || fixed ? 1 : ramp(born, .1, 2.1), r = Math.min(W * .4, free * .56) * (.04 + .96 * k0), by = top + free * .5, P = clamp(Math.min(W * .4, free * .56) / 27, 4.8, 8.5), s = calm ? .6 : t * TAU / 15;
    let tx = W / 2 + Math.sin(s) * Math.min(W * .27, W / 2 - r * .75), ty = by + Math.sin(s) * Math.cos(s) * free * .14; const mx = mouse.x - hb.left, my = mouse.y - hb.top;
    if (fixed) { tx = fixed[0]; ty = fixed[1]; } else if (clock - mouse.t < 2.2 && my > 0 && my < H && born > 1.5) { tx = mx; ty = clamp(my, top + r * .5, sl - r * .55); }
    if (cx === undefined || fixed) { cx = born ? cx ?? W / 2 : W / 2; cy = cy ?? by; if (fixed) { cx = tx; cy = ty; } } if (born > 1) { const e = 1 - Math.exp(-dt * 4.5); cx += (tx - cx) * e; cy += (ty - cy) * e; }
    if (!calm && born > auto) { rip.push([cx, cy, 0, .75]); auto = born + 7.5; }
    for (let i = rip.length - 1; i >= 0; i--) { rip[i][2] += dt; if (rip[i][2] > 4) rip.splice(i, 1); } while (rip.length > 4) rip.shift(); Q.fill(0); rip.forEach((x, i) => Q.set(x, i * 4)); g.uniform4fv(g.at('Q'), Q);
    g.u('R', W, H); g.u('C', cx, cy); g.u('r', r); g.u('P', P); g.u('a', calm ? 0 : t / 15); g.u('D', cv.width / W); g.u('S', Math.max(W * 1.02, free * 1.25)); g.u('B', by); g.u('k0', k0); g.go();
  };
  if (g) {
    if (live) { hero.classList.add('eteint'); words.forEach((w, i) => { w.style.transitionDelay = i * .32 + 's'; }); }
    size(); addEventListener('resize', () => { size(); if (calm && ready) draw(0, 0); }); load('nuit.jpg').then(i => { g.tex(i); ready = true; if (calm) document.fonts.ready.then(() => draw(0, 0)); });
    hero.addEventListener('pointerdown', e => { const b = hero.getBoundingClientRect(); rip.push([e.clientX - b.left, e.clientY - b.top, 0, 1.25]); });
    setTimeout(() => hero.classList.remove('eteint'), 3500);
    if (!calm) frames.push((t, dt) => { if (!ready || !vis.on) return; born += dt; if (born > .75) hero.classList.remove('eteint'); draw(t, dt); });
    window.__still = (x, y) => { fixed = [x, y]; };
  } else hero.style.background = 'radial-gradient(circle at 50% 38%,#2a2550,#040406 60%)';
}

// ---------- la torche : la nuit de toute la page est faite de points
if (!calm) {
  const el = $('torche'), touch = matchMedia('(hover: none)').matches; let x = innerWidth / 2, y = innerHeight / 2; const P = [[60, 152, 255], [122, 146, 255], [165, 135, 236], [224, 138, 170], [228, 104, 76], [214, 118, 56], [224, 138, 170], [165, 135, 236]];
  frames.push((t, dt) => {
    const s = t * TAU / 15, free = touch || clock - mouse.t > 6 || mouse.t < 0, tx = free ? innerWidth * (.5 + .42 * Math.sin(s)) : mouse.x, ty = free ? innerHeight * (.5 + .5 * Math.sin(s) * Math.cos(s)) : mouse.y, e = 1 - Math.exp(-dt * (free ? 1.5 : 7)); x += (tx - x) * e; y += (ty - y) * e;
    const h = (t / 15 % 1) * 8, i = Math.floor(h), f = h - i, a = P[i], b = P[(i + 1) % 8]; el.style.transform = `translate(${x}px,${y}px)`; el.style.backgroundPosition = `${-x % 10}px ${(-y - scrollY) % 10}px`; el.style.color = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f))})`;
  });
}

// ---------- grandes scènes : un point de lumière s'ouvre jusqu'à remplir l'écran
const SCENE = `uniform sampler2D T;uniform vec2 R,I;uniform float D,P,r,g,z,t,a;${PAL}${VIE}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D,C=R*.5;vec2 q=(floor((p-C)/P)+.5)*P+C;float s=max(R.x/I.x,R.y/I.y)*z;vec2 e=q-C;float d=length(e)/r,dp=length(p-C),L=length(R)*.5;
vec3 c=vie(T,.5+e/(I*s),log2(P/s),t,1.);float l=mx(c),in_=smoothstep(1.,.8,d),ha=smoothstep(1.+260./r,1.,d);vec3 h=pal(atan(e.y,e.x)/6.2832+.5+a);
float rad=P*mix(.13*ha,.09+.42*pow(l,.65),in_);vec3 k=mix(min(vec3(1.),c*1.25+.03),h,smoothstep(.72,1.,d)*.75);k=mix(vec3(.965),k,smoothstep(20.,240.,r));if(r<240.)rad=mix(P*.46*in_+P*.13*ha*(1.-in_),rad,smoothstep(20.,240.,r));
vec3 bg=vec3(.0157,.0157,.0235)+h*.1*exp(-pow(max(0.,dp-r)/170.,2.))*smoothstep(0.,60.,r)*(1.-smoothstep(L,L*1.2,r));float m=smoothstep(rad+.6/D,rad-.6/D,length(p-q));vec3 u=mix(bg,k*mix(.5,1.,in_),m);
float n=smoothstep(0.,1.,clamp(g*1.75-dp/L,0.,1.))*smoothstep(1.,.72,dp/r);if(n>.001){vec3 f=vie(T,.5+(p-C)/(I*s),max(0.,log2(1./(s*D))),t,1.);u=mix(u,f,n);}
o=vec4(u,1.);}`;
if (live) {
  const sec = document.querySelector('.scene'), cv = sec.querySelector('canvas'), g = gl2(cv, SCENE), T = [], tx = $$('.tx', sec), P = pin(sec), vis = seen(sec), near = seen(sec, '100% 0px'); let W, H, bound = -1, asked = false;
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; const d = DPR(small() ? 2 : 1.5); cv.width = W * d; cv.height = H * d; g.viewport(0, 0, cv.width, cv.height); }; size(); addEventListener('resize', size);
  frames.push((t, dt) => {
    if (near.on && !asked) { asked = true; ['facade.jpg', 'bassin.jpg'].forEach((s, i) => load(s).then(im => { T[i] = g.tex(im); bound = -1; })); } if (!vis.on) return;
    const p = P.up(dt), i = p < .52 ? 0 : 1, q = i ? (p - .52) / .48 : p / .52, L = Math.hypot(W, H) / 2;
    // q : texte, la lumière s'ouvre, l'image vit, elle se referme
    const open = ramp(q, .34, .62), close = i ? 0 : ramp(q, .84, 1), r = Math.max(1, open * open * L * 1.42 * (1 - close) ** 1.5 + ramp(q, .28, .36) * 26 * (1 - close)), sharp = ramp(q, .5, .72) * (1 - ramp(q, .8, .92) * (i ? .0 : 1)), z = 1.32 - .3 * ramp(q, .34, 1);
    tx.forEach((e, j) => { const s = j ? (p - .52) / .48 : p / .52; e.style.opacity = j === i ? (1 - ramp(s, .25, .33)) * (j ? ramp(s, -.02, .02) : 1) : 0; light(e, clamp((s + (j ? .0 : .14)) / (j ? .16 : .24))); });
    if (!T[i]) { g.clearColor(.0157, .0157, .0235, 1); g.clear(g.COLOR_BUFFER_BIT); return; } if (bound !== i) { g.bindTexture(g.TEXTURE_2D, T[i].t); bound = i; }
    g.u('R', W, H); g.u('I', T[i].w, T[i].h); g.u('D', cv.width / W); g.u('P', small() ? 7 : 12); g.u('r', r); g.u('g', sharp); g.u('z', z); g.u('t', t); g.u('a', t / 15); g.go();
  });
}

// ---------- 24 000 points, un par visiteur : ils arrivent, forment la foule, puis le chiffre
if (live) {
  const N = 24000, sec = document.querySelector('.mille'), cv = sec.querySelector('canvas'), ft = sec.querySelector('.ft'), P = pin(sec), vis = seen(sec), near = seen(sec, '120% 0px');
  const VS = `#version 300 es
precision highp float;in vec2 A,B,Z;in vec4 K;uniform vec2 R,M;uniform float D,e,m,t,sa,sb;out vec4 v;
void main(){float n=Z.x,n2=Z.y,E=smoothstep(0.,1.,clamp(e*1.7-n*.7,0.,1.)),k=clamp(m*1.75-(n*.45+.3*B.x/R.x),0.,1.);k=k*k*(3.-2.*k);
float an=n*6.2832*7.;vec2 S=R*.5+vec2(cos(an),sin(an))*(.3+.9*n2)*length(R)*.62+vec2(sin(t*.4+n*40.),cos(t*.33+n2*40.))*18.;vec2 x=mix(S,A,E);
float f=sin(3.14159*k);vec2 w=vec2(sin(A.y*.011+n2*5.+t*.5),cos(A.x*.009+n*5.-t*.4));x=mix(x,B,k)+w*f*min(R.x,R.y)*(.1+.2*n2);
x+=vec2(sin(t*1.3+n*60.),cos(t*1.1+n2*60.))*(.7*E*(1.-k)+.25*k);
vec2 q=x-M;float c=length(q),rr=min(R.x,R.y)*.16;x+=q/(c+1.)*exp(-c*c/(rr*rr))*rr*.62;
float tw=.75+.25*sin(t*2.+n*90.);vec3 col=mix(mix(vec3(.55,.58,.8),K.rgb,E),vec3(.949,.941,.922),k);col=mix(col,mix(vec3(.4,.6,1.),vec3(.95,.5,.5),n2),f*.55);
float s=mix(mix(1.6+n2*1.6,sa*(.36+.68*K.a),E),sb,k)+f*.8;v=vec4(col,mix(mix(.55*tw,1.,E),1.,k)*smoothstep(0.,.08,e));gl_Position=vec4(x.x/R.x*2.-1.,1.-x.y/R.y*2.,0,1);gl_PointSize=s*D+1.;}`;
  const g = gl2(cv, 'in vec4 v;void main(){float d=length(gl_PointCoord-.5);float w=fwidth(d);float a=smoothstep(.5,.5-w*1.4,d);if(a<.01)discard;o=vec4(v.rgb,v.a*a);}', { vs: VS }); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.clearColor(.0157, .0157, .0235, 1);
  let W, H, im, ok = false, sa, sb, mx = -9999, my = -9999, buf = {};
  const put = (n, a, s) => { const l = g.getAttribLocation(g.p, n); if (!buf[n]) buf[n] = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf[n]); g.bufferData(g.ARRAY_BUFFER, a, g.STATIC_DRAW); if (l >= 0) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, s, g.FLOAT, false, 0, 0); } };
  const build = () => {
    W = cv.clientWidth; H = cv.clientHeight; const d = DPR(); cv.width = W * d; cv.height = H * d; g.viewport(0, 0, cv.width, cv.height); if (!im) return;
    // la foule, en trame dans une bulle
    const r = Math.min(W * .46, H * .45), h = Math.sqrt(Math.PI * r * r / N) * .996, c = document.createElement('canvas'), n = 420; c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n); const px = x.getImageData(0, 0, n, n).data; let a = [];
    for (let j = -Math.ceil(r / h); j * h <= r; j++) for (let i = -Math.ceil(r / h); i * h <= r; i++) { const X = i * h, Y = j * h; if (X * X + Y * Y > r * r) continue; const o = (Math.min(n - 1, Math.floor((Y / r * .5 + .5) * n)) * n + Math.min(n - 1, Math.floor((X / r * .5 + .5) * n))) * 4, R = px[o] / 255, G = px[o + 1] / 255, B = px[o + 2] / 255; a.push([W / 2 + X, H / 2 + Y, Math.min(1, R * 1.5 + .06), Math.min(1, G * 1.5 + .06), Math.min(1, B * 1.5 + .08), Math.max(R, G, B) ** .7]); }
    sa = h; a = fit24(a);
    // le chiffre
    const two = W < 700, L = two ? ['24', '000'] : ['24 000'], m = parseFloat(getComputedStyle(document.querySelector('.hero')).paddingLeft), q = Math.min(2, 2200 / W), z = document.createElement('canvas'); z.width = W * q; z.height = H * q; const y = z.getContext('2d', { willReadFrequently: true }); y.scale(q, q); y.font = '200px Unbounded';
    const wd = Math.max(...L.map(s => { const k = y.measureText(s); return k.actualBoundingBoxLeft + k.actualBoundingBoxRight; })), fs = Math.min(200 * (W - 2 * m) / wd, H * (two ? .25 : .42)); y.font = fs + 'px Unbounded'; const mid = H * (two ? H < 620 ? .3 : .36 : .4), cap = fs * .7, gap = fs * .2, tot = L.length * cap + (L.length - 1) * gap;
    L.forEach((s, i) => { const k = y.measureText(s); y.fillText(s, m + k.actualBoundingBoxLeft, mid - tot / 2 + cap + i * (cap + gap)); }); sec.style.setProperty('--bas', mid + tot / 2 + 'px');
    const id = y.getImageData(0, 0, z.width, z.height).data; let ar = 0; for (let i = 3; i < id.length; i += 4) if (id[i] > 127) ar++; const hb = Math.sqrt(ar / N) * .985; let b = []; for (let Y = hb / 2; Y < z.height; Y += hb) for (let X = hb / 2; X < z.width; X += hb) if (id[(Math.floor(Y) * z.width + Math.floor(X)) * 4 + 3] > 127) b.push([(X + (Math.random() - .5) * hb * .9) / q, (Y + (Math.random() - .5) * hb * .9) / q]); sb = Math.max(1.5, hb / q * 1.5); b = fit24(b);
    const key = w => (u, v) => u.k - v.k; for (const [l, s] of [[a, W * .3], [b, W * .3]]) { l.forEach(u => { u.k = u[0] + (Math.random() - .5) * s; }); l.sort(key()); }
    const A = new Float32Array(N * 2), B = new Float32Array(N * 2), Z = new Float32Array(N * 2), K = new Float32Array(N * 4); for (let i = 0; i < N; i++) { A.set([a[i][0], a[i][1]], i * 2); K.set(a[i].slice(2, 6), i * 4); B.set(b[i], i * 2); Z.set([Math.random(), Math.random()], i * 2); } put('A', A, 2); put('B', B, 2); put('Z', Z, 2); put('K', K, 4); ok = true;
  };
  const fit24 = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } const n = a.length; while (a.length < N) a.push(a[a.length % n].slice()); a.length = N; return a; };
  let asked = false, rw = 0; addEventListener('resize', () => { if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 90) { clearTimeout(rw); rw = setTimeout(build, 150); } });
  frames.push((t, dt) => {
    if (near.on && !asked) { asked = true; Promise.all([load('foule4.jpg'), document.fonts.load('40px Unbounded', '24 000')]).then(([i]) => { im = i; build(); }); } if (!vis.on || !ok) return;
    const p = P.up(dt), b = cv.getBoundingClientRect(), hot = clock - mouse.t < 1.6; const tx = hot ? mouse.x - b.left : -9999, ty = hot ? mouse.y - b.top : -9999; if (!hot || mx < -999) { mx = tx; my = ty; } else { const e = 1 - Math.exp(-dt * 10); mx += (tx - mx) * e; my += (ty - my) * e; }
    const m = ramp(p, .48, .82); ft.classList.toggle('on', p > .78); g.u('R', W, H); g.u('M', mx, my); g.u('D', cv.width / W); g.u('e', clamp((p + .16) / .42)); g.u('m', m); g.u('t', t); g.u('sa', sa); g.u('sb', sb); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.POINTS, 0, N);
  });
}

// ---------- les bulles : des points, puis la photo nette ; la projection continue de bouger dedans
const BUL = `uniform sampler2D T,U;uniform vec2 L,I,J;uniform float N,m,t,fl,x;${VIE}
vec2 fitv(vec2 i){return i.x>i.y?vec2(i.y/i.x,1.):vec2(1.,i.x/i.y);}
void main(){vec2 p=vec2(gl_FragCoord.x,N-gl_FragCoord.y)/N;float n=62.;vec2 q=(floor(p*n)+.5)/n;float X=x>0.?clamp(x*2.4-length(q-.5)*2.8,0.,1.):0.,Y=x>0.?clamp(x*2.4-length(p-.5)*2.8,0.,1.):0.;bool b=X>.5;vec2 i=b?J:I,s=fitv(i);float w=min(i.x,i.y);
vec3 c=b?vie(U,.5+(q-.5)*s,log2(w/n),t,fl):vie(T,.5+(q-.5)*s,log2(w/n),t,fl);bool B=Y>.5;vec2 ii=B?J:I,ss=fitv(ii);float ww=max(0.,log2(min(ii.x,ii.y)/N));vec3 z=B?vie(U,.5+(p-.5)*ss,ww,t,fl):vie(T,.5+(p-.5)*ss,ww,t,fl);
float l=mx(c),g=clamp(m*1.5-length(p-L)*.55,0.,1.);g=max(g,smoothstep(.34,.12,length(p-L))*step(.001,m));g*=smoothstep(.2,.5,abs(Y-.5));float sh=smoothstep(0.,.3,abs(X-.5));
float r=(.1+.4*pow(l,.7))/n*mix(.3,1.,sh),k=smoothstep(r+.7/N,r-.7/N,length(p-q));vec3 d=mix(vec3(.016,.016,.026),min(vec3(1.),c*1.25+.03),k);
o=vec4(mix(d,z,smoothstep(0.,1.,g)),smoothstep(.5,.5-1.5/N,length(p-.5)));}`;
{
  const src = document.createElement('canvas'), g = live ? gl2(src, BUL, { alpha: true, keep: true }) : null, all = $$('.b').map(el => ({ el, m: 0, lx: .5, ly: .5, tx: .5, ty: .5, fl: 'fixe' in el.dataset ? 0 : 1 }));
  for (const b of all) b.el.style.setProperty('--h', b.el.dataset.c);
  const list = $$('.names li'), big = document.querySelector('.big');
  if (!g) all.forEach(b => { const i = new Image(); i.src = b.el.dataset.img || list[0].dataset.img; i.alt = ''; b.el.appendChild(i); }); else {
    g.uniform1i(g.at('T'), 0); g.uniform1i(g.at('U'), 1); let S = 0;
    const paint = (b, r, A, B, x) => {
      const n = Math.min(small() ? 760 : 1050, Math.round(r.width * DPR())); if (b.cv.width !== n) b.cv.width = b.cv.height = n; if (S !== n) { src.width = src.height = S = n; g.viewport(0, 0, n, n); }
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, (B || A).t); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, A.t); g.u('I', A.w, A.h); g.u('J', (B || A).w, (B || A).h); g.u('x', x); g.u('N', n); g.u('t', clock); g.u('fl', b.fl); g.u('m', b.m > .985 ? 1.2 : b.m * 1.2); g.u('L', b.lx, b.ly);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.go(); b.c2.clearRect(0, 0, n, n); b.c2.drawImage(src, 0, 0);
    };
    const open = b => { b.cv = document.createElement('canvas'); b.el.appendChild(b.cv); b.c2 = b.cv.getContext('2d'); };
    const imgs = b => b.el === big ? Promise.all(list.map(l => load(l.dataset.img))).then(a => { b.T = a.map(i => g.tex(i)); }) : load(b.el.dataset.img).then(i => { b.T = [g.tex(i)]; });
    const near = new IntersectionObserver(es => es.forEach(e => { const b = all.find(x => x.el === e.target); b.vis = e.isIntersecting; if (b.vis && !b.cv) { open(b); imgs(b).catch(() => {}); } }), { rootMargin: '60% 0px' });
    for (const b of all) { if (b.el.classList.contains('still')) continue; near.observe(b.el); b.el.addEventListener('pointermove', e => { const r = b.el.getBoundingClientRect(); b.tx = (e.clientX - r.left) / r.width; b.ty = (e.clientY - r.top) / r.height; }); }
    const P = pin(document.querySelector('.four')); let cur = -1;
    frames.push((t, dt) => {
      const vh = innerHeight; for (const b of all) {
        if (!b.vis || !b.T) continue; const r = b.el.getBoundingClientRect(); if (r.bottom < -40 || r.top > vh + 40) continue; const mid = r.top + r.height / 2, want = clamp((vh * 1.02 - mid) / (vh * .42)); b.m += (Math.max(b.m, want) - b.m) * (1 - Math.exp(-dt * 3.6)); const e = 1 - Math.exp(-dt * 5); b.lx += (b.tx - b.lx) * e; b.ly += (b.ty - b.ly) * e;
        if (b.el !== big) { if (!b.fl && b.m > .985 && b.done === r.width) continue; paint(b, r, b.T[0], null, 0); b.done = b.m > .985 ? r.width : 0; continue; }
        const p = clamp(P.up(dt)) * 3.999, i = Math.floor(p), x = i < 3 ? clamp((p - i - .62) / .38) : 0, on = x > .5 ? i + 1 : i; if (on !== cur) { cur = on; list.forEach((l, j) => l.classList.toggle('on', j === on)); b.el.style.setProperty('--h', list[on].dataset.c); } paint(b, r, b.T[i], b.T[Math.min(3, i + 1)], x);
      }
    });
    list.forEach((l, i) => { l.style.cursor = 'pointer'; l.onclick = () => { const s = document.querySelector('.four'), r = s.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * (i + .3) / 4, behavior: 'smooth' }); }; });
  }
}

// ---------- slogan et chiffre calés de marge à marge
function fit() {
  const mc = document.createElement('canvas').getContext('2d'); mc.font = '100px Jom'; mc.direction = 'rtl'; mc.textAlign = 'center'; const mt = mc.measureText('النور مور لفطور'), ink = [mt.actualBoundingBoxLeft, mt.actualBoundingBoxRight];
  const s = $('slog'), box = s.parentElement, w = root.clientWidth - 2 * parseFloat(getComputedStyle(box.parentElement).paddingLeft), z = Math.min(w / (ink[0] + ink[1]) * 100, box.parentElement.clientHeight * .5); box.style.fontSize = z + 'px'; s.style.transform = `translateX(${(ink[0] - ink[1]) / 2 * z / 100}px)`;
  const n = $('num'), p = n.parentElement; p.style.fontSize = '100px'; p.style.fontSize = w / n.getBoundingClientRect().width * 100 + 'px';
}
document.fonts.ready.then(fit); Promise.all([document.fonts.load('40px Jom', 'نور'), document.fonts.load('40px Unbounded')]).then(fit); addEventListener('resize', fit);

// ---------- les titres s'éclairent mot à mot, sans bouger
const titles = $$('main h2.xl');
function split(el) { if (!live) return; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), T = []; while (w.nextNode()) T.push(w.currentNode); for (const n of T) { const f = document.createDocumentFragment(); n.data.split(/(\s+)/).forEach(s => { if (!s) return; if (/^\s+$/.test(s)) f.append(s); else { const e = document.createElement('span'); e.className = 'w'; e.textContent = s; f.append(e); } }); n.replaceWith(f); } }
function light(el, k) { const w = el.querySelectorAll('.w'), n = Math.round(k * w.length); w.forEach((e, i) => e.classList.toggle('on', i < n)); }
if (live) frames.push(() => { const vh = innerHeight; for (const h of titles) { if (h.closest('.scene')) continue; const r = h.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) continue; light(h, clamp((vh * .92 - r.top) / (vh * .34))); } });

// ---------- dix soirs
let ar = false; const K = ['60,152,255', '96,150,255', '122,146,255', '144,139,246', '165,135,236', '196,136,200', '224,138,170', '228,121,120', '228,104,76', '214,118,56'];
const now = new Date(), today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5), D0 = Math.floor(Date.UTC(2027, 1, 11) / 864e5); let discs = [];
function nights() {
  const loc = ar ? 'ar-DZ' : 'fr-FR', t = today - D0; $('ten').innerHTML = K.map((k, i) => { const d = new Date(Date.UTC(2027, 1, 11 + i, 12)); return `<li><canvas aria-hidden="true"></canvas><b>${11 + i}</b><span>${d.toLocaleDateString(loc, { weekday: 'long', timeZone: 'UTC' })}</span></li>`; }).join('');
  discs = $$('#ten li').map((li, i) => { const o = { li, cv: li.firstChild, i, on: calm ? 1 : discs[i]?.on || 0, hot: 0, hit: -9 }; const hit = () => { o.hit = clock; }; li.onpointerenter = hit; li.onpointerdown = hit; return o; }); discs.forEach(o => disc(o, 0, 0));
  const n = D0 - today, c = $('count'); if (n > 0) c.textContent = ar ? (n === 1 ? 'غدًا يضيء الباردو.' : n === 2 ? 'بعد يومين يضيء الباردو.' : 'بعد ' + n + (n <= 10 ? ' أيام' : ' يومًا') + ' يضيء الباردو.') : n === 1 ? 'Demain, le Bardo s’allume.' : 'Le Bardo s’allume dans ' + n + ' jours.'; else if (n > -10) c.textContent = ar ? 'الليلة، السهرة ' + (1 - n) + ' من 10.' : 'C’est ce soir. Soir ' + (1 - n) + ' sur 10.'; else c.textContent = ar ? 'شكرًا. إلى طبعة قادمة.' : 'Merci. À la prochaine édition.';
}
function disc(o, t, dt) {
  const w = o.cv.clientWidth, d = DPR(); if (!w) return; if (o.cv.width !== Math.round(w * d)) o.cv.width = o.cv.height = Math.round(w * d); const c = o.cv.getContext('2d'), n = 13, R = w / 2.4, p = 2 * R / n, age = clock - o.hit, amt = (.22 + .78 * o.i / 9) * o.on; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, w); c.fillStyle = `rgb(${K[o.i]})`; c.beginPath();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + .5 - n / 2) * p, Y = (y + .5 - n / 2) * p, q = Math.hypot(X, Y) / R; if (q > 1) continue; let v = amt * (1.12 - q * .55) * (.86 + .14 * Math.sin(t * 1.7 - q * 5 + o.i * .8)); if (age < 2.4) v += Math.exp(-((q - age * 1.1) ** 2) * 22) * .8 * Math.exp(-age * .8) + .35 * Math.exp(-age * 1.6); const r = p * .56 * Math.min(1.05, .1 + v); c.moveTo(w / 2 + X + r, w / 2 + Y); c.arc(w / 2 + X, w / 2 + Y, r, 0, TAU); } c.fill();
}
if (!calm) { const vis = seen($('ten')); frames.push((t, dt) => { if (!vis.on) return; const r = $('ten').getBoundingClientRect(), k = clamp((innerHeight * .95 - r.top) / (innerHeight * .5)) * 11; for (const o of discs) { const w = clamp(k - o.i); if (w > .9 && o.on < .1) o.hit = clock; o.on += (Math.max(o.on, w) - o.on) * (1 - Math.exp(-dt * 6)); disc(o, t, dt); } }); }

// ---------- français / arabe
const tr = $$('[data-ar]'); tr.forEach(e => { e.fr = e.innerHTML; });
function lang(v) { ar = v; root.lang = v ? 'ar' : 'fr'; root.dir = v ? 'rtl' : 'ltr'; tr.forEach(e => { e.innerHTML = v ? e.dataset.ar : e.fr; }); titles.forEach(split); const b = $('lang'); b.textContent = v ? 'Français' : 'عربي'; b.lang = v ? 'fr' : 'ar'; nights(); try { localStorage.setItem('ml_lang', v ? 'ar' : 'fr'); } catch (e) {} }
let start = location.hash === '#ar'; try { start = start || localStorage.getItem('ml_lang') === 'ar'; } catch (e) {} lang(start);
$('lang').onclick = () => { const a = document.elementFromPoint(innerWidth / 2, innerHeight / 3)?.closest('section,header'), y = a ? a.getBoundingClientRect().top : 0; lang(!ar); fit(); if (a) scrollTo({ top: scrollY + a.getBoundingClientRect().top - y, behavior: 'instant' }); };
new IntersectionObserver(e => $('nav').classList.toggle('top', e[0].intersectionRatio > .35), { threshold: [0, .35, .5, 1] }).observe($('haut'));

// ---------- aperçu du jeu : le panier suit le doigt
{
  const cv = $('jeu'), c = cv.getContext('2d'), C = [[60, 152, 255], [255, 146, 56], [224, 138, 170], [165, 135, 236]], css = (k, a) => `rgba(${k},${a})`; let W, H, orbs = [], P = [], sp = 0, x = .5, col = 0, ct = 0, sq = 0, k = C[0].slice(), hand = -9, hx = .5; const vis = seen(cv);
  const size = () => { const d = DPR(); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }; size(); addEventListener('resize', size);
  for (const e of ['pointermove', 'pointerdown']) cv.addEventListener(e, v => { const r = cv.getBoundingClientRect(); hx = clamp((v.clientX - r.left) / r.width, .1, .9); hand = clock; });
  const step = dt => {
    const u = W / 420, by = H * .78, r = 19 * u, bw = 92 * u; ct += dt; if (ct > 4.2) { ct = 0; col = (col + 1) % 4; } sp -= dt; if (sp < 0) { sp = .5; orbs.push({ x: .1 + Math.random() * .8, y: -r, c: Math.random() < .5 ? col : Math.floor(Math.random() * 4) }); }
    if (clock - hand < 2.5) x += (hx - x) * Math.min(1, dt * 16); else { let t = null; for (const o of orbs) if (o.c === col && o.y < by && (!t || o.y > t.y)) t = o; if (t) x += (t.x - x) * Math.min(1, dt * 5); } sq = Math.max(0, sq - dt * 5); for (let i = 0; i < 3; i++) k[i] += (C[col][i] - k[i]) * Math.min(1, dt * 10);
    c.clearRect(0, 0, W, H); const X = x * W, q = c.createLinearGradient(0, H * .1, 0, by); q.addColorStop(0, css(k, 0)); q.addColorStop(1, css(k, .2)); c.fillStyle = q; c.fillRect(X - bw / 2, H * .1, bw, by - H * .1);
    for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i], y0 = o.y, ox = o.x * W; o.y += dt * H * .36; if (y0 < by && o.y >= by && Math.abs(ox - X) < bw * .6 && o.c === col) { sq = 1; for (let j = 0; j < 16; j++) { const a = Math.random() * TAU, s = (40 + Math.random() * 190) * u; P.push({ x: ox, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, l: 1, c: C[o.c] }); } orbs.splice(i, 1); continue; } if (o.y > H + r * 2) { orbs.splice(i, 1); continue; }
      const f = clamp((H - o.y) / (H * .14)) * clamp(o.y / (H * .1)), z = c.createRadialGradient(ox, o.y, r * .5, ox, o.y, r * 2.3); z.addColorStop(0, css(C[o.c], .55 * f)); z.addColorStop(1, css(C[o.c], 0)); c.fillStyle = z; c.beginPath(); c.arc(ox, o.y, r * 2.3, 0, TAU); c.fill(); c.fillStyle = css(C[o.c], f); c.beginPath(); c.arc(ox, o.y, r, 0, TAU); c.fill(); c.fillStyle = css([255, 255, 255], .9 * f); c.beginPath(); c.arc(ox, o.y, r * .3, 0, TAU); c.fill(); }
    const h = bw * .56, z = c.createRadialGradient(X, by + h * .4, 0, X, by + h * .4, bw * 1.2); z.addColorStop(0, css(k, .5)); z.addColorStop(1, css(k, 0)); c.fillStyle = z; c.fillRect(X - bw * 1.2, by - bw, bw * 2.4, bw * 2.4);
    c.save(); c.translate(X, by); c.scale(1 + sq * .14, 1 - sq * .18); const rx = bw / 2; c.beginPath(); c.moveTo(-rx, 0); c.bezierCurveTo(-rx * .96, h * .95, -rx * .42, h, 0, h); c.bezierCurveTo(rx * .42, h, rx * .96, h * .95, rx, 0); c.fillStyle = css(k, 1); c.fill(); c.beginPath(); c.ellipse(0, 0, rx, bw * .1, 0, 0, TAU); c.fillStyle = '#08080e'; c.fill(); c.lineWidth = 3.4 * u; c.strokeStyle = '#F6F5F7'; c.stroke(); c.restore();
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.l -= dt * 1.5; if (p.l <= 0) { P.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; c.fillStyle = css(p.c, p.l); c.beginPath(); c.arc(p.x, p.y, 2.6 * u, 0, TAU); c.fill(); }
  };
  for (let i = 0; i < 90; i++) step(1 / 30); if (!calm) frames.push((t, dt) => { if (vis.on) step(dt); });
}

// ---------- une seule horloge
{ let lt = 0, slow = 0, seen0 = 0; requestAnimationFrame(function f(t) { t /= 1000; const dt = clamp(t - lt, .001, .05); if (++seen0 > 90) { slow = clamp(slow + (dt > .027 ? 1 : -1.5), 0, 99); if (slow > 45 && qual > .5 && !window.__fixe) { qual *= .75; slow = 0; seen0 = 0; dispatchEvent(new Event('resize')); } } lt = t; clock = t; for (const k of frames) k(t, dt); requestAnimationFrame(f); }); }
}
