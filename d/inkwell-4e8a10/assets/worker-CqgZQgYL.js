(function(){function e(e=256){let t=new Float32Array(e*e),n=e=>e*e*e*(e*(e*6-15)+10);for(let r=8,i=.5;r<=128;r*=2,i/=2){let a=Float32Array.from({length:r*r},Math.random);for(let o=0,s=0;o<e;o++)for(let c=0;c<e;c++,s++){let l=c/e*r,u=o/e*r,d=l|0,f=u|0,p=n(l-d),m=n(u-f),h=(d+1)%r,g=(f+1)%r,_=a[f*r+d],v=a[g*r+d],y=_+(a[f*r+h]-_)*p;t[s]+=i*(y+(v+(a[g*r+h]-v)*p-y)*m)}}return t}function t(t,n,r,i){let a=t.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1});if(!a)return null;let o=a.createProgram();for(let[e,t]of[[a.VERTEX_SHADER,`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`],[a.FRAGMENT_SHADER,`#version 300 es
precision highp float; uniform vec2 R; uniform float D, t, p, full, ready; out vec4 o;
uniform sampler2D noise; float fbm(vec2 q) { return texture(noise, q / 8.0).x; } // repeats every 8 units
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
#define px (vec2(gl_FragCoord.x, R.y * D - gl_FragCoord.y) / D)
`+r]]){let n=a.createShader(e);a.shaderSource(n,t),a.compileShader(n),a.getShaderParameter(n,a.COMPILE_STATUS)||console.error(a.getShaderInfoLog(n)),a.attachShader(o,n)}if(a.linkProgram(o),!a.getProgramParameter(o,a.LINK_STATUS))return null;a.useProgram(o);let s=Object.fromEntries([`R`,`D`,`t`,`p`,`full`,`ready`,...i].map(e=>[e,a.getUniformLocation(o,e)]));return a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,a.createTexture()),a.texImage2D(a.TEXTURE_2D,0,a.R16F,256,256,0,a.RED,a.FLOAT,e()),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.uniform1i(a.getUniformLocation(o,`noise`),1),a.activeTexture(a.TEXTURE0),{gl:a,u:s,draw(){a.viewport(0,0,t.width,t.height),a.uniform2f(s.R,n.W,n.H),a.uniform1f(s.D,t.width/n.W);for(let e of[`t`,`p`,`full`,`ready`])a.uniform1f(s[e],n[e]);a.drawArrays(a.TRIANGLES,0,3)}}}function n(e,n){let r=t(e,n,`
uniform sampler2D sdf; uniform vec3 box; uniform vec2 turn, slide; uniform float F; uniform float tilt, calm;
const vec3 NIGHT = vec3(0.016, 0.020, 0.039), BLUE = vec3(0.353, 0.333, 1.0), PALE = vec3(0.784, 0.796, 0.831);
void main() {
  vec2 v = (px - R * 0.5) / F, q = px - turn - v * dot(v, turn) + slide * (1.0 + 0.45 * v.x * v.x); float d = texture(sdf, q / R).x, u = R.y / 708.0, H = box.y - box.x;
  float inside = ss(0.6, -0.6, d), y = q.y, x = q.x / u;
  // surface: two waves, tilted by the hand
  float amp = (5.0 + 5.0 * sin(3.1416 * p)) * min(1.0, H / 200.0) * calm, lean = tilt * (q.x - R.x * 0.5) / R.x;
  float top = mix(box.y + 14.0, box.x - 16.0, p) + lean;
  float w1 = top + amp * (sin(x * 0.011 + t * 2.3) + 0.55 * sin(x * 0.027 - t * 3.4)), w2 = top - 5.0 * calm + amp * 1.2 * (sin(x * 0.014 - t * 1.9 + 2.0) + 0.4 * sin(x * 0.031 + t * 2.7));
  vec2 m = q / (150.0 * min(1.0, H / 200.0) + 20.0); float a = fbm(m * 1.3 + vec2(0.0, t * 0.16)), b = fbm(m * 1.7 + 3.1 * a + vec2(t * 0.10, -t * 0.22)), depth = clamp((y - w1) / H, 0.0, 1.0);
  vec3 ink = mix(BLUE * 0.95, vec3(0.10, 0.075, 0.36), ss(0.0, 0.75, depth + (b - 0.5) * 0.9));
  ink += BLUE * 0.55 * ss(0.10, 0.0, abs(b - 0.52)) * (1.0 - depth) ;                       // threads of fresh ink
  ink += vec3(0.75, 0.72, 1.0) * ss(2.6, 0.4, abs(y - w1 - 1.0)) * 0.9;                       // bright line on the surface
  ink *= 1.0 - 0.45 * ss(-9.0, 0.0, d);                                                       // thicker in the middle of a letter
  vec3 glass = NIGHT + vec3(0.40, 0.42, 0.72) * (0.05 + 0.22 * exp(d / 7.0)) + BLUE * 0.10 * ss(box.y, box.x, y);
  vec3 col = mix(glass, BLUE * 0.42, ss(-0.7, 0.7, y - w2)); col = mix(col, ink, ss(-0.7, 0.7, y - w1));
  col = mix(NIGHT + BLUE * 0.10 * p * exp(-max(d, 0.0) / (46.0 * u)), col, inside);                   // ink glows a little into the dark
  col = mix(col, vec3(0.80, 0.82, 0.93), ss(1.5, 0.5, abs(d)) * 0.85);
  if (full >= 0.0) {
    // over the rim: starts at the tops of the letters, runs down, then takes the whole screen
    vec2 f = q / (170.0 * u); float n = fbm(f + vec2(0.0, -t * 0.25) + 1.6 * vec2(fbm(f * 0.8 + 5.0), fbm(f * 0.8 + 9.0 + t * 0.2)));
    float k = full / 0.85, front = -90.0 * u + (k * 0.35 + k * k * 1.1) * length(R) * 0.85, far = max(d, 0.0) + max(y - box.x, 0.0) * 0.55 * (0.6 + n) + (n - 0.5) * 260.0 * u;
    float wet = ss(front, front - 26.0 * u, far), thick = ss(0.0, 230.0 * u, front - far);
    vec3 sea = mix(BLUE * (0.55 + 0.5 * n), vec3(0.020, 0.016, 0.052) + BLUE * 0.17 * ss(0.42, 0.75, n), thick);
    float wash = ss(0.0, 1.0, (full - 0.22) / 0.40 - (y - box.x) / H * 0.55 + (n - 0.5) * 0.5);         // the ink has left the letters: clean type
    col = mix(mix(col, sea, wet * (1.0 - inside)), PALE, inside * wash);
  }
  float alpha = 1.0;
  if (ready >= 0.0) { // clears from the middle, where he is
    vec2 c = (q - R * vec2(0.5, 0.55)) / R.y; float r = ready / 1.25; vec2 f = c * (2.6 - 0.9 * r);
    vec2 g = vec2(fbm(f + vec2(t * 0.15, 0.0)), fbm(f + vec2(4.0, -t * 0.18))); float n = fbm(f * 1.5 + 2.4 * g);
    float e = n * 1.5 + length(c) * 0.42 - r * 2.1 + 0.05; alpha = ss(0.0, 0.42, e);
    col = mix(col, mix(BLUE * 0.42, PALE, inside), (1.0 - ss(0.1, 0.75, e)) * 0.8);                       // thin ink is a violet veil
  }
  if (calm < 0.5 && ready >= 0.0) alpha = 1.0 - ss(0.0, 0.5, ready);
  o = vec4(col * alpha, alpha);
}`,[`sdf`,`turn`,`slide`,`F`,`box`,`tilt`,`calm`]);if(!r)return null;let{gl:i,u:a}=r,o=0,s=0,c=0,l=0;i.bindTexture(i.TEXTURE_2D,i.createTexture());for(let[e,t]of[[i.TEXTURE_MIN_FILTER,i.LINEAR],[i.TEXTURE_MAG_FILTER,i.LINEAR],[i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE],[i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE]])i.texParameteri(i.TEXTURE_2D,e,t);function u(){let e=n.word.flat().map(e=>e[1]);c=Math.min(...e),l=Math.max(...e);let t=Math.min(400,Math.round(n.W/2)),r=Math.round(t*n.H/n.W),a=n.W/t,o=new Float32Array(t*r),s=new Float32Array(n.word.flatMap(e=>e.map((t,n)=>{let r=e[(n+1)%e.length],i=r[0]-t[0],a=r[1]-t[1];return[t[0],t[1],i,a,1/(i*i+a*a)]})).flat());for(let e=0,n=0;e<r;e++)for(let r=0;r<t;r++,n++){let t=(r+.5)*a,i=(e+.5)*a,c=1e9,l=!1;for(let e=0;e<s.length;e+=5){let n=s[e+2],r=s[e+3],a=t-s[e],o=i-s[e+1],u=(a*n+o*r)*s[e+4];u=u<0?0:u>1?1:u;let d=a-n*u,f=o-r*u,p=d*d+f*f;p<c&&(c=p),o<0!=o-r<0&&a<n*o/r&&(l=!l)}o[n]=l?-Math.sqrt(c):Math.sqrt(c)}i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.texImage2D(i.TEXTURE_2D,0,i.R16F,t,r,0,i.RED,i.FLOAT,o)}u();let d=e=>(s+=(-60*o-3.2*s+n.mvx*14)*e,o+=s*e,o=Math.max(-90,Math.min(90,o)),i.uniform2f(a.turn,...n.turn),i.uniform2f(a.slide,...n.slide),i.uniform1f(a.F,n.F),i.uniform3f(a.box,c,l,0),i.uniform1f(a.tilt,n.reduced?0:o),i.uniform1f(a.calm,+!n.reduced),r.draw(),n.ready>(n.reduced?.55:1.6));return d.resize=u,d}function r({canvas:e,reduced:t,size:r},i){let a={t:0,p:0,full:-1,ready:-1,mx:0,my:0,mvx:0,moved:0,turn:[0,0],slide:[0,0],reduced:t,...r},o=globalThis.requestAnimationFrame?e=>requestAnimationFrame(e):e=>setTimeout(()=>e(performance.now()),16),s=()=>{e.width=Math.round(a.W*a.dpr),e.height=Math.round(a.H*a.dpr),a.mx||=a.W/2,a.my||=a.H/2};s();let c=n(e,a),l=0,u=!1,d=0,f=!1,p=0,m=0,h=0,g=0;if(!c)return i(`open`),i(`done`),()=>{};function _(n){let r=d?Math.min((n-d)/1e3,.05):0;d=n,a.t+=r,f&&(s(),f=!1,c.resize?.());let v=Math.max(l,.12*(1-Math.exp(-a.t*.6)));if(a.p<v&&(a.p=Math.min(v,a.p+Math.min(Math.max((v-a.p)*5,.5),1.5)*r)),a.mvx*=Math.exp(-3*r),u){m+=r;let e=a.reduced||!a.moved?0:1-Math.exp(-2.2*r);h+=(a.mx/a.W*2-1-h)*e,g+=(1-a.my/a.H*2-g)*e;let t=h*.38+Math.sin(m*.11)*.08,n=g*.22+Math.sin(m*.17)*.05;a.turn=[a.F*(t-h*.08)/a.dist,-a.F*(n-g*.05)/a.dist],a.slide=[a.F*t/a.D,-a.F*n/a.D]}a.full>=0?a.full+=r:a.p>=1&&(a.full=0),a.ready>=0?a.ready+=r:u&&a.full>=(t?.1:.7)&&(a.ready=0,i(`open`));let y=c(r);++p===3&&(e.getContext(`webgl2`)?.readPixels(0,0,1,1,6408,5121,/* @__PURE__ */ new Uint8Array(4)),i(`live`)),y?i(`done`):o(_)}return o(_),e=>{e.size&&(Object.assign(a,e.size),f=!0),e.mouse&&(a.mvx+=e.mouse[0]-a.mx,[a.mx,a.my]=e.mouse,a.moved=1),e.p!==void 0&&(l=Math.max(l,e.ready?1:e.p)),e.ready&&(u=!0)}}let i;onmessage=e=>{i?i(e.data):i=r(e.data,e=>postMessage(e))}})();