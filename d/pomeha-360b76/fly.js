import * as THREE from 'three';
import { loadTex, depthMesh } from './depth.js';

/* ============ блок 3: полёт — влетаем в фото цеха по его глубине, на свету проваливаемся в шахту ============ */
export function createFly({ MOB }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10161c);
  const camera = new THREE.PerspectiveCamera(46, 1, .05, 400);
  const seg = MOB ? 220 : 360;
  const CZ = -46;                                  // где в мире стоит «камера» снимка шахты
  let F = null, C = null, aspect = 1, vh = 1;

  Promise.all([loadTex('src/factory.jpg'), loadTex('src/factory_d.png'), loadTex('src/canyon.jpg'), loadTex('src/canyon_d.png')]).then(([fm, fd, cm, cd]) => {
    F = depthMesh({ map: fm, dmap: fd, aspect: fm.image.width / fm.image.height, hfov: 78, near: 4, far: 140, seg, fog: 0x10161c, fogD: .004, scan: 0x6fe8ff });
    C = depthMesh({ dmin: .17, map: cm, dmap: cd, aspect: cm.image.width / cm.image.height, hfov: 96, near: 5, far: 90, seg, fog: 0xc3ced6, fogD: .0035, scan: 0xff2a2a });
    C.mesh.position.z = CZ;
    scene.add(F.mesh, C.mesh);
  });

  // пыль у камеры — продаёт объём, когда летим
  const ND = MOB ? 700 : 1600, dp = new Float32Array(ND * 3);
  for (let i = 0; i < ND; i++) dp.set([(Math.random() - .5) * 14, (Math.random() - .5) * 8, -Math.random() * 30], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const DU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uScale: { value: 1 }, uCol: { value: new THREE.Color(0xbfe6ff) } };
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: DU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`uniform float uTime, uScale; uniform vec3 uCam; varying float vA;
      void main(){
        vec3 p = position;
        p.z = uCam.z - mod(uCam.z - p.z, 30.);                                 // бесконечный коридор частиц вокруг камеры
        p.xy += uCam.xy + vec2(sin(uTime * .3 + p.z), cos(uTime * .25 + p.x)) * .15;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vA = smoothstep(30., 6., -mv.z) * smoothstep(.2, 1.5, -mv.z);
        gl_PointSize = .03 * uScale / -mv.z;
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uCol * vA * smoothstep(.5, 0., d) * .7, 1.); }`,
  }));
  dust.frustumCulled = false; scene.add(dust);

  const setScale = () => { DU.uScale.value = vh * Math.min(devicePixelRatio, 1.75) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); };
  function resize(w, h) { aspect = w / h; vh = h; camera.aspect = aspect; camera.updateProjectionMatrix(); setScale(); }

  const ss = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const HZ = new THREE.Color(0xdfe9ef);
  let prevP = 0;
  function update(t, p, mx, my) {
    const vel = Math.min(1, Math.abs(p - prevP) * 60); prevP = p;
    // фаза 1 — цех: летим по проходу; фаза 2 — шахта: падаем по оси с вращением
    const c = ss(.47, .53, p);
    const dm = c > .5 ? C : F;
    if (dm) {                                       // поле зрения не шире снимка — краёв не видно
      // в шахте камера вращается: весь повёрнутый экран (его диагональ) должен помещаться в снимок
      const tY = c > .5 ? Math.min(dm.tanY, dm.tanX) * .94 / Math.hypot(1, aspect) : Math.min(dm.tanY * .86, dm.tanX * .86 / aspect);
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tY));
      if (Math.abs(fov - camera.fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); setScale(); }
    }
    let alt;
    if (c < .5) {
      const k = ss(0, .5, p);
      camera.position.set(mx * .25 + Math.sin(t * .4) * .08, -.15 + my * .15 + Math.sin(t * .9) * .03, -k * 19);
      camera.rotation.set(my * .06 + Math.sin(t * .5) * .01, -mx * .08, Math.sin(t * .35) * .012 + mx * .02);
      alt = 3;
    } else {
      const k = ss(.5, 1, p);
      camera.position.set(mx * .4, my * .3, CZ + 1 - k * 11);
      camera.rotation.set(my * .05, -mx * .06, k * Math.PI * 1.15 + t * .05);
      alt = -Math.round(k * 140);   // шкала для HUD, не для сцены
    }
    const haze1 = ss(.36, .5, p), haze2 = 1 - ss(.5, .64, p);
    if (F) {
      F.mesh.visible = p < .52; C.mesh.visible = p > .48;
      F.U.uHaze.value = haze1; C.U.uHaze.value = haze2;
      for (const d of [F, C]) { d.U.uTime.value = t; d.U.uGlitch.value = Math.min(1, vel * 1.4); }
      // волна лидара бежит вперёд от камеры
      F.U.uScanZ.value = -camera.position.z + 4 + ((t * 16) % 90);
      C.U.uScanZ.value = (CZ - camera.position.z) + 6 + ((t * 14) % 60); C.U.uScanW.value = 2;
    }
    scene.background.set(c < .5 ? 0x10161c : 0xc3ced6).lerp(HZ, c < .5 ? haze1 : haze2);
    DU.uTime.value = t; DU.uCam.value.copy(camera.position);
    DU.uCol.value.set(c < .5 ? 0xbfe6ff : 0x3a4048);
    return { c, alt };
  }
  return { scene, camera, resize, update };
}
