// ===== 3D renderer (Three.js) =====
const R3D = (() => {
  const T = window.THREE;
  let ok = !!T;
  try { const c = document.createElement('canvas'); ok = ok && !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { ok = false; }
  if (!ok) return { ok: false };
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;
  const PI = Math.PI;
  const IN = 0.0254;

  // ---------- helpers ----------
  const LOWGFX = localStorage.getItem('mmaGfx') === 'lo', USEHK = localStorage.getItem('mmaHK') !== '0';
  function mkRenderer(canvas, o = {}) {
    const r = new T.WebGLRenderer({ canvas, antialias: o.aa !== false, alpha: !!o.alpha, preserveDrawingBuffer: !!o.keep, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = o.exp || 1.1;
    if (o.shadow) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
    if (o.alpha) r.setClearColor(0x000000, 0);
    return r;
  }
  // ---------- post: HDR bloom + film grain (falls back to a plain render) ----------
  const POST = (() => {
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(); qs.add(quad); quad.frustumCulled = false;
    const vs = 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
    const sm = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false });
    const bright = sm({ t: { value: null }, th: { value: 1.25 } }, 'uniform sampler2D t; uniform float th; varying vec2 vUv;\nvoid main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(c * smoothstep(th, th * 2.2, l), 1.); }');
    bright.toneMapped = false;
    const blur = sm({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv;\nvoid main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }');
    blur.toneMapped = false;
    const comp = sm({ t: { value: null }, b: { value: null }, s: { value: .7 }, g: { value: 0 } }, 'uniform sampler2D t; uniform sampler2D b; uniform float s; uniform float g; varying vec2 vUv;\nfloat h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nvoid main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * s; vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55; c *= 1. + (h(vUv * 917. + g) - .5) * .05; gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}');
    const sz = new T.Vector2();
    const ok = r => !LOWGFX && r.capabilities.isWebGL2 && !r._noPost && !!r.extensions.get('EXT_color_buffer_float');
    function pass(r, m, tgt) { quad.material = m; r.setRenderTarget(tgt); r.render(qs, cam); }
    return function draw(r, scene, camera, str = .7) {
      if (!ok(r)) { r.render(scene, camera); return; }
      try {
        r.getDrawingBufferSize(sz);
        let B = r._bl;
        if (!B || B.w !== sz.x || B.h !== sz.y) {
          if (B) [B.m, B.a, B.b].forEach(x => x.dispose());
          const o = { type: T.HalfFloatType }, qw = Math.max(1, sz.x >> 2), qh = Math.max(1, sz.y >> 2);
          B = r._bl = { w: sz.x, h: sz.y, m: new T.WebGLRenderTarget(sz.x, sz.y, { ...o, samples: 4 }), a: new T.WebGLRenderTarget(qw, qh, o), b: new T.WebGLRenderTarget(qw, qh, o) };
        }
        r.setRenderTarget(B.m); r.render(scene, camera);
        bright.uniforms.t.value = B.m.texture; pass(r, bright, B.a);
        for (let i = 1; i <= 2; i++) {
          blur.uniforms.t.value = B.a.texture; blur.uniforms.d.value.set(i / B.a.width, 0); pass(r, blur, B.b);
          blur.uniforms.t.value = B.b.texture; blur.uniforms.d.value.set(0, i / B.a.height); pass(r, blur, B.a);
        }
        comp.uniforms.t.value = B.m.texture; comp.uniforms.b.value = B.a.texture; comp.uniforms.s.value = str; comp.uniforms.g.value = performance.now() % 997;
        pass(r, comp, null);
      } catch (e) { r._noPost = true; r.setRenderTarget(null); r.render(scene, camera); }
    };
  })();
  // volumetric light shafts: additive cones from a lamp down to the canvas
  const BEAMG = new T.CylinderGeometry(.12, 1, 1, 28, 1, true); BEAMG.translate(0, -.5, 0);
  function beam(scene, from, to, color, rad, k = 1) {
    const m = new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(color) }, k: { value: k } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV;\nvoid main(){ vY = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying float vY; varying vec3 vN; varying vec3 vV;\nvoid main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = (1. + vY) * .85 + .15; a *= smoothstep(-1., -.75, vY); gl_FragColor = vec4(c * e * e * a * .07 * k, 1.); }' });
    const d = new T.Vector3().subVectors(to, from), L = d.length(), mm = new T.Mesh(BEAMG, m);
    mm.position.copy(from); mm.scale.set(rad, L, rad); mm.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize()); mm.renderOrder = 5;
    scene.add(mm); return mm;
  }
  function fit(r, cam, canvas, pr) {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    const p = LOWGFX ? 1 : Math.min(window.devicePixelRatio || 1, pr || 2);
    if (r._w !== w || r._h !== h || r._p !== p) { r.setPixelRatio(p); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); r._w = w; r._h = h; r._p = p; }
    return true;
  }
  function ctex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const mat = (color, r = .65, x = {}) => new T.MeshStandardMaterial({ color, roughness: r, metalness: 0, ...x });
  const GEO = { sph: new T.SphereGeometry(1, 22, 16), box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 22), half: new T.SphereGeometry(1, 22, 12, 0, PI * 2, 0, PI / 2) };
  const capC = {};
  const cap = (r, l) => capC[r + '_' + l] || (capC[r + '_' + l] = new T.CapsuleGeometry(r, l, 6, 14));
  function mesh(g, m, pos, scl, parent, shadow = true) { const o = new T.Mesh(g, m); if (pos) o.position.set(pos[0], pos[1], pos[2]); if (scl) o.scale.set(scl[0], scl[1], scl[2]); o.castShadow = shadow; o.receiveShadow = shadow; parent.add(o); return o; }
  function grp(parent, pos) { const g = new T.Group(); if (pos) g.position.set(pos[0], pos[1], pos[2]); parent.add(g); return g; }
  function disposeObj(o) { o.traverse(m => { if (m.isMesh || m.isInstancedMesh) { if (m.geometry && !m.geometry._shared) m.geometry.dispose(); const ms = Array.isArray(m.material) ? m.material : [m.material]; ms.forEach(x => { if (x.map && !x.map._shared) x.map.dispose(); x.dispose(); }); } }); }
  for (const g of Object.values(GEO)) g._shared = true;
  const bulkOf = f => clamp((f.wt * 703 / (f.h * f.h)) / 25, .82, 1.38);

  // ---------- character ----------
  function makeChar(look, o = {}) {
    const s = (o.h || 1.8) / 1.8, b = (o.bulk || 1) * (1 + ((o.mus ?? .45) - .45) * .18), m = clamp(((o.mus ?? .45) - .2) / .6, 0, 1);
    const hsh = [...(look.skin + look.hair + look.shorts)].reduce((t, c) => t * 31 + c.charCodeAt(0) >>> 0, 7);
    const hs = look.hs ?? (look.bald ? 0 : hsh % 6); // 0 bald,1 buzz,2 crop,3 fade-top,4 mohawk,5 bun
    const skin = new T.MeshPhysicalMaterial({ color: look.skin, roughness: .52, clearcoat: .08, clearcoatRoughness: .6 });
    const skinD = new T.MeshStandardMaterial({ color: new T.Color(look.skin).multiplyScalar(.82), roughness: .6 });
    const shorts = mat(look.shorts, .75), trim = mat(new T.Color(look.shorts).getHSL({}).l > .5 ? '#111' : '#f2f2f2', .6);
    const hair = mat(look.hair || '#222', .9), glove = mat(o.gloves || '#b3261e', .45), white = mat('#f4f4f4', .7), eye = mat('#1a1410', .2), eyeW = mat('#f3efe8', .3), lip = mat(new T.Color(look.skin).lerp(new T.Color('#a0524a'), .35), .5);
    const shirt = o.shirt ? mat(o.shirt, .9) : null, torso = shirt || skin;
    const root = new T.Group(); root.scale.setScalar(s);
    const body = grp(root, [0, .95, 0]);
    // pelvis + shorts
    mesh(GEO.sph, shorts, [0, .02, 0], [.178 * b, .135, .14 * b], body);
    mesh(GEO.cyl, trim, [0, .1, 0], [.162 * b, .03, .126 * b], body);
    for (const k of [-1, 1]) mesh(GEO.sph, shorts, [k * .07 * b, -.02, -.07 * b], [.085 * b, .1, .08 * b], body); // glutes
    const spine = grp(body, [0, .06, 0]);
    mesh(cap(.12, .14), torso, [0, .13, 0], [1.1 * b, 1, .8 * b], spine);
    if ((o.fat || 0) > .28) { const fz = (o.fat - .28) * 1.4; mesh(GEO.sph, torso, [0, .07, .05 + fz * .05], [.115 * b * (1 + fz * .5), .1 + fz * .03, .07 + fz * .07], spine); }
    const chest = grp(spine, [0, .24, 0]);
    mesh(cap(.15, .12), torso, [0, .12, 0], [1.34 * b, 1, .8 * b], chest);
    mesh(GEO.sph, torso, [0, .1, -.06], [.2 * b * (1 + m * .12), .17, .1], chest); // lats/back
    mesh(GEO.sph, torso, [0, .27, -.015], [.15 * b, .065, .085], chest);
    for (const k of [-1, 1]) mesh(GEO.sph, torso, [k * .085 * b, .3, -.02], [.09 * b, .05 + m * .02, .07], chest); // traps
    if (!shirt) {
      for (const k of [-1, 1]) mesh(GEO.sph, skin, [k * .078 * b, .15, .08 * b], [.088 * b, .06 + m * .008, .045 + m * .015], chest); // pecs
      const ab = .016 + m * .006 - Math.max(0, (o.fat || 0) - .2) * .04;
      if (ab > .008) for (const y of [.045, .11, .175]) for (const k of [-1, 1]) mesh(GEO.sph, skin, [k * .032, y, .086 * b], [.03, .03, ab], spine);
      for (const k of [-1, 1]) mesh(GEO.sph, skinD, [k * .1 * b, .08, .04 * b], [.03, .09, .04], spine); // obliques
    }
    const neck = grp(chest, [0, .3, 0]); mesh(GEO.cyl, skin, [0, .04, 0], [.058 * b * (1 + m * .15), .11, .06 * b], neck);
    const head = grp(neck, [0, .09, 0]);
    const hd = mesh(GEO.sph, skin, [0, .115, -.005], [.098, .12, .108], head); // cranium
    mesh(GEO.sph, skin, [0, .045, .03], [.075, .06, .08], head); // jaw
    mesh(GEO.sph, skin, [0, .02, .075], [.034, .03, .03], head); // chin
    for (const k of [-1, 1]) {
      mesh(GEO.sph, skin, [k * .05, .09, .07], [.024, .018, .022], head); // cheekbones
      mesh(GEO.sph, skin, [k * .099, .11, -.01], [.016, .03, .024], head); // ears
      mesh(GEO.sph, eyeW, [k * .034, .125, .092], [.013, .008, .006], head);
      mesh(GEO.sph, eye, [k * .034, .125, .097], [.006, .006, .003], head);
      mesh(GEO.box, hair, [k * .036, .142, .098], [.03, .006, .008], head).rotation.z = k * -.1; // brows
    }
    mesh(GEO.sph, skin, [0, .145, .08], [.064, .016, .024], head); // brow ridge
    mesh(GEO.box, skin, [0, .108, .1], [.013, .04, .016], head).rotation.x = -.25; // nose bridge
    mesh(GEO.sph, skin, [0, .088, .108], [.016, .013, .013], head); // nose tip
    mesh(GEO.sph, lip, [0, .06, .096], [.019, .005, .007], head);
    if (hs === 1) mesh(GEO.half, hair, [0, .125, -.008], [.101, .1, .112], head);
    if (hs === 2) mesh(GEO.half, hair, [0, .13, -.006], [.106, .095, .117], head);
    if (hs === 3) { mesh(GEO.half, hair, [0, .17, 0], [.096, .07, .1], head); mesh(GEO.half, hair, [0, .12, -.01], [.1, .07, .11], head); }
    if (hs === 4) { mesh(GEO.half, hair, [0, .125, -.008], [.1, .085, .11], head); mesh(GEO.box, hair, [0, .22, -.01], [.025, .04, .2], head); }
    if (hs === 5) { mesh(GEO.half, hair, [0, .13, -.006], [.106, .095, .117], head); mesh(GEO.sph, hair, [0, .2, -.09], [.04, .035, .04], head); }
    if (look.beard) { mesh(GEO.sph, hair, [0, .038, .035], [.08, .055, .085], head); mesh(GEO.sph, hair, [0, .066, .1], [.03, .01, .012], head); }
    const J = { body, spine, chest, head };
    for (const [k, n] of [[1, 'l'], [-1, 'r']]) {
      const sh = grp(chest, [k * .2 * b, .2, 0]);
      mesh(GEO.sph, torso === shirt ? shirt : skin, [k * .008, -.01, 0], [.07 * b * (1 + m * .12), .08, .07 * b], sh); // deltoid
      mesh(cap(.05 * b, .2), skin, [0, -.16, 0], null, sh);
      mesh(GEO.sph, skin, [0, -.14, .018], [.042 * b * (1 + m * .2), .09, .04 * b * (1 + m * .25)], sh); // bicep
      mesh(GEO.sph, skin, [0, -.12, -.018], [.042 * b, .09, .036 * b * (1 + m * .15)], sh); // tricep
      const el = grp(sh, [0, -.28, 0]); mesh(GEO.sph, skin, [0, 0, 0], [.043 * b, .043 * b, .043 * b], el);
      mesh(cap(.044 * b, .17), skin, [0, -.13, 0], null, el);
      mesh(GEO.sph, skin, [0, -.07, .006], [.046 * b * (1 + m * .15), .09, .041 * b], el); // forearm
      const hand = grp(el, [0, -.27, 0]);
      if (!o.noGloves) { // 4oz MMA gloves
        mesh(GEO.sph, glove, [0, -.03, .012], [.05, .045, .045], hand); mesh(GEO.sph, glove, [0, -.035, .035], [.044, .036, .03], hand);
        mesh(GEO.cyl, glove, [0, .035, 0], [.044, .045, .044], hand); mesh(GEO.cyl, white, [0, .035, 0], [.046, .012, .046], hand);
        mesh(GEO.sph, skin, [0, -.04, -.03], [.038, .03, .02], hand);
      } else {
        mesh(GEO.box, skin, [0, -.025, .01], [.07, .07, .065], hand); mesh(GEO.cyl, white, [0, .02, 0], [.04, .04, .04], hand);
        mesh(GEO.box, white, [0, -.025, .045], [.072, .03, .012], hand);
      }
      const hp = grp(body, [k * .095 * b, -.03, 0]);
      mesh(cap(.075 * b, .27), skin, [0, -.22, 0], null, hp);
      mesh(GEO.sph, skin, [k * .01, -.19, .02], [.072 * b * (1 + m * .12), .16, .066 * b * (1 + m * .12)], hp); // quad
      mesh(cap(.094 * b, .08), shorts, [0, -.08, 0], null, hp);
      const kn = grp(hp, [0, -.43, 0]); mesh(GEO.sph, skin, [0, 0, 0], [.054 * b, .056 * b, .056 * b], kn); mesh(cap(.052 * b, .27), skin, [0, -.2, 0], null, kn);
      mesh(GEO.sph, skin, [0, -.12, -.02], [.056 * b * (1 + m * .12), .11, .056 * b * (1 + m * .12)], kn); // calf
      const ft = grp(kn, [0, -.43, 0]); mesh(GEO.sph, skin, [0, -.025, .05], [.045, .028, .115], ft); mesh(GEO.sph, skin, [0, -.02, -.015], [.035, .03, .04], ft);
      J[n + 'S'] = sh; J[n + 'E'] = el; J[n + 'H'] = hp; J[n + 'K'] = kn;
    }
    // barbell (shown when lifting)
    const bar = grp(chest, [0, .33, -.07]); bar.visible = false;
    mesh(GEO.cyl, mat('#777', .3, { metalness: .8 }), [0, 0, 0], [.015, 1.5, .015], bar).rotation.z = PI / 2;
    for (const k of [-1, 1]) mesh(GEO.cyl, mat('#1a1a1a', .5), [k * .62, 0, 0], [.2, .05, .2], bar).rotation.z = PI / 2;
    const c = { root, J, hd, bar, cur: null, s };
    if (HK.ready && USEHK && (!o.shirt || o.outfit)) { try { HK.attach(c, look, o); root.userData.hmc = c; } catch (e) { console.error(e); } }
    return c;
  }

  // ---------- poses ----------
  const P = (base, o) => { const r = JSON.parse(JSON.stringify(base)); for (const k in o) r[k] = o[k]; return r; };
  const Z = { h: 1, rx: 0, ry: 0, sp: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], lS: [0, 0, .12], lE: [-.2, 0, 0], rS: [0, 0, .12], rE: [-.2, 0, 0], lH: [0, 0, .06], lK: [.05, 0, 0], rH: [0, 0, .06], rK: [.05, 0, 0] };
  const GD = P(Z, { h: .93, ry: -.45, sp: [.12, 0, 0], ch: [0, .3, 0], hd: [-.12, .15, 0], lS: [-.6, 0, .3], lE: [-2.0, 0, 0], rS: [-.4, 0, .35], rE: [-2.25, 0, 0], lH: [-.32, 0, .06], lK: [.35, 0, 0], rH: [.3, 0, .06], rK: [.4, 0, 0] });
  const top = P(Z, { h: .52, sp: [.4, 0, 0], hd: [-.3, 0, 0], lS: [-1.15, 0, .35], lE: [-.7, 0, 0], rS: [-1.15, 0, .35], rE: [-.7, 0, 0], lH: [-.25, 0, .55], lK: [1.6, 0, 0], rH: [-.25, 0, .55], rK: [1.6, 0, 0] });
  const stand = P(Z, { sp: [.02, 0, 0], lS: [.05, 0, .15], lE: [-.25, 0, 0], rS: [.05, 0, .15], rE: [-.25, 0, 0] });
  const run1 = P(Z, { h: .97, sp: [.2, 0, 0], lS: [.7, 0, .15], lE: [-1.5, 0, 0], rS: [-.7, 0, .15], rE: [-1.5, 0, 0], lH: [-.8, 0, .05], lK: [.5, 0, 0], rH: [.45, 0, .05], rK: [1.4, 0, 0] });
  const squatU = P(stand, { lS: [-2.5, 0, 1.2], lE: [-2.4, 0, 0], rS: [-2.5, 0, 1.2], rE: [-2.4, 0, 0] });
  const POSE3 = {
    guard: GD,
    jab: P(GD, { lS: [-1.55, 0, .08], lE: [-.08, 0, 0], sp: [.2, 0, 0], ch: [0, .05, 0] }),
    cross: P(GD, { rS: [-1.55, 0, .08], rE: [-.08, 0, 0], sp: [.22, 0, 0], ch: [0, .85, 0], rK: [.15, 0, 0] }),
    hook: P(GD, { lS: [-1.25, 0, 1.15], lE: [-1.5, 0, 0], ch: [0, -.25, 0], sp: [.15, 0, 0] }),
    upper: P(GD, { rS: [-.85, 0, .25], rE: [-2.5, 0, 0], ch: [0, .75, 0], sp: [.05, 0, 0], h: .9 }),
    head: P(GD, { rH: [-1.9, 0, .7], rK: [.15, 0, 0], lH: [.05, 0, .05], lK: [.1, 0, 0], sp: [-.35, 0, 0], ry: -.9, h: .95 }),
    leg: P(GD, { rH: [-.9, 0, .55], rK: [.25, 0, 0], lK: [.15, 0, 0], sp: [-.12, 0, 0], ry: -.8 }),
    body: P(GD, { rH: [-1.45, 0, .65], rK: [.2, 0, 0], lK: [.12, 0, 0], sp: [-.25, 0, 0], ry: -.85 }),
    sbk: P(GD, { rH: [1.25, 0, .05], rK: [.1, 0, 0], lK: [.2, 0, 0], lH: [-.15, 0, 0], sp: [.5, 0, 0], ch: [.1, 0, 0], hd: [-.5, 0, 0], ry: 3.0, h: .96 }),
    shk: P(GD, { rH: [-1.75, 0, 1.15], rK: [.05, 0, 0], lK: [.15, 0, 0], sp: [-.4, 0, 0], ry: 2.5, h: .95 }),
    sbf: P(GD, { rS: [-.25, 0, 1.55], rE: [-.08, 0, 0], lS: [-1.1, 0, .3], lE: [-1.6, 0, 0], sp: [.12, 0, 0], ry: 2.7 }),
    knee: P(GD, { rH: [-1.7, 0, .1], rK: [2.2, 0, 0], lS: [-1.5, 0, .1], lE: [-.7, 0, 0], rS: [-1.5, 0, .1], rE: [-.7, 0, 0], sp: [.3, 0, 0], ry: -.2 }),
    hit: P(GD, { sp: [-.35, 0, .1], hd: [-.45, .3, .15], lS: [-.35, 0, .35], lE: [-1.6, 0, 0], rS: [-.25, 0, .4], rE: [-1.5, 0, 0] }),
    slip: P(GD, { sp: [.15, 0, .3], hd: [0, 0, .25], h: .88 }),
    shoot: P(GD, { h: .5, sp: [1.05, 0, 0], ch: [0, 0, 0], ry: -.2, lH: [-1.7, 0, .1], lK: [1.6, 0, 0], rH: [.7, 0, .1], rK: [.5, 0, 0], lS: [-1.5, 0, .25], lE: [-.3, 0, 0], rS: [-1.5, 0, .25], rE: [-.3, 0, 0], hd: [-.6, 0, 0] }),
    sprawl: P(GD, { h: .42, sp: [1.35, 0, 0], ry: 0, ch: [0, 0, 0], lH: [.95, 0, .25], lK: [.1, 0, 0], rH: [1.05, 0, .25], rK: [.1, 0, 0], lS: [-1.7, 0, .3], lE: [-.5, 0, 0], rS: [-1.7, 0, .3], rE: [-.5, 0, 0], hd: [-.8, 0, 0] }),
    top,
    gnpUp: P(top, { sp: [.1, 0, 0], rS: [-2.7, 0, .3], rE: [-1.3, 0, 0] }),
    gnpDn: P(top, { sp: [.75, 0, 0], rS: [-1.1, 0, .2], rE: [-.15, 0, 0] }),
    subTop: P(top, { sp: [1.0, 0, 0], lS: [-1.6, 0, .1], lE: [-1.7, 0, 0], rS: [-1.6, 0, .1], rE: [-1.7, 0, 0], hd: [-.6, 0, 0] }),
    bottom: P(Z, { h: .17, rx: -1.42, sp: [.25, 0, 0], hd: [.35, 0, 0], lS: [-1.5, 0, .35], lE: [-1.1, 0, 0], rS: [-1.5, 0, .35], rE: [-1.1, 0, 0], lH: [-1.3, 0, .55], lK: [1.4, 0, 0], rH: [-1.4, 0, .55], rK: [1.4, 0, 0] }),
    ko: P(Z, { h: .12, rx: -1.55, ch: [0, .2, 0], hd: [.2, .6, 0], lS: [-2.9, 0, .7], lE: [-.3, 0, 0], rS: [-.2, 0, 1.0], rE: [-.4, 0, 0], lH: [-.05, 0, .25], lK: [.25, 0, 0], rH: [.05, 0, .15], rK: [.1, 0, 0] }),
    win: P(Z, { sp: [-.15, 0, 0], hd: [-.25, 0, 0], lS: [-2.9, 0, .35], lE: [-.2, 0, 0], rS: [-2.9, 0, .35], rE: [-.2, 0, 0], lH: [0, 0, .12], rH: [0, 0, .12] }),
    sad: P(stand, { sp: [.35, 0, 0], hd: [.5, 0, 0] }),
    stand, run1,
    run2: P(run1, { lS: run1.rS, lE: run1.rE, rS: run1.lS, rE: run1.lE, lH: run1.rH, lK: run1.rK, rH: run1.lH, rK: run1.lK }),
    squatU,
    squatD: P(squatU, { h: .6, sp: [.5, 0, 0], lH: [-1.5, 0, .35], lK: [1.9, 0, 0], rH: [-1.5, 0, .35], rK: [1.9, 0, 0] }),
    crutch: P(stand, { rK: [1.3, 0, 0], rH: [-.2, 0, .06] }),
    refStop: P(stand, { lS: [-1.5, 0, .3], lE: [-.2, 0, 0], rS: [-1.2, 0, .3], rE: [-.3, 0, 0], sp: [.35, 0, 0], h: .92 }),
    walkA: P(stand, { lH: [-.38, 0, .04], rH: [.3, 0, .04], lK: [.12, 0, 0], rK: [.5, 0, 0], lS: [.28, 0, .14], rS: [-.32, 0, .14], lE: [-.45, 0, 0], rE: [-.55, 0, 0], sp: [.06, 0, 0], hd: [-.05, 0, 0] }),
    walkB: P(stand, { lH: [.3, 0, .04], rH: [-.38, 0, .04], lK: [.5, 0, 0], rK: [.12, 0, 0], lS: [-.32, 0, .14], rS: [.28, 0, .14], lE: [-.55, 0, 0], rE: [-.45, 0, 0], sp: [.06, 0, 0], hd: [-.05, 0, 0] }),
    heroG: P(GD, { ry: 0, ch: [0, 0, 0], hd: [-.1, 0, 0], lH: [-.08, 0, .2], rH: [.08, 0, .2], lK: [.2, 0, 0], rK: [.25, 0, 0], lS: [-.5, 0, .38], rS: [-.5, 0, .38], lE: [-2.2, 0, 0], rE: [-2.2, 0, 0] }),
  };
  const JN = ['sp', 'ch', 'hd', 'lS', 'lE', 'rS', 'rE', 'lH', 'lK', 'rH', 'rK'];
  const JMAP = { sp: 'spine', ch: 'chest', hd: 'head', lS: 'lS', lE: 'lE', rS: 'rS', rE: 'rE', lH: 'lH', lK: 'lK', rH: 'rH', rK: 'rK' };
  function applyPose(c, p, k) {
    if (!c.cur) c.cur = JSON.parse(JSON.stringify(p));
    const C = c.cur;
    C.h += (p.h - C.h) * k; C.rx += (p.rx - C.rx) * k; C.ry += (p.ry - C.ry) * k;
    for (const j of JN) for (let i = 0; i < 3; i++) C[j][i] += (p[j][i] - C[j][i]) * k;
    c.J.body.position.y = .95 * C.h; c.J.body.rotation.set(C.rx, C.ry, 0);
    for (const j of JN) { const g = c.J[JMAP[j]]; const v = C[j]; const side = j[0] === 'r' && (j[1] === 'S' || j[1] === 'H') ? -1 : 1; g.rotation.set(v[0], v[1], v[2] * side); }
  }
  const PNAME = new Map(Object.entries(POSES).map(([k, v]) => [v, k]));

  // ---------- sound (synthesised, no assets) ----------
  const sfx = (() => {
    let ac = null, crowdG = null, crowdSrc = null, base = .05;
    const on = () => localStorage.getItem('mmaSfx') !== '0';
    function ctx() { if (!on()) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; }
    function noise(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
    return {
      start(kind, tier) {
        if (!ctx()) return; this.stop();
        base = kind === 'arena' ? .05 + tier * .012 : kind === 'club' ? .045 : kind === 'bk' ? .04 : .025;
        crowdSrc = ac.createBufferSource(); crowdSrc.buffer = noise(2); crowdSrc.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6;
        crowdG = ac.createGain(); crowdG.gain.value = base; crowdSrc.connect(f).connect(crowdG).connect(ac.destination); crowdSrc.start();
      },
      stop() { try { crowdSrc && crowdSrc.stop(); } catch (e) { } crowdSrc = null; },
      crowd(x) { if (!ac || !crowdG) return; const g = crowdG.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(base * (1 + x * 3), t + .15); g.linearRampToValueAtTime(base, t + 2.2); },
      bell(n = 1) { if (!ctx()) return; for (let k = 0; k < n; k++) { const t = ac.currentTime + k * .35; for (const fq of [880, 1320, 2093]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = fq; g.gain.setValueAtTime(.18 / (fq / 880), t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.7); } } },
      roar() { this.crowd(3.5); },
      cash() { if (!ctx()) return; const t = ac.currentTime; [1568, 2093].forEach((fq, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = fq; g.gain.setValueAtTime(.12, t + k * .09); g.gain.exponentialRampToValueAtTime(.001, t + k * .09 + .4); o.connect(g).connect(ac.destination); o.start(t + k * .09); o.stop(t + k * .09 + .45); }); },
      hit(zone, pw) {
        if (!ctx()) return; const t = ac.currentTime;
        const n = ac.createBufferSource(); n.buffer = noise(.2); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = zone === 'body' ? 900 : zone === 'leg' ? 1400 : 2200;
        const g = ac.createGain(); g.gain.setValueAtTime(.55 * pw, t); g.gain.exponentialRampToValueAtTime(.001, t + .12 + pw * .05); n.connect(f).connect(g).connect(ac.destination); n.start(t);
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(zone === 'body' ? 95 : 140, t); o.frequency.exponentialRampToValueAtTime(45, t + .15);
        const g2 = ac.createGain(); g2.gain.setValueAtTime(.7 * pw, t); g2.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g2).connect(ac.destination); o.start(t); o.stop(t + .2);
      },
    };
  })();

  // ---------- textures ----------
  let TX = null;
  function textures() {
    if (TX) return TX;
    TX = {
      wood: ctex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(28,${35 + Math.random() * 10}%,${30 + Math.random() * 8}%)`; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, i * 64, w, 2); for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(Math.random() * w, i * 64 + Math.random() * 60, 40 + Math.random() * 120, 1); } c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(((i * 137) % 400) + 50, i * 64, 2, 64); } }, [5, 3]),
      brick: ctex(512, 256, (c, w, h) => { c.fillStyle = '#3a2420'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -64 + (y / 32 % 2) * 32; x < w; x += 64) { c.fillStyle = `hsl(10,${30 + Math.random() * 15}%,${22 + Math.random() * 8}%)`; c.fillRect(x + 2, y + 2, 60, 28); } }, [6, 2]),
      chain: ctex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#c9c9c9'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); }),
      mat: ctex(256, 256, (c, w, h) => { c.fillStyle = '#2d58a0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d3a70'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); }, [3, 3]),
    };
    for (const t of Object.values(TX)) t._shared = true;
    TX.chain.wrapS = TX.chain.wrapT = T.RepeatWrapping;
    return TX;
  }
  function canvasTop(text, sub) {
    return ctex(1024, 1024, (c, w, h) => {
      c.fillStyle = '#ebe6da'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(120,90,70,${Math.random() * .05})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 60, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(179,38,30,.85)'; c.beginPath(); c.arc(w / 2, h / 2, 150, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 54px Arial Narrow, sans-serif'; c.textAlign = 'center'; c.fillText((sub || 'MMA').toUpperCase(), w / 2, h / 2 + 18);
      c.fillStyle = 'rgba(20,20,20,.55)'; c.font = 'bold 64px Arial Narrow, sans-serif';
      c.fillText(text.toUpperCase(), w / 2, 260); c.save(); c.translate(w / 2, 790); c.rotate(PI); c.fillText(text.toUpperCase(), 0, 0); c.restore();
      c.fillStyle = 'rgba(30,60,140,.5)'; c.fillRect(140, 470, 120, 84); c.fillRect(764, 470, 120, 84);
    });
  }
  function octagon(parent, R, name, sub, o = {}) {
    const g = grp(parent);
    const topT = canvasTop(name, sub);
    const fl = new T.Mesh(new T.CylinderGeometry(R, R, .25, 8), [mat('#151515'), new T.MeshStandardMaterial({ map: topT, roughness: .85 }), mat('#111')]);
    fl.rotation.y = PI / 8; fl.position.y = -.125; fl.receiveShadow = true; g.add(fl);
    const ap = new T.Mesh(new T.CylinderGeometry(R + .9, R + 1.1, .2, 8), mat('#101010')); ap.rotation.y = PI / 8; ap.position.y = -.2; ap.receiveShadow = true; g.add(ap);
    const tx = textures(); const chain = new T.MeshStandardMaterial({ map: tx.chain, transparent: true, alphaTest: .25, side: T.DoubleSide, roughness: .4, metalness: .6, color: '#bbbbbb' });
    const pad = mat('#0d0d0d', .5), H = o.fh || 1.75;
    const vs = []; for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8 + PI / 8; vs.push([Math.cos(a) * R, Math.sin(a) * R]); }
    const len = Math.hypot(vs[1][0] - vs[0][0], vs[1][1] - vs[0][1]);
    tx.chain.repeat.set(len * 7, H * 7);
    for (let i = 0; i < 8; i++) {
      const [x1, z1] = vs[i], [x2, z2] = vs[(i + 1) % 8];
      mesh(GEO.cyl, pad, [x1, H / 2 + .05, z1], [.07, H + .1, .07], g);
      if (o.skip && o.skip.includes(i)) continue;
      const pl = new T.Mesh(new T.PlaneGeometry(len, H), chain); pl.position.set((x1 + x2) / 2, H / 2 + .05, (z1 + z2) / 2); pl.rotation.y = -Math.atan2(z2 - z1, x2 - x1); g.add(pl);
      const rail = mesh(GEO.box, pad, [(x1 + x2) / 2, H + .08, (z1 + z2) / 2], [len, .1, .1], g); rail.rotation.y = pl.rotation.y;
      const bot = mesh(GEO.box, pad, [(x1 + x2) / 2, .12, (z1 + z2) / 2], [len, .22, .06], g); bot.rotation.y = pl.rotation.y;
    }
    return g;
  }

  // ================= GYM =================
  const gym = { r: null, scene: null, cam: null, env: null, sig: '', chars: new Map(), mem: [], yaw: 0, dist: 19, pitch: .62, t: 0, onTap: null, labels: [] };
  function gymInit(canvas, onTap) {
    gym.r = mkRenderer(canvas, { shadow: true });
    gym.scene = new T.Scene(); gym.scene.background = new T.Color('#1b1513');
    gym.cam = new T.PerspectiveCamera(42, 1, .1, 100);
    gym.scene.add(new T.HemisphereLight(0xfff1e0, 0x3a2c25, .75));
    const d = new T.DirectionalLight(0xfff4e6, 1.15); d.position.set(5, 16, 9); d.castShadow = true;
    Object.assign(d.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 40 }); d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -.0005;
    gym.scene.add(d);
    gym.onTap = onTap;
    // input: drag to rotate, pinch/wheel to zoom, tap to pick
    let pts = new Map(), down = null, moved = 0, pinch = 0;
    canvas.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); down = [e.clientX, e.clientY]; moved = 0; canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !document.body.classList.contains('gymmode')) return;
      const p = pts.get(e.pointerId); const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { gym.yaw = clamp(gym.yaw - dx * .006, -1.1, 1.1); gym.pitch = clamp(gym.pitch + dy * .003, .3, 1.05); moved += Math.abs(dx) + Math.abs(dy); }
      else if (pts.size === 2) { const a = [...pts.values()]; const dd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) gym.dist = clamp(gym.dist * pinch / dd, 9, 26); pinch = dd; moved += 20; }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (moved < 10 && down && pts.size === 0) gymPick(e.clientX, e.clientY); down = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
    canvas.addEventListener('wheel', e => { gym.dist = clamp(gym.dist * (1 + Math.sign(e.deltaY) * .08), 9, 26); e.preventDefault(); }, { passive: false });
  }
  function gymPick(x, y) {
    if (!gym.onTap) return;
    const rc = gym.r.domElement.getBoundingClientRect();
    const v = new T.Vector2((x - rc.left) / rc.width * 2 - 1, -(y - rc.top) / rc.height * 2 + 1);
    const ray = new T.Raycaster(); ray.setFromCamera(v, gym.cam);
    const objs = [...gym.chars.values()].map(c => c.root);
    const hit = ray.intersectObjects(objs, true)[0];
    if (hit) { let o = hit.object; while (o && !o.userData.fid) o = o.parent; if (o) gym.onTap(o.userData.fid); }
  }
  function buildGym() {
    const L = facLvl; const tx = textures();
    if (gym.env) { gym.scene.remove(gym.env); disposeObj(gym.env); }
    const E = gym.env = new T.Group(); gym.scene.add(E);
    const W = 22, D = 14, szL = L('size') || 3, sx = [1, .58, .7, .82, .92, 1][szL], sz = [1, .66, .76, .86, .94, 1][szL];
    if (gym.sx !== sx) gym.dist = 19 * (.45 + .55 * sx);
    gym.sx = sx; gym.sz = sz;
    const floor = mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: tx.wood, roughness: .7 }), [0, 0, 0], null, E); floor.rotation.x = -PI / 2; floor.castShadow = false;
    const brick = new T.MeshStandardMaterial({ map: tx.brick, roughness: .9 });
    const wb = mesh(GEO.box, brick, [0, 3.5, -D / 2 - .1], [W, 7, .2], E);
    const wl = mesh(GEO.box, brick, [-W / 2 - .1, 3.5, 0], [.2, 7, D], E);
    const wr = mesh(GEO.box, brick, [W / 2 + .1, 3.5, 0], [.2, 7, D], E);
    const bb = mesh(GEO.box, mat('#111'), [0, .1, -D / 2 + .02], [W, .2, .05], E);
    // banner
    const ban = ctex(1024, 200, (c, w, h) => { c.fillStyle = '#b3261e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 110px Arial Narrow, sans-serif'; c.textAlign = 'center'; c.fillText(G_.gymName.toUpperCase(), w / 2, 140); });
    mesh(new T.PlaneGeometry(7, 1.37), new T.MeshStandardMaterial({ map: ban, roughness: .8 }), [0, 5, -D / 2 + .01], null, E, false);
    for (const x of [-7.5, 7.5]) { mesh(GEO.box, mat('#9fc6e8', .2, { emissive: '#4f7fa8', emissiveIntensity: .7 }), [x, 4.4, -D / 2 + .02], [3, 2, .05], E, false); mesh(GEO.box, mat('#111'), [x, 4.4, -D / 2 + .01], [3.2, 2.2, .03], E, false); }
    // ceiling lamps
    for (const x of [-6, 0, 6]) for (const z of [-3, 3]) mesh(GEO.box, mat('#fff', .5, { emissive: '#fff6dd', emissiveIntensity: 1.2 }), [x, 6.8, z], [2.2, .08, .4], E, false);
    // trophy shelf + belts
    mesh(GEO.box, mat('#5a3d2b'), [-4, 2.6, -D / 2 + .2], [2.6, .08, .35], E);
    const belts = G_.fighters.reduce((s, f) => s + f.belts.length, 0);
    for (let i = 0; i < Math.min(belts, 6); i++) { mesh(GEO.box, mat('#e8c547', .25, { metalness: .9 }), [-5 + i * .4, 2.85, -D / 2 + .25], [.3, .3, .05], E); }
    // TV
    mesh(GEO.box, mat('#111'), [4, 3, -D / 2 + .08], [2.2, 1.3, .1], E);
    gym.tv = mesh(GEO.box, mat('#224', .3, { emissive: '#3355aa', emissiveIntensity: .8 }), [4, 3, -D / 2 + .14], [2, 1.1, .02], E, false);
    // mats
    const ml = L('mats'), mw = 3.5 + ml * .7;
    const mt = new T.MeshStandardMaterial({ map: tx.mat, roughness: .9 });
    mesh(GEO.box, mt, [-10.8 + mw / 2 + .2, .06, 4.3], [mw, .12, 4.6], E);
    // youth area
    if (L('youth')) mesh(GEO.box, mat('#d96b2b', .9), [-8.4, .05, -4.2], [4, .1, 3], E);
    // cage / ring
    const cl = L('cage');
    gym.cageY = 0;
    if (cl >= 3) { const o = octagon(E, 3, G_.gymName, 'GYM', { fh: 1.5, skip: [1, 2] }); o.position.set(0, .25, -1); gym.cageY = .25; }
    else if (cl >= 1) {
      mesh(GEO.box, mat('#d8d2c4', .9), [0, .3, -1], [5, .6, 5], E); gym.cageY = .6;
      const rope = mat('#c0392b', .5);
      for (const [x, z] of [[-2.4, -3.4], [2.4, -3.4], [-2.4, 1.4], [2.4, 1.4]]) mesh(GEO.cyl, mat('#222'), [x, 1.2, z], [.07, 1.3, .07], E);
      for (const y of [1.0, 1.35, 1.7]) { mesh(GEO.box, rope, [0, y, -3.4], [4.8, .04, .04], E); mesh(GEO.box, rope, [-2.4, y, -1], [.04, .04, 4.8], E); mesh(GEO.box, rope, [2.4, y, -1], [.04, .04, 4.8], E); }
    } else mesh(GEO.box, mat('#3d3a36', .9), [0, .02, -1], [4.5, .04, 4.5], E);
    // heavy bags along the right wall
    gym.bags = [];
    const nb = Math.min(6, L('bags') + 1);
    const rail = mesh(GEO.box, mat('#222'), [9.6, 3.2, -1.2], [.2, .2, 10], E);
    for (let i = 0; i < nb; i++) {
      const z = -5.5 + i * 1.7; const bg = grp(E, [9.6, 3.2, z]);
      mesh(GEO.cyl, mat('#888', .3, { metalness: .8 }), [0, -.45, 0], [.015, .9, .015], bg);
      mesh(cap(.24, .8), mat('#7a1b16', .6), [0, -1.5, 0], null, bg);
      gym.bags.push(bg);
    }
    // strength
    for (let i = 0; i < Math.min(3, L('weights')); i++) {
      const x = 4 + i * 1.7, z = 4.4;
      for (const k of [-1, 1]) mesh(GEO.box, mat('#2b2b2b', .4, { metalness: .5 }), [x + k * .75, 1, z - .35], [.08, 2, .08], E);
      mesh(GEO.box, mat('#333'), [x, .05, z], [1.8, .1, 1.4], E);
    }
    // cardio
    for (let i = 0; i < Math.min(3, L('cardio')); i++) {
      const x = 9.3, z = 2.6 + i * 1.3;
      mesh(GEO.box, mat('#1e1e1e', .5), [x, .12, z], [1.9, .24, .8], E);
      mesh(GEO.box, mat('#333'), [x - .95, .75, z], [.08, 1.1, .7], E);
    }
    // recovery
    gym.tubs = [];
    for (let i = 0; i < L('ice'); i++) { const x = -1.6 + i * 1.6, z = 5.6; mesh(GEO.box, mat('#f2f2f2', .3), [x, .35, z], [1.3, .7, .9], E); mesh(GEO.box, mat('#8fd3f0', .1, { transparent: true, opacity: .85 }), [x, .71, z], [1.15, .02, .75], E, false); gym.tubs.push([x, z]); }
    if (L('sauna')) { mesh(GEO.box, mat('#a8743f', .8), [-9.6, 1.3, -5.6], [2.4, 2.6, 2.2], E); mesh(GEO.box, mat('#ffcf7a', .3, { emissive: '#ff9b3d', emissiveIntensity: .8 }), [-9.6, 1.5, -4.48], [.6, .9, .02], E, false); }
    if (L('medical')) { mesh(GEO.box, mat('#ececec'), [3.2, .4, 5.8], [1.9, .8, .7], E); mesh(GEO.box, mat('#c33', .5, { emissive: '#a00', emissiveIntensity: .3 }), [3.2, 2.4, D / 2 - .1], [.5, .14, .02], E); mesh(GEO.box, mat('#c33', .5, { emissive: '#a00', emissiveIntensity: .3 }), [3.2, 2.4, D / 2 - .1], [.14, .5, .02], E); }
    if (L('amen')) for (let i = 0; i < L('amen') + 1; i++) mesh(GEO.box, mat('#556', .6), [-10.7, .9, -2 + i * .6], [.4, 1.8, .5], E);
    for (const c of E.children) { c.position.x *= sx; c.position.z *= sz; }
    floor.scale.x *= sx; floor.scale.y *= sz; wb.scale.x *= sx; bb.scale.x *= sx; wl.scale.z *= sz; wr.scale.z *= sz; rail.scale.z *= sz;
    gym.tubs = (gym.tubs || []).map(([x, z]) => [x * sx, z * sz]);
  }
  let G_ = null;
  function gymStations() {
    const L = facLvl, cy = gym.cageY || 0;
    const bz = (gym.bags || []).map(b => [8.75 * gym.sx, 0, b.position.z, PI / 2]);
    const S = a => a.map(([x, y, z, r]) => [x * gym.sx, y, z * gym.sz, r]);
    const st = {
      mats: [[-9.4, .12, 3.6, PI / 2], [-8.55, .12, 3.6, -PI / 2], [-9.4, .12, 5.2, PI / 2], [-8.55, .12, 5.2, -PI / 2], [-7.2, .12, 4.4, 0]],
      bags: bz.length ? bz : [[8.75, 0, -5.5, PI / 2]],
      cage: [[-.75, cy, -1, PI / 2], [.75, cy, -1, -PI / 2], [-.75, cy, .2, PI / 2], [.75, cy, .2, -PI / 2]],
      weights: [[4, .1, 4.4, 0], [5.7, .1, 4.4, 0], [7.4, .1, 4.4, 0]],
      cardio: [[9.3, .24, 2.6, -PI / 2], [9.3, .24, 3.9, -PI / 2], [9.3, .24, 5.2, -PI / 2]],
      rest: (gym.tubs && gym.tubs.length ? gym.tubs.map(([x, z]) => [x, -.35, z, 0]) : [[-1, 0, 5.6, 0], [0, 0, 5.6, 0]]),
      film: [[3.5, 0, -5.2, PI], [4.5, 0, -5.2, PI]],
      youth: [[-9.3, .1, -4.4, PI / 2], [-8.3, .1, -4.4, -PI / 2], [-7.4, .1, -3.6, 0]],
      med: [[3.2, .8, 5.8, PI / 2]],
    };
    for (const k of ['mats', 'cage', 'weights', 'cardio', 'film', 'youth', 'med']) st[k] = S(st[k]);
    return st;
  }
  function syncChars() {
    const shown = G_.fighters.slice(0, 14), ids = new Set(shown.map(f => f.id)); // only the first 14 are drawn in the 3D gym
    for (const [id, c] of gym.chars) if (!ids.has(id) || c.lk !== lookKey(G_.fighters.find(f => f.id === id))) { gym.scene.remove(c.root); disposeObj(c.root); gym.chars.delete(id); }
    for (const f of shown) if (!gym.chars.has(f.id)) {
      const c = makeChar(f.look, { h: f.h * IN, bulk: bulkOf(f), fat: f.body ? f.body.fat : .2, mus: f.body ? f.body.mus : .45, cty: f.c, age: age(f), fid: f.id }); c.lk = lookKey(f); c.root.userData.fid = f.id; gym.scene.add(c.root); gym.chars.set(f.id, c);
    }
    const nm = Math.min(Math.round(4 + 8 * gym.sx), Math.floor(G_.members / 8));
    while (gym.mem.length > nm) { const m = gym.mem.pop(); gym.scene.remove(m.root); disposeObj(m.root); }
    while (gym.mem.length < nm) {
      const shc = pick(['#555', '#3a5f8f', '#777', '#4a4a6a', '#8a3b3b', '#2f6b4f', '#111', '#ddd']), c = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#333', bald: R() < .3, beard: R() < .3 }, { h: rf(1.62, 1.9), bulk: rf(.85, 1.15), noGloves: true, shirt: shc, outfit: { shirt: shc, pants: pick(['#222', '#2a3d5c', '#3b3f46', '#111']) }, fid: 'm' + Math.floor(R() * 1e6), mus: rf(.3, .6), fat: rf(.1, .4), age: ri(18, 45) });
      c.x = rf(-6, 6) * gym.sx; c.z = rf(1.5, 6.5) * gym.sz; c.tx = c.x; c.tz = c.z; gym.scene.add(c.root); gym.mem.push(c);
    }
  }
  const lookKey = f => f ? f.look.skin + f.look.shorts + f.look.hair + f.look.bald + f.look.beard + Math.round(f.h) + (f.body ? Math.round(f.body.fat * 10) + '/' + Math.round(f.body.mus * 10) : '') + Math.round(f.wt / 8) + (HK.ready ? 'H' : '') : '';
  function gymRender(canvas, dt, home) {
    if (!gym.r) return;
    G_ = G;
    const sig = (HK.ready ? 'H' : '') + JSON.stringify(G.fac) + G.gymName + G.fighters.reduce((s, f) => s + f.belts.length, 0);
    if (sig !== gym.sig) { gym.sig = sig; buildGym(); }
    syncChars();
    if (!fit(gym.r, gym.cam, canvas, home ? .9 : 1.6)) return;
    gym.t += dt; const t = gym.t;
    const st = gymStations(); const used = {};
    const take = k => { used[k] = used[k] || 0; const a = st[k]; const p = a[used[k] % a.length]; used[k]++; return p; };
    gym.labels = [];
    G.fighters.forEach((f, i) => {
      const c = gym.chars.get(f.id); if (!c) return;
      let k = f.inj ? 'med' : FOCUS[f.focus].st;
      if (age(f) < 16 && facLvl('youth') && !f.inj && k !== 'rest') k = 'youth';
      if (k === 'mix') k = ['bags', 'mats', 'cardio', 'cage'][(Math.floor(t / 6) + i) % 4];
      if (k === 'cage' && !facLvl('cage')) k = 'bags';
      if ((k === 'weights' && !facLvl('weights')) || (k === 'cardio' && !facLvl('cardio'))) k = 'bags';
      if (k === 'med' && !facLvl('medical')) k = 'rest';
      if (k === 'rest' && f.inj) k = 'film';
      const [x, y, z, ry] = take(k);
      const ph = Math.floor((t + i * .37) * 2.2) % 2;
      let pose = 'guard';
      if (k === 'bags') pose = ['guard', 'jab', 'guard', 'cross', 'hook', 'leg'][(Math.floor(t * 2.4) + i) % 6];
      if (k === 'cage') pose = ['guard', 'jab', 'hook', 'slip', 'cross', 'guard'][(Math.floor(t * 1.8) + i) % 6];
      if (k === 'mats') pose = f.focus === 'wrestling' ? (ph ? 'shoot' : 'sprawl') : (used.mats % 2 ? 'bottom' : 'top');
      if (k === 'youth') pose = ph ? 'shoot' : 'guard';
      if (k === 'cardio') pose = Math.floor(t * 6) % 2 ? 'run1' : 'run2';
      if (k === 'weights') pose = Math.floor(t * .8 + i) % 2 ? 'squatU' : 'squatD';
      if (k === 'film' || k === 'rest') pose = f.inj ? 'crutch' : 'stand';
      if (k === 'med') pose = 'ko';
      c.bar.visible = k === 'weights';
      c.root.position.set(x, y, z); c.root.rotation.y = ry;
      applyPose(c, POSE3[pose], Math.min(1, dt * 10));
      const hp = new T.Vector3(); c.hd.getWorldPosition(hp); hp.y += .35;
      gym.labels.push({ id: f.id, p: hp, f });
    });
    for (const b of gym.bags || []) b.rotation.z = Math.sin(t * 3 + b.position.z) * .05;
    for (const m of gym.mem) {
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz);
      if (d < .1) { if (R() < .006) { m.tx = rf(-7, 7) * gym.sx; m.tz = rf(1.2, 6.5) * gym.sz; } applyPose(m, POSE3.stand, Math.min(1, dt * 6)); }
      else { m.x += dx / d * dt * 1.1; m.z += dz / d * dt * 1.1; m.root.rotation.y = Math.atan2(dx, dz); applyPose(m, POSE3[Math.floor(t * 4) % 2 ? 'run1' : 'run2'], Math.min(1, dt * 6)); }
      m.root.position.set(m.x, 0, m.z);
    }
    if (gym.tv) gym.tv.material.emissive.setHSL((t * .05) % 1, .5, .3);
    const tgt = new T.Vector3(0, .6, 1);
    const dd = home ? 17 : gym.dist, yaw = home ? Math.sin(t * .05) * .25 : gym.yaw, pit = home ? .55 : gym.pitch;
    gym.cam.position.set(tgt.x + Math.sin(yaw) * Math.cos(pit) * dd, tgt.y + Math.sin(pit) * dd, tgt.z + Math.cos(yaw) * Math.cos(pit) * dd);
    gym.cam.lookAt(tgt);
    if (HK.ready) { if (!gym.scene.environment) gym.scene.environment = HK.env(gym.r); HK.syncAll(gym.scene); } gym.r.render(gym.scene, gym.cam);
  }
  function gymLabels() {
    const out = []; const w = gym.r._w, h = gym.r._h;
    for (const l of gym.labels) { const v = l.p.clone().project(gym.cam); if (v.z < 1) out.push({ id: l.id, f: l.f, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h }); }
    return out;
  }

  // ================= HERO =================
  const hero = { r: null, scene: null, cam: null, c: null, key: '' };
  function heroRender(canvas, f, dt) {
    if (!hero.r) {
      hero.r = mkRenderer(canvas, { alpha: true, shadow: true, exp: 1.0 });
      hero.scene = new T.Scene(); hero.cam = new T.PerspectiveCamera(28, 1, .1, 50);
      hero.scene.add(new T.AmbientLight(0xffffff, .1));
      const k = new T.SpotLight(0xfff8f2, 2.7, 0, .5, .6); k.position.set(2.5, 5, 5); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); hero.scene.add(k); hero.scene.add(k.target);
      const rim = new T.DirectionalLight(0xff4a3a, .9); rim.position.set(-3, 3, -4); hero.scene.add(rim);
      const rim2 = new T.DirectionalLight(0xdfe6ff, .45); rim2.position.set(3, 2, -3); hero.scene.add(rim2);
      const glow = ctex(256, 256, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,70,40,.75)'); g.addColorStop(1, 'rgba(255,70,40,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
      const disc = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false })); disc.rotation.x = -PI / 2; disc.position.y = .005; hero.scene.add(disc);
      const sh = new T.Mesh(new T.PlaneGeometry(4, 4), new T.ShadowMaterial({ opacity: .45 })); sh.rotation.x = -PI / 2; sh.receiveShadow = true; hero.scene.add(sh);
    }
    if (!fit(hero.r, hero.cam, canvas, 2)) return;
    const key = f ? f.id + lookKey(f) : '';
    if (key !== hero.key) { if (hero.c) { hero.scene.remove(hero.c.root); disposeObj(hero.c.root); hero.c = null; } hero.key = key; if (f) { hero.c = makeChar(f.look, { h: f.h * IN, bulk: bulkOf(f), fat: f.body ? f.body.fat : .2, mus: f.body ? f.body.mus : .45, cty: f.c, age: age(f), fid: f.id }); hero.scene.add(hero.c.root); } }
    if (!hero.c) { hero.r.clear(); return; }
    const t = performance.now() / 1000;
    applyPose(hero.c, POSE3[f.inj ? 'crutch' : 'heroG'], Math.min(1, dt * 8));
    hero.c.J.spine.rotation.x += Math.sin(t * 1.8) * .03; hero.c.J.body.position.y += Math.sin(t * 3.6) * .006;
    hero.c.root.rotation.y = Math.sin(t * .45) * .35 - .2;
    const hh = f.h * IN, a = hero.cam.aspect;
    const fov = hero.cam.fov * PI / 180, dist = Math.max((hh * .62) / Math.tan(fov / 2), (hh * .42) / (Math.tan(fov / 2) * a));
    hero.cam.position.set(0, hh * .56, dist); hero.cam.lookAt(0, hh * .5, 0);
    if (HK.ready) { if (!hero.scene.environment) { hero.scene.environment = HK.env(hero.r); hero.r.setClearColor(0, 0); } HK.syncAll(hero.scene); } hero.r.render(hero.scene, hero.cam);
  }

  // ================= TRAINING TILE ART =================
  const art = { r: null, scene: null, cam: null, c: null, key: '', bag: null, n: 0 };
  function artRender(canvas, f, dt) {
    if (++art.n % 2) return;
    if (!art.r) {
      art.r = mkRenderer(canvas, { exp: 1.2 }); art.scene = new T.Scene(); art.cam = new T.PerspectiveCamera(35, 1, .1, 50);
      art.scene.background = ctex(512, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2b0f3a'); g.addColorStop(.6, '#6b1630'); g.addColorStop(1, '#d2453a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,180,120,.25)'; c.lineWidth = 3; for (let i = 1; i < 9; i++) { c.beginPath(); c.arc(w * .8, h * .3, i * 30, 0, 7); c.stroke(); } });
      art.scene.add(new T.AmbientLight(0xffffff, .5)); const d = new T.DirectionalLight(0xffe2c8, 1.6); d.position.set(-2, 4, 4); art.scene.add(d); const rim = new T.DirectionalLight(0xff5050, 1.2); rim.position.set(3, 2, -2); art.scene.add(rim);
      art.bag = grp(art.scene, [.75, 2.3, 0]); mesh(GEO.cyl, mat('#888', .3, { metalness: .8 }), [0, -.3, 0], [.015, .6, .015], art.bag); mesh(cap(.25, .85), mat('#6a1712', .55), [0, -1.15, 0], null, art.bag);
    }
    if (!fit(art.r, art.cam, canvas, 1.5)) return;
    const key = f ? f.id + lookKey(f) : '';
    if (key !== art.key) { if (art.c) { art.scene.remove(art.c.root); disposeObj(art.c.root); art.c = null; } art.key = key; if (f) { art.c = makeChar(f.look, { h: 1.8, bulk: bulkOf(f), fat: f.body ? f.body.fat : .2, mus: f.body ? f.body.mus : .45, cty: f.c, age: age(f), fid: f.id }); art.c.root.rotation.y = PI / 2; art.c.root.position.x = -.25; art.scene.add(art.c.root); } }
    const t = performance.now() / 1000; const ph = Math.floor(t * 2.4) % 4;
    if (art.c) applyPose(art.c, POSE3[['guard', 'jab', 'guard', 'cross'][ph]], Math.min(1, dt * 18));
    art.bag.rotation.z = ph % 2 ? -.08 : Math.sin(t * 4) * .03;
    art.cam.position.set(.2, 1.3, 3.6); art.cam.lookAt(.2, 1.05, 0);
    if (HK.ready) { if (!art.scene.environment) { art.scene.environment = HK.env(art.r); art.r.setClearColor(0, 0); } HK.syncAll(art.scene); } art.r.render(art.scene, art.cam);
  }

  // ================= PORTRAITS =================
  const pc = new Map(); let pr = null;
  function portrait(f, big) {
    const key = f.id + (big ? 'B' : 'S') + lookKey(f);
    if (pc.has(key)) return pc.get(key);
    if (!pr) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      pr = { r: mkRenderer(cv, { alpha: true, keep: true, exp: 1.2 }), scene: new T.Scene(), cam: new T.PerspectiveCamera(30, 1, .05, 50) };
      pr.r.setSize(256, 256, false);
      pr.scene.add(new T.AmbientLight(0xffffff, .5)); const k = new T.DirectionalLight(0xfff0dd, 1.6); k.position.set(2, 3, 4); pr.scene.add(k); const rim = new T.DirectionalLight(0x6fa8ff, 1); rim.position.set(-2, 2, -3); pr.scene.add(rim);
    }
    const c = makeChar(f.look, { h: f.h * IN, bulk: bulkOf(f), fat: f.body ? f.body.fat : .2, mus: f.body ? f.body.mus : .45, cty: f.c, age: age(f), fid: f.id }); applyPose(c, POSE3.heroG, 1); c.root.rotation.y = -.25; pr.scene.add(c.root);
    const hh = f.h * IN;
    if (big) { pr.cam.position.set(0, hh * .55, hh * 2.35); pr.cam.lookAt(0, hh * .5, 0); }
    else { pr.cam.position.set(0, hh * .83, hh * .95); pr.cam.lookAt(0, hh * .8, 0); }
    if (HK.ready) { if (!pr.scene.environment) { pr.scene.environment = HK.env(pr.r); pr.r.setClearColor(0, 0); } HK.syncAll(pr.scene); } pr.r.render(pr.scene, pr.cam);
    const out = document.createElement('canvas'); out.width = out.height = 256; out.getContext('2d').drawImage(pr.r.domElement, 0, 0);
    pr.scene.remove(c.root); disposeObj(c.root);
    pc.set(key, out); if (pc.size > 300) pc.delete(pc.keys().next().value);
    return out;
  }

  // ================= FIGHT =================
  let fx = null;
  function banner(txt, bg, fg, w = 512, h = 96) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `bold ${h * .55}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt.toUpperCase(), w / 2, h / 2 + 2);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return new T.MeshStandardMaterial({ map: t, roughness: .6 });
  }
  function cageside(scene, n0) { // judges / commentary tables with laptops and seated officials
    const tb = mat('#151517', .5), lap = mat('#2a2d33', .3, { metalness: .5 }), scr = new T.MeshStandardMaterial({ color: '#223', emissive: '#4a78c8', emissiveIntensity: .8 });
    const off = [];
    for (const [x, z, ry] of [[0, -5.6, PI], [-5.6, 0, PI / 2], [5.6, 0, -PI / 2]].slice(0, n0)) {
      const g = grp(scene, [x, 0, z]); g.rotation.y = ry;
      mesh(GEO.box, tb, [0, .38, 0], [2.4, .06, .7], g); mesh(GEO.box, tb, [0, .2, .3], [2.4, .4, .05], g);
      for (const lx of [-.7, 0, .7]) { mesh(GEO.box, lap, [lx, .42, -.05], [.34, .02, .24], g); const sc = mesh(GEO.box, scr, [lx, .55, .07], [.32, .22, .01], g, false); sc.rotation.x = -.25; off.push([g, lx]); }
    }
    return crowd(scene, off.map(([g, lx]) => { const p = new T.Vector3(lx, -.15, .55).applyMatrix4(g.matrixWorld.compose(g.position, g.quaternion, g.scale)); return [p.x, -.15, p.z, 0]; }), false);
  }
  // crowd of instanced people; pts = [x, y, z, standing]
  function crowd(scene, pts, dim) {
    if (HK.ready && HK.crowd) {
      const cr = HK.crowd(pts.map(p => [p[0], p[3] ? p[1] - .15 : p[1] - .15, p[2], p[3]]), dim);
      if (cr) { for (const m of Object.values(cr.meshes)) scene.add(m); (scene.userData.crowds = scene.userData.crowds || []).push(cr); HK.crowdUpdate(cr, 0, 0, 0); return pts; }
    }
    const cm = new T.MeshStandardMaterial({ roughness: .9 }), hm = new T.MeshStandardMaterial({ roughness: .8 });
    const bodies = new T.InstancedMesh(cap(.22, .45), cm, pts.length), heads = new T.InstancedMesh(GEO.sph, hm, pts.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color();
    pts.forEach(([x, y, z, st], i) => {
      const hgt = st ? rf(.95, 1.12) : .8;
      m4.compose(new T.Vector3(x, y + .45 * hgt, z), q, new T.Vector3(1, hgt, 1)); bodies.setMatrixAt(i, m4);
      bodies.setColorAt(i, col.setHSL(R(), .35 * (dim ? .5 : 1), (dim ? .05 : .12) + R() * (dim ? .08 : .2)));
      m4.compose(new T.Vector3(x, y + 1.0 * hgt + (st ? .12 : 0), z), q, new T.Vector3(.14, .16, .14)); heads.setMatrixAt(i, m4);
      heads.setColorAt(i, col.set(pick(SKIN)).multiplyScalar(dim ? .25 : .7));
    });
    bodies.castShadow = !dim; scene.add(bodies); scene.add(heads);
    return pts;
  }
  const ringPts = (r0, rows, gap, rise, step, st, jit = 0) => { const per = []; for (let k = 0; k < rows; k++) { const rad = r0 + k * gap, n = Math.floor(2 * PI * rad / step); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + k * .2 + rf(-jit, jit) / rad; per.push([Math.cos(a) * (rad + rf(-jit, jit)), .15 + k * rise, Math.sin(a) * (rad + rf(-jit, jit)), st]); } } return per; };
  function venueGarden(scene) {
    scene.background = new T.Color('#2a3352'); scene.fog = new T.Fog('#2a3352', 16, 40);
    scene.add(new T.HemisphereLight(0x9fb4ff, 0x2e3a1c, .55)); scene.add(new T.AmbientLight(0xffe0c0, .18));
    const sun = new T.DirectionalLight(0xffb27a, .9); sun.position.set(-10, 7, 6); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
    const flood = new T.SpotLight(0xfff0d0, 1.6, 0, .7, .6, 1); flood.position.set(3, 6, 5); scene.add(flood); scene.add(flood.target);
    // lawn
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#3f5a2a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = `hsl(${85 + R() * 30},${30 + R() * 25}%,${16 + R() * 18}%)`; x.fillRect(R() * 256, R() * 256, 1, 2 + R() * 3); }
    x.fillStyle = 'rgba(90,70,40,.35)'; x.beginPath(); x.ellipse(128, 128, 60, 60, 0, 0, 7); x.fill();
    const gt = new T.CanvasTexture(cv); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(6, 6); gt.encoding = T.sRGBEncoding;
    const lawn = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: gt, roughness: 1 })); lawn.rotation.x = -PI / 2; lawn.receiveShadow = true; scene.add(lawn);
    // rope ring: 4 wooden posts, 2 ropes
    const S = 4.2, wood = mat('#6b4a2e', .9), rope = mat('#d9cfb5', .8);
    for (const [px, pz] of [[-S, -S], [S, -S], [S, S], [-S, S]]) mesh(GEO.box, wood, [px, .65, pz], [.14, 1.3, .14], scene);
    for (const h of [.6, 1.1]) for (const [x1, z1, x2, z2] of [[-S, -S, S, -S], [S, -S, S, S], [S, S, -S, S], [-S, S, -S, -S]]) {
      const r = mesh(GEO.box, rope, [(x1 + x2) / 2, h, (z1 + z2) / 2], [Math.hypot(x2 - x1, z2 - z1), .04, .04], scene, false); r.rotation.y = -Math.atan2(z2 - z1, x2 - x1); r.position.y -= .05; }
    // fence + house
    const fence = mat('#5b4330', .95);
    for (let i = -14; i <= 14; i += 1.9) { mesh(GEO.box, fence, [i, .9, -13], [1.85, 1.8, .08], scene); mesh(GEO.box, fence, [-14, .9, i], [.08, 1.8, 1.85], scene); mesh(GEO.box, fence, [14, .9, i], [.08, 1.8, 1.85], scene); }
    mesh(GEO.box, mat('#8c5a43', .95), [0, 3, 14.5], [24, 6, .4], scene);
    const win = new T.MeshStandardMaterial({ color: '#ffd89a', emissive: '#ffb050', emissiveIntensity: 1.2 });
    for (const wx of [-7, -2.5, 4, 8]) mesh(GEO.box, win, [wx, 3.6, 14.25], [1.6, 1.3, .05], scene, false);
    mesh(GEO.box, mat('#2e1f17', .8), [1, 1.2, 14.25], [1.2, 2.4, .05], scene, false);
    mesh(GEO.box, mat('#8f8a80', .9), [0, .1, 12.8], [8, .2, 3], scene);
    // festoon bulbs
    const bulb = new T.MeshStandardMaterial({ color: '#fff', emissive: '#ffcf7a', emissiveIntensity: 2.5 });
    for (let i = 0; i < 18; i++) { const t = i / 17; mesh(GEO.sph, bulb, [-9 + t * 18, 3.2 - Math.sin(t * PI) * .7, -9 + t * 18 * .9], [.07, .09, .07], scene, false); }
    const bl = new T.PointLight(0xffc070, .8, 14); bl.position.set(0, 3, 0); scene.add(bl);
    // bbq + bench
    mesh(GEO.cyl, mat('#1a1a1a', .5, { metalness: .5 }), [9, .5, 8], [.5, 1, .5], scene);
    mesh(GEO.box, mat('#7a5a3a', .9), [-9, .25, 9], [3, .5, .6], scene);
    // trees, shed, washing line, patio heaters, crates
    const bark = mat('#4a3424', .95), leaf = mat('#2f4a22', .9);
    for (const [tx, tz, ts] of [[-11, -10, 1.2], [10, -11, 1.5], [-12, 6, 1], [12, 4, 1.3]]) { mesh(GEO.cyl, bark, [tx, 1.2 * ts, tz], [.18 * ts, 2.4 * ts, .18 * ts], scene); const cn = new T.Mesh(new T.ConeGeometry(1.3 * ts, 3 * ts, 9), leaf); cn.position.set(tx, 3.4 * ts, tz); cn.castShadow = true; scene.add(cn); }
    mesh(GEO.box, mat('#5d6b4f', .9), [-10.5, 1.1, -3], [2.6, 2.2, 2], scene); mesh(GEO.box, mat('#3a2b22', .9), [-10.5, 2.3, -3], [2.9, .12, 2.3], scene);
    mesh(GEO.box, mat('#ddd', .8), [6, 1.7, 11.5], [8, .015, .015], scene, false);
    for (let i = 0; i < 6; i++) mesh(GEO.box, mat(pick(['#c44', '#36c', '#eee', '#6a4', '#dd3']), .9), [3 + i * 1.1, 1.45, 11.5], [.5, .5, .02], scene, false);
    for (const [hx, hz] of [[-6, 9], [7, -8]]) { mesh(GEO.cyl, mat('#555', .4, { metalness: .7 }), [hx, 1.1, hz], [.05, 2.2, .05], scene); const hh = mesh(GEO.cyl, new T.MeshStandardMaterial({ color: '#331', emissive: '#ff5a10', emissiveIntensity: 1.5 }), [hx, 2.25, hz], [.3, .12, .3], scene, false); const hl = new T.PointLight(0xff7a30, .6, 5); hl.position.set(hx, 2, hz); scene.add(hl); }
    for (const [cx, cz] of [[8.5, 6], [8.5, 6.5], [-8, -7]]) mesh(GEO.box, mat('#c8a23a', .7), [cx, .18, cz], [.5, .35, .35], scene);
    // standing crowd in a loose ring, 2-3 deep
    return crowd(scene, ringPts(6.6, 3, .75, 0, .9, 1, .3), false);
  }
  function venueHall(scene, promo) {
    scene.background = new T.Color('#2b2a28'); scene.fog = new T.Fog('#2b2a28', 18, 38);
    scene.add(new T.AmbientLight(0xffffff, .45)); scene.add(new T.HemisphereLight(0xf4f6ff, 0x4a3a2a, .55));
    const sp = new T.SpotLight(0xffffff, 2.2, 0, .7, .5, 1); sp.position.set(0, 9, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    // sports hall floor with court lines
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d');
    for (let i = 0; i < 64; i++) { x.fillStyle = `hsl(32,${45 + R() * 10}%,${50 + R() * 8}%)`; x.fillRect(0, i * 8, 512, 8); }
    x.strokeStyle = '#2a6fd6'; x.lineWidth = 4; x.strokeRect(20, 40, 472, 432); x.strokeStyle = '#d23'; x.beginPath(); x.arc(256, 256, 90, 0, 7); x.stroke();
    const ft = new T.CanvasTexture(cv); ft.encoding = T.sRGBEncoding;
    const fl = new T.Mesh(new T.PlaneGeometry(36, 36), new T.MeshStandardMaterial({ map: ft, roughness: .45 })); fl.rotation.x = -PI / 2; fl.position.y = -.3; fl.receiveShadow = true; scene.add(fl);
    const wall = mat('#c9c4b6', .95), brick = mat('#8e8476', .95);
    mesh(GEO.box, wall, [0, 4, -15], [36, 8.6, .3], scene, false); mesh(GEO.box, wall, [-15, 4, 0], [.3, 8.6, 36], scene, false); mesh(GEO.box, wall, [15, 4, 0], [.3, 8.6, 36], scene, false); mesh(GEO.box, brick, [0, 4, 15], [36, 8.6, .3], scene, false);
    mesh(GEO.box, mat('#9a3a2e', .8), [0, 5.5, -14.8], [8, 1.2, .05], scene, false);
    const tube = new T.MeshStandardMaterial({ color: '#fff', emissive: '#eef3ff', emissiveIntensity: 1.8 });
    for (let i = -2; i <= 2; i++) for (const z of [-6, 0, 6]) mesh(GEO.box, tube, [i * 5, 8.2, z], [1.8, .08, .2], scene, false);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    // hoops, exit signs, banners, stacked chairs, ref table
    for (const hz of [-14.6, 14.6]) { const g = grp(scene, [0, 0, hz]); mesh(GEO.box, mat('#f4f4f4', .5), [0, 4.2, 0], [1.8, 1.1, .05], g, false); const rim = new T.Mesh(new T.TorusGeometry(.23, .02, 6, 16), mat('#e05a1a', .5)); rim.rotation.x = PI / 2; rim.position.set(0, 3.7, Math.sign(-hz) * .3); g.add(rim); }
    const ex = new T.MeshStandardMaterial({ color: '#0a3', emissive: '#1f6', emissiveIntensity: 1.6 });
    for (const [x, z, ry] of [[-14.8, 6, PI / 2], [14.8, -6, -PI / 2]]) { const e = mesh(GEO.box, ex, [x, 2.6, z], [.7, .25, .02], scene, false); e.rotation.y = ry; }
    const bn = banner(promo, '#9a3a2e', '#fff'); for (const x of [-7, 7]) mesh(GEO.box, bn, [x, 6, -14.8], [6, 1.1, .05], scene, false);
    const bn2 = banner('Leisure Centre', '#1d3f73', '#ffd84a'); const bm = mesh(GEO.box, bn2, [-14.8, 6, 0], [.05, 1, 6], scene, false);
    for (let k = 0; k < 6; k++) mesh(GEO.box, mat('#2b2d33', .6), [12, -.05 + k * .1, -12], [.5, .08, .5], scene, false);
    const officials = cageside(scene, 1);
    // folding chairs + seated crowd, 2 rows
    const chair = mat('#2b2d33', .6), pts = ringPts(6.4, 2, 1, 0, .85, 0, .05);
    for (const [px, , pz] of pts) mesh(GEO.box, chair, [px, -.05, pz], [.45, .5, .45], scene, false);
    for (const p of pts) p[1] = -.1;
    return crowd(scene, pts.filter(() => R() < .7), false);
  }
  function venueClub(scene, promo) {
    scene.background = new T.Color('#07040c'); scene.fog = new T.Fog('#07040c', 10, 26);
    scene.add(new T.AmbientLight(0xffffff, .14)); scene.add(new T.HemisphereLight(0xaa44ff, 0x110022, .3));
    const sp = new T.SpotLight(0xffeedd, 3, 0, .5, .55, 1); sp.position.set(0, 8, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    for (const [x, z, c] of [[-6, -5, 0xff2fa0], [6, -5, 0x2fd6ff], [0, 7, 0x8a3bff], [-6, 5, 0x2fd6ff]]) { const l = new T.SpotLight(c, 1.8, 0, .5, .7); l.position.set(x, 6, z); scene.add(l); beam(scene, l.position, new T.Vector3(x * .15, 0, z * .15), c, 2.2, .8); }
    beam(scene, sp.position, new T.Vector3(0, 0, .3), 0xffeedd, 3.4, 1.1);
    const fl = new T.Mesh(new T.PlaneGeometry(30, 30), mat('#121016', .35, { metalness: .2 })); fl.rotation.x = -PI / 2; fl.position.y = -.3; fl.receiveShadow = true; scene.add(fl);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    const neon = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2 });
    mesh(GEO.box, mat('#0e0b12', .9), [0, 3, -11], [26, 7, .3], scene, false);
    mesh(GEO.box, neon('#ff2fa0'), [0, 4.6, -10.8], [7, .12, .05], scene, false); mesh(GEO.box, neon('#2fd6ff'), [0, 4.2, -10.8], [5, .08, .05], scene, false);
    mesh(GEO.box, mat('#1b1620', .6), [-9, .5, -8], [5, 1.1, 1], scene); mesh(GEO.box, neon('#ffb030'), [-9, 1.08, -7.5], [5, .04, .04], scene, false);
    const truss = mat('#222', .5, { metalness: .6 });
    for (const [x, z, w, d] of [[0, -3, 9, .2], [0, 3, 9, .2]]) mesh(GEO.box, truss, [x, 6.5, z], [w, .2, d], scene, false);
    const ball = new T.Mesh(new T.SphereGeometry(.45, 16, 12), new T.MeshStandardMaterial({ color: '#ccc', metalness: 1, roughness: .15, flatShading: true })); ball.position.set(0, 6, 0); scene.add(ball);
    for (let i = 0; i < 6; i++) mesh(GEO.cyl, mat('#333', .4, { metalness: .6 }), [-11 + i * .8, .35, -7], [.18, .7, .18], scene);
    const dj = grp(scene, [8, 0, -9]); mesh(GEO.box, mat('#111', .5), [0, .55, 0], [3, 1.1, 1], dj); mesh(GEO.box, neon('#2fd6ff'), [0, 1.12, .5], [3, .05, .04], dj, false);
    mesh(GEO.box, banner(promo, '#0e0b12', '#ff2fa0'), [0, 5.6, -10.8], [7, 1, .05], scene, false);
    cageside(scene, 1);
    return crowd(scene, ringPts(6.4, 4, .7, 0, .62, 1, .25).filter(AISLE).map(p => (p[1] = -.15, p)), true);
  }
  const P_col = promo => (PROMOS.find(p => p.n === promo) || { col: '#e8c547' }).col;
  function venueArena(scene, promo, tier) {
    scene.background = new T.Color('#050407'); scene.fog = new T.Fog('#050407', 14, 34 + tier * 3);
    scene.add(new T.AmbientLight(0xffffff, .22)); scene.add(new T.HemisphereLight(0x8899ff, 0x221111, .25));
    const sp = new T.SpotLight(0xfff2dd, 3.2, 0, .55, .55, 1); sp.position.set(0, 10, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    for (const [x, z, c] of [[-8, -6, 0xff3355], [8, -6, 0x3366ff], [0, 9, 0xffaa44]]) { const l = new T.SpotLight(c, 1.2, 0, .5, .7); l.position.set(x, 7, z); scene.add(l); beam(scene, l.position, new T.Vector3(x * .1, 0, z * .1), c, 2.6, .7); }
    beam(scene, sp.position, new T.Vector3(0, 0, .4), 0xfff2dd, 4, 1.2);
    for (const x of [-3.2, 3.2]) beam(scene, new T.Vector3(x, 10, -1.5), new T.Vector3(x * .4, 0, 0), 0xfff2dd, 1.6, .55);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    const truss = mat('#222', .5, { metalness: .6 });
    for (const [x, z, w, d] of [[0, -3, 9, .2], [0, 3, 9, .2], [-4.5, 0, .2, 6], [4.5, 0, .2, 6]]) mesh(GEO.box, truss, [x, 8, z], [w, .2, d], scene, false);
    for (let i = 0; i < 8; i++) mesh(GEO.cyl, mat('#fff', .3, { emissive: '#fff4d6', emissiveIntensity: 2 }), [-3.5 + i, 7.85, -3], [.18, .1, .18], scene, false);
    const rows = [5, 5, 8, 11][tier - 2] || 6;
    if (tier >= 4) { // jumbotron
      const scr = new T.MeshStandardMaterial({ color: '#111', emissive: '#3355aa', emissiveIntensity: .8 });
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, b = mesh(GEO.box, scr, [Math.cos(a) * 1.4, 9.6, Math.sin(a) * 1.4], [1.6, 1, .08], scene, false); b.rotation.y = -a + PI / 2; }
    }
    cageside(scene, 3);
    // LED ribbon around the bowl and hanging banners
    const led = new T.Mesh(new T.CylinderGeometry(7.4, 7.4, .35, 64, 1, true, PI + .26, 2 * PI - .52), new T.MeshStandardMaterial({ color: '#111', emissive: P_col(promo), emissiveIntensity: 1.3, side: T.DoubleSide })); led.position.y = .45; scene.add(led);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2, b = mesh(GEO.box, banner(promo, '#0a0a0a', P_col(promo)), [Math.cos(a) * 11, 8.5, Math.sin(a) * 11], [4, 1, .05], scene, false); b.rotation.y = -a + PI / 2; }
    // camera crane
    const cr = grp(scene, [-6.2, 0, 4.5]); mesh(GEO.cyl, mat('#333', .4, { metalness: .7 }), [0, 1, 0], [.12, 2, .12], cr); const arm = mesh(GEO.box, mat('#444', .4, { metalness: .7 }), [1.2, 2.1, -.6], [3, .08, .08], cr); arm.rotation.y = .5; mesh(GEO.box, mat('#111', .4), [2.4, 2.1, -1.3], [.3, .25, .4], cr);
    const per = crowd(scene, ringPts(7.2, rows, 1.05, .55, .75, 0).filter(AISLE), true);
    for (let k = 0; k < rows; k += 2) { const rr = new T.Mesh(new T.CylinderGeometry(7.2 + k * 1.05 + 1, 7.2 + k * 1.05 + 1, .3, 48, 1, true, PI + .2, 2 * PI - .4), mat('#0b0a0c', .9, { side: T.DoubleSide })); rr.position.y = k * .55; scene.add(rr); }
    return per;
  }
  // ---------- ring walks: entrance tunnel, runway, follow-spot, pyro, cornermen ----------
  const AISLE = p => !(Math.abs(p[0]) < 1.5 && p[2] < 0);
  function tunnel(scene, promo, z) {
    const g = grp(scene, [0, 0, z]), frame = mat('#141418', .35, { metalness: .75 }), col = new T.Color(P_col(promo));
    mesh(GEO.box, frame, [-1.65, 1.95, 0], [.38, 3.9, .7], g); mesh(GEO.box, frame, [1.65, 1.95, 0], [.38, 3.9, .7], g); mesh(GEO.box, frame, [0, 4.05, 0], [3.7, .55, .7], g);
    const led = new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.4) });
    for (const x of [-1.44, 1.44]) mesh(GEO.box, led, [x, 1.95, .36], [.06, 3.7, .02], g, false);
    mesh(GEO.box, led, [0, 3.76, .36], [2.94, .06, .02], g, false);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding;
    mesh(GEO.box, new T.MeshBasicMaterial({ map: tx, color: new T.Color(1.5, 1.5, 1.5) }), [0, 4.05, .36], [3.3, .46, .01], g, false);
    mesh(GEO.box, mat('#030303', 1), [0, 1.9, -.5], [3.4, 3.8, .1], g, false);
    const rw = mesh(GEO.box, mat('#0b0b0d', .25, { metalness: .4 }), [0, .03, (-4.6 - z) / 2], [2.3, .06, -4.6 - z], g); rw.receiveShadow = true;
    const dot = new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.3, 2) });
    for (let q = .4; q < -4.8 - z; q += .55) for (const x of [-1.16, 1.16]) mesh(GEO.sph, dot, [x, .08, q], [.028, .028, .028], g, false);
    return { g, cv, tx, z, col: '#' + col.getHexString() };
  }
  function tunnelScreen(T0, name, corner) {
    const c = T0.cv.getContext('2d'), w = T0.cv.width, h = T0.cv.height, gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#050505'); gr.addColorStop(.5, corner === 'RED CORNER' ? '#4a0a0a' : '#0a1a4a'); gr.addColorStop(1, '#050505');
    c.fillStyle = gr; c.fillRect(0, 0, w, h); c.textAlign = 'center';
    c.fillStyle = corner === 'RED CORNER' ? '#ff6b5e' : '#6fa8ff'; c.font = '700 18px Roboto, sans-serif'; c.fillText(corner, w / 2, 26);
    c.fillStyle = '#fff'; c.font = 'italic 900 46px Roboto, sans-serif'; c.fillText(String(name || '').toUpperCase(), w / 2, 76, w - 30);
    T0.tx.needsUpdate = true;
  }
  function walkPath(v, i, p) {
    const A = new T.Vector3(0, 0, fx.tun.z + .2), B = new T.Vector3(0, 0, -4.7), C = new T.Vector3((v.x[i] - 450) / 70, 0, 0);
    if (p < .8) return [A.lerp(B, p / .8), new T.Vector3(0, 0, 1)];
    const d = C.clone().sub(B); return [B.lerp(C, (p - .8) / .2), d.lengthSq() > 1e-4 ? d.normalize() : new T.Vector3(0, 0, 1)];
  }
  function walk(i, name, corner) {
    if (!fx || !fx.tun) return;
    if (fx.walk && fx.walk.who >= 0) fx.wd[fx.walk.who] = true;
    if (i < 0) { fx.walk = null; fx.wd = [true, true]; fx.chars.forEach(c => { c.root.visible = true; }); fx.wsp.intensity = 0; fx.wbeam.visible = false;
      fx.ent.forEach((e, k) => { e.root.visible = true; e.root.position.set(-5.1, 0, k ? .7 : -.7); e.root.rotation.y = PI / 2; e.cur = null; applyPose(e, POSE3.stand, 1); }); return; }
    fx.walk = { who: i, t: 0, dur: 7.2 }; tunnelScreen(fx.tun, name, corner);
    fx.chars[i].cur = null; fx.ent.forEach(e => e.cur = null);
    // pyro burst at the arch
    for (let k = 0; k < 70; k++) {
      const x = k % 2 ? -1.45 : 1.45, m = mesh(GEO.sph, new T.MeshBasicMaterial({ color: new T.Color(3, rf(1.6, 2.4), .6), transparent: true, depthWrite: false }), [x, 3.9, fx.tun.z + .4], [.025, .025, .025], fx.scene, false);
      fx.parts.push({ m, v: new T.Vector3(rf(-.8, .8) + x * .2, rf(4, 7.5), rf(-.3, .9)), life: rf(.9, 1.6), max: 1.6 });
    }
    fx.pyL.intensity = 9; sfx.roar && sfx.roar();
  }
  function walkStep(v, dt) {
    const W = fx.walk; W.t += dt; const p = Math.min(1, W.t / W.dur), ph = Math.sin(W.t * 5.4);
    fx.pyL.intensity *= Math.exp(-dt * 3);
    for (let i = 0; i < 2; i++) {
      const c = fx.chars[i];
      if (i === W.who) {
        const [pos, d] = walkPath(v, i, p); c.root.visible = true; c.root.position.copy(pos); c.root.rotation.y = Math.atan2(d.x, d.z);
        if (p < 1) { applyPose(c, ph > 0 ? POSE3.walkA : POSE3.walkB, Math.min(1, dt * 5)); c.J.body.position.y += Math.abs(ph) * .02; c.J.head.rotation.y = Math.sin(W.t * .7) * .25; }
        else { c.root.rotation.y = v.fc[i] > 0 ? PI / 2 : -PI / 2; applyPose(c, POSE3.guard || POSE3.stand, Math.min(1, dt * 6)); }
      } else if (!fx.wd[i]) c.root.visible = false;
    }
    fx.ent.forEach((e, k) => {
      e.root.visible = p < .97; const [pos, d] = walkPath(v, W.who, Math.max(0, p - .05 * (k + 1)));
      pos.x += k ? -.62 : .62; e.root.position.copy(pos); e.root.rotation.y = Math.atan2(d.x, d.z);
      applyPose(e, Math.sin(W.t * 5.4 + k * 1.3) > 0 ? POSE3.walkA : POSE3.walkB, Math.min(1, dt * 5));
    });
    const P0 = fx.chars[W.who].root.position, from = new T.Vector3(P0.x + .6, 9, P0.z + 1.2);
    fx.wsp.position.copy(from); fx.wsp.target.position.copy(P0); fx.wsp.intensity = 4.5;
    const dd = new T.Vector3().subVectors(P0, from), L = dd.length(); fx.wbeam.visible = true; fx.wbeam.position.copy(from); fx.wbeam.scale.set(.9, L, .9); fx.wbeam.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dd.normalize());
    for (const h of fx.tun.g.children) if (h.userData.haze != null) { h.userData.haze += dt; h.position.y = .8 + Math.sin(h.userData.haze * .5) * .3; h.scale.x = 1.4 + Math.sin(h.userData.haze * .3) * .3; }
  }
  // phone lights twinkling in the crowd
  function phones(scene, pts) {
    const sel = pts.filter(() => R() < .22), g = new T.BufferGeometry(), pos = new Float32Array(sel.length * 3), ph = new Float32Array(sel.length);
    sel.forEach((p, i) => { pos.set([p[0] + rf(-.15, .15), p[1] + (p[3] ? 1.55 : 1.15), p[2] + rf(-.15, .15)], i * 3); ph[i] = R() * 50; });
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('ph', new T.BufferAttribute(ph, 1));
    const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, on: { value: .25 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float ph; uniform float t; uniform float on; varying float vA;\nvoid main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vA = on * (.55 + .45 * sin(t * (1.3 + fract(ph) * 2.) + ph)); gl_PointSize = 26. / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA;\nvoid main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(2.2, 2.3, 2.6) * vA * smoothstep(.5, 0., d), 1.); }' });
    const pt = new T.Points(g, m); pt.frustumCulled = false; scene.add(pt); return m;
  }
  function fightInit(canvas, v, promo, A, B) {
    fightDispose();
    const P = PROMOS.find(p => p.n === promo) || { lvl: 'pro', tier: 3 };
    const r = mkRenderer(canvas, { shadow: true, exp: .98 });
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(40, 1, .1, 80);
    const kind = v.bk || P.lvl === 'bk' ? 'bk' : P.lvl === 'semipro' ? 'club' : P.lvl === 'pro' ? 'arena' : 'hall';
    const per = kind === 'bk' ? venueGarden(scene) : kind === 'hall' ? venueHall(scene, promo) : kind === 'club' ? venueClub(scene, promo) : venueArena(scene, promo, P.tier);
    const flashes = []; const nf = kind === 'arena' ? 14 : kind === 'club' ? 3 : 0;
    for (let i = 0; i < nf; i++) { const fl = mesh(GEO.sph, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 }), [0, 0, 0], [.08, .08, .08], scene, false); flashes.push(fl); }
    const chars = [A, B].map((F, i) => { const c = makeChar(F.look, { h: F.h * IN, bulk: bulkOf(F), fat: F.body ? F.body.fat : .2, mus: F.body ? F.body.mus : .45, cty: F.c, age: age(F), fid: F.id, gloves: v.col[i], noGloves: v.bk }); scene.add(c.root); return c; });
    const parts = [];
    const flash = new T.PointLight(0xfff0d0, 0, 3); scene.add(flash);
    let ref = null;
    if (kind !== 'bk') { ref = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#111', bald: R() < .5, beard: R() < .3 }, { h: 1.78, bulk: 1, noGloves: true, shirt: '#2a2e36', outfit: { shirt: '#2a2e36', pants: '#111114' }, fid: 'ref' + Math.floor(R() * 1e5), age: 45, mus: .4, fat: .3 }); ref.root.position.set(0, 0, -1.9); scene.add(ref.root); }
    let tun = null, ent = [], wsp = null, wbeam = null, pyL = null, ph = null;
    if (kind === 'arena' || kind === 'club') {
      tun = tunnel(scene, promo, kind === 'arena' ? -12.6 : -10.4);
      const tc = kind === 'arena' ? '#121215' : '#1a0f22';
      for (let k = 0; k < 2; k++) { const e = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#111', bald: R() < .4, beard: R() < .5 }, { h: rf(1.72, 1.86), bulk: rf(1, 1.15), noGloves: true, shirt: tc, outfit: { shirt: tc, pants: '#0d0d10' }, fid: 'ent' + k + Math.floor(R() * 1e5), age: ri(28, 48), mus: .5, fat: rf(.2, .35) }); e.root.visible = false; scene.add(e.root); ent.push(e); }
      wsp = new T.SpotLight(0xffffff, 0, 0, .16, .45, 1); scene.add(wsp); scene.add(wsp.target);
      wbeam = beam(scene, new T.Vector3(0, 9, 0), new T.Vector3(0, 0, 0), 0xffffff, 1, 1.4); wbeam.visible = false;
      pyL = new T.PointLight(0xffb060, 0, 9); pyL.position.set(0, 3.5, tun.z + 1); scene.add(pyL);
      ph = phones(scene, per || []);
    }
    fx = { r, scene, cam, chars, flashes, per, parts, t: 0, tun, ent, wsp, wbeam, pyL, ph, walk: null, wd: [true, true], ang: .35, kind, react: [null, null], stop: 0, slow: 0, kick: 0, flash, decals: [], ref,
      all: [...chars, ref, ...ent].filter(Boolean), rec: [], rt: 0, dmg: [0, 0], shot: 'main', shotT: 6, cut: false, koRT: null, rp: null };
    { const host = canvas.parentElement; let ov = host.querySelector('#rpov'); if (!ov) { ov = document.createElement('div'); ov.id = 'rpov'; ov.innerHTML = '<i></i><i></i><b>REPLAY</b>'; host.appendChild(ov); } ov.classList.remove('on'); fx.ov = ov; if (!host.querySelector('#vign')) { const vg = document.createElement('div'); vg.id = 'vign'; host.appendChild(vg); } }
    sfx.start(kind, P.tier);
    return fx;
  }
  // one strike landing: reactions (live only), sweat spray, shock ring, blood, flash, sound
  function hitFx(h, live) {
 const dc = fx.chars[h.d], ac = fx.chars[h.a];
      const pos = new T.Vector3();
      (h.zone === 'head' || h.zone === 'ground' ? dc.hd : h.zone === 'body' ? dc.J.chest : dc.J.lK).getWorldPosition(pos);
      if (h.zone === 'body') pos.y += .05;
      const dir = Math.sign(dc.root.position.x - ac.root.position.x) || 1, pw = h.ko ? 1.4 : h.big ? 1 : .55;
      if (live) {
        fx.react[h.d] = { t: 0, zone: h.zone, amp: pw, dir };
        fx.stop = h.ko ? .22 : h.big ? .11 : .05; if (h.ko) fx.slow = 1.1;
        if (h.zone === 'head' || h.zone === 'ground') fx.dmg[h.d] = Math.min(1, fx.dmg[h.d] + (h.ko ? .35 : h.big ? .1 : .03));
        if (h.big && !h.ko && R() < .3) { fx.shot = 'tight'; fx.shotT = rf(2.5, 4); fx.cut = true; }
      }
      fx.kick = Math.max(fx.kick, pw);
      const add = (geo, color, p, s, vel, life, o = {}) => { const m = mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, ...o }), [p.x, p.y, p.z], [s, s, s], fx.scene, false); fx.parts.push({ m, v: vel, life, max: life, ...o.p }); return m; };
      // sweat spray
      for (let k = 0; k < (h.ko ? 46 : h.big ? 30 : 14); k++) add(GEO.sph, R() < .3 ? '#ffffff' : '#cfe3ff', pos, rf(.006, .016), new T.Vector3(dir * rf(1, 4.5) * pw, rf(-.3, 2.6), rf(-1.6, 1.6)), rf(.25, .6), { opacity: .85 });
      // shock ring facing camera
      const ring = new T.Mesh(new T.RingGeometry(.6, .72, 28), new T.MeshBasicMaterial({ color: h.big ? '#ffe2a0' : '#ffffff', transparent: true, opacity: .7, depthWrite: false, side: T.DoubleSide }));
      ring.position.copy(pos); ring.lookAt(fx.cam.position); ring.scale.setScalar(.05); fx.scene.add(ring); fx.parts.push({ m: ring, ring: true, life: .28, max: .28, grow: h.big ? 1.1 : .6 });
      // blood on hard head shots
      if ((h.big || h.ko) && h.zone === 'head' && R() < (fx.kind === 'bk' ? .9 : .55)) for (let k = 0; k < 10; k++) add(GEO.sph, '#8a0d0d', pos, rf(.008, .018), new T.Vector3(dir * rf(.6, 2.2), rf(0, 1.8), rf(-.8, .8)), rf(.5, .9), { opacity: 1, p: { blood: true } });
      fx.flash.position.copy(pos); fx.flash.intensity = h.big ? 9 : 4;
      sfx.hit(h.zone, pw);
      if (h.big) sfx.crowd(.9); fx.hype = Math.max(fx.hype || 0, h.ko ? 3 : h.big ? 1.4 : .5);
  }
  // ---- instant replay: record both fighters (and the referee) every frame ----
  const jl = c => c._jl || (c._jl = [...new Set(Object.values(c.J))].filter(o => o && o.isObject3D));
  function snap() { return fx.all.map(c => { const L = jl(c), a = new Float32Array(4 + L.length * 7); a[0] = c.root.position.x; a[1] = c.root.position.y; a[2] = c.root.position.z; a[3] = c.root.rotation.y;
    L.forEach((o, k) => { const b = 4 + k * 7; a[b] = o.position.x; a[b + 1] = o.position.y; a[b + 2] = o.position.z; a[b + 3] = o.quaternion.x; a[b + 4] = o.quaternion.y; a[b + 5] = o.quaternion.z; a[b + 6] = o.quaternion.w; }); return a; }); }
  function restore(st) { fx.all.forEach((c, i) => { const a = st[i], L = jl(c); c.root.position.set(a[0], a[1], a[2]); c.root.rotation.y = a[3];
    L.forEach((o, k) => { const b = 4 + k * 7; o.position.set(a[b], a[b + 1], a[b + 2]); o.quaternion.set(a[b + 3], a[b + 4], a[b + 5], a[b + 6]); }); }); }
  function rpEnd() { if (!fx || !fx.rp) return; restore(fx.rp.live); fx.rp = null; fx.ov && fx.ov.classList.remove('on'); }
  const replaying = () => !!(fx && (fx.rp || (fx.koRT != null && !fx.rpDone)));
  function fightRender(canvas, v, dt) {
    if (!fx) return;
    if (!fit(fx.r, fx.cam, canvas, 1.75)) return;
    const rdt = dt;
    if (fx.stop > 0) { fx.stop -= dt; dt *= .06; } else if (fx.slow > 0) { fx.slow -= dt; dt *= .35; }
    fx.t += dt; const t = fx.t;
    fx.rt += rdt;
    let ground = false;
    for (let i = 0; i < 2; i++) {
      v.x[i] += (v.tx[i] - v.x[i]) * Math.min(1, dt * 9);
      if (fx.walk && (i === fx.walk.who || !fx.wd[i])) continue;
      const name = PNAME.get(v.tp[i]) || 'guard'; if (['bottom', 'top', 'gnpUp', 'gnpDn', 'subTop', 'ko'].includes(name)) ground = true;
      const c = fx.chars[i];
      c.root.position.set((v.x[i] - 450) / 70, 0, 0); c.root.rotation.y = v.fc[i] > 0 ? PI / 2 : -PI / 2;
      { const sp = name === 'sbk' || name === 'shk' || name === 'sbf'; if (c.cur && c.wasSpin && !sp) c.cur.ry -= 2 * PI; c.wasSpin = sp; } // spins carry on round instead of unwinding
      applyPose(c, POSE3[name] || GD, Math.min(1, dt * (c.wasSpin ? 16 : 13)));
      if (name === 'guard') { c.J.body.position.y += Math.sin(t * 6 + i * 2) * .012; c.J.body.rotation.y += Math.sin(t * 2.1 + i) * .05; }
      const rc = fx.react[i];
      if (rc) {
        rc.t += dt; const k = rc.amp * Math.exp(-rc.t * 5.5) * Math.min(1, rc.t / .035);
        if (k < .01 && rc.t > .2) fx.react[i] = null;
        else if (rc.zone === 'head' || rc.zone === 'ground') { c.J.head.rotation.x -= .75 * k; c.J.head.rotation.z += .35 * k * rc.dir; c.J.chest.rotation.x -= .22 * k; c.J.chest.rotation.y += .25 * k * rc.dir; }
        else if (rc.zone === 'body') { c.J.chest.rotation.x += .55 * k; c.J.spine.rotation.x += .3 * k; c.J.head.rotation.x += .2 * k; c.J.body.position.y -= .05 * k; }
        else { c.J.body.position.y -= .1 * k; c.J.lK.rotation.x += .7 * k; c.J.body.rotation.z += .12 * k * rc.dir; }
        if (rc.zone !== 'ground') c.root.position.x += rc.dir * .1 * k;
      }
    }
    if (fx.walk) walkStep(v, rdt);
    if (fx.ph) { fx.ph.uniforms.t.value = fx.t; fx.ph.uniforms.on.value = fx.walk ? 1 : .22; }
    // referee keeps his distance, rushes in on a KO
    if (fx.ref) {
      const ko = v.tp.some(p => p === POSES.ko), mx = (v.x[0] + v.x[1]) / 140 - 450 / 70;
      const tx = ko ? (v.x[v.tp[0] === POSES.ko ? 0 : 1] - 450) / 70 : mx + Math.sin(t * .3) * .6, tz = ko ? -.7 : -1.9;
      const rr = fx.ref; rr.root.position.x += (tx - rr.root.position.x) * Math.min(1, dt * (ko ? 4 : 1.2)); rr.root.position.z += (tz - rr.root.position.z) * Math.min(1, dt * (ko ? 4 : 1.2));
      rr.root.rotation.y = Math.atan2(mx - rr.root.position.x, -rr.root.position.z) ;
      applyPose(rr, POSE3[ko ? 'refStop' : 'stand'], Math.min(1, dt * 6));
    }
    // impacts -> reactions, hit-stop, sweat/blood, camera punch, sound
    const koNow = v.tp.some(p => p === POSES.ko);
    if (koNow && fx.koRT == null) fx.koRT = fx.rt;
    if (!fx.rp) {
      if (fx.koRT != null && !fx.rpDone && fx.rt - fx.koRT > 1.5 && !v.intro) {
        const t0 = fx.koRT - 2.4, t1 = fx.koRT + .6, fr = fx.rec.filter(f => f.t >= t0 && f.t <= t1);
        fx.rpDone = true;
        if (fr.length > 20) { const L = fx.chars.findIndex((c, i) => v.tp[i] === POSES.ko); fx.rp = { fr, pt: fr[0].t, i: 0, t1: fr[fr.length - 1].t, live: snap(), side: R() < .5 ? 1 : -1, L: L < 0 ? 1 : L }; fx.ov.classList.add('on'); fx.parts.forEach(p => p.life = Math.min(p.life, .01)); }
      }
    }
    if (fx.rp) {
      const rp = fx.rp, i0 = rp.i; rp.pt += rdt * .45;
      while (rp.i < rp.fr.length - 1 && rp.fr[rp.i + 1].t <= rp.pt) rp.i++;
      restore(rp.fr[rp.i].s);
      for (let k = i0 + 1; k <= rp.i; k++) if (rp.fr[k].h) hitFx(rp.fr[k].h, false);
      if (rp.pt >= rp.t1) rpEnd();
    }
    if (v.hit3 && !fx.rp) { const h = v.hit3; v.hit3 = null; fx.lastHit = h; hitFx(h, true); }
    else if (fx.rp) v.hit3 = null;
    if (!fx.rp) { fx.rec.push({ t: fx.rt, s: snap(), h: fx.lastHit || null }); fx.lastHit = null; while (fx.rec.length && fx.rec[0].t < fx.rt - 4.5) fx.rec.shift(); }
    { const sw = Math.min(1, .12 + fx.rt / 160); fx.chars.forEach((c, i) => HK.wear(c, sw, fx.dmg[i])); }
    fx.flash.intensity = Math.max(0, fx.flash.intensity - dt * 70);
    fx.hype = Math.max(.04, (fx.hype || 0) - rdt * .35);
    for (const cr of fx.scene.userData.crowds || []) HK.crowdUpdate(cr, fx.t, rdt, fx.hype);
    fx.kick = Math.max(0, fx.kick - dt * 3.5);
    v.sparks.length = 0;
    fx.parts = fx.parts.filter(p => {
      p.life -= dt;
      if (p.life <= 0) { fx.scene.remove(p.m); p.m.material.dispose(); if (p.m.geometry !== GEO.sph) p.m.geometry.dispose(); return false; }
      if (p.ring) { const k = 1 - p.life / p.max; p.m.scale.setScalar(.05 + k * p.grow); p.m.material.opacity = (1 - k) * .7; }
      else if (p.conf) { p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * .7 * dt; if (p.m.position.y < .01) p.v.set(0, 0, 0); }
      else if (p.v) {
        p.v.y -= 9 * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = Math.min(1, p.life * 3);
        if (p.m.position.y < .02 && p.v.y < 0) { // hit the mat
          if (p.blood && fx.decals.length < 40) { const dcl = new T.Mesh(new T.CircleGeometry(rf(.02, .05), 10), new T.MeshBasicMaterial({ color: '#5e0707', transparent: true, opacity: .85, depthWrite: false })); dcl.rotation.x = -PI / 2; dcl.position.set(p.m.position.x, .012, p.m.position.z); fx.scene.add(dcl); fx.decals.push(dcl); }
          p.life = 0;
        }
      }
      return true;
    });
    // crowd camera flashes
    for (const fl of fx.flashes) { if (fl.material.opacity > 0) fl.material.opacity -= dt * 6; else if (R() < .01) { const p = pick(fx.per); fl.position.set(p[0], p[1] + 1.1, p[2]); fl.material.opacity = 1; } }
    // TV camera
    const mid = ((v.x[0] + v.x[1]) / 2 - 450) / 70;
    fx.ang += (Math.sin(t * .12) * .45 - fx.ang) * dt;
    const ko = v.tp.some(p => p === POSES.ko);
    const dist = ko ? 3.6 : ground ? 5.2 : 6.3, hgt = ko ? 2.2 : ground ? 3.1 : 3.4;
    const sh = v.shake ? rf(-v.shake, v.shake) * .006 : 0; v.shake = Math.max(0, (v.shake || 0) - dt * 60);
    if (!v.intro && !fx.rp) { fx.shotT -= rdt; if (fx.shotT <= 0) { fx.shot = ko ? 'tight' : ground ? pick(['main', 'high', 'main']) : pick(['main', 'main', 'tight', 'low', 'high']); fx.shotT = rf(4, 8); fx.cut = true; } }
    const SH = { main: [dist, hgt, ground ? .5 : 1.05, 0], tight: [dist * .58, ko ? 1.6 : 1.75, ground || ko ? .45 : 1.3, .25], low: [3.6, .8, 1.25, .6], high: [3.3, 6.2, .35, -.2] }[fx.shot] || [dist, hgt, 1.05, 0];
    const want = new T.Vector3(mid + Math.sin(fx.ang + SH[3]) * SH[0], SH[1] + sh, Math.cos(fx.ang + SH[3]) * SH[0]);
    if (fx.walk && fx.walk.who >= 0) { // ring walk: tracking shots
      const W = fx.walk, c = fx.chars[W.who], P0 = c.root.position, p = Math.min(1, W.t / W.dur), d = new T.Vector3(Math.sin(c.root.rotation.y), 0, Math.cos(c.root.rotation.y));
      let cp, lk;
      if (p < .42) { cp = P0.clone().addScaledVector(d, 2.5).add(new T.Vector3(.55, 1.55, 0)); lk = P0.clone().add(new T.Vector3(0, 1.45, 0)); }
      else if (p < .8) { cp = P0.clone().addScaledVector(d, -2.9).add(new T.Vector3(1.3, 2.4, 0)); lk = P0.clone().addScaledVector(d, 3).add(new T.Vector3(0, 1.1, 0)); }
      else { cp = new T.Vector3(3.6, 3.3, -7.2); lk = P0.clone().add(new T.Vector3(0, 1.2, 0)); }
      fx.cam.position.lerp(cp, Math.min(1, rdt * 2.6)); fx.cam.lookAt(lk);
    } else if (v.intro) { // walkout / introductions camera
      const i = v.intro.who, c = fx.chars[i < 0 ? 0 : i], hp = new T.Vector3(); c.hd.getWorldPosition(hp);
      if (i >= 0) { const s = i === 0 ? 1 : -1; want.set(hp.x + s * 1.25, hp.y - .05, .9 + Math.sin(t * .4) * .2); }
      else want.set(Math.sin(t * .35) * 6.5, 3.8, Math.cos(t * .35) * 6.5);
      fx.cam.position.lerp(want, Math.min(1, rdt * (i >= 0 ? 3 : 1.5))); fx.cam.lookAt(i >= 0 ? hp.x : 0, i >= 0 ? hp.y - .1 : 1, 0);
    } else if (fx.rp) { // replay: slow orbit, low and tight on the fighter being knocked out
      const rp = fx.rp, c = fx.chars[rp.L], o = fx.chars[1 - rp.L], hp = new T.Vector3(), op = new T.Vector3(); c.hd.getWorldPosition(hp); o.hd.getWorldPosition(op);
      const a = rp.side * (.9 + (rp.pt - rp.fr[0].t) * .22), cx = (hp.x + op.x) / 2;
      fx.cam.position.set(cx + Math.sin(a) * 2.5, 1.15, Math.cos(a) * 2.5); fx.cam.lookAt(cx, Math.max(.6, (hp.y + op.y) / 2 - .1), 0);
    } else {
      if (fx.cut) { fx.cam.position.copy(want); fx.cut = false; } else fx.cam.position.lerp(want, Math.min(1, rdt * 2.5));
    }
    fx.cam.fov = (fx.rp ? 34 : 40) - fx.kick * 5; fx.cam.updateProjectionMatrix();
    if (!v.intro && !fx.rp) fx.cam.lookAt(mid + sh, SH[2], 0);
    // celebration: confetti + belt
    if (v.celebrate && !fx.celeb) {
      fx.celeb = true; const w = fx.chars[v.celebrate.w];
      if (v.celebrate.title) {
        const belt = new T.Group(), gold = mat('#e8c547', .25, { metalness: 1 });
        belt.add(new T.Mesh(new T.TorusGeometry(.17, .035, 8, 24), mat('#1a1a1a', .5))); const plate = new T.Mesh(new T.CylinderGeometry(.09, .09, .02, 20), gold); plate.rotation.x = PI / 2; plate.position.z = .17; belt.add(plate);
        belt.rotation.x = PI / 2; belt.scale.set(1, 1.15, 1); belt.position.y = .98; w.root.add(belt);
      }
      for (let k = 0; k < (v.celebrate.title ? 220 : 90); k++) { const m = new T.Mesh(new T.PlaneGeometry(.05, .03), new T.MeshBasicMaterial({ color: pick(['#e8c547', '#ffffff', '#d2453a', '#4aa3ff']), side: T.DoubleSide, transparent: true })); m.position.set(rf(-4, 4), rf(6, 9), rf(-4, 4)); fx.scene.add(m); fx.parts.push({ m, v: new T.Vector3(rf(-.3, .3), rf(-1.2, -.6), rf(-.3, .3)), life: 6, max: 6, conf: true, spin: rf(2, 6) }); }
      sfx.roar(); fx.hype = 3;
    }
    if (HK.ready) { if (!fx.scene.environment) fx.scene.environment = HK.env(fx.r); HK.syncAll(fx.scene); } POST(fx.r, fx.scene, fx.cam, .45);
    // overlay banners
    const bn = document.getElementById('fban'), sb = document.getElementById('fsub');
    if (bn) { if (v.banner && v.banner.life > 0) { v.banner.life -= dt; bn.textContent = v.banner.t; bn.style.opacity = 1; } else bn.style.opacity = 0; }
    if (sb) { if (v.sub) { sb.textContent = (v.sub.ok ? 'TAP! ' : '') + v.sub.t; sb.style.opacity = 1; sb.style.background = v.sub.ok ? '#b3261e' : 'rgba(0,0,0,.7)'; } else sb.style.opacity = 0; }
  }

  // ================= TITLE SCREEN =================
  const tt = { r: null };
  function titleRender(canvas, dt) {
    if (!tt.r) {
      tt.r = mkRenderer(canvas, { shadow: true, exp: 1.25 });
      const sc = tt.scene = new T.Scene(); sc.background = new T.Color('#060509'); sc.fog = new T.FogExp2('#060509', .075);
      tt.cam = new T.PerspectiveCamera(32, 1, .1, 60);
      sc.add(new T.AmbientLight(0xffffff, .12));
      const key = new T.SpotLight(0xfff1dc, 4, 0, .38, .7, 1); key.position.set(0, 9, 1.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key); sc.add(key.target);
      const rimA = new T.DirectionalLight(0xff3a2a, 1.6); rimA.position.set(-4, 2.5, -3); sc.add(rimA);
      const rimB = new T.DirectionalLight(0x3a7bff, 1.2); rimB.position.set(4, 2, -3); sc.add(rimB);
      const fl = new T.Mesh(new T.CircleGeometry(14, 48), mat('#0c0b0f', .35, { metalness: .4 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; sc.add(fl);
      octagon(sc, 4.4, 'MMA MANAGER', 'MMA');
      // volumetric cone
      const cone = new T.Mesh(new T.ConeGeometry(2.6, 9, 32, 1, true), new T.MeshBasicMaterial({ color: '#ffe6c0', transparent: true, opacity: .05, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); cone.position.set(0, 4.5, .7); sc.add(cone);
      // dust motes
      const n = 260, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rf(-2.5, 2.5); p[i * 3 + 1] = rf(0, 6); p[i * 3 + 2] = rf(-2, 3); }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); tt.dust = new T.Points(g, new T.PointsMaterial({ color: '#ffe9c8', size: .025, transparent: true, opacity: .55, depthWrite: false })); sc.add(tt.dust);
      tt.t = 0; tt.hk = null;
    }
    if (!fit(tt.r, tt.cam, canvas, 2)) return;
    if (!tt.c || (HK.ready && tt.hk !== true)) {
      if (tt.c) { tt.scene.remove(tt.c.root); disposeObj(tt.c.root); }
      const look = { skin: pick(SKIN), hair: pick(HAIR), shorts: pick(['#b3261e', '#111', '#1d3f9a', '#e8c547']) };
      tt.c = makeChar(look, { h: 1.82, bulk: 1.1, fat: .1, mus: .85, fid: 'title' + Math.floor(R() * 1e6), gloves: '#111' }); tt.c.root.rotation.y = .35; tt.scene.add(tt.c.root); tt.hk = HK.ready;
    }
    tt.t += dt; const t = tt.t, seq = ['guard', 'jab', 'cross', 'guard', 'hook', 'guard', 'upper', 'guard', 'guard'];
    const ph = Math.floor(t * 2.6) % seq.length; applyPose(tt.c, POSE3[seq[ph]], Math.min(1, dt * 14));
    tt.c.J.body.position.y += Math.sin(t * 5) * .012; tt.c.root.position.x = Math.sin(t * .7) * .1;
    const p = tt.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * .08; if (y > 6) y = 0; p.setY(i, y); } p.needsUpdate = true;
    const a = Math.sin(t * .12) * .25 - .15;
    tt.cam.position.set(Math.sin(a) * 3.3 - 1.1, 1.3, Math.cos(a) * 3.3); tt.cam.lookAt(-1.05, 1.12, 0);
    if (HK.ready) { if (!tt.scene.environment) tt.scene.environment = HK.env(tt.r); HK.syncAll(tt.scene); } POST(tt.r, tt.scene, tt.cam, .3);
  }
  function titleDispose() { if (!tt.r) return; disposeObj(tt.scene); tt.r.dispose(); tt.r.forceContextLoss?.(); tt.r = null; tt.c = null; }
  function fightDispose() { if (!fx) return; sfx.stop(); disposeObj(fx.scene); fx.r.dispose(); fx.r.forceContextLoss?.(); fx = null; }

  return { ok: true, walk: (i, n, c) => walk(i, n, c), canWalk: () => !!(fx && fx.tun), sfx, titleRender, titleDispose, gymInit, gymRender, gymLabels, heroRender, artRender, portrait, fightInit, fightRender, fightDispose, replaying, replayStop: rpEnd };
})();
