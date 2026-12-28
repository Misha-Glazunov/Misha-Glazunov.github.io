// «Теперь вы»: густая краска. Цвет и высота копятся в текстурах, свет считает рельеф. Чистый WebGL2, рисует только при изменениях.
export function start(sec, cv, works, { calm, coarse }) {
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }), pal = document.getElementById('pal'), rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  if (!gl) { sec.classList.add('nogl'); return; }
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); return new Proxy({}, { get: (_, k) => k === 'p' ? p : gl.getUniformLocation(p, k) }); };
  const noise = `float h1(float n){return fract(sin(n*127.1)*43758.5453);} float n1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);} float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float a=i.x+i.y*57.;return mix(mix(h1(a),h1(a+1.),f.x),mix(h1(a+57.),h1(a+58.),f.x),f.y);}`;
  const stroke = prog(`layout(location=0) in vec4 a; out vec2 s; uniform vec2 R; void main(){ s=a.zw; vec2 p=a.xy/R*2.-1.; gl_Position=vec4(p.x,-p.y,0,1); }`,
    `in vec2 s; layout(location=0) out vec4 C; layout(location=1) out vec4 H; uniform vec3 A,B,D; uniform float seed,W,E; ${noise}
void main(){ float v=s.y, u=s.x/W, e=abs(v); float br=n1(v*46.+seed)*.6+n1(v*17.+seed*3.)*.4, wob=n2(vec2(u*.7,v*26.+seed)); float dry=smoothstep(1.5,9.,u)*.95; dry=max(dry,smoothstep(E,E+.75,u)*1.25);
  float a=smoothstep(1.,.965-.05*wob,e)*smoothstep(dry-.12,dry+.1,br*.65+wob*.5+.12)*smoothstep(br*.5-.05,br*.5+.02,u);
  float m=n1(v*9.+seed*1.7)*.6+n1(v*31.+seed)*.4+(wob-.5)*.2; vec3 c=mix(A,B,smoothstep(.56,.68,m)); c=mix(c,D,smoothstep(.7,.78,n1(v*13.+seed*5.)*.7+n1(v*40.+seed)*.3));
  float h=.34+.5*br+.16*wob+.55*exp(-pow((e-.9)/.07,2.))+.25*exp(-u*u*3.); C=vec4(c*a,a); H=vec4(h*a,0,0,a); }`);
  const show = prog(`layout(location=0) in vec4 a; out vec2 q; void main(){ q=a.xy; gl_Position=vec4(a.xy*2.-1.,0,1); }`,
    `in vec2 q; out vec4 o; uniform sampler2D T,H; uniform vec2 R,L; uniform vec3 P; uniform float K; float hh(vec2 p){ return texture(H,p).r; } ${noise}
void main(){ vec2 e=1.2/R, px=q*R/K; float h=hh(q); vec4 t=texture(T,q);
  vec2 g=vec2(hh(q+vec2(e.x,0))-hh(q-vec2(e.x,0)),hh(q+vec2(0,e.y))-hh(q-vec2(0,e.y)));
  vec2 w=vec2(sin(px.x*1.9)*step(0.,sin(px.y*.95)),sin(px.y*1.9)*step(sin(px.y*.95),0.))*.05+(n2(px*.6)-.5)*.05; vec3 n=normalize(vec3(-g*2.3-w*(1.-t.a*.85),1.));
  vec3 l=normalize(vec3((L-q)*vec2(R.x/R.y,1.)*1.3+vec2(-.35,.6),.95)); float d=max(0.,dot(n,l)), s=pow(max(0.,dot(n,normalize(l+vec3(0,0,1)))),70.)*t.a;
  float sh=0.; for(int i=1;i<7;i++) sh=max(sh,hh(q+vec2(-.45,.85)*float(i)*2.*K/R)-h-float(i)*.10);
  vec3 c=mix(P,t.rgb/max(t.a,.001),t.a)*(.36+.86*d)*(1.-.42*clamp(sh,0.,1.))+s*.55; o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1); }`);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  let T, H, fb, W, Hh, K = 1, cur = 2, seed = 1, last = null, dist = 0, end = 99, dirty = true, light = [.2, .9], vis = false, intro = null;
  const target = at => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, W, Hh, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0); return t; };
  function fit() { K = Math.min(devicePixelRatio, coarse || (navigator.hardwareConcurrency ?? 8) <= 4 ? 1.5 : 2); W = cv.width = Math.round(sec.clientWidth * K); Hh = cv.height = Math.round(sec.clientHeight * K); if (T) { gl.deleteTexture(T); gl.deleteTexture(H); gl.deleteFramebuffer(fb); }
    fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); T = target(gl.COLOR_ATTACHMENT0); H = target(gl.COLOR_ATTACHMENT1); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); clear(); }
  function clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dirty = true; }
  function begin(x, y) { last = { x, y, nx: null, ny: null }; dist = 0; end = 99; seed = Math.random() * 90; }
  function to(x, y) {
    const dx = x - last.x, dy = y - last.y, d = Math.hypot(dx, dy); if (d < 3) return; const r = Math.min(74, sec.clientWidth * .095); let nx = -dy / d, ny = dx / d;
    if (last.nx === null) { last.nx = nx; last.ny = ny; } else { const m = Math.min(1, .25 + d / r * .5); nx = last.nx + (nx - last.nx) * m; ny = last.ny + (ny - last.ny) * m; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; }
    const ix = [], n = 24, p1 = { x, y, nx, ny }, pt = (e, i) => { const p = e ? p1 : last, o = i / n * 2 - 1; ix.push((p.x + p.nx * o * r) * K, (p.y + p.ny * o * r) * K, dist + e * d, o); };
    for (let i = 0; i < n; i++) { pt(0, i); pt(0, i + 1); pt(1, i); pt(1, i); pt(0, i + 1); pt(1, i + 1); }
    const w = works[cur].paint.map(rgb); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, Hh); gl.useProgram(stroke.p); gl.uniform2f(stroke.R, W, Hh); gl.uniform3fv(stroke.A, w[0]); gl.uniform3fv(stroke.B, w[1]); gl.uniform3fv(stroke.D, w[2]); gl.uniform1f(stroke.seed, seed); gl.uniform1f(stroke.W, r * 2); gl.uniform1f(stroke.E, end);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ix), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, ix.length / 4); dist += d; last = p1; dirty = true;
  }
  function lift() {                                           // кисть отрывается: щетина сходит неровно
    if (last?.nx == null) { last = null; return; } const r = Math.min(74, sec.clientWidth * .095), { x, y, nx, ny } = last; end = dist / r / 2; for (let i = 1; i < 13; i++) to(x + ny * r * .13 * i, y - nx * r * .13 * i); last = null;
  }
  function paint() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); gl.disable(gl.BLEND); gl.useProgram(show.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T); gl.uniform1i(show.T, 0); gl.uniform1i(show.H, 1); gl.uniform2f(show.R, W, Hh); gl.uniform2f(show.L, ...light); gl.uniform3f(show.P, .90, .885, .85); gl.uniform1f(show.K, K); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0]), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, 6); dirty = false; }
  // вступление: кисть сама кладёт два мазка
  const curves = () => { const w = sec.clientWidth, h = sec.clientHeight, m = w < 820; return [[1, t => { const a = -2.6 + t * 8.2, r = Math.min(w, h) * (m ? .3 : .25); return [w * (m ? -.1 : .03) + t * w * (m ? 1.25 : .62) + Math.cos(a) * r * .9, h * (m ? .36 : .6) + Math.sin(a) * r * .72]; }], [2, t => [w * (m ? 1.1 : .66) - t * w * (m ? .9 : .5), h * (m ? .5 : .8) + Math.sin(t * 5) * h * .035]]]; };
  const pick = i => { cur = i; [...pal.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };
  function play(now) { const c = intro.c[intro.i]; if (!intro.t) { intro.t = now; cur = c[0]; begin(...c[1](0)); intro.n = 0; }
    const g = calm ? 1 : Math.min(1, (now - intro.t) / 1500), G = g * g * (3 - 2 * g); while (intro.n < G) { intro.n = Math.min(G, intro.n + .012); to(...c[1](intro.n)); }
    if (g >= 1) { lift(); intro.i++; intro.t = 0; if (!intro.c[intro.i]) { intro = null; pick(4); } } }
  function run(now) { if (vis) { if (intro) play(now); if (dirty) paint(); } requestAnimationFrame(run); }
  pal.innerHTML = works.map(w => `<button style="--a:${w.paint[0]};--b:${w.paint[1]}" aria-label="Краска: ${w.t}"></button>`).join(''); [...pal.children].forEach((b, i) => b.onclick = () => pick(i));
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { if (e.button) return; if (intro) { intro = null; pick(cur); } cv.setPointerCapture(e.pointerId); begin(...loc(e)); });
  cv.addEventListener('pointermove', e => { const [x, y] = loc(e); if (last && !intro) for (const c of e.getCoalescedEvents?.() ?? [e]) to(...loc(c)); light = [x / sec.clientWidth, 1 - y / sec.clientHeight]; dirty = true; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { if (!intro) lift(); });
  document.getElementById('wipe').onclick = () => { intro = last = null; clear(); };
  document.getElementById('save').onclick = () => { paint(); cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'мой-мазок.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }); };
  let w0 = 0; new ResizeObserver(() => { if (sec.clientWidth !== w0) { w0 = sec.clientWidth; fit(); intro = { c: curves(), i: 0, t: 0 }; } }).observe(sec);
  new IntersectionObserver(e => { vis = e.at(-1).isIntersecting; }, { threshold: .15 }).observe(sec); pick(1); requestAnimationFrame(run);
}
