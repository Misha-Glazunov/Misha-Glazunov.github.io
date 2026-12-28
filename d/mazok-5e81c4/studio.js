// Сцены после выставки: ящик с картинами, «Слой за слоем» и переход-мазок. Модели: tools/studio.py (Blender).
import * as THREE from './js/three.module.min.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const col = c => new THREE.Color(c), SKY = col('#c3c8c6');

export function makeStudio({ renderer, env, works, tex, U, HEAD, weave, paintN }) {
  const N = works.length, bg = col('#fff'), k = .0345;
  const stage = opacity => { const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .7; s.background = bg;
    const l = new THREE.DirectionalLight('#fff4e6', 2.4); l.castShadow = true; l.shadow.mapSize.setScalar(1024); l.shadow.radius = 6; l.shadow.bias = -.0008; l.shadow.normalBias = .03; const c = l.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.far = 40; l.position.set(-6, 11, 9); s.add(l, l.target);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity })); f.receiveShadow = true; s.add(f); return { s, l, f }; };
  const R = stage(.3), rack = new THREE.Group(); R.f.rotation.x = -Math.PI / 2; R.s.add(rack); R.l.target.position.y = 2;
  const L = stage(.22), pile = new THREE.Group(); L.f.position.z = -4.2; L.s.add(pile); L.l.position.set(-7, 8, 11);
  const canv = [], lay = [];
  function build(glb, geo, mats, relTex) {
    const o = {}; glb.scene.traverse(m => m.isMesh && (o[m.name] = m));
    const wood = tex('layers/wood.webp', true, true); wood.wrapT = THREE.RepeatWrapping;
    o.crate.material = new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 1.5, roughness: .75, color: '#86695a' }); o.crate.castShadow = o.crate.receiveShadow = true; rack.add(o.crate);
    works.forEach((w, i) => { const m = new THREE.Mesh(geo, mats[i]); m.scale.set(w.w * k, w.h * k, .13); m.castShadow = m.receiveShadow = true; m.userData.i = i; m.position.z = lerp(1.25, -1.25, i / (N - 1)); m.position.x = [-.1, .22, .05, -.35, 0, .3, -.12][i % 7]; m.rotation.z = [.012, -.016, .006, .02, -.004, -.018, .01][i % 7]; rack.add(m); canv.push(m); });
    const S = 3.5, add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; m.scale.setScalar(S); m.renderOrder = lay.length; pile.add(m); lay.push(m); }, std = p => new THREE.MeshStandardMaterial({ roughness: .9, ...p });
    const pl = new THREE.PlaneGeometry(1, 1), slab = new THREE.BoxGeometry(1, 1, .006), w2 = weave.clone(); w2.repeat.set(7, 7); w2.needsUpdate = true;
    o.frame.material = std({ map: wood, bumpMap: wood, bumpScale: 1, roughness: .7 }); add(o.frame);
    add(new THREE.Mesh(slab, std({ color: '#ffe0a6', bumpMap: w2, bumpScale: 5, map: w2 })));
    add(new THREE.Mesh(slab, std({ color: '#fbf8f0', normalMap: paintN, normalScale: new THREE.Vector2(.25, .25), roughness: .7 })));
    add(new THREE.Mesh(pl, std({ map: tex('layers/sketch.webp', true), transparent: true, side: THREE.DoubleSide, depthWrite: false })), false);
    add(new THREE.Mesh(pl, std({ map: tex('layers/under.webp', true), transparent: true, side: THREE.DoubleSide, depthWrite: false })), false);
    o.relief.material = new THREE.MeshPhysicalMaterial({ map: relTex, roughness: .42, clearcoat: .5, clearcoatRoughness: .25, side: THREE.DoubleSide }); add(o.relief);
    add(new THREE.Mesh(slab, new THREE.MeshPhysicalMaterial({ color: '#fff3d0', transparent: true, opacity: .3, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.4, depthWrite: false })), false);
  }
  // переход: щетина через весь экран и сама кисть
  const ov = new THREE.Scene(), oc = new THREE.PerspectiveCamera(38, 1, .1, 200); oc.position.z = 10; ov.environment = env; ov.environmentIntensity = .8;
  const ol = new THREE.DirectionalLight('#fff4e6', 2.2); ol.position.set(-4, 8, 9); ov.add(ol);
  const uW = { value: 0 };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...U, uW, uN: { value: paintN } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vQ; varying float vS; varying float vV; void main(){ vQ=uv; vS=0.; vV=0.; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: HEAD + `varying vec2 vQ; uniform float uW; uniform sampler2D uN;
void main(){ float x=vQ.x, v=.04+vQ.y*.92+.03*sin(x*3.6+.8); vec3 m=texture2D(uMask,vec2(x*.16+.1,v)).rgb; float a=uW*2.;
  if(x>a*1.35-.1-m.b*.22 || x<(a-1.)*1.42-.24+m.b*.22) discard;
  vec3 n=texture2D(uN,vec2(x*.45,v)).rgb*2.-1.; vec3 c=paintAt(uHair,m); float d=.8+.55*n.y; float sp=pow(max(0.,n.y*.75+.42+.12*sin(x*5.)),7.);
  gl_FragColor=vec4(c*d+sp*.35,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` })); quad.frustumCulled = false; quad.renderOrder = -1; ov.add(quad);
  const mX = new THREE.Vector3(0, 1, 0), mY = new THREE.Vector3(.985, 0, .17), mZ = new THREE.Vector3().crossVectors(mX, mY), mM = new THREE.Matrix4();
  function wipe(t, brush, home, asp) {
    uW.value = t; oc.aspect = asp; oc.updateProjectionMatrix(); const W = 6.886 * asp; ov.add(brush);
    brush.quaternion.setFromRotationMatrix(mM.makeBasis(mX, mY, mZ)); brush.scale.setScalar(3.25); brush.position.set((t * 2 * 1.35 - .34) * W - W / 2, Math.sin(t * 9) * .12, -2.2);
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(ov, oc); renderer.autoClear = true; brush.scale.setScalar(1); home.add(brush);
  }
  const lookAt = new THREE.Vector3(), par = new THREE.Vector2(), walls = works.map(w => col(w.wall));
  return { R: R.s, L: L.s, ov, canv, build, wipe,
    rack(f, enter, over, cam, portrait, ms, dt) {
      const i = Math.floor(f), t = f - i; bg.copy(walls[i]).lerp(walls[Math.min(N - 1, i + 1)], ss(.3, .7, t));
      canv.forEach((m, j) => { const u = ss(0, 1, 1 - Math.min(1, Math.abs(f - j))) * enter, h = m.userData.hov = lerp(m.userData.hov ?? 0, over === j && u < .1 ? 1 : 0, 1 - Math.exp(-dt * 9));
        m.position.y = m.scale.y / 2 + .12 + u * 2.25 + h * .4; m.rotation.x = -.05 * (1 - u); m.rotation.y = u * (.1 + ms.x * .16); });
      par.lerp(ms, 1 - Math.exp(-dt * 4)); rack.rotation.y = -.34 + par.x * .1 + (1 - enter) * .7 + f * .035;
      if (portrait) { cam.position.set(0, 5.2, 15.4); lookAt.set(0, 1.25, 0); } else { cam.position.set(-2.7, 5 - par.y * .5, 12.6); lookAt.set(-2.7, 2.75, 0); }
      cam.lookAt(lookAt); return R.s;
    },
    // u: 0…7 — сколько слоёв легло, z: 0…1 — сборка в готовую картину
    layers(u, z, cam, portrait, ms, dt) {
      bg.copy(SKY); par.lerp(ms, 1 - Math.exp(-dt * 4)); const gap = lerp(.6, .035, z); L.f.position.z = lerp(-4.2, -.9, z);
      lay.forEach((m, j) => { const a = clamp(u - j), e = 1 - Math.pow(1 - a, 3); m.visible = a > 0; m.position.set((1 - e) * 3.4, (1 - e) * 1.1, (j - 3) * gap + (1 - e) * 4.5); m.rotation.set((1 - e) * .5, (1 - e) * -.9, (1 - e) * .12); });
      pile.rotation.set(lerp(.2, 0, z) - par.y * .08, lerp(-.72, 0, z) + par.x * .14, 0);
      const mid = ((Math.max(1, u) - 1) / 2 - 3) * gap; pile.position.x = -Math.sin(pile.rotation.y) * mid * .85;      // стопка остаётся по центру, сколько бы слоёв ни легло
      const x = portrait ? 0 : -1.95, y = portrait ? -1.7 : 0; cam.position.set(x, y, portrait ? 13.2 : 9.7); cam.lookAt(lookAt.set(x, y, 0)); return L.s;
    } };
}
