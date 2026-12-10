// «Красный Лёд»: обложка + история из 7 манга-кадров.
// Живость: камера всё время едет к точке интереса, линии «кипят» (line boil), голубая жидкость течёт,
// пончо перекрашивается из охры в голубой, скорость скролла смазывает кадр, частицы (брызги, тушь, искры).
// Переходы чередуются: манга-панель со слит-скан-кромкой и «потёки туши»; во время перехода — глитч-полосы.
(() => {
const N = 7;
const root = document.documentElement;
const sec = document.getElementById('story'), cv = document.getElementById('st'), pc = document.getElementById('fx');
const hero = document.getElementById('hero'), glow = document.getElementById('glow');
const caps = [...sec.querySelectorAll('.cap')];            // кадры 2..7
const sfx = [...sec.querySelectorAll('.sfx')];
const noEl = document.getElementById('stNo'), trk = sec.querySelector('.st-count .tr');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer:fine)').matches;
// по кадру: точка, к которой едет камера (0..1 сверху-слева), сила наезда, течёт ли жидкость, частицы
const K = [
  { f:[.54,.52], z:.10, flow:.6, fx:{ type:'dust',  at:[.5,.7],  rate:3 } },
  { f:[.30,.50], z:.30, flow:.4, fx:null },
  { f:[.70,.62], z:.16, flow:1,  fx:{ type:'drops', at:[.70,.52], rate:10 } },
  { f:[.52,.42], z:.22, flow:.8, fx:{ type:'spark', at:[.52,.62], rate:8 } },
  { f:[.52,.45], z:.14, flow:.3, fx:{ type:'ink',   at:[.52,.45], rate:14 } },
  { f:[.50,.55], z:.12, flow:.7, fx:{ type:'frost', at:[.5,.0],  rate:6 } },
  { f:[.36,.50], z:.12, flow:.6, fx:{ type:'dust',  at:[.5,.8],  rate:3 } },
];
const MODE = [1, 0, 1, 0, 1, 0];                           // 1 — панель со слит-скан-кромкой, 0 — потёки туши
const BOTTLE = [.544, .575];

// letter-swap в меню и буквы заголовка
document.querySelectorAll('.ls').forEach(el => {
  const t = el.textContent; el.textContent = '';
  [...t].forEach((ch, i) => { const s = document.createElement('span'); const c = ch === ' ' ? ' ' : ch; s.textContent = c; s.dataset.c = c; s.style.setProperty('--i', i); el.append(s); });
});
let li = 0;
hero.querySelectorAll('h1 .w').forEach(w => {
  const t = w.textContent; w.textContent = '';
  [...t].forEach(ch => { const s = document.createElement('span'); s.className = 'c'; s.textContent = ch; s.style.setProperty('--i', li++); w.append(s); });
});

const gl = cv.getContext('webgl', { antialias:false, alpha:false });
if (!gl) { sec.querySelector('.st-pin').style.background = 'url(story/01.webp) center/cover'; root.classList.add('ready'); return; }

const vs = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const fs = `precision highp float;varying vec2 v;
uniform sampler2D A,B;uniform vec2 res;uniform vec4 fa,fb;
uniform float t,tm,dpr,plain,mode,vel,recA,recB,flA,flB;
float h(float x){return fract(sin(x*127.1)*43758.5453);}
float h2(vec2 x){return fract(sin(dot(x,vec2(12.9898,78.233)))*43758.5453);}
// один отсчёт кадра: «кипение» линий, текущая жидкость, перекраска охры в голубой
vec3 samp(sampler2D s,vec4 f,vec2 uv,float rec,float fl){
  vec2 q=(uv-.5)*f.xy+.5+f.zw;
  float k=floor(tm*9.);
  q+=vec2(sin(q.y*38.+k*1.7),cos(q.x*33.+k*2.3))*.0011*(1.-plain);
  vec3 c=texture2D(s,clamp(q,0.,1.)).rgb;
  float cy=smoothstep(.10,.28,min(c.g,c.b)-c.r);
  if(fl>0.&&cy>0.){
    vec2 q2=q+vec2(sin(q.y*70.-tm*5.)*.0035,sin(q.x*55.+tm*3.)*.003)*fl;
    c=mix(c,texture2D(s,clamp(q2,0.,1.)).rgb,cy);
    c+=cy*fl*.22*pow(.5+.5*sin(q.x*80.+q.y*45.-tm*4.),10.);
  }
  if(rec>0.){
    float gr=c.g/max(c.r,.01),br=c.b/max(c.r,.01);
    float oc=smoothstep(.15,.28,c.r-c.b)*smoothstep(.4,.5,gr)*smoothstep(.9,.8,gr)*smoothstep(.45,.35,br)*step(.18,c.g);
    float edge=rec*1.25-.1;
    float fill=smoothstep(edge+.03,edge-.03,q.y+sin(q.x*40.+tm*3.)*.012);
    float l=dot(c,vec3(.3,.55,.15));
    vec3 cyan=vec3(.22,.88,.86)*(.35+l*1.05);
    c=mix(c,cyan,oc*fill);
    c+=oc*vec3(.5,1.,1.)*smoothstep(.03,0.,abs(q.y-edge))*.5;
  }
  return c;
}
vec3 smear(sampler2D s,vec4 f,vec2 uv,float k,float rec,float fl){
  if(abs(k)<.0005)return samp(s,f,uv,rec,fl);
  vec3 c=vec3(0);for(int i=0;i<4;i++)c+=samp(s,f,uv+vec2(0,float(i)*k),rec,fl);return c/4.;
}
void main(){
  vec2 uv=v;vec3 c;
  float x=uv.x*res.x/dpr, y=uv.y*res.y/dpr;
  float act=sin(t*3.14159);                                // активность перехода 0..1..0
  // глитч: горизонтальные полосы сдвигаются во время перехода
  float band=floor(y/(6.+18.*h(floor(tm*14.))));
  float g=step(.9,h(band*1.31+floor(tm*16.)))*act*(1.-plain);
  uv.x+=(h(band+floor(tm*30.))-.5)*.08*g;
  float sv=vel*.02;
  if(plain>.5){c=mix(samp(A,fa,uv,recA,0.),samp(B,fb,uv,recB,0.),t);}
  else if(mode>.5){
    // манга-панель поднимается снизу; над её краем — растянутые полосы пикселей
    float e=t*1.18;
    float n=h(floor(x/4.))*.6+h(floor(x/31.)+3.)*.4;
    float inset=.07*(1.-smoothstep(.0,.75,t));
    vec3 a=smear(A,fa,uv-vec2(0,t*.22),sv,recA,flA);
    vec2 ub=uv+vec2(0,(1.-min(e,1.))*.4);
    float inside=step(uv.y,e)*step(inset,uv.x)*step(uv.x,1.-inset);
    vec3 b=smear(B,fb,ub,sv,recB,flB);
    float len=(.04+.32*n)*act;
    float st=step(e,uv.y)*step(uv.y,e+len)*step(inset,uv.x)*step(uv.x,1.-inset)*step(.35,n);
    vec3 streak=samp(B,fb,vec2(uv.x,e-.004)+vec2(0,(1.-min(e,1.))*.4),recB,0.);
    float sf=1.-(uv.y-e)/max(len,.001);
    c=mix(a,streak,st*sf*.95);
    c=mix(c,b,inside);
    float bx=res.x/dpr, line=3./(res.y/dpr);
    float border=(step(abs(uv.y-e),line)+step(abs(uv.x-inset),3./bx)*step(uv.y,e)+step(abs(uv.x-1.+inset),3./bx)*step(uv.y,e))*step(.001,t)*step(t,.999);
    c=mix(c,vec3(.04),clamp(border,0.,1.));
  } else {
    float n=h(floor(x/3.))*.55+h(floor(x/37.)+7.)*.45;    // потёки туши
    float lp=clamp(t*1.7-n*.7,0.,1.);
    float drop=lp*lp*1.15;
    vec3 a=smear(A,fa,uv+vec2(0,drop),lp*.035+sv,recA,flA);
    vec3 b=smear(B,fb,uv,(1.-lp)*lp*.12+sv,recB,flB);
    float m=smoothstep(.985,1.015,uv.y+drop);
    c=mix(a,b,m);
    float edge=smoothstep(.05,0.,abs(uv.y+drop-1.))*step(.001,lp)*step(lp,.999);
    c=mix(c,vec3(.04),edge*.85);
  }
  c.r+=g*.08;c.b-=g*.05;                                    // лёгкий цветовой сдвиг на полосах глитча
  c+=(h2(floor(uv*res/1.5)+floor(tm*12.))-.5)*.05;          // бумажное зерно
  c*=1.-.28*pow(length(v-.5)*1.25,2.);
  gl_FragColor=vec4(c,1);
}`;
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
const pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const u = {}; for (const n of ['A','B','res','fa','fb','t','tm','dpr','plain','mode','vel','recA','recB','flA','flB']) u[n] = gl.getUniformLocation(pr, n);
gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform1f(u.plain, RM ? 1 : 0);
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

const solid = rgb => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...rgb, 255])); return tx; };
const blank = solid([17,17,17]), paper = solid([242,234,217]);
const texs = [], ready = [];
for (let i = 0; i < N; i++) {
  const img = new Image(); img.decoding = 'async';
  img.onload = () => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    texs[i] = tx; ready[i] = true; if (i === 0) startIntro(); };
  img.src = `story/${String(i+1).padStart(2,'0')}.webp`;
}

