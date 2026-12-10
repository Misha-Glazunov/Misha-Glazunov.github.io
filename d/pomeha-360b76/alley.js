import * as THREE from 'three';
import { loadImg, loadTex, pixels } from './depth.js';
import { createFlow, FLOW_VS } from './flow.js';

/* ============ блок 4: красный переулок — фото с глубиной из точек; курсор рвёт его на горящие капли ============ */
export function createAlley({ MOB, renderer }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050101);
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 200);
  const HF = 74, tX = Math.tan(THREE.MathUtils.degToRad(HF / 2)), NEAR = 2.4, FAR = 80;
  let tY = tX / (16 / 9), aspect = 1, flow = null, pts = null;
  const U = {
    tFlow: { value: null }, uScale: { value: 1 }, uTime: { value: 0 }, uTan: { value: new THREE.Vector2(tX, tY) },
    uPulse: { value: 0 }, uGlitch: { value: 0 }, uCur: { value: new THREE.Vector2() }, uBallR: { value: .32 }, uStr: { value: 0 }, uRot: { value: new THREE.Matrix3() }, uAsp: { value: 1 }, uTanV: { value: new THREE.Vector2(1, 1) }, map: { value: null }, uStep: { value: new THREE.Vector2() },
  };

  Promise.all([loadImg('src/alley.jpg'), loadImg('src/alley_d.png'), loadTex('src/alley.jpg'), loadTex('src/alley_d.png')]).then(([im, dm, tex, dtex]) => {
    const w = MOB ? 190 : 250, h = Math.round(w * im.height / im.width);
    tY = tX * im.height / im.width; U.uTan.value.set(tX, tY);
    U.map.value = tex; U.uStep.value.set(1 / w, 1 / h);
    const C = pixels(im, w, h), D = pixels(dm, w, h);
    const n = w * h, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), aux = new Float32Array(n * 2);
    const k0 = 1 / FAR, k1 = 1 / NEAR - 1 / FAR;
    for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) {
      const u = (i + .5) / w, v = 1 - (j + .5) / h, d = D[q * 4] / 255, z = 1 / (k0 + k1 * d);
      pos.set([(u * 2 - 1) * tX * z, (v * 2 - 1) * tY * z, -z], q * 3);
      col.set([C[q * 4] / 255, C[q * 4 + 1] / 255, C[q * 4 + 2] / 255], q * 3);
      uv.set([u, v], q * 2);
      aux.set([2 * tX / w * z, Math.random()], q * 2);                  // мировой размер точки, случайность
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aUV', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aX', new THREE.BufferAttribute(aux, 2));
    flow = createFlow(renderer, { aspect: im.width / im.height, size: 256 });
    flow.U.uR.value = .085; flow.U.uPush.value = 0; flow.U.uDrag.value = 1.4; flow.U.uDecay.value = .975; flow.U.uHeatMin.value = .1; flow.U.uHeat.value = .94; flow.U.uMax.value = .26;
    U.tFlow.value = flow.texture;
    pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */`
        ${FLOW_VS}
        uniform float uScale, uTime, uPulse, uGlitch, uBallR, uStr, uAsp; uniform vec2 uTan, uCur, uTanV; uniform mat3 uRot;
        attribute vec3 aC; attribute vec2 aUV, aX;
        varying vec3 vC, vShape; varying float vAmt, vHeat, vK, aRnd; varying vec2 vUV;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        // плавный шум по месту в кадре: у соседних частиц почти одинаковые значения → двигаются струями, а не песком
        float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main(){
          vec3 p = position;
          float z = -p.z;
          vec3 F = flowAt(aUV);
          // смещение в долях кадра → в мир на глубине точки: на экране сдвиг одинаковый для ближних и дальних
          vec2 off = F.xy * 2. * uTan * z;
          float amt = length(F.xy);
          float r2n = vn(aUV * 5. + 3.), dir = vn(aUV * 3. + 11.) > .5 ? 1. : -1., lump = vn(aUV * 9. + 7.);
          // картинка течёт как жидкость: смещение плавное, соседи остаются соседями; быстрый мазок (жар) уносит дальше
          p.xy += off * (.7 + (.3 + F.z * 1.4) * lump);
          // капли разного размера (сгустки по шуму): крупные выпирают к камере и перекрывают мелкие
          float bsz = vn(aUV * 38. + 2.);
          float lum = dot(aC, vec3(.3, .5, .2));
          p *= 1. - clamp(amt * 1.6 + F.z * .2, 0., .26) * (.35 + .65 * bsz) - min(amt * 4., 1.) * lum * .06;  // + рельеф: светлое выдавливается
          // медленное кружение массы, направление — пятнами
          float oa = uTime * (.5 + .6 * r2n) * dir + vn(aUV * 4.) * 6.283;
          p.xy += vec2(cos(oa), sin(oa)) * min(amt, .06) * z * .18;
          // рябь как на воде: живёт там, где поле слабеет — на краях мазка и пока картинка собирается обратно
          float rip = amt * exp(-amt * 18.) * 2.7 * smoothstep(.006, .025, amt);
          p.x += sin(aUV.y * 55. + uTime * 3.5 + sin(aUV.x * 12.) * 2.) * rip * uTan.x * z * .3;   // крупная мягкая волна — без ступенек на ближних колоннах
          // глитч строк
          float row = floor(aUV.y * 60. + floor(uTime * 18.) * .37);
          p.x += step(.86, h1(row + floor(uTime * 20.))) * (h1(row * 3.1 + floor(uTime * 26.)) - .5) * z * .1 * uGlitch;
          float ball = 0., stripe = 0., kb = 0.;
          vec3 c = aC + aC * aC * uPulse;                                  // фонари дышат
          vC = c;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          // шар под курсором (в экранных координатах): кусок картинки обтягивает шар — половина точек на обороте —
          // и катится по наклонной оси. Шар целый, поэтому дыры нет; у края плавно сшит с картинкой
          vec4 c0 = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          vec2 dd = (c0.xy / c0.w - uCur) * vec2(uAsp, 1.) / uBallR;
          float r = length(dd);
          if (r < 1. && uStr > .001) {
            float side = aX.y > .5 ? 1. : -1.;                                // оборот — вперемешку с лицом: шар плотный со всех сторон
            vec3 s0 = vec3(dd, side * sqrt(1. - r * r));
            float k = uStr * smoothstep(1., .55, r); kb = k;
            // шар крутится целиком; ось и направление раз в несколько секунд плавно меняются на случайные (uAxis из JS)
            vec3 s1 = uRot * s0 * (1. + (lump - .5) * .35 * k);    // комковатая, но текучая поверхность
            vec3 sp = mix(vec3(dd, 0.), s1, k);
            vec2 o = (sp.xy - dd) * uBallR / vec2(uAsp, 1.);              // сдвиг в NDC
            mv.xy += o * uTanV * -mv.z;
            mv.xyz *= 1. - sp.z * .2;                                      // перед шара — к камере, оборот — вглубь
            ball = k * smoothstep(-.3, .4, s1.z);
            stripe = exp(-pow(dot(s0, normalize(vec3(-.6, .75, .3))) / .14, 2.)) * ball;  // горячая полоса едет вместе с материалом
          }
          vAmt = clamp(max(amt * 5., ball * .7), 0., 1.);
          vHeat = max(F.z, stripe);
          gl_Position = projectionMatrix * mv;
          vK = 1.25 + smoothstep(0., .1, vAmt) * .3 + vAmt * (1.3 + 4. * bsz * bsz);  // задетые чуть крупнее шага: круги перекрываются без дырок                   // от мелкой дроби до крупных капель
          vUV = aUV; aRnd = aX.y;
          // форма капли: своя вытянутость и наклон; на быстром мазке вытягивается вдоль движения, как брызги
          float r3 = h1(aX.y * 57.3), fast = clamp(F.z * 1.6, 0., 1.);
          float asp = mix(.5 + .5 * r3, .32 + .2 * r3, fast);
          float ang = fast > .3 ? atan(-F.y, F.x) : h1(aX.y * 19.7) * 3.1416;
          vShape = vec3(ang, asp, aX.y * 40.);
          vK /= sqrt(asp);                                                 // площадь как у круга — без щелей
          gl_PointSize = aX.x * uScale / -mv.z * vK;
          if (max(amt * 5., kb * .7) < .03) { gl_PointSize = 0.; gl_Position = vec4(2., 2., 2., 1.); }   // нетронутое рисует цельное фото (сетка ниже)
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform vec2 uStep; uniform float uPulse;
        varying vec3 vC, vShape; varying float vAmt, vHeat, vK, aRnd; varying vec2 vUV;
        void main(){
          vec2 q = gl_PointCoord - .5;
          // цвет — из текстуры по месту внутри точки: целая картинка гладкая при любом размере точек
          vec3 tc = texture2D(map, vUV + vec2(q.x, -q.y) * uStep * mix(vK, 1.25, smoothstep(.1, .5, vAmt))).rgb;
          tc += tc * tc * uPulse;
          float drop = mix(.3, 1., smoothstep(.03, .35, vAmt));              // видимая частица всегда капля, без квадратов
          // неровная капля: эллипс под своим углом + волнистый край
          float cs = cos(vShape.x), sn = sin(vShape.x);
          vec2 e = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y);
          e.y /= vShape.y;
          float th = atan(e.y, e.x);
          float edge = .5 * (1. + .13 * sin(3. * th + vShape.z) + .08 * sin(5. * th + vShape.z * 1.7)) / 1.21;
          float r = length(e) / edge * .5;                                    // 0..0.5 внутри капли
          if (r > .5) discard;
          vec3 n = vec3(normalize(e + 1e-5) * r * 2., sqrt(max(0., 1. - 4. * r * r)));
          float spec = pow(max(dot(n, normalize(vec3(-.45, .55, .7))), 0.), 30.);
          float sh = mix(1., .7 + .35 * n.z, drop);                          // глянцевая капля: тёмная кромка, блик
          vec3 c = tc * (1. + drop * .3) * sh + vec3(1., .85, .7) * spec * drop * .45;
          // огонь на свежем разрыве: от белого ядра к оранжевому краю
          float heat = smoothstep(.2, .85, vHeat) * (.25 + .75 * drop);       // узкая горячая полоса в ядре мазка
          c += mix(vec3(1., .25, .03), vec3(1., .95, .7), heat * heat) * heat * 2.6;
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    pts.frustumCulled = false;
    pts.position.y = 1.55;
    scene.add(pts);

    // нетронутая картинка — цельное фото на сетке глубины: без лесенок и рваных краёв. Там, где курсор срывает
    // картинку, сетка прячется и её место занимают частицы (полоса перекрытия — без щелей)
    const seg = MOB ? 240 : 420;
    U.dmap = { value: dtex }; U.uK = { value: new THREE.Vector2(k0, k1) };
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, seg, Math.round(seg * im.height / im.width)), new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */`
        ${FLOW_VS}
        uniform sampler2D dmap; uniform vec2 uTan, uK, uCur; uniform float uTime, uPulse, uGlitch, uBallR, uStr, uAsp;
        varying vec2 vUv; varying float vHide, vBall;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          vUv = uv;
          float z = 1. / (uK.x + uK.y * texture2D(dmap, uv).r);
          vec3 p = vec3((uv.x * 2. - 1.) * uTan.x * z, (uv.y * 2. - 1.) * uTan.y * z, -z);
          vec3 F = flowAt(uv);
          float amt = length(F.xy);
          p.xy += F.xy * 2. * uTan * z * .7;                                // слабый край мазка тянется так же, как частицы
          float rip = amt * exp(-amt * 18.) * 2.7 * smoothstep(.006, .025, amt);
          p.x += sin(uv.y * 55. + uTime * 3.5 + sin(uv.x * 12.) * 2.) * rip * uTan.x * z * .3;   // рябь на воде — гладкая
          float row = floor(uv.y * 60. + floor(uTime * 18.) * .37);
          p.x += step(.86, h1(row + floor(uTime * 20.))) * (h1(row * 3.1 + floor(uTime * 26.)) - .5) * z * .1 * uGlitch;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          vec2 dd = (gl_Position.xy / gl_Position.w - uCur) * vec2(uAsp, 1.) / uBallR;
          float ball = uStr * smoothstep(1., .55, length(dd));
          vHide = amt * 5.; vBall = ball;                                    // под шаром фото остаётся (притенено) — в просветах нет чёрной дыры
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform float uPulse;
        varying vec2 vUv; varying float vHide, vBall;
        void main(){
          if (vHide > .06) discard;
          vec3 c = texture2D(map, vUv).rgb * (1. - vBall * .45);
          c += c * c * uPulse;
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    photo.frustumCulled = false;
    photo.position.y = 1.55;
    scene.add(photo);
  });

  function resize(w, h) {
    aspect = w / h; camera.aspect = aspect;
    const ty = Math.min(tY, tX / aspect) * .9;                       // поле зрения не шире снимка
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(ty)); camera.updateProjectionMatrix();
    U.uScale.value = h * Math.min(devicePixelRatio, 1.75) / (2 * ty);
    vis = Math.min(1, ty * aspect / tX);
    U.uAsp.value = aspect; U.uTanV.value.set(ty * aspect, ty);                              // какая доля ширины снимка видна
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), fuv = new THREE.Vector2(), last = new THREE.Vector2();
  let pow = 0, hadLast = false, vis = 1, lastT = 0, cmx = 0, cmy = 0; const cur = new THREE.Vector2(), axT = new THREE.Vector3(.85, .45, .25).normalize(), ax = axT.clone(), q = new THREE.Quaternion(), dq = new THREE.Quaternion(), m4 = new THREE.Matrix4(); let nextTurn = 3;
  function update(t, p, mx, my, moved) {
    cmx += (mx - cmx) * .035; cmy += (my - cmy) * .035;               // камера догоняет мышь плавно, с инерцией
    const dx = Math.sin(t * .23) * .06, dy = Math.sin(t * .31 + 1.) * .03; // медленный дрейф «с рук»
    camera.position.set(cmx * .25 + dx * .3, 1.55 + cmy * .1 + dy * .2, -p * 1.6);
    camera.rotation.set(cmy * .04 + dy * .015, -cmx * .05 - dx * .02, cmx * .012);
    U.uTime.value = t;
    U.uPulse.value = .25 + .2 * Math.sin(t * 2.1) + .12 * Math.sin(t * 13.7) * (Math.sin(t * .7) > .6 ? 1 : 0);
    if (!flow) return 0;
    // курсор (или автопилот при простое) → точка в кадре снимка
    if (moved) ndc.set(mx, my);
    else ndc.set(Math.sin(t * .5) * .55 + .15, Math.sin(t * 1.1) * .35 + .05);
    ray.setFromCamera(ndc, camera);
    const d = ray.ray.direction;
    fuv.set(.5 + .5 * (d.x / -d.z) / tX, .5 + .5 * (d.y / -d.z) / tY);
    const sp = hadLast ? fuv.distanceTo(last) : 0; last.copy(fuv); hadLast = true;
    pow += (Math.min(1, .3 + sp * 25) - pow) * .1;
    flow.U.uR.value = .085 * Math.max(.35, vis);                       // кисть — в долях видимого кадра
    flow.step(fuv, moved ? 1 : .6);
    const dt = Math.min(.05, t - lastT); lastT = t;
    cur.lerp(ndc, .07); U.uCur.value.copy(cur);
    U.uBallR.value = Math.min(.32, .55 * aspect);                     // радиус шара в NDC по высоте (.32 ≈ 16% высоты экрана)
    U.uStr.value += ((moved ? 1 : .7) - U.uStr.value) * .025;
    if (t > nextTurn) {                                                // новая случайная ось — значит и новое направление вращения
      nextTurn = t + 2.5 + Math.random() * 3;
      axT.set(Math.random() - .5, Math.random() - .5, (Math.random() - .5) * .6).normalize();
    }
    ax.lerp(axT, .01).normalize();
    q.premultiply(dq.setFromAxisAngle(ax, dt * (.6 + pow * .9))).normalize();   // поворот копится — смена оси без рывков
    U.uRot.value.setFromMatrix4(m4.makeRotationFromQuaternion(q));                          // при движении крутится быстрее
    U.tFlow.value = flow.texture;
    U.uGlitch.value = 0;
    return pow;
  }
  return { scene, camera, resize, update };
}
