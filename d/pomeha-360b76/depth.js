import * as THREE from 'three';

/* ============ фото + карта глубины → объёмная сетка (2.5D) ============
   Камера снимка стоит в начале координат и смотрит в −Z. Каждая вершина сетки
   уезжает по своему лучу на расстояние z = 1 / (k0 + k1·d), d — яркость карты глубины
   (ближе = светлее). Так фото становится «комнатой», в которую можно влететь. */
export const loadTex = url => loadImg(url).then(im => { const t = new THREE.Texture(im); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; });

export function depthMesh({ dmin = 0, map, dmap, aspect, hfov = 70, near = 2, far = 60, seg = 320, fog = 0x000000, fogD = .02, scan = 0x6fe8ff }) {
  const sx = seg, sy = Math.round(seg / aspect);
  const tanX = Math.tan(THREE.MathUtils.degToRad(hfov / 2)), tanY = tanX / aspect;
  const U = {
    map: { value: map }, dmap: { value: dmap }, uTan: { value: new THREE.Vector2(tanX, tanY) },
    uK: { value: new THREE.Vector2(1 / far, 1 / near - 1 / far) },
    uFog: { value: new THREE.Color(fog) }, uFogD: { value: fogD }, uHaze: { value: 0 }, uHazeC: { value: new THREE.Color(0xdfe9ef) },
    uScanC: { value: new THREE.Color(scan) }, uScanZ: { value: -1 }, uScanW: { value: 1.2 }, uTime: { value: 0 }, uGlitch: { value: 0 }, uBright: { value: 1 }, uPulse: { value: 0 }, uDMin: { value: dmin },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      uniform sampler2D dmap; uniform vec2 uTan, uK; uniform float uTime, uGlitch, uDMin;
      varying vec2 vUv; varying float vZ, vD, vSky;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        vUv = uv;
        float d0 = texture2D(dmap, uv).r, d = max(d0, uDMin);
        vSky = uDMin > 0. ? 1. - smoothstep(uDMin * .6, uDMin * 1.2, d0) : 0.;                          // небо — задник сразу за домами, а не бесконечность
        float z = 1. / (uK.x + uK.y * d);
        vec2 n = uv * 2. - 1.;
        vec3 p = vec3(n.x * uTan.x * z, n.y * uTan.y * z, -z);
        // глитч: горизонтальные полосы сцены рывком уезжают вбок
        float row = floor(uv.y * 40. + floor(uTime * 18.) * .37);
        p.x += step(.8, h(row + floor(uTime * 20.))) * (h(row * 3.1 + floor(uTime * 26.)) - .5) * z * .12 * uGlitch;
        vZ = z;
        vec4 mv = modelViewMatrix * vec4(p, 1.); vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec3 uFog, uHazeC, uScanC; uniform float uFogD, uHaze, uScanZ, uScanW, uTime, uBright, uPulse;
      varying vec2 vUv; varying float vZ, vD, vSky;
      void main(){
        vec3 c = texture2D(map, vUv).rgb * uBright;
        c += c * c * uPulse;                                                   // светящиеся места (фонари, лампы) дышат
        // растяжки на резких перепадах глубины — притушить, чтобы не было «резины»
        float st = clamp(fwidth(vZ) / vZ * 6., 0., 1.);
        c *= 1. - st * .55;
        // лидар: светящаяся волна идёт сквозь глубину сцены
        float s = smoothstep(uScanW, 0., abs(vZ - uScanZ)) * (1. - vSky);    // по небу-заднику волна не идёт
        float lines = .5 + .5 * sin(vZ * 18.);
        c += uScanC * s * (.35 + .65 * lines) * .9 + uScanC * smoothstep(uScanW * 4., 0., abs(vZ - uScanZ)) * .08 * (1. - vSky);
        c = mix(c, uFog, 1. - exp(-max(vD, 0.) * uFogD));
        c = mix(c, uHazeC, uHaze);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, sx, sy), mat);
  mesh.frustumCulled = false;
  return { mesh, U, near, far, tanX, tanY };
}

/* луч из камеры снимка через точку кадра (u,v ∈ 0..1) */
export function rayDir(dm, u, v) {
  return new THREE.Vector3((u * 2 - 1) * dm.tanX, (v * 2 - 1) * dm.tanY, -1).normalize();
}

/* пиксели картинки (для облака точек) */
export function pixels(img, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h);
  return c.getImageData(0, 0, w, h).data;
}
// картинка с одним повтором: обрыв соединения не должен оставить сцену пустой
export const loadImg = (url, retry = 1) => new Promise((res, rej) => {
  const i = new Image();
  i.onload = () => res(i);
  i.onerror = () => retry > 0 ? setTimeout(() => loadImg(url, retry - 1).then(res, rej), 400) : rej(new Error('не загрузилась ' + url));
  i.src = url;
});