// вступление: лист бумаги стекает потёками и открывает кадр 01
let introT = RM ? 1 : 0, introStart = 0;
const fontsOk = document.fonts ? document.fonts.ready : Promise.resolve();
function startIntro() {
  fontsOk.then(() => { introStart = performance.now() + 150; setTimeout(() => root.classList.add('ready'), RM ? 0 : 900); });
}
setTimeout(() => { if (!introStart) { introT = 1; root.classList.add('ready'); } }, 5000);   // страховка

let W = 0, H = 0, DPR = 1, mx = 0, my = 0, tmx = 0, tmy = 0, px = -1e4, py = -1e4;
const ctx = pc.getContext('2d');
function size() {
  DPR = Math.min(devicePixelRatio || 1, 1.5);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  pc.width = cv.width; pc.height = cv.height; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(u.res, cv.width, cv.height); gl.uniform1f(u.dpr, DPR);
}
const clamp01 = x => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// камера кадра i: наезд к точке интереса по мере «жизни» кадра + дыхание + параллакс мыши → [scaleX, scaleY, offX, offY]
function fit(i, s, now) {
  const ia = 16/9, va = W / H;
  const life = RM ? .3 : ss(0, 1, (s - i + .6) / 1.6);
  const zoom = 1.04 + K[i].z * life + (RM ? 0 : .008 * Math.sin(now / 1300 + i));
  let sx = 1, sy = 1; if (va < ia) sx = va / ia; else sy = ia / va;
  sx /= zoom; sy /= zoom;
  const mxr = (1 - sx) / 2, myr = (1 - sy) / 2;
  const [fx, fy] = K[i].f;
  const ox = Math.max(-mxr, Math.min(mxr, (fx - .5) * (1 - sx) + mx * mxr * .35));
  const oy = Math.max(-myr, Math.min(myr, (.5 - fy) * (1 - sy) - my * myr * .35));
  return [sx, sy, ox, oy];
}
// точка картинки (0..1 сверху-слева) → пиксели экрана
const toScreen = (f, ux, uy) => [((ux - .5 - f[2]) / f[0] + .5) * W, (1 - ((1 - uy - .5 - f[3]) / f[1] + .5)) * H];

// ---------- частицы ----------
const P = [];
function emit(type, x, y, burst) {
  const r = Math.random, a = r() * Math.PI * 2;
  const p = { type, x, y, life: 1, rot: r() * 6, vr: (r() - .5) * .2 };
  if (type === 'drops') { p.vx = (r() - .5) * 5; p.vy = -2 - r() * 5; p.s = 2 + r() * 4; p.dec = .012; p.c = r() < .8 ? '#3ee6e0' : '#f2ead9'; }
  if (type === 'spark') { p.vx = Math.cos(a) * (2 + r() * 5); p.vy = Math.sin(a) * (2 + r() * 5) - 1; p.s = 6 + r() * 14; p.dec = .03; p.c = r() < .6 ? '#f2ead9' : '#3ee6e0'; }
  if (type === 'ink') { const sp = 3 + r() * 8; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.tan = 1; p.s = 3 + r() * 12; p.dec = .012; p.c = r() < .7 ? '#111' : (r() < .7 ? '#3ee6e0' : '#e1251b'); }
  if (type === 'frost') { p.x = r() * W; p.y = -10; p.vx = (r() - .5) * .6; p.vy = .6 + r() * 1.4; p.s = 1.5 + r() * 3; p.dec = .004; p.c = '#f2ead9'; }
  if (type === 'dust') { p.x = r() * W; p.y = H * (.4 + r() * .6); p.vx = (r() - .5) * .4; p.vy = -.2 - r() * .6; p.s = 1 + r() * 2.5; p.dec = .006; p.c = 'rgba(242,234,217,.8)'; }
  if (burst) { p.vx *= 1.6; p.vy *= 1.6; }
  P.push(p);
}
function stepFx(k, f, dt, show, vel) {
  ctx.clearRect(0, 0, W, H);
  if (RM) return;
  const e = K[k].fx;
  if (e && show) {
    const [ex, ey] = toScreen(f, e.at[0], e.at[1]);
    let n = e.rate * dt * (1 + Math.min(4, Math.abs(vel) * 40));
    while (n > 0) { if (Math.random() < n) emit(e.type, ex, ey); n--; }
  }
  const cx = W / 2, cy = H / 2;
  for (let j = P.length - 1; j >= 0; j--) {
    const p = P[j];
    if (p.type === 'drops' || p.type === 'spark') p.vy += .18;
    if (p.tan) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1; p.vx += -dy / d * .35; p.vy += dx / d * .35; p.vx *= .985; p.vy *= .985; }
    p.y -= vel * H * .6;                               // скролл подталкивает частицы
    p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.dec * (show ? 1 : 3);
    if (p.life <= 0 || p.y > H + 40 || p.y < -60) { P.splice(j, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life * 1.6);
    ctx.fillStyle = ctx.strokeStyle = p.c;
    if (p.type === 'spark') { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * p.s * .25, p.y - p.vy * p.s * .25); ctx.stroke(); }
    else if (p.type === 'ink') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath(); ctx.ellipse(0, 0, p.s * 1.8, p.s * .55, 0, 0, 7); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  if (P.length > 400) P.splice(0, P.length - 400);
}

