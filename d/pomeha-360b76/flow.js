import * as THREE from 'three';

/* ============ поле смещений (GPU, пинг-понг) ============
   Курсор «мажет» по полю: тянет пиксели вдоль движения и выдавливает дыру вокруг себя.
   Поле само себя переносит (завитки) и медленно стекает к нулю — картинка собирается обратно.
   rg — смещение в долях кадра, b — «жар» (свежесть удара, гаснет быстрее). */
export function createFlow(renderer, { aspect = 16 / 9, size = 256 } = {}) {
  const w = size, h = Math.max(8, Math.round(size / aspect / 4) * 4);   // ponytail: высота кратна 4 — с некратной half-float поле на части GPU вешало вывод кадров
  const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  let a = new THREE.WebGLRenderTarget(w, h, o), b = new THREE.WebGLRenderTarget(w, h, o);
  const U = {
    tPrev: { value: a.texture }, uC: { value: new THREE.Vector2(-9, -9) }, uV: { value: new THREE.Vector2() },
    uPow: { value: 0 }, uR: { value: .07 }, uAsp: { value: aspect }, uPush: { value: .012 },
    uDecay: { value: .972 }, uHeat: { value: .935 }, uAdv: { value: .35 }, uHeatMin: { value: .25 }, uMax: { value: .6 }, uDrag: { value: 1.6 },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tPrev; uniform vec2 uC, uV; uniform float uPow, uR, uAsp, uPush, uDecay, uHeat, uAdv, uHeatMin, uMax, uDrag;
      varying vec2 vUv;
      void main(){
        vec4 o = texture2D(tPrev, vUv);
        vec4 d = texture2D(tPrev, vUv - o.xy * uAdv * .08);                 // самоперенос → завитки
        d.xy *= uDecay; d.z *= uHeat;
        vec2 q = (vUv - uC) * vec2(uAsp, 1.);
        float r = length(q);
        float g = exp(-r * r / (uR * uR));
        d.xy += uV * g * uPow * uDrag;                                        // тянем вдоль мазка
        float ring = exp(-pow((r - uR * .55) / (uR * .45), 2.));
        d.xy += (q / (r + 1e-4)) / vec2(uAsp, 1.) * ring * uPush * uPow;     // выдавливаем дыру
        d.z = max(d.z, g * uPow * clamp(length(uV) * 60. + uHeatMin, 0., 1.));
        float L = length(d.xy); if (L > uMax) d.xy *= uMax / L;              // не даём разорвать кадр целиком
        gl_FragColor = vec4(d.xyz, 1.);
      }`,
  }));
  const scene = new THREE.Scene(); scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // сброс в ноль
  for (const t of [a, b]) { renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); }
  renderer.setRenderTarget(null);

  const last = new THREE.Vector2(-9, -9);
  let has = false;
  return {
    get texture() { return a.texture; },
    /* uv — точка курсора в кадре картинки (0..1), pow — сила (0 — просто расслабляемся) */
    step(uv, pow) {
      if (uv && pow > 0) {
        if (!has) { last.copy(uv); has = true; }
        U.uV.value.subVectors(uv, last).clampLength(0, .08);
        U.uC.value.copy(uv); last.copy(uv);
      } else { has = false; U.uV.value.set(0, 0); }
      U.uPow.value = uv ? pow : 0;
      U.tPrev.value = a.texture;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(b); renderer.render(scene, cam); renderer.setRenderTarget(prev);
      [a, b] = [b, a];
    },
    U,
  };
}

/* общий кусок вершинного шейдера: читает поле по «месту в кадре» точки */
export const FLOW_VS = /* glsl */`
  uniform sampler2D tFlow;
  vec3 flowAt(vec2 uv){ return texture2D(tFlow, uv).xyz; }
`;