let cur = -1, visible = true, running = false, last = 0, lastY = scrollY, vel = 0;
function frame(now) {
  if (!visible) { running = false; return; }
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  mx += (tmx - mx) * .05; my += (tmy - my) * .05;
  const dy = (scrollY - lastY) / Math.max(1, innerHeight); lastY = scrollY;
  vel += (Math.max(-.06, Math.min(.06, dy)) - vel) * .2;
  if (introStart && introT < 1) introT = Math.min(1, Math.max(0, (now - introStart) / 1700));

  const r = sec.getBoundingClientRect(), span = r.height - innerHeight;
  const s = clamp01(-r.top / span) * (N - 1);
  const i = Math.min(N - 2, Math.floor(s)), f = s - i;
  const t = RM ? (f > .6 ? 1 : 0) : ss(.45, 1, f);
  const fa = fit(i, s, now), fb = fit(i + 1, s, now);
  // пончо голубеет: на кадре 7 — по мере прокрутки к концу
  const recOf = k => k === 6 ? ss(5.2, 6, s) : 0;
  gl.uniform1f(u.tm, now / 1000); gl.uniform1f(u.vel, RM ? 0 : vel * 6);
  gl.uniform1f(u.recA, recOf(i)); gl.uniform1f(u.recB, recOf(i + 1));
  gl.uniform1f(u.flA, K[i].flow); gl.uniform1f(u.flB, K[i + 1].flow);
  gl.uniform1f(u.mode, MODE[i]);

  if (introT < 1) {                                   // бумага → кадр 01
    gl.uniform1f(u.mode, 0);
    gl.uniform4fv(u.fa, fa); gl.uniform4fv(u.fb, fa); gl.uniform1f(u.t, ss(0, 1, introT));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, paper);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ready[0] ? texs[0] : paper);
  } else {
    gl.uniform4fv(u.fa, fa); gl.uniform4fv(u.fb, fb); gl.uniform1f(u.t, t);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ready[i] ? texs[i] : blank);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ready[i+1] ? texs[i+1] : blank);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  hero.style.setProperty('--hp', (i === 0 ? Math.min(1, f / .6) : 1).toFixed(3));

  // голубое свечение бутылки на обложке
  if (introT >= 1 && i === 0 && t < .02) {
    const [bx, by] = toScreen(fa, BOTTLE[0], BOTTLE[1]);
    const d = Math.hypot(px - bx, py - by), near = Math.max(0, 1 - d / 320);
    const pulse = .45 + .2 * Math.sin(now / 520);
    glow.style.transform = `translate(${bx}px,${by}px) scale(${(.8 + near * .7).toFixed(3)})`;
    glow.style.opacity = Math.min(1, pulse + near * .6) * (1 - Math.min(1, f / .4));
  } else glow.style.opacity = 0;

  const act = Math.min(N - 1, s >= N - 1.001 ? N - 1 : (t > .5 ? i + 1 : i));
  const shown = introT >= 1 && (t < .06 || t > .9);
  stepFx(act, act === i ? fa : fb, dt, shown, vel);
  caps.forEach((c, k) => c.classList.toggle('on', k + 1 === act && shown));
  sfx.forEach(e => e.classList.toggle('on', +e.dataset.k === act && shown));
  if (act !== cur) { cur = act; noEl.textContent = String(act + 1).padStart(2, '0');
    if (!RM && K[act].fx && introT >= 1) { const ff = act === i ? fa : fb, [ex, ey] = toScreen(ff, ...K[act].fx.at);
      for (let q = 0; q < 26; q++) emit(K[act].fx.type, ex, ey, true); } }
  trk.style.setProperty('--sp', (s / (N - 1)).toFixed(3));
}
function kick() { if (!running && visible) { running = true; last = 0; requestAnimationFrame(frame); } }

new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }).observe(sec);
addEventListener('resize', size);
if (FINE && !RM) addEventListener('pointermove', e => {
  tmx = e.clientX / innerWidth * 2 - 1; tmy = e.clientY / innerHeight * 2 - 1; px = e.clientX; py = e.clientY; });
size(); kick();
})();
