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
  // Leak guard: a WebGLRenderer hangs a 'dispose' listener on every geometry/material/texture/target it uploads. Shared module-level
  // objects (post-fx materials, shared geometries, cached textures) then keep every old renderer (and its GL state) alive forever.
  // Record which listeners each renderer adds and strip them when it is disposed.
  let curR = null;
  if (!T.EventDispatcher.prototype._r3dLG) { const ED = T.EventDispatcher.prototype, add = ED.addEventListener; ED._r3dLG = 1;
    ED.addEventListener = function (type, l) { if (type === 'dispose' && curR) (curR._dl || (curR._dl = [])).push([new WeakRef(this), l]); return add.call(this, type, l); }; }
  function trackR(r) {
    for (const k of ['render', 'compile', 'setRenderTarget', 'initTexture', 'copyFramebufferToTexture']) { const f = r[k]; if (typeof f !== 'function') continue; r[k] = function () { const p = curR; curR = r; try { return f.apply(this, arguments); } finally { curR = p; } }; }
    const d = r.dispose; r.dispose = function () { d.apply(this, arguments); for (const [w, l] of r._dl || []) { const o = w.deref(); o && o.removeEventListener('dispose', l); } r._dl = null; };
    return r;
  }
  function mkRenderer(canvas, o = {}) {
    const r = trackR(new T.WebGLRenderer({ canvas, antialias: o.aa !== false, alpha: !!o.alpha, preserveDrawingBuffer: !!o.keep, powerPreference: 'high-performance' }));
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
    const comp = sm({ t: { value: null }, b: { value: null }, s: { value: .7 }, g: { value: 0 } }, 'uniform sampler2D t; uniform sampler2D b; uniform float s; uniform float g; varying vec2 vUv;\nfloat h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nvoid main(){ vec2 q = vUv - .5; vec2 ca = q * dot(q, q) * .012; vec3 c = vec3(texture2D(t, vUv + ca).r, texture2D(t, vUv).g, texture2D(t, vUv - ca).b) + texture2D(b, vUv).rgb * s; c *= 1. - dot(q, q) * .55; c *= 1. + (h(vUv * 917. + g) - .5) * .05; gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n  vec3 o = gl_FragColor.rgb; float L = dot(o, vec3(.2126, .7152, .0722)); o = mix(vec3(L), o, 1.08); o += mix(vec3(-.012, .0, .02), vec3(.025, .01, -.015), smoothstep(.1, .8, L)); o = mix(o, o * o * (3. - 2. * o), .22); gl_FragColor.rgb = clamp(o, 0., 1.);\n}');
    const sz = new T.Vector2();
    const ok = r => !LOWGFX && r.capabilities.isWebGL2 && !r._noPost && !!r.extensions.get('EXT_color_buffer_float');
    function pass(r, m, tgt) { quad.material = m; r.setRenderTarget(tgt); r.render(qs, cam); }
    function release(r) { // drop this renderer's bloom targets and our uniforms' references to them (they kept the whole old GL context alive)
      if (r && r._bl) { [r._bl.m, r._bl.a, r._bl.b].forEach(x => x.dispose()); r._bl = null; }
      bright.uniforms.t.value = blur.uniforms.t.value = comp.uniforms.t.value = comp.uniforms.b.value = null;
    }
    draw.release = release;
    return draw;
    function draw(r, scene, camera, str = .7) {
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
    if (c.hm && typeof RBF !== "undefined" && RBF.ok !== false && !o.outfit && !o.shirt && !o.noRB) { try { RBF.attach(c, look, o); } catch (e) { console.error(e); } } // scanned realistic body over the hidden rig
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
    head: P(GD, { rH: [-1.9, 0, .7], rK: [.15, 0, 0], lH: [.05, 0, .05], lK: [.1, 0, 0], sp: [-.42, 0, 0], ry: -.9, h: 1.03 }),
    leg: P(GD, { rH: [-.9, 0, .55], rK: [.25, 0, 0], lK: [.15, 0, 0], sp: [-.12, 0, 0], ry: -.8 }),
    body: P(GD, { rH: [-1.45, 0, .65], rK: [.2, 0, 0], lK: [.12, 0, 0], sp: [-.25, 0, 0], ry: -.85 }),
    sbk: P(GD, { rH: [1.25, 0, .05], rK: [.1, 0, 0], lK: [.2, 0, 0], lH: [-.15, 0, 0], sp: [.5, 0, 0], ch: [.1, 0, 0], hd: [-.5, 0, 0], ry: 3.0, h: .96 }),
    shk: P(GD, { rH: [-1.75, 0, 1.15], rK: [.05, 0, 0], lK: [.15, 0, 0], sp: [-.45, 0, 0], ry: 2.5, h: 1.02 }),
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
  POSE3.cardA = P(POSE3.walkA, { lS: POSE3.win.lS, lE: [-.5, 0, 0], rS: POSE3.win.rS, rE: [-.5, 0, 0] });
  POSE3.cardB = P(POSE3.walkB, { lS: POSE3.win.lS, lE: [-.5, 0, 0], rS: POSE3.win.rS, rE: [-.5, 0, 0] });
  POSE3.mic = P(POSE3.stand, { rS: [-1.25, 0, .35], rE: [-1.9, 0, 0], lS: [-.5, 0, .5], lE: [-.6, 0, 0], hd: [-.05, 0, 0] });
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
  // ---------- venue kit: invented sponsors, static batching, arcs ----------
  const HI = !LOWGFX;
  const SPONS = [['KORVAX', 'ENERGY', '#ff3b2f', 0], ['GRITLINE', 'APPAREL', '#f2f2f2', 1], ['MAKO', 'FUEL', '#2fb4ff', 2], ['PEAKFORM', 'NUTRITION', '#7ad13b', 3], ['ORBITAL', 'MOBILE', '#b06bff', 4], ['HALDEN', 'WATCHES', '#e8c547', 5], ['STORMCREST', 'AUTO', '#ff8a1f', 6], ['BRAWLR', 'FIGHT APP', '#ff2f7a', 7]];
  function logo(c, s, x, y, h, maxW, mono) { // original sponsor mark: icon + italic wordmark + spaced tagline
    const [n, sub, col, ic] = s; c.save(); c.translate(x, y); c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = `italic 900 ${h}px Arial Black, Arial, sans-serif`; const tw = c.measureText(n).width, iw = h * 1.05, W = iw + h * .3 + tw;
    if (maxW && W > maxW) c.scale(maxW / W, maxW / W);
    c.translate(-W / 2, 0); const k = mono || col; c.fillStyle = k; c.strokeStyle = k; c.lineWidth = h * .13; c.lineJoin = 'round';
    const a = iw, b = h / 2; c.beginPath();
    if (ic === 0) { c.moveTo(a * .6, -b); c.lineTo(a * .1, b * .15); c.lineTo(a * .48, b * .15); c.lineTo(a * .3, b); c.lineTo(a * .92, -b * .25); c.lineTo(a * .52, -b * .25); c.closePath(); c.fill(); }
    else if (ic === 1) { for (let i = 0; i < 3; i++) { c.moveTo(a * (.1 + i * .3), b); c.lineTo(a * (.3 + i * .3), -b); c.lineTo(a * (.45 + i * .3), -b); c.lineTo(a * (.25 + i * .3), b); } c.fill(); }
    else if (ic === 2) { c.moveTo(0, b * .8); c.quadraticCurveTo(a * .55, -b * .2, a * .45, -b); c.quadraticCurveTo(a * .85, b * .1, a, b * .8); c.closePath(); c.fill(); }
    else if (ic === 3) { c.moveTo(0, b); c.lineTo(a * .38, -b * .55); c.lineTo(a * .55, -b * .1); c.lineTo(a * .72, -b); c.lineTo(a, b); c.closePath(); c.fill(); }
    else if (ic === 4) { c.ellipse(a / 2, 0, a * .5, b * .45, -.35, 0, 7); c.stroke(); c.beginPath(); c.arc(a / 2, 0, b * .42, 0, 7); c.fill(); }
    else if (ic === 5) { c.moveTo(a / 2, -b); c.lineTo(a, 0); c.lineTo(a / 2, b); c.lineTo(0, 0); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(a / 2, -b * .45); c.lineTo(a * .73, 0); c.lineTo(a / 2, b * .45); c.lineTo(a * .27, 0); c.fill(); }
    else if (ic === 6) { for (const o of [0, .42]) { c.moveTo(a * o, -b); c.lineTo(a * (o + .3), -b); c.lineTo(a * (o + .58), 0); c.lineTo(a * (o + .3), b); c.lineTo(a * o, b); c.lineTo(a * (o + .28), 0); c.closePath(); } c.fill(); }
    else { for (let i = 0; i < 16; i++) { const q = i / 16 * PI * 2, r = i % 2 ? b * .45 : b; c.lineTo(a / 2 + Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fill(); }
    c.fillText(n, iw + h * .3, 0);
    c.font = `700 ${h * .3}px Arial, sans-serif`; c.globalAlpha *= .85; c.fillText(sub.split('').join(' '), iw + h * .34, h * .66);
    c.restore(); return W;
  }
  const NIX = new WeakMap(), nix = g => g.index ? (NIX.get(g) || (NIX.set(g, g.toNonIndexed()), NIX.get(g))) : g;
  // bake many primitives sharing one material into a single mesh: items = [geo, pos, scale, rot(euler array | quaternion), colour]
  function bake(parent, m, items, shadow = false) {
    const bg = mergeGeo(items); if (bg.attributes.color) m.vertexColors = true;
    const o = new T.Mesh(bg, m); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o;
  }
  function mergeGeo(items) {
    const P = [], N = [], U = [], C = []; let hc = false;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), nm = new T.Matrix3(), v = new T.Vector3(), s3 = new T.Vector3(), col = new T.Color();
    for (const [g0, p, s, r, c] of items) {
      const g = nix(g0); if (r && r.isQuaternion) q.copy(r); else q.setFromEuler(e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, (r && r[3]) || 'XYZ'));
      m4.compose(v.set(p[0], p[1], p[2]), q, s ? s3.set(s[0], s[1], s[2]) : s3.set(1, 1, 1)); nm.getNormalMatrix(m4);
      const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
      if (c != null) { hc = true; col.set(c); } else col.setRGB(1, 1, 1);
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m4); P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        U.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0); C.push(col.r, col.g, col.b);
      }
    }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    if (hc) bg.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return bg;
  }
  // arc strip in ringPts convention (x = cos a, z = sin a): vertical when y0 != y1, flat when r0 != r1
  function arcGeo(r0, r1, y0, y1, a0, a1, n) {
    const P = [], N = [], U = [];
    for (let i = 0; i < n; i++) {
      const A = a0 + (a1 - a0) * i / n, B = a0 + (a1 - a0) * (i + 1) / n;
      const q = [[A, 0], [B, 0], [B, 1], [A, 1]].map(([a, k]) => [Math.cos(a) * (r0 + (r1 - r0) * k), y0 + (y1 - y0) * k, Math.sin(a) * (r0 + (r1 - r0) * k), a, k]);
      for (const j of [0, 2, 1, 0, 3, 2]) { const [x, y, z, a, k] = q[j]; P.push(x, y, z); if (y0 === y1) N.push(0, 1, 0); else N.push(-Math.cos(a), 0, -Math.sin(a)); U.push((a - a0) / (a1 - a0), k); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g;
  }
  const anim = (scene, f) => (scene.userData.anim || (scene.userData.anim = [])).push(f);
  const glow = (c, k = 1, x = {}) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), ...x });
  const qLook = (from, to) => new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3().subVectors(to, from).normalize());
  function soft(c0 = 'rgba(255,255,255,1)') { return ctex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); }
  function haze(scene, list) { // soft additive sprites hanging in the light: cheap atmosphere
    if (!HI) return; const tx = soft();
    const S = list.map(([x, y, z, s, c, o]) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.set(s, s * .6, 1); sp.renderOrder = 4; scene.add(sp); return sp; });
    anim(scene, t => S.forEach((s, i) => { s.material.rotation = Math.sin(t * .05 + i) * .3; s.position.x += Math.sin(t * .1 + i * 2) * .002; }));
  }
  function updBeam(b, from, to, rad) { const d = new T.Vector3().subVectors(to, from), L = d.length(); b.position.copy(from); b.scale.set(rad, L, rad); b.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize()); }
  // ---------- canvas mat: weave, promo logo, invented sponsors, scuffs ----------
  function canvasTop(text, sub, col = '#b3261e') {
    return ctex(1024, 1024, (c, w, h) => {
      const cx = w / 2, cy = h / 2;
      c.fillStyle = '#e2ddd1'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(90,80,60,${.025 + R() * .02})`; c.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 3) { c.fillStyle = `rgba(90,80,60,${.015 + R() * .015})`; c.fillRect(x, 0, 1, h); }
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(120,95,70,${R() * .045})`; c.beginPath(); c.arc(R() * w, R() * h, 10 + R() * 70, 0, 7); c.fill(); }
      const oct = r => { c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * PI / 4; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.closePath(); };
      // apron zone just inside the fence: promo colour band + dark keyline
      c.save(); oct(w * .5); c.clip(); c.fillStyle = col; c.globalAlpha = .9; oct(w * .5); c.fill(); c.globalAlpha = 1; c.fillStyle = '#e2ddd1'; oct(w * .455); c.fill(); c.restore();
      c.strokeStyle = 'rgba(15,15,15,.85)'; c.lineWidth = 6; oct(w * .452); c.stroke();
      c.font = 'italic 900 22px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8; c.save(); c.translate(cx + Math.cos(a) * w * .448, cy + Math.sin(a) * w * .448); c.rotate(a + PI / 2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(text.toUpperCase(), 0, 4, 330); c.restore(); }
      // corner patches
      for (const [k, cc] of [[1, '#c0261d'], [5, '#1f4fd1']]) { const a = k * PI / 4; c.fillStyle = cc; c.beginPath(); c.arc(cx + Math.cos(a) * w * .44, cy + Math.sin(a) * w * .44, 30, 0, 7); c.fill(); }
      // sponsor logos around the canvas, reading outwards
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8, s = SPONS[k % SPONS.length]; if (k % 4 === 1) continue; c.save(); c.translate(cx + Math.cos(a) * w * .345, cy + Math.sin(a) * w * .345); c.rotate(a + PI / 2); c.globalAlpha = .82; logo(c, s, 0, 0, 34, 230, k % 2 ? '#1b1b1f' : null); c.restore(); }
      // centre logo
      const g = c.createRadialGradient(cx, cy, 20, cx, cy, 170); g.addColorStop(0, col); g.addColorStop(1, new T.Color(col).multiplyScalar(.55).getStyle());
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 165, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, 150, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 138, 0, 7); c.stroke();
      c.fillStyle = '#fff'; c.font = 'italic 900 64px Arial Black, Arial, sans-serif'; c.fillText((sub || 'MMA').toUpperCase(), cx, cy - 6, 250);
      c.font = '700 20px Arial, sans-serif'; c.fillText('★  FIGHT NIGHT  ★', cx, cy + 50);
      c.fillStyle = 'rgba(25,25,28,.6)'; c.font = 'italic 900 60px Arial Black, Arial, sans-serif';
      c.fillText(text.toUpperCase(), cx, cy - 245, 560); c.save(); c.translate(cx, cy + 245); c.rotate(PI); c.fillText(text.toUpperCase(), 0, 0, 560); c.restore();
      // scuffs, footwork arcs, sweat and dried blood
      c.lineCap = 'round';
      for (let i = 0; i < 90; i++) { const r = 60 + R() * 330, a = R() * 7; c.strokeStyle = `rgba(60,55,50,${.03 + R() * .06})`; c.lineWidth = 2 + R() * 9; c.beginPath(); c.arc(cx, cy, r, a, a + R() * .3); c.stroke(); }
      for (let i = 0; i < 25; i++) { c.fillStyle = `rgba(110,100,90,${.05 + R() * .06})`; c.beginPath(); c.ellipse(cx + (R() - .5) * 560, cy + (R() - .5) * 560, 6 + R() * 22, 3 + R() * 9, R() * 3, 0, 7); c.fill(); }
      for (let i = 0; i < 5; i++) { const bx = cx + (R() - .5) * 520, by = cy + (R() - .5) * 520; for (let j = 0; j < 7; j++) { c.fillStyle = `rgba(${95 + R() * 30},12,12,${.25 + R() * .3})`; c.beginPath(); c.arc(bx + (R() - .5) * 30, by + (R() - .5) * 30, 1.5 + R() * 6 * (j ? .6 : 1.4), 0, 7); c.fill(); } }
    });
  }
  let CAGE = null;
  function cageTex() {
    if (CAGE) return CAGE;
    CAGE = { chain: ctex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineCap = 'round';
      for (const [lw, s] of [[9, 'rgba(20,20,22,.9)'], [5, '#9a9ea4'], [2, '#e6e8ea']]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.moveTo(-w / 2, h / 2); c.lineTo(0, h); c.moveTo(w / 2, -h / 2); c.lineTo(w, 0); c.stroke(); } }) };
    CAGE.chain.wrapS = CAGE.chain.wrapT = T.RepeatWrapping; CAGE.chain._shared = true; return CAGE;
  }
  function padTex(name, col, dark = '#0b0b0d') { // fence rail / skirt pad print
    return ctex(1024, 64, (c, w, h) => { c.fillStyle = dark; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5);
      c.font = 'italic 900 30px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4f4f4'; c.fillText(name.toUpperCase(), w * .3, h / 2 + 1, 520);
      logo(c, SPONS[(name.length) % SPONS.length], w * .78, h / 2 - 4, 24, 300); });
  }
  function octagon(parent, R, name, sub, o = {}) {
    const g = grp(parent), col = o.col || P_col(name);
    const topT = canvasTop(name, sub, col);
    const fl = new T.Mesh(new T.CylinderGeometry(R, R, .25, 8), [mat('#151515'), new T.MeshStandardMaterial({ map: topT, roughness: .92, color: '#7a766f' }), mat('#111')]);
    fl.rotation.y = PI / 8; fl.position.y = -.125; fl.receiveShadow = true; g.add(fl);
    const apT = ctex(1024, 64, (c, w, h) => { c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, 0, w, 4); for (let k = 0; k < 4; k++) logo(c, SPONS[(k * 3 + name.length) % SPONS.length], w / 8 + k * w / 4, h / 2, 26, 230); });
    apT.wrapS = T.RepeatWrapping; apT.repeat.set(4, 1);
    const ap = new T.Mesh(new T.CylinderGeometry(R + .9, R + 1.1, .2, 8, 1, false), [new T.MeshStandardMaterial({ map: apT, roughness: .6 }), mat('#121214', .55), mat('#101010')]); ap.rotation.y = PI / 8; ap.position.y = -.2; ap.receiveShadow = true; g.add(ap);
    const tx = cageTex(), chain = new T.MeshStandardMaterial({ map: tx.chain, transparent: true, alphaTest: .35, side: T.DoubleSide, roughness: .35, metalness: .7, color: '#c8c8c8' });
    const H = o.fh || 1.75, vs = []; for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8 + PI / 8; vs.push([Math.cos(a) * R, Math.sin(a) * R]); }
    const len = Math.hypot(vs[1][0] - vs[0][0], vs[1][1] - vs[0][1]);
    const railM = new T.MeshStandardMaterial({ map: padTex(name, col), roughness: .55 }), skirtM = new T.MeshStandardMaterial({ map: padTex(sub || name, col, '#121215'), roughness: .6 });
    const chainI = [], railI = [], skirtI = [], postI = [], metI = [];
    const pg = new T.PlaneGeometry(1, 1); pg.attributes.uv.array.forEach((u, i, a) => { a[i] = u * (i % 2 ? H * 6 : len * 6); });
    for (let i = 0; i < 8; i++) {
      const [x1, z1] = vs[i], [x2, z2] = vs[(i + 1) % 8], ry = -Math.atan2(z2 - z1, x2 - x1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      postI.push([GEO.cyl, [x1, H / 2 + .05, z1], [.075, H + .1, .075], null, '#1a1a1c']);
      postI.push([GEO.cyl, [x1, H * .55, z1], [.13, H * .78, .13], null, '#0c0c0e'], [GEO.cyl, [x1, H * .94, z1], [.135, .05, .135], null, col], [GEO.cyl, [x1, H * .16, z1], [.135, .05, .135], null, col]);
      if (o.skip && o.skip.includes(i)) continue;
      chainI.push([pg, [mx, H / 2 + .05, mz], [len, H, 1], [0, ry, 0]]);
      railI.push([GEO.box, [mx, H + .09, mz], [len - .2, .14, .17], [0, ry, 0]]);
      skirtI.push([GEO.box, [mx, .14, mz], [len - .2, .26, .08], [0, ry, 0]]);
      if (i === 4 && !o.noDoor) { // gate: frame, hinges, latch
        const ux = Math.cos(-ry), uz = -Math.sin(-ry), nx = -uz, nz = ux;
        for (const s of [-.42, .42]) metI.push([GEO.box, [mx + ux * s * len, H / 2 + .05, mz + uz * s * len], [.05, H - .05, .05], [0, ry, 0]]);
        metI.push([GEO.box, [mx, H - .02, mz], [len * .84, .05, .05], [0, ry, 0]], [GEO.box, [mx, .3, mz], [len * .84, .05, .05], [0, ry, 0]]);
        for (const s of [1, -1]) metI.push([GEO.box, [mx + ux * .42 * len + nx * s * .05, H * .55, mz + uz * .42 * len + nz * s * .05], [.09, .16, .04], [0, ry, 0]]);
        for (const y of [.5, H - .3]) metI.push([GEO.cyl, [mx - ux * .44 * len, y, mz - uz * .44 * len], [.04, .14, .04]]);
        if (o.steps !== false) { const th = Math.atan2(mz, mx); for (let k = 0; k < 2; k++) { const d = R * Math.cos(PI / 8) + 1.05 + k * .32, hh = .2 - k * .1; postI.push([GEO.box, [Math.cos(th) * d, -.3 + hh / 2, Math.sin(th) * d], [1.3, hh, .32], [0, ry, 0], '#18181b']); } }
      }
    }
    bake(g, chain, chainI); pg.dispose(); bake(g, railM, railI, true); bake(g, skirtM, skirtI, true); bake(g, mat('#ffffff', .45), postI, true);
    if (metI.length) bake(g, mat('#9a9ca0', .3, { metalness: .85 }), metI, true);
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
    const objs = (typeof GYM3D !== 'undefined' && GYM3D.built) ? GYM3D.roots() : [...gym.chars.values()].map(c => c.root);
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
    if (typeof GYM3D !== 'undefined' && GYM3D.ok) {
      const belts = G.fighters.reduce((s, f) => s + f.belts.length, 0), shown = G.fighters.slice(0, 16);
      const sig = (HK.ready ? 'H' : '') + JSON.stringify(G.fac) + G.gymName + belts + shown.map(f => f.id + f.focus + (f.inj ? 1 : 0) + lookKey(f)).join();
      if (sig !== gym.sig) { gym.sig = sig;
        if (gym.env) { gym.scene.remove(gym.env); disposeObj(gym.env); gym.env = null; }
        for (const c of gym.chars.values()) { gym.scene.remove(c.root); disposeObj(c.root); } gym.chars.clear();
        (gym.mem || []).forEach(m => { gym.scene.remove(m.root); disposeObj(m.root); }); gym.mem = [];
        GYM3D.build(gym.scene, { makeChar, applyPose, POSE3, disposeObj, beam, fac: G.fac, gymName: G.gymName, belts, fighters: shown, low: LOWGFX, env: HK.ready ? HK.env(gym.r) : null,
          charOpts: f => ({ h: f.h * IN, bulk: bulkOf(f), fat: f.body ? f.body.fat : .2, mus: f.body ? f.body.mus : .45, cty: f.c, age: age(f), fid: f.id }) }); }
      if (!fit(gym.r, gym.cam, canvas, home ? .9 : 1.6)) return;
      GYM3D.update(dt, 0, gym.cam, { home, yaw: gym.yaw, pitch: gym.pitch, dist: gym.dist });
      gym.labels = GYM3D.labels(); if (HK.ready) HK.syncAll(gym.scene); POST(gym.r, gym.scene, gym.cam, .35); return;
    }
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
      hero.scene.add(new T.HemisphereLight(0xc8d8ff, 0x3a2018, .32));
      const k = new T.SpotLight(0xfff4ea, 3.1, 0, .5, .6); k.position.set(2.5, 5, 5); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); hero.scene.add(k); hero.scene.add(k.target);
      const rim = new T.DirectionalLight(0xff4a3a, 1.7); rim.position.set(-3, 3, -4); hero.scene.add(rim);
      const rim2 = new T.DirectionalLight(0xdfe6ff, 1.0); rim2.position.set(3, 2, -3); hero.scene.add(rim2);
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
    else { pr.cam.position.set(0, hh * .83, hh * .95); pr.cam.lookAt(0, hh * .8, 0);
      try { if (HK.ready) HK.syncAll(pr.scene); c.root.updateMatrixWorld(true); const hb = hkBone(c, 'head'); // frame the actual head (guard poses lower it and turn it off-centre)
        if (hb) { const h = hb.getWorldPosition(new T.Vector3()); pr.cam.position.set(h.x + .08, h.y + .1, h.z + 1.05); pr.cam.lookAt(h.x, h.y + .03, h.z); } } catch (e) { } }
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
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `bold ${h * .55}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt.toUpperCase(), w / 2, h / 2 + 2, w - 24);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return new T.MeshStandardMaterial({ map: t, roughness: .6 });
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
  function cageside(scene, n0, rs) { // judges / press / commission tables with laptops, chairs and seated officials (pushed into rs)
    const TB = [], LP = [], SC = [], CH = [];
    for (const [x, z] of [[-3.4, -4.85], [3.4, -4.85], [-5.95, .3], [5.95, .3], [0, 6.1]].slice(0, n0)) {
      const ry = Math.atan2(x, z), o = new T.Object3D(); o.position.set(x, -.3, z); o.rotation.y = ry; o.updateMatrix();
      const W = (a, b, c) => { const p = new T.Vector3(a, b, c).applyMatrix4(o.matrix); return [p.x, p.y, p.z]; };
      TB.push([GEO.box, W(0, .74, 0), [2.5, .06, .75], [0, ry, 0]], [GEO.box, W(0, .38, -.34), [2.5, .7, .04], [0, ry, 0]]);
      for (const k of [-1, 1]) TB.push([GEO.box, W(k * 1.2, .37, .1), [.05, .72, .55], [0, ry, 0]]);
      for (const lx of [-.8, 0, .8]) {
        LP.push([GEO.box, W(lx, .785, .02), [.34, .02, .24], [0, ry, 0]], [GEO.box, W(lx, .9, .14), [.34, .24, .015], [-.28, ry, 0, 'YXZ']], [GEO.box, W(lx + .25, .8, -.12), [.12, .04, .16], [0, ry, 0]]);
        SC.push([GEO.box, W(lx, .9, .13), [.3, .2, .01], [-.28, ry, 0, 'YXZ']]);
        CH.push([GEO.box, W(lx, .44, .62), [.44, .05, .42], [0, ry, 0]], [GEO.box, W(lx, .7, .84), [.44, .5, .05], [0, ry, 0]], [GEO.cyl, W(lx, .22, .62), [.03, .44, .03]]);
        const p = W(lx, 0, .6); rs.push([p[0], -.15, p[2], 0]);
      }
    }
    if (!TB.length) return;
    bake(scene, mat('#121214', .45), TB, true); bake(scene, mat('#24272d', .3, { metalness: .6 }), LP); bake(scene, glow('#6d9be8', 1.15), SC); bake(scene, mat('#1b1b1e', .6), CH);
  }
  function ledTex(promo, col) { // scrolling LED board artwork
    const t = ctex(1024, 64, (c, w, h) => {
      for (let i = 0; i < 4; i++) { const x0 = i * 256;
        if (!i) { const g = c.createLinearGradient(x0, 0, x0 + 256, 0); g.addColorStop(0, col); g.addColorStop(1, new T.Color(col).multiplyScalar(.45).getStyle()); c.fillStyle = g; c.fillRect(x0, 0, 256, h); c.fillStyle = '#fff'; c.font = 'italic 900 30px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(promo.toUpperCase(), x0 + 128, h / 2 + 1, 236); }
        else { c.fillStyle = i % 2 ? '#060608' : '#101014'; c.fillRect(x0, 0, 256, h); logo(c, SPONS[(i * 2 + promo.length) % SPONS.length], x0 + 128, h / 2 - 5, 28, 226); }
      }
      c.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h);
    });
    t.wrapS = T.RepeatWrapping; return t;
  }
  function signTex(text, col, w = 512, h = 128, font = 'italic 900 70px Arial Black, Arial, sans-serif') { // neon / lit sign lettering on transparent
    return ctex(w, h, (c) => { c.clearRect(0, 0, w, h); c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = col; c.shadowBlur = 18; c.strokeStyle = col; c.lineWidth = 7; c.strokeText(text, w / 2, h / 2, w - 30); c.shadowBlur = 6; c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeText(text, w / 2, h / 2, w - 30); });
  }
  function sign(scene, text, col, pos, sw, ry = 0, k = 2.2) {
    const tx = signTex(text, col), m = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, color: new T.Color(k, k, k), blending: T.AdditiveBlending });
    const o = mesh(new T.PlaneGeometry(sw, sw / 4), m, pos, null, scene, false); o.rotation.y = ry; return o;
  }
  let EXIT = null;
  const exitMat = () => EXIT || (EXIT = new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.6), map: ctex(128, 48, (c, w, h) => { c.fillStyle = '#0b8a3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#eafff0'; c.font = 'bold 30px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', w / 2 + 10, h / 2 + 1); c.beginPath(); c.moveTo(12, h / 2); c.lineTo(26, h / 2 - 10); c.lineTo(26, h / 2 + 10); c.fill(); }) }));
  // instanced seats / chairs facing the cage
  function seats(scene, pts, kind, color) {
    const g = kind === 'fold' ? mergeGeo([[GEO.box, [0, .45, 0], [.44, .04, .42]], [GEO.box, [0, .74, -.2], [.42, .3, .03]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [GEO.box, [a * .19, .22, b * .18], [.025, .46, .025], [b * .12, 0, 0]])])
      : mergeGeo([[GEO.box, [0, .4, 0], [.46, .07, .44]], [GEO.box, [0, .66, -.23], [.46, .5, .07], [-.12, 0, 0]], [GEO.box, [0, .2, -.05], [.08, .4, .08]]]);
    const im = new T.InstancedMesh(g, mat(color, .55, { metalness: kind === 'fold' ? .5 : 0 }), pts.length), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(1, 1, 1);
    pts.forEach((p, i) => { q.setFromAxisAngle(up, Math.atan2(-p[0], -p[2])); m4.compose(new T.Vector3(p[0], p[1] - .15, p[2]), q, s); im.setMatrixAt(i, m4); });
    im.receiveShadow = true; scene.add(im); return im;
  }
  function lawnTex() {
    return ctex(256, 256, (x) => { x.fillStyle = '#3f5a2a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.fillStyle = `hsl(${85 + R() * 30},${30 + R() * 25}%,${16 + R() * 18}%)`; x.fillRect(R() * 256, R() * 256, 1, 2 + R() * 3); } }, [6, 6]);
  }
  function venueGarden(scene) {
    scene.background = ctex(16, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1026'); g.addColorStop(.55, '#26305a'); g.addColorStop(.8, '#6a4a5a'); g.addColorStop(1, '#2a3352'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    scene.fog = new T.Fog('#2a3352', 16, 40);
    scene.add(new T.HemisphereLight(0x9fb4ff, 0x2e3a1c, .36)); scene.add(new T.AmbientLight(0xffe0c0, .1));
    const sun = new T.DirectionalLight(0xffb27a, .55); sun.position.set(-10, 7, 6); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
    const flood = new T.SpotLight(0xfff0d0, 1.6, 0, .7, .6, 1); flood.position.set(3, 6, 5); scene.add(flood); scene.add(flood.target);
    const lawn = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: lawnTex(), roughness: 1 })); lawn.rotation.x = -PI / 2; lawn.receiveShadow = true; scene.add(lawn);
    // trampled mud and a tarp under the ring
    const mud = ctex(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const r = Math.pow(R(), .6) * w * .48, a = R() * 7; c.fillStyle = `rgba(${58 + R() * 20},${46 + R() * 14},${30 + R() * 10},${(1 - r / (w * .5)) * .22})`; c.beginPath(); c.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 10 + R() * 30, 0, 7); c.fill(); }
      for (let i = 0; i < 30; i++) { c.strokeStyle = `rgba(40,30,20,${R() * .25})`; c.lineWidth = 2 + R() * 4; c.beginPath(); const a = R() * 7, r = R() * 180; c.arc(w / 2, h / 2, r, a, a + R() * .6); c.stroke(); }
      for (let i = 0; i < 4; i++) { const bx = w / 2 + (R() - .5) * 200, by = h / 2 + (R() - .5) * 200; c.fillStyle = 'rgba(80,12,10,.4)'; c.beginPath(); c.arc(bx, by, 2 + R() * 3, 0, 7); c.fill(); } });
    const md = new T.Mesh(new T.PlaneGeometry(11, 11), new T.MeshStandardMaterial({ map: mud, transparent: true, depthWrite: false, roughness: 1 })); md.rotation.x = -PI / 2; md.position.y = .01; md.receiveShadow = true; scene.add(md);
    // rope ring: 4 wooden posts with corner pads, 3 sagging ropes
    const S = 4.2, wood = mat('#6b4a2e', .9), rope = mat('#8a7f66', .85), RI = [];
    for (const [px, pz] of [[-S, -S], [S, -S], [S, S], [-S, S]]) RI.push([GEO.box, [px, .7, pz], [.16, 1.4, .16]]);
    bake(scene, wood, RI, true);
    const PD = []; [[-S, -S, '#b3261e'], [S, S, '#1f4fd1'], [S, -S, '#ddd'], [-S, S, '#ddd']].forEach(([px, pz, c]) => PD.push([GEO.box, [px, 1.05, pz], [.24, .55, .24], null, c])); bake(scene, mat('#fff', .7), PD, true);
    const RP = [];
    for (const h of [.5, .85, 1.2]) for (const [x1, z1, x2, z2] of [[-S, -S, S, -S], [S, -S, S, S], [S, S, -S, S], [-S, S, -S, -S]]) for (let k = 0; k < 6; k++) {
      const a = k / 6, b = (k + 1) / 6, sag = t => Math.sin(t * PI) * .06, ax = x1 + (x2 - x1) * a, az = z1 + (z2 - z1) * a, bx = x1 + (x2 - x1) * b, bz = z1 + (z2 - z1) * b, ay = h - sag(a), by = h - sag(b);
      const L = Math.hypot(bx - ax, by - ay, bz - az); RP.push([GEO.cyl, [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2], [.025, L, .025], qLook(new T.Vector3(ax, ay, az), new T.Vector3(bx, by, bz))]);
    }
    bake(scene, rope, RP, true);
    // fence + house
    const fence = mat('#5b4330', .95), FI = [];
    for (let i = -14; i <= 14; i += 1.9) FI.push([GEO.box, [i, .9, -13], [1.85, 1.8, .08]], [GEO.box, [-14, .9, i], [.08, 1.8, 1.85]], [GEO.box, [14, .9, i], [.08, 1.8, 1.85]]);
    bake(scene, fence, FI, true);
    mesh(GEO.box, mat('#8c5a43', .95), [0, 3, 14.5], [24, 6, .4], scene);
    const win = new T.MeshStandardMaterial({ color: '#ffd89a', emissive: '#ffb050', emissiveIntensity: 1.2 }), WI = [];
    for (const wx of [-7, -2.5, 4, 8]) WI.push([GEO.box, [wx, 3.6, 14.25], [1.6, 1.3, .05]]);
    bake(scene, win, WI); mesh(GEO.box, mat('#2e1f17', .8), [1, 1.2, 14.25], [1.2, 2.4, .05], scene, false);
    mesh(GEO.box, mat('#8f8a80', .9), [0, .1, 12.8], [8, .2, 3], scene);
    // festoon light strings: catenary wires + glowing bulbs (instanced)
    const strings = [[[-13, 3.1, -12.8], [13, 3.1, -12.8]], [[-13.8, 3.2, -12.5], [-8, 3.6, -6]], [[13.8, 3.2, -12.5], [8, 3.6, -6]], [[-8, 3.6, -6], [8, 3.6, -6]], [[-13.8, 3, 12], [13.8, 3, 12]], [[-13.8, 2.9, -9], [-13.8, 2.9, 9]], [[13.8, 2.9, -9], [13.8, 2.9, 9]]];
    const BL = [], wire = [];
    for (const [A, B] of strings) { const n = Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) / .75); for (let i = 0; i <= n; i++) { const t = i / n, p = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - Math.sin(t * PI) * 1.1, A[2] + (B[2] - A[2]) * t]; wire.push(p); if (i && i < n) BL.push(p); } wire.push(null); }
    const wpos = []; for (let i = 0; i < wire.length - 1; i++) if (wire[i] && wire[i + 1]) wpos.push(...wire[i], ...wire[i + 1]);
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wpos, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#0d0d0d' })));
    const bm = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff' }), BL.length), m4 = new T.Matrix4(), bc = [new T.Color(2.2, 1.25, .45), new T.Color(2.2, .7, .3), new T.Color(2, 1.6, .8), new T.Color(.7, 1.3, 2.2), new T.Color(2.2, .5, .9)];
    BL.forEach((p, i) => { m4.makeScale(.035, .048, .035).setPosition(p[0], p[1] - .06, p[2]); bm.setMatrixAt(i, m4); bm.setColorAt(i, bc[i % 7 < 4 ? 0 : (i % 5)]); }); scene.add(bm);
    const bl = new T.PointLight(0xffc070, .8, 14); bl.position.set(0, 3, 0); scene.add(bl);
    // burn barrel bonfire with flickering light, flames and embers
    const fireP = new T.Vector3(8.2, 0, 7.2);
    mesh(GEO.cyl, mat('#4a2a1a', .8, { metalness: .4 }), [fireP.x, .45, fireP.z], [.36, .9, .36], scene);
    mesh(GEO.cyl, glow('#ff6a1a', 2.2), [fireP.x, .91, fireP.z], [.32, .02, .32], scene, false);
    const fl = new T.PointLight(0xff7a30, 1.4, 11, 1.5); fl.position.set(fireP.x, 1.6, fireP.z); scene.add(fl);
    const ftx = soft('rgba(255,170,60,1)'), flames = [], TO = [];
    const fires = [[fireP.x, 1.0, fireP.z, 1], ...[[-6.5, -9], [6.5, -9], [-10, -1.5], [10, -1.5]].map(([x, z]) => (TO.push([GEO.cyl, [x, .9, z], [.04, 1.8, .04]], [GEO.cyl, [x, 1.86, z], [.08, .16, .08]]), [x, 1.95, z, .45]))];
    bake(scene, mat('#3a2a1c', .8), TO);
    fires.forEach(([x, y, z, s], j) => { for (let i = 0; i < (s > .5 ? 4 : 2); i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: ftx, color: new T.Color(2.5, 1.2, .35), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.userData.b = [x, y, z, s, i / (s > .5 ? 4 : 2)]; scene.add(sp); flames.push(sp); } });
    let emb = null;
    if (HI) { const n = 40, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([fireP.x + rf(-.3, .3), 1 + R() * 3, fireP.z + rf(-.3, .3)], i * 3); g.setAttribute('position', new T.BufferAttribute(p, 3)); emb = new T.Points(g, new T.PointsMaterial({ color: new T.Color(3, 1.3, .4), size: .045, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(emb); }
    anim(scene, (t, dt) => { const f = .75 + Math.sin(t * 13) * .12 + Math.sin(t * 7.3) * .1 + Math.sin(t * 23) * .06; fl.intensity = 1.4 * f;
      flames.forEach((s, i) => { const [x, y, z, sz, o] = s.userData.b, k = (t * 1.6 + o + i * .13) % 1; s.position.set(x + Math.sin(t * 3 + i) * .08 * sz, y + k * .9 * sz, z); const sc = ((1 - k) * .9 + .2) * sz; s.scale.set(sc * .8, sc * 1.2, 1); s.material.opacity = (1 - k) * .9; });
      if (emb) { const p = emb.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (.6 + (i % 5) * .2); if (y > 4.5) { y = 1; p.setX(i, fireP.x + rf(-.3, .3)); p.setZ(i, fireP.z + rf(-.3, .3)); } p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 2 + i) * dt * .15); } p.needsUpdate = true; } });
    // parked car, headlights on the ring
    const car = grp(scene, [-9.6, 0, 5.8]); car.rotation.y = Math.atan2(9.6, -5.8) - PI / 2;
    mesh(GEO.box, mat('#5a1c1c', .35, { metalness: .6 }), [0, .62, 0], [4.3, .62, 1.85], car); mesh(GEO.box, mat('#5a1c1c', .35, { metalness: .6 }), [-.3, 1.18, 0], [2.3, .55, 1.65], car);
    mesh(GEO.box, mat('#0b0e14', .1, { metalness: .8 }), [-.3, 1.2, 0], [2.32, .46, 1.6], car, false);
    for (const [x, z] of [[1.35, .85], [1.35, -.85], [-1.4, .85], [-1.4, -.85]]) { const w = mesh(GEO.cyl, mat('#111', .8), [x, .36, z], [.36, .22, .36], car); w.rotation.x = PI / 2; }
    for (const z of [-.6, .6]) { mesh(GEO.box, glow('#fff4dd', 3.2), [2.16, .72, z], [.04, .16, .32], car, false); mesh(GEO.box, glow('#ff2010', 1.8), [-2.16, .72, z], [.04, .14, .3], car, false); }
    const hl = new T.SpotLight(0xfff0d8, 1.3, 26, .42, .6, 1); car.updateMatrixWorld(true); hl.position.copy(car.localToWorld(new T.Vector3(2.4, .8, 0))); hl.target.position.set(0, 0, 0); scene.add(hl); scene.add(hl.target);
    if (HI) for (const z of [-.6, .6]) beam(scene, car.localToWorld(new T.Vector3(2.2, .72, z)), new T.Vector3(z * 2, 0, 0), 0xfff0d8, 1.6, .55);
    // trees, shed, washing line, patio heaters, crates, coolers
    const bark = mat('#4a3424', .95), leaf = mat('#2f4a22', .9);
    for (const [tx, tz, ts] of [[-11, -10, 1.2], [10, -11, 1.5], [-12, 0, 1], [12, 4, 1.3]]) { mesh(GEO.cyl, bark, [tx, 1.2 * ts, tz], [.18 * ts, 2.4 * ts, .18 * ts], scene); const cn = new T.Mesh(new T.ConeGeometry(1.3 * ts, 3 * ts, 9), leaf); cn.position.set(tx, 3.4 * ts, tz); cn.castShadow = true; scene.add(cn); }
    mesh(GEO.box, mat('#5d6b4f', .9), [-10.5, 1.1, -4], [2.6, 2.2, 2], scene); mesh(GEO.box, mat('#3a2b22', .9), [-10.5, 2.3, -4], [2.9, .12, 2.3], scene);
    mesh(GEO.box, glow('#ffcf8a', 1.6), [-9.18, 1.5, -4], [.02, .5, .6], scene, false);
    mesh(GEO.box, mat('#ddd', .8), [6, 1.7, 11.5], [8, .015, .015], scene, false);
    const LN = []; for (let i = 0; i < 6; i++) LN.push([GEO.box, [3 + i * 1.1, 1.45, 11.5], [.5, .5, .02], null, ['#c44', '#36c', '#eee', '#6a4', '#dd3', '#e83'][i]]); bake(scene, mat('#fff', .9), LN);
    for (const [hx, hz] of [[-6, 9], [7, -8]]) { mesh(GEO.cyl, mat('#555', .4, { metalness: .7 }), [hx, 1.1, hz], [.05, 2.2, .05], scene); mesh(GEO.cyl, new T.MeshStandardMaterial({ color: '#331', emissive: '#ff5a10', emissiveIntensity: 1.5 }), [hx, 2.25, hz], [.3, .12, .3], scene, false); const hl2 = new T.PointLight(0xff7a30, .6, 5); hl2.position.set(hx, 2, hz); scene.add(hl2); }
    const CR = []; for (const [cx, cz, h] of [[8.5, 5.4, 0], [8.9, 5.0, 0], [8.7, 5.2, 1], [-8, -7, 0], [-7.5, -7.3, 0], [5, -9, 0]]) CR.push([GEO.box, [cx, .18 + h * .35, cz], [.5, .35, .35], [0, R(), 0], h ? '#2d5aa0' : '#c8a23a']); bake(scene, mat('#fff', .7), CR, true);
    // halogen work lights on tripods aimed at the ring
    const WL = [], WG = [];
    for (const sx of [-1, 1]) { const x = sx * 5.5, z = -5.6, hp = new T.Vector3(x, 2.3, z), q = qLook(hp, new T.Vector3(0, 0, 0));
      for (let k = 0; k < 3; k++) { const b = k * 2.1, fx0 = x + Math.sin(b) * .35, fz = z + Math.cos(b) * .35; WL.push([GEO.cyl, [(x + fx0) / 2, 1.1, (z + fz) / 2], [.018, 2.3, .018], qLook(new T.Vector3(fx0, 0, fz), hp)]); }
      WL.push([GEO.box, [x, 2.35, z], [.42, .32, .2], q]); WG.push([GEO.box, [x - sx * .04, 2.33, z + .1], [.36, .26, .04], [0, -sx * .7, 0]]);
      if (HI) beam(scene, hp, new T.Vector3(-sx * .5, 0, .5), 0xfff3d8, 2.6, .6); }
    bake(scene, mat('#d8b020', .5, { metalness: .4 }), WL, true); bake(scene, glow('#fff6e0', 3.4), WG);
    // moon + stars
    const moon = new T.Sprite(new T.SpriteMaterial({ map: soft('rgba(255,250,235,1)'), color: new T.Color(1.6, 1.6, 1.5), fog: false, depthWrite: false })); moon.position.set(-14, 16, -34); moon.scale.setScalar(5); scene.add(moon);
    if (HI) { const n = 300, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R() * PI * 2, e = rf(.25, 1.3), r = 36; p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); } g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: '#dfe6ff', size: .09, fog: false, transparent: true, opacity: .8 }))); }
    haze(scene, [[fireP.x, 3, fireP.z, 5, new T.Color(.5, .3, .2), .12], [0, 4, 0, 14, new T.Color(.25, .25, .35), .08], [0, 2.5, -4, 10, new T.Color(.35, .32, .25), .07]]);
    // standing crowd in a loose ring, 2-3 deep (gap by the car headlights)
    return crowd(scene, ringPts(6.6, 3, .75, 0, .9, 1, .3).filter(p => !(p[0] < -4.5 && p[2] > 2 && p[2] < 6.5 && R() < .6) && Math.hypot(Math.abs(p[0]) - 5.5, p[2] + 5.6) > .7), false);
  }
  function venueHall(scene, promo) {
    const col = P_col(promo);
    scene.background = new T.Color('#2b2a28'); scene.fog = new T.Fog('#2b2a28', 20, 40);
    scene.add(new T.AmbientLight(0xffffff, .42)); scene.add(new T.HemisphereLight(0xf4f6ff, 0x4a3a2a, .5));
    const sp = new T.SpotLight(0xffffff, 2.2, 0, .7, .5, 1); sp.position.set(0, 9, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    // sports hall floor: maple boards, basketball + badminton lines, painted keys
    const ft = ctex(1024, 1024, (x, w, h) => {
      for (let i = 0; i < 128; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `hsl(${30 + R() * 6},${42 + R() * 12}%,${50 + R() * 9}%)`; x.fillRect(j * 256 + ((i * 97) % 256) - 256, i * 8, 512, 8); }
      x.fillStyle = 'rgba(60,30,10,.25)'; for (let i = 0; i < 128; i++) x.fillRect(0, i * 8, w, 1);
      const m = w / 36, X = v => w / 2 + v * m, Z = v => h / 2 + v * m;
      x.fillStyle = col; x.globalAlpha = .55; for (const s of [-1, 1]) x.fillRect(X(-2.45), s > 0 ? Z(14) - 5.8 * m : Z(-14), 4.9 * m, 5.8 * m); x.globalAlpha = 1;
      x.strokeStyle = '#f4f4f0'; x.lineWidth = 4; x.strokeRect(X(-7.5), Z(-14), 15 * m, 28 * m); x.beginPath(); x.moveTo(X(-7.5), Z(0)); x.lineTo(X(7.5), Z(0)); x.stroke();
      x.beginPath(); x.arc(X(0), Z(0), 1.8 * m, 0, 7); x.stroke();
      for (const s of [-1, 1]) { x.strokeRect(X(-2.45), s > 0 ? Z(14) - 5.8 * m : Z(-14), 4.9 * m, 5.8 * m); x.beginPath(); x.arc(X(0), Z(s * 8.2), 1.8 * m, 0, 7); x.stroke(); x.beginPath(); x.arc(X(0), Z(s * 12.4), 6.75 * m, s > 0 ? PI + .25 : .25, s > 0 ? 2 * PI - .25 : PI - .25); x.stroke(); }
      x.strokeStyle = '#e8c23a'; x.lineWidth = 2; for (const ox of [-10.5, 10.5]) for (const oz of [-7, 7]) { x.strokeRect(X(ox - 3.05), Z(oz - 6.7), 6.1 * m, 13.4 * m); x.beginPath(); x.moveTo(X(ox - 3.05), Z(oz)); x.lineTo(X(ox + 3.05), Z(oz)); x.stroke(); }
      x.strokeStyle = '#2a6fd6'; x.lineWidth = 3; x.strokeRect(X(-16), Z(-16), 32 * m, 32 * m);
      for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(40,25,10,${R() * .08})`; x.beginPath(); x.ellipse(R() * w, R() * h, 4 + R() * 30, 2 + R() * 8, R() * 3, 0, 7); x.fill(); }
    });
    const fl = new T.Mesh(new T.PlaneGeometry(36, 36), new T.MeshStandardMaterial({ map: ft, roughness: .32 })); fl.rotation.x = -PI / 2; fl.position.y = -.3; fl.receiveShadow = true; scene.add(fl);
    const blk = ctex(512, 512, (c, w, h) => { c.fillStyle = '#9a968c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -64 + (y / 32 % 2) * 32; x < w; x += 64) { c.fillStyle = `hsl(45,${6 + R() * 6}%,${72 + R() * 8}%)`; c.fillRect(x + 2, y + 2, 60, 28); } for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(0,0,0,${R() * .06})`; c.fillRect(R() * w, R() * h, 2, 2); } }, [9, 3]);
    const wall = new T.MeshStandardMaterial({ map: blk, roughness: .95 }), brick = mat('#8e8476', .95);
    mesh(GEO.box, wall, [0, 4, -15], [36, 8.6, .3], scene, false); mesh(GEO.box, wall, [-15, 4, 0], [.3, 8.6, 36], scene, false); mesh(GEO.box, wall, [15, 4, 0], [.3, 8.6, 36], scene, false); mesh(GEO.box, brick, [0, 4, 15], [36, 8.6, .3], scene, false);
    const WP = []; for (const z of [-14.82, 14.82]) WP.push([GEO.box, [0, .6, z], [30, 1.8, .06], null, '#2c4f86']); for (const x of [-14.82, 14.82]) WP.push([GEO.box, [x, .6, 0], [.06, 1.8, 30], null, '#2c4f86']);
    for (let i = -6; i <= 6; i++) WP.push([GEO.box, [i * 2.4, 7.6, -14.82], [1.6, .9, .04], null, '#1a2230'], [GEO.box, [i * 2.4, 7.6, 14.82], [1.6, .9, .04], null, '#1a2230']);
    bake(scene, mat('#fff', .8), WP);
    // ceiling: dark deck + steel trusses + fluorescent fixtures
    mesh(GEO.box, mat('#3a3833', .95), [0, 8.7, 0], [30, .1, 30], scene, false);
    const ST = [], TU = [], HS = [];
    for (const z of [-10, -5, 0, 5, 10]) { ST.push([GEO.box, [0, 8.4, z], [30, .08, .12]], [GEO.box, [0, 8.0, z], [30, .08, .12]]); for (let x = -14; x <= 14; x += 1) ST.push([GEO.box, [x, 8.2, z], [.04, .4, .04], [0, 0, (x % 2 ? .5 : -.5)]]); }
    for (let i = -2; i <= 2; i++) for (const z of [-7.5, -2.5, 2.5, 7.5]) { HS.push([GEO.box, [i * 5, 7.95, z], [2.0, .08, .34]]); for (const o of [-.08, .08]) TU.push([GEO.cyl, [i * 5, 7.88, z + o], [.025, 1.85, .025], [0, 0, PI / 2]]); }
    bake(scene, mat('#55524c', .6, { metalness: .4 }), ST); bake(scene, mat('#d8d8d4', .5), HS); bake(scene, glow('#f2f6ff', 2.4), TU);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    // hoops, exit signs, banners, wall bars, scoreboard, stacked chairs, trophy table
    for (const hz of [-14.6, 14.6]) { const g = grp(scene, [0, 0, hz]); mesh(GEO.box, mat('#f4f4f4', .5), [0, 4.2, 0], [1.8, 1.1, .05], g, false); mesh(GEO.box, mat('#d23', .5), [0, 4.0, -Math.sign(hz) * .03], [.6, .45, .01], g, false); const rim = new T.Mesh(new T.TorusGeometry(.23, .02, 6, 16), mat('#e05a1a', .5)); rim.rotation.x = PI / 2; rim.position.set(0, 3.7, Math.sign(-hz) * .3); g.add(rim); }
    const EX = []; for (const [x, z, ry] of [[-14.8, 6, PI / 2], [14.8, -6, -PI / 2], [-6, -14.8, 0], [6, 14.8, PI]]) EX.push([GEO.box, [x, 2.6, z], [.62, .24, .03], [0, ry, 0]]); bake(scene, exitMat(), EX);
    const bn = banner(promo, col, '#fff'); for (const x of [-8.5, 8.5]) mesh(GEO.box, bn, [x, 5.2, -14.8], [6, 1.1, .05], scene, false);
    const vin = ctex(1024, 128, (c, w, h) => { for (let i = 0; i < 4; i++) { c.fillStyle = ['#f4f4f0', '#111', '#f4f4f0', '#1d3f73'][i]; c.fillRect(i * 256 + 4, 6, 248, 116); logo(c, SPONS[(i * 3 + 1) % SPONS.length], i * 256 + 128, 58, 34, 220, i % 2 ? null : '#1a1a1a'); c.fillStyle = '#888'; for (const [x, y] of [[10, 12], [242, 12], [10, 114], [242, 114]]) { c.beginPath(); c.arc(i * 256 + x, y, 4, 0, 7); c.fill(); } } });
    mesh(new T.PlaneGeometry(14, 1.75), new T.MeshStandardMaterial({ map: vin, roughness: .7 }), [0, 2.5, -14.83], null, scene, false);
    const v2 = mesh(new T.PlaneGeometry(14, 1.75), new T.MeshStandardMaterial({ map: vin, roughness: .7 }), [-14.83, 3.9, -4], null, scene, false); v2.rotation.y = PI / 2;
    const bn2 = banner('Leisure Centre', '#1d3f73', '#ffd84a'); mesh(GEO.box, bn2, [-14.8, 6, 0], [.05, 1, 6], scene, false);
    const pen = ctex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const cs = ['#b3261e', '#1d3f9a', '#2f6b4f', '#d8b33a', '#6b3fa0']; for (let i = 0; i < 5; i++) { const x0 = i * 204 + 10; c.fillStyle = cs[i]; c.beginPath(); c.moveTo(x0, 6); c.lineTo(x0 + 184, 6); c.lineTo(x0 + 92, 250); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 22px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('REGIONAL', x0 + 92, 50); c.fillText('CHAMPIONS', x0 + 92, 78); c.font = 'bold 30px Arial, sans-serif'; c.fillText(String(2009 + i * 3), x0 + 92, 120); } });
    const pm = new T.MeshStandardMaterial({ map: pen, transparent: true, alphaTest: .3, roughness: .9, side: T.DoubleSide });
    for (const s of [-1, 1]) { const p = mesh(new T.PlaneGeometry(9, 2.25), pm, [s * 14.8, 5.4, s * -7 - 4], null, scene, false); p.rotation.y = -s * PI / 2; }
    const WB = []; for (let i = 0; i < 6; i++) { const z = 4 + i * .9; WB.push([GEO.box, [14.78, 1.6, z], [.06, 3.2, .08]]); } for (let y = .3; y < 3.1; y += .25) WB.push([GEO.cyl, [14.7, y, 6.25], [.025, 4.5, .025], [PI / 2, 0, 0]]); bake(scene, mat('#b58a52', .6), WB);
    const sb = grp(scene, [0, 4.6, -14.78]); mesh(GEO.box, mat('#121214', .4), [0, 0, 0], [3.4, 1.7, .12], sb, false);
    const scv = document.createElement('canvas'); scv.width = 512; scv.height = 256; const stx = new T.CanvasTexture(scv); stx.encoding = T.sRGBEncoding;
    mesh(new T.PlaneGeometry(3.2, 1.55), new T.MeshBasicMaterial({ map: stx, color: new T.Color(1.4, 1.4, 1.4) }), [0, 0, .07], null, sb, false);
    let sbT = 0; anim(scene, (t, dt, v, f) => { if ((sbT -= dt) > 0) return; sbT = .5; const c = scv.getContext('2d'); c.fillStyle = '#050505'; c.fillRect(0, 0, 512, 256); c.textAlign = 'center';
      c.font = 'bold 30px monospace'; c.fillStyle = '#ffd23a'; c.fillText('RED', 90, 42); c.fillText('BLUE', 422, 42); c.fillText('ROUND', 256, 42);
      c.font = 'bold 84px monospace'; c.fillStyle = '#ff3b2a'; const ck = Math.max(0, Math.ceil(f.clk || 0)); c.fillText(`${Math.floor(ck / 60)}:${String(ck % 60).padStart(2, '0')}`, 256, 196);
      c.font = 'bold 66px monospace'; c.fillStyle = '#ff3b2a'; c.fillText(String(f.rnd || 1), 256, 112); c.fillStyle = '#ffd23a'; c.font = 'bold 26px monospace';
      const nm = i => ((v.F && v.F[i] && v.F[i].last) || ['RED', 'BLUE'][i]).toUpperCase().slice(0, 9); c.fillText(nm(0), 90, 100); c.fillText(nm(1), 422, 100); stx.needsUpdate = true; });
    const SK = []; for (let k = 0; k < 8; k++) SK.push([GEO.box, [12, -.25 + k * .1, -12], [.5, .08, .5], [0, k * .05, 0]], [GEO.box, [12.7, -.25 + k * .1, -12.1], [.5, .08, .5], [0, -k * .04, 0]]); bake(scene, mat('#2b2d33', .6), SK);
    mesh(GEO.box, mat('#ececec', .7), [-5.6, .1, -4.8], [1.8, .05, .7], scene).rotation.y = .6;
    const TR = []; for (let i = 0; i < 4; i++) { const x = -6.2 + i * .38, z = -5.25 + i * .26; TR.push([GEO.cyl, [x, .26, z], [.06, .22, .06]], [GEO.sph, [x, .42, z], [.09, .1, .09]], [GEO.cyl, [x, .16, z], [.09, .04, .09]]); } bake(scene, mat('#e8c547', .25, { metalness: .9 }), TR, true);
    const rs = []; cageside(scene, 1, rs);
    // folding chairs + seated crowd, 2 rows; pulled-out bleachers along both side walls
    const pts = ringPts(6.4, 2, 1, 0, .85, 0, .05).map(p => (p[1] = -.15, p));
    seats(scene, pts, 'fold', '#3a3c44');
    const BLE = [], bp = [];
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { BLE.push([GEO.box, [s * (11.6 + k * .75), -.3 + (k + 1) * .225, 0], [.75, (k + 1) * .45, 20], null, k % 2 ? '#6a4a30' : '#7a5636']); for (let z = -9.4; z <= 9.4; z += .62) bp.push([s * (11.6 + k * .75), -.15 + k * .45, z + rf(-.05, .05), 0]); }
    bake(scene, mat('#fff', .7), BLE, true);
    crowd(scene, rs, false);
    return crowd(scene, [...pts.filter(() => R() < .72), ...bp.filter(() => R() < .55)], false);
  }
  function venueClub(scene, promo) {
    const col = P_col(promo);
    scene.background = new T.Color('#07040c'); scene.fog = new T.Fog('#07040c', 12, 28);
    scene.add(new T.AmbientLight(0xffffff, .14)); scene.add(new T.HemisphereLight(0xaa44ff, 0x110022, .3));
    const sp = new T.SpotLight(0xffeedd, 3, 0, .5, .55, 1); sp.position.set(0, 8, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    for (const [x, z, c] of [[-6, -5, 0xff2fa0], [6, -5, 0x2fd6ff], [0, 7, 0x8a3bff], [-6, 5, 0x2fd6ff]]) { const l = new T.SpotLight(c, 1.8, 0, .5, .7); l.position.set(x, 6, z); scene.add(l); beam(scene, l.position, new T.Vector3(x * .15, 0, z * .15), c, 2.2, .8); }
    beam(scene, sp.position, new T.Vector3(0, 0, .3), 0xffeedd, 3.4, 1.1);
    const fl = new T.Mesh(new T.PlaneGeometry(30, 30), mat('#121016', .3, { metalness: .25 })); fl.rotation.x = -PI / 2; fl.position.y = -.3; fl.receiveShadow = true; scene.add(fl);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    const tx = textures(), bw = new T.MeshStandardMaterial({ map: tx.brick, color: '#6a5a66', roughness: .95 });
    mesh(GEO.box, bw, [0, 3, -11], [26, 7, .3], scene, false); mesh(GEO.box, bw, [-12.5, 3, 0], [.3, 7, 24], scene, false); mesh(GEO.box, bw, [12.5, 3, 0], [.3, 7, 24], scene, false);
    mesh(GEO.box, mat('#09070c', .9), [0, 6.6, 0], [26, .2, 24], scene, false);
    // neon signage
    sign(scene, promo.toUpperCase(), '#ff2fa0', [-7.2, 4.6, -10.8], 5.6); sign(scene, 'FIGHT NIGHT', '#2fd6ff', [7.2, 4.6, -10.8], 5.2);
    sign(scene, 'KNOCKOUT LOUNGE', '#ffb030', [-12.3, 4.4, -2.5], 6, PI / 2); sign(scene, 'NO MERCY', '#ff3b3b', [12.3, 4.6, -3], 4.4, -PI / 2); sign(scene, 'VIP', '#b06bff', [12.3, 3.2, 5.5], 2.2, -PI / 2);
    // bar: counter, back-lit shelves, bottles, stools
    const BAR = [], BOT = [], ST = [];
    BAR.push([GEO.box, [-10.2, .25, -1], [1.0, 1.1, 9], null, '#2a1a14'], [GEO.box, [-10.2, .83, -1], [1.2, .06, 9.2], null, '#3b2a22'], [GEO.box, [-12.05, 2.3, -1], [.4, .06, 8.4], null, '#2a1a14'], [GEO.box, [-12.05, 2.95, -1], [.4, .06, 8.4], null, '#2a1a14'], [GEO.box, [-12.05, 1.65, -1], [.4, .06, 8.4], null, '#2a1a14']);
    for (const y of [1.68, 2.33, 2.98]) for (let z = -4.9; z < 2.9; z += .2 + R() * .08) { const h = rf(.22, .34), c = pick(['#2f6b2a', '#6b3a14', '#d8d0b0', '#7a1a2a', '#1a3f6a', '#c8a23a', '#dddddd']); BOT.push([GEO.cyl, [-12.0 + rf(-.08, .08), y + h / 2, z], [.04, h, .04], null, c], [GEO.cyl, [-12.0, y + h + .05, z], [.014, .1, .014], null, c]); }
    for (let z = -4.8; z <= 2.8; z += 1.1) ST.push([GEO.cyl, [-9.3, .05, z], [.03, .7, .03]], [GEO.cyl, [-9.3, .42, z], [.19, .06, .19]], [GEO.cyl, [-9.3, -.28, z], [.16, .03, .16]]);
    bake(scene, mat('#fff', .5), BAR, true); bake(scene, mat('#fff', .12, { transparent: true, opacity: .9 }), BOT); bake(scene, mat('#8a8a90', .3, { metalness: .8 }), ST);
    mesh(GEO.box, glow('#ff9a3a', 1.5), [-12.3, 2.3, -1], [.02, 1.9, 8.4], scene, false); mesh(GEO.box, glow('#ffb030', 2.4), [-9.68, .78, -1], [.03, .03, 9], scene, false);
    // DJ booth: decks, mixer, animated LED front, speaker stacks
    const dj = grp(scene, [8, -.3, -9]);
    mesh(GEO.box, mat('#111', .5), [0, .55, 0], [3.2, 1.1, 1.1], dj); mesh(GEO.box, mat('#1a1a1e', .4), [0, 1.12, -.05], [3.2, .05, 1.0], dj);
    for (const x of [-.9, .9]) { mesh(GEO.cyl, mat('#0d0d0d', .3), [x, 1.17, -.05], [.32, .04, .32], dj); mesh(GEO.cyl, glow('#2fd6ff', 2), [x, 1.2, -.05], [.06, .01, .06], dj, false); }
    mesh(GEO.box, glow('#ff2fa0', 1.6), [0, 1.17, -.05], [.5, .02, .4], dj, false);
    const eq = document.createElement('canvas'); eq.width = 256; eq.height = 64; const eqt = new T.CanvasTexture(eq); eqt.encoding = T.sRGBEncoding;
    mesh(new T.PlaneGeometry(3.1, 1.0), new T.MeshBasicMaterial({ map: eqt, color: new T.Color(1.8, 1.8, 1.8) }), [0, .56, .56], null, dj, false);
    for (const x of [-2.2, 2.2]) { mesh(GEO.box, mat('#0b0b0d', .6), [x, 1.1, 0], [.9, 2.2, .9], dj); for (const y of [.6, 1.6]) { const cn = mesh(GEO.cyl, mat('#1c1c20', .4), [x, y, .46], [.3, .03, .3], dj, false); cn.rotation.x = PI / 2; } }
    let eqT = 0; anim(scene, (t, dt) => { if ((eqT -= dt) > 0) return; eqT = HI ? .1 : .4; const c = eq.getContext('2d'); c.fillStyle = '#050208'; c.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 32; i++) { const hgt = (Math.sin(t * 6 + i * .7) * .3 + .45 + R() * .25) * 60; const g = c.createLinearGradient(0, 64, 0, 0); g.addColorStop(0, '#2fd6ff'); g.addColorStop(.7, '#ff2fa0'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fillRect(i * 8 + 1, 64 - hgt, 6, hgt); } eqt.needsUpdate = true; });
    // VIP booths with candles
    const VB = [], CA = [];
    for (const z of [2.2, 5.2, 8.2]) { VB.push([GEO.box, [11.6, .15, z], [1.2, .9, 2.4], null, '#4a1530'], [GEO.box, [12.1, .75, z], [.3, 1.2, 2.4], null, '#4a1530'], [GEO.cyl, [10.6, .15, z], [.45, .9, .45], null, '#141016']); CA.push([GEO.cyl, [10.6, .66, z], [.05, .08, .05]]); }
    bake(scene, mat('#fff', .7), VB, true); bake(scene, glow('#ffb060', 3), CA);
    // truss with par cans, mirror ball with drifting reflection specks
    const truss = mat('#222', .5, { metalness: .6 }), TR = [], PC = [], PL = [];
    for (const z of [-3, 3]) { TR.push([GEO.box, [0, 6.5, z], [9, .2, .2]]); for (let x = -4; x <= 4; x += 1.6) { TR.push([GEO.cyl, [x, 6.25, z], [.12, .3, .12], [z * .1, 0, 0]]); PL.push([GEO.cyl, [x, 6.09, z - Math.sign(z) * .03], [.09, .02, .09], [z * .1, 0, 0], ['#ff2fa0', '#2fd6ff', '#ffffff', '#8a3bff'][Math.round(x / 1.6 + 2.5) % 4]]); } }
    bake(scene, truss, TR); bake(scene, glow('#ffffff', 2.6), PL);
    const ball = new T.Mesh(new T.SphereGeometry(.45, 16, 12), new T.MeshStandardMaterial({ color: '#ccc', metalness: 1, roughness: .15, flatShading: true })); ball.position.set(0, 6, 0); scene.add(ball);
    if (HI) { const n = 260, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R() * 7, e = rf(-.75, .35), r = rf(9, 11.5); p.set([Math.cos(a) * Math.cos(e) * r, 6 + Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); } g.setAttribute('position', new T.BufferAttribute(p, 3));
      const dots = new T.Points(g, new T.PointsMaterial({ color: new T.Color(2.2, 2.2, 2.4), size: .09, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending })); const dg = grp(scene, [0, 0, 0]); dg.add(dots);
      anim(scene, t => { dg.rotation.y = t * .15; ball.rotation.y = t * .15; }); }
    const rs = []; cageside(scene, 1, rs);
    haze(scene, [[0, 4.5, 0, 14, new T.Color(.35, .15, .5), .1], [-6, 3.5, -6, 9, new T.Color(.5, .1, .3), .09], [6, 3.5, -6, 9, new T.Color(.1, .35, .5), .09]]);
    crowd(scene, rs, false);
    return crowd(scene, ringPts(6.4, 4, .7, 0, .62, 1, .25).filter(AISLE).filter(p => !(p[0] < -8.8 && Math.abs(p[2] + 1) < 5)).map(p => (p[1] = -.15, p)), true);
  }
  const P_col = promo => (PROMOS.find(p => p.n === promo) || { col: '#e8c547' }).col;
  function jumboDraw(c, w, h, v, f, promo, col) { // centre-hung screen: broadcast graphics
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#07070c'); g.addColorStop(1, new T.Color(col).multiplyScalar(.28).getStyle()); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const t = f.t, nm = i => ((v.F && v.F[i] && v.F[i].last) || ['RED', 'BLUE'][i]).toUpperCase();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = col; c.fillRect(0, 0, w, 40); c.fillStyle = '#fff'; c.font = 'italic 900 28px Arial Black, Arial, sans-serif'; c.fillText(promo.toUpperCase(), w / 2, 21, w - 120);
    if (Math.floor(t * 1.5) % 2) { c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(w - 70, 20, 7, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.font = 'bold 16px Arial'; c.fillText('LIVE', w - 40, 21);
    if (f.rp) { c.fillStyle = '#e8c547'; c.font = 'italic 900 76px Arial Black, Arial'; c.fillText('REPLAY', w / 2, h / 2 + 14); }
    else if (f.walk && f.walk.who >= 0) { c.fillStyle = '#ddd'; c.font = 'bold 22px Arial'; c.fillText('NOW ENTERING', w / 2, 80); c.fillStyle = f.walk.who ? '#6fa8ff' : '#ff6b5e'; c.font = 'italic 900 58px Arial Black, Arial'; c.fillText(nm(f.walk.who), w / 2, 140, w - 40); }
    else {
      c.font = 'italic 900 40px Arial Black, Arial'; c.fillStyle = '#ff6b5e'; c.fillText(nm(0), w * .27, 108, w * .42); c.fillStyle = '#6fa8ff'; c.fillText(nm(1), w * .73, 108, w * .42);
      c.fillStyle = '#fff'; c.font = 'bold 26px Arial'; c.fillText('VS', w / 2, 108);
      const ck = Math.max(0, Math.ceil(f.clk || 0)); c.font = 'bold 54px monospace'; c.fillStyle = '#fff'; c.fillText(v.intro ? 'TONIGHT' : `R${f.rnd || 1}  ${Math.floor(ck / 60)}:${String(ck % 60).padStart(2, '0')}`, w / 2, 188);
    }
    c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    const sx = ((t * 120) % (w + 200)) - 100, sg = c.createLinearGradient(sx - 60, 0, sx + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.08)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(sx - 60, 40, 120, h - 40);
  }
  function venueArena(scene, promo, tier) {
    const col = P_col(promo), CC = new T.Color(col);
    scene.background = new T.Color('#050407'); scene.fog = new T.Fog('#050407', 18, 40 + tier * 3);
    scene.add(new T.AmbientLight(0xffffff, .22)); scene.add(new T.HemisphereLight(0x8899ff, 0x221111, .25));
    const sp = new T.SpotLight(0xfff2dd, 3.2, 0, .55, .55, 1); sp.position.set(0, 10, 1); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0004; scene.add(sp); scene.add(sp.target);
    for (const [x, z, c] of [[-8, -6, 0xff3355], [8, -6, 0x3366ff], [0, 9, 0xffaa44]]) { const l = new T.SpotLight(c, 1.2, 0, .5, .7); l.position.set(x, 7, z); scene.add(l); beam(scene, l.position, new T.Vector3(x * .1, 0, z * .1), c, 2.6, .7); }
    beam(scene, sp.position, new T.Vector3(0, 0, .4), 0xfff2dd, 4, 1.2);
    for (const x of [-3.2, 3.2]) beam(scene, new T.Vector3(x, 10, -1.5), new T.Vector3(x * .4, 0, 0), 0xfff2dd, 1.6, .55);
    octagon(scene, 4.4, promo, promo.split(' ')[0]);
    // floor of the bowl: glossy dark deck with a promo ring and sponsor print around the apron
    const ft = ctex(1024, 1024, (c, w, h) => { const m = w / 2 / 7.2, cx = w / 2; c.fillStyle = '#0c0c10'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(255,255,255,${R() * .025})`; c.fillRect(R() * w, R() * h, 2, 2); }
      c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(cx, cx, 5.75 * m, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(cx, cx, 6.45 * m, 0, 7); c.stroke();
      c.font = 'italic 900 26px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2 + .1; c.save(); c.translate(cx + Math.cos(a) * 6.1 * m, cx + Math.sin(a) * 6.1 * m); c.rotate(a + PI / 2); c.globalAlpha = .55; if (k % 2) { c.fillStyle = '#fff'; c.fillText(promo.toUpperCase(), 0, 0, 200); } else logo(c, SPONS[k / 2 % SPONS.length], 0, -4, 22, 190, '#cfcfd4'); c.restore(); } });
    const fl = new T.Mesh(new T.CircleGeometry(7.2, 64), new T.MeshStandardMaterial({ map: ft, roughness: .32, metalness: .3 })); fl.rotation.x = -PI / 2; fl.position.y = -.3; fl.receiveShadow = true; scene.add(fl);
    const outer = new T.Mesh(new T.PlaneGeometry(80, 80), mat('#060608', 1)); outer.rotation.x = -PI / 2; outer.position.y = -.31; scene.add(outer);
    // LED boards ringing the floor (scrolling sponsor reel), open at the entrance aisle
    const ga = Math.asin(1.75 / 6.65), A0 = -PI / 2 + ga, A1 = -PI / 2 + 2 * PI - ga;
    const lt = ledTex(promo, col); lt.repeat.set(4, 1);
    const lb = new T.Mesh(arcGeo(6.65, 6.65, -.3, .48, A0, A1, 72), new T.MeshBasicMaterial({ map: lt, color: new T.Color(1.3, 1.3, 1.3), side: T.DoubleSide })); scene.add(lb);
    bake(scene, mat('#0a0a0c', .5, { side: T.DoubleSide }), [[arcGeo(6.6, 6.9, .48, .48, A0, A1, 72), [0, 0, 0]], [arcGeo(6.9, 6.9, -.3, .48, A0, A1, 72), [0, 0, 0]]]);
    anim(scene, (t, dt, v, f) => { lt.offset.x = (t * .012) % 1; lb.material.color.setScalar(f.walk ? 1.05 + Math.max(0, Math.sin(t * 6)) * .35 : 1.3); });
    // seating bowl: stepped risers, seats, stair aisles with step lights, back wall, suites ring, exits
    const rows = [5, 5, 8, 11][tier - 2] || 6, R0 = 7.2, GAP = 1.05, RISE = .55, AS = [-PI / 2 - 1.05, -PI / 2 + 1.05, -PI / 2 - 2.15, -PI / 2 + 2.15, PI / 2];
    const angD = (a, b) => Math.abs(((a - b) % (2 * PI) + 3 * PI) % (2 * PI) - PI);
    const inAisle = (x, z, w = .55) => { const a = Math.atan2(z, x), r = Math.hypot(x, z); return AS.some(s => angD(a, s) * r < w); };
    const TRD = [], RSR = [];
    for (let k = 0; k < rows; k++) { const r = R0 + k * GAP, y = -.3 + k * RISE, g0 = -PI / 2 + Math.asin(Math.min(.99, 2.05 / r)), g1 = -PI / 2 + 2 * PI - Math.asin(Math.min(.99, 2.05 / r));
      TRD.push([arcGeo(r - .5, r + .55, y, y, g0, g1, 64), [0, 0, 0]]); RSR.push([arcGeo(r + .55, r + .55, y, y + RISE, g0, g1, 64), [0, 0, 0]]); }
    const rTop = R0 + rows * GAP - .5, yTop = -.3 + rows * RISE;
    bake(scene, mat('#18161c', .85, { side: T.DoubleSide }), TRD); bake(scene, mat('#0d0c10', .9, { side: T.DoubleSide }), RSR);
    const STP = [], SL = [];
    for (const s of AS) for (let k = 0; k < rows; k++) { const r = R0 + k * GAP, y = -.3 + k * RISE, ry = Math.atan2(-Math.cos(s), -Math.sin(s)), ux = -Math.sin(s), uz = Math.cos(s);
      STP.push([GEO.box, [Math.cos(s) * (r + .3), y + RISE / 4, Math.sin(s) * (r + .3)], [1.0, RISE / 2, .5], [0, ry, 0]]);
      for (const o of [-.52, .52]) SL.push([GEO.box, [Math.cos(s) * (r - .46) + ux * o, y + .03, Math.sin(s) * (r - .46) + uz * o], [.07, .04, .07]], [GEO.box, [Math.cos(s) * (r + .06) + ux * o, y + RISE / 2 + .03, Math.sin(s) * (r + .06) + uz * o], [.07, .04, .07]]); }
    bake(scene, mat('#1c1a20', .8), STP); bake(scene, glow('#ffd9a0', 2.4), SL);
    mesh(new T.CylinderGeometry(rTop + .6, rTop + .6, yTop + 4.6, 72, 1, true), mat('#0b0a0e', .95, { side: T.BackSide }), [0, -.3 + (yTop + 4.6) / 2, 0], null, scene, false);
    const ste = ctex(1024, 128, (c, w, h) => { c.fillStyle = '#08080b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const x0 = i * 64 + 4, warm = R() < .75; const g = c.createLinearGradient(0, 20, 0, 108); g.addColorStop(0, warm ? '#ffcf8f' : '#7fa8ff'); g.addColorStop(1, warm ? '#8a4a20' : '#22305a'); c.fillStyle = g; c.fillRect(x0, 20, 56, 88); c.fillStyle = 'rgba(0,0,0,.6)'; for (let p = 0; p < 4; p++) { const px = x0 + 6 + R() * 44; c.beginPath(); c.arc(px, 84, 6, 0, 7); c.fill(); c.fillRect(px - 8, 88, 16, 20); } } c.fillStyle = col; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); });
    ste.wrapS = T.RepeatWrapping; ste.repeat.set(10, 1);
    mesh(new T.CylinderGeometry(rTop + .55, rTop + .55, 1.5, 72, 1, true), new T.MeshBasicMaterial({ map: ste, side: T.BackSide, color: new T.Color(.9, .9, .9) }), [0, yTop + 3.4, 0], null, scene, false);
    const EX = []; for (const s of AS) { const r = rTop + .5; EX.push([GEO.box, [Math.cos(s) * r, yTop + 2.25, Math.sin(s) * r], [.75, .28, .04], [0, Math.atan2(-Math.cos(s), -Math.sin(s)), 0]]); } bake(scene, exitMat(), EX);
    const VO = []; for (const s of AS.slice(0, 4)) { const r = rTop + .52; VO.push([GEO.box, [Math.cos(s) * r, yTop + 1.0, Math.sin(s) * r], [1.3, 2.0, .04], [0, Math.atan2(-Math.cos(s), -Math.sin(s)), 0]]); } bake(scene, mat('#020203', 1), VO);
    // seats + crowd
    const fill = [0, 0, 0, .8, .9, 1][tier] || .85, seatsAll = ringPts(R0, rows, GAP, RISE, .75, 0).filter(p => !(Math.abs(p[0]) < 2.05 && p[2] < 0)).filter(p => !inAisle(p[0], p[2]) && !(Math.abs(p[0]) < 6.3 && p[2] < -12.9)).map(p => (p[1] -= .3, p));
    seats(scene, seatsAll, 'arena', tier >= 4 ? CC.clone().multiplyScalar(.3).getStyle() : '#26232b');
    // walkway side walls (vomitory) with promo-colour LED cap, from the floor boards back to the tunnel
    const VW = [], VL = [];
    for (const sx of [-1, 1]) for (let k = 0; k < rows; k++) { const r = R0 + k * GAP, z0 = -Math.sqrt(Math.max(0, (r - .5) ** 2 - 4.4)), z1 = -Math.sqrt(Math.max(0, (r + .55) ** 2 - 4.4)), zc = (z0 + z1) / 2, ht = k * RISE + 1.0;
      if (zc < -12.5) break; VW.push([GEO.box, [sx * 2.12, -.3 + ht / 2, zc], [.14, ht, z0 - z1 + .02]]); VL.push([GEO.box, [sx * 2.12, -.3 + ht + .02, zc], [.16, .04, z0 - z1 + .02]]); }
    bake(scene, mat('#0e0d11', .6), VW, true); bake(scene, glow(col, 2.2), VL);
    // truss rig with fixture heads, centre-hung screen, moving heads
    const TH = 4.9, TY = 8.3, TRI = [], FX = [], LN = [];
    for (const [ax, az, bx, bz] of [[-TH, -TH, TH, -TH], [TH, -TH, TH, TH], [TH, TH, -TH, TH], [-TH, TH, -TH, -TH]]) {
      const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = -Math.atan2(bz - az, bx - ax), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (const [o, y] of [[-.2, .2], [.2, .2], [-.2, -.2], [.2, -.2]]) TRI.push([GEO.box, [mx + nx * o, TY + y, mz + nz * o], [L + .4, .05, .05], [0, ry, 0]]);
      for (let i = 0; i <= 20; i++) { const t = i / 20, px = ax + (bx - ax) * t, pz = az + (bz - az) * t; for (const o of [-.2, .2]) TRI.push([GEO.box, [px + nx * o, TY, pz + nz * o], [.03, .45, .03], [0, ry, i % 2 ? .7 : -.7]]);
        if (i % 2 && i > 1 && i < 19) { const from = new T.Vector3(px, TY - .42, pz), q = qLook(from, new T.Vector3(px * .3, 0, pz * .3)); FX.push([GEO.box, [px, TY - .35, pz], [.22, .3, .22], q], [GEO.box, [px, TY - .2, pz], [.3, .04, .04], [0, ry, 0]]); LN.push([GEO.cyl, [px, TY - .5, pz], [.085, .02, .085], q, i % 4 === 1 ? col : null]); } }
    }
    bake(scene, mat('#2c2c31', .4, { metalness: .75 }), TRI); bake(scene, mat('#141417', .5, { metalness: .4 }), FX); bake(scene, new T.MeshBasicMaterial({ color: new T.Color(3, 2.8, 2.4) }), LN);
    const jb = grp(scene, [0, 8.2, 0]);
    const jcv = document.createElement('canvas'); jcv.width = 512; jcv.height = 256; const jt = new T.CanvasTexture(jcv); jt.encoding = T.sRGBEncoding;
    mesh(GEO.box, new T.MeshBasicMaterial({ color: '#060608' }), [0, 0, 0], [3.1, 1.9, 3.1], jb, false);
    const sm = new T.MeshBasicMaterial({ map: jt, color: new T.Color(1.15, 1.15, 1.15) });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2, s = mesh(new T.PlaneGeometry(2.95, 1.6), sm, [Math.sin(a) * 1.56, -.05, Math.cos(a) * 1.56], null, jb, false); s.rotation.y = a; }
    bake(jb, glow(col, 2.2), [0, 1, 2, 3].flatMap(i => { const a = i * PI / 2, x = Math.sin(a) * 1.6, z = Math.cos(a) * 1.6; return [[GEO.box, [x, -.93, z], [Math.abs(z) > 1 ? 3.25 : .06, .06, Math.abs(x) > 1 ? 3.25 : .06]], [GEO.box, [x, .9, z], [Math.abs(z) > 1 ? 3.25 : .06, .05, Math.abs(x) > 1 ? 3.25 : .06]]]; }));
    
    bake(jb, mat('#222', .5, { metalness: .6 }), [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]].map(([x, z]) => [GEO.box, [x, 5, z], [.03, 8, .03]]));
    let jbT = 0; anim(scene, (t, dt, v, f) => { if ((jbT -= dt) > 0) return; jbT = HI ? .25 : 1; jumboDraw(jcv.getContext('2d'), 512, 256, v, f, promo, col); jt.needsUpdate = true; });
    if (HI) { // moving heads: sweep the bowl during walkouts, idle low washes during the fight
      const MH = []; for (const [x, z] of [[-TH, -TH], [TH, -TH], [TH, TH], [-TH, TH], [0, -TH], [TH, 0], [0, TH], [-TH, 0]]) { const from = new T.Vector3(x, TY - .55, z); mesh(GEO.sph, mat('#18181b', .4, { metalness: .5 }), [x, TY - .4, z], [.2, .22, .2], scene, false); MH.push({ from, b: beam(scene, from, new T.Vector3(x * 2, 0, z * 2), MH.length % 2 ? 0xffffff : CC.getHex(), .9, 0), k: 0 }); }
      anim(scene, (t, dt, v, f) => { const hot = !!(f.walk || v.intro || v.celebrate); MH.forEach((m, i) => { m.k += ((hot ? 1.1 : .16) - m.k) * Math.min(1, dt * 2); m.b.material.uniforms.k.value = m.k;
        const a = Math.atan2(m.from.z, m.from.x) + Math.sin(t * (hot ? .9 : .25) + i * 1.7) * (hot ? 1.1 : .5), r = hot ? 9 + Math.sin(t * .7 + i) * 4 : 11, to = new T.Vector3(Math.cos(a) * r, hot ? 1 + Math.sin(t * 1.3 + i) * 1.5 : 2.5, Math.sin(a) * r);
        if (f.walk && f.walk.who >= 0 && i % 3 === 0) to.copy(f.chars[f.walk.who].root.position);
        updBeam(m.b, m.from, to, hot ? 1.1 : .8); }); });
    }
    // ringside: cageside tables, tv cameras on tripods, photographers, camera crane
    const rs = []; cageside(scene, 4, rs);
    const TV = [], TL = [];
    for (const a of [.72, PI - .72, -PI / 2 + .62]) { const r = 6.05, x = Math.cos(a) * r, z = Math.sin(a) * r, ry = Math.atan2(-x, -z), ux = Math.sin(ry), uz = Math.cos(ry);
      for (let k = 0; k < 3; k++) { const b = k * 2.09 + ry, lx = x + Math.sin(b) * .32, lz = z + Math.cos(b) * .32; TV.push([GEO.cyl, [(x + lx) / 2, .3, (z + lz) / 2], [.02, 1.25, .02], qLook(new T.Vector3(lx, -.3, lz), new T.Vector3(x, .9, z))]); }
      TV.push([GEO.box, [x, 1.15, z], [.26, .3, .55], [0, ry, 0]], [GEO.cyl, [x + ux * .36, 1.17, z + uz * .36], [.08, .3, .08], [PI / 2, ry, 0, 'YXZ']], [GEO.box, [x - ux * .2 + uz * .18, 1.3, z - uz * .2 - ux * .18], [.12, .1, .14], [0, ry, 0]], [GEO.cyl, [x - ux * .45, 1.05, z - uz * .45], [.015, .5, .015], [PI / 2, ry, 0, 'YXZ']]);
      TL.push([GEO.box, [x, 1.34, z], [.04, .03, .04]]); rs.push([x - ux * .55, .15 - .3, z - uz * .55, 1]); }
    bake(scene, mat('#1a1a1d', .4, { metalness: .5 }), TV, true); bake(scene, glow('#ff2020', 3), TL);
    const PH = [], phl = [];
    for (const a of [.38, PI - .38, -.42, PI + .42, 1.25, PI - 1.25]) { const r = 5.75, x = Math.cos(a) * r, z = Math.sin(a) * r, ux = -x / r, uz = -z / r; rs.push([x, -.15, z, 0]); PH.push([GEO.box, [x + ux * .3, .82, z + uz * .3], [.16, .12, .12], [0, Math.atan2(x, z), 0]], [GEO.cyl, [x + ux * .42, .82, z + uz * .42], [.045, .14, .045], [PI / 2, Math.atan2(x, z), 0, 'YXZ']]); phl.push([x + ux * .5, .95, z + uz * .5]); }
    bake(scene, mat('#111', .4), PH);
    const pfx = phl.map(p => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft(), color: new T.Color(4, 4, 4.4), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); s.position.set(...p); s.scale.setScalar(.32); scene.add(s); return s; });
    anim(scene, (t, dt, v, f) => pfx.forEach(s => { if (s.material.opacity > 0) s.material.opacity -= dt * 9; else if (R() < dt * (f.walk ? 1.5 : .35 + (f.hype || 0) * .6)) s.material.opacity = 1; }));
    const cr = grp(scene, [-6.2, -.3, 4.5]); mesh(GEO.cyl, mat('#333', .4, { metalness: .7 }), [0, 1, 0], [.12, 2, .12], cr); const arm = mesh(GEO.box, mat('#444', .4, { metalness: .7 }), [1.2, 2.1, -.6], [3, .08, .08], cr); arm.rotation.y = .5; mesh(GEO.box, mat('#111', .4), [2.4, 2.1, -1.3], [.3, .25, .4], cr);
    // hanging promo banners
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, b = mesh(GEO.box, banner(promo, '#0a0a0a', col), [Math.cos(a) * 13, 9.2, Math.sin(a) * 13], [5, 1.2, .05], scene, false); b.rotation.y = -a + PI / 2; }
    haze(scene, [[0, 6.5, 0, 18, new T.Color(.3, .28, .25), .07], [0, 3.5, -9, 14, CC.clone().multiplyScalar(.3), .08], [-9, 4, 2, 12, new T.Color(.25, .1, .15), .06], [9, 4, 2, 12, new T.Color(.1, .15, .3), .06]]);
    crowd(scene, rs, false);
    return crowd(scene, seatsAll.filter(() => R() < fill).map(p => p.slice()), true);
  }
  // ---------- ring walks: entrance tunnel, runway, follow-spot, pyro, cornermen ----------
  const AISLE = p => !(Math.abs(p[0]) < 1.5 && p[2] < 0);
  function tunnel(scene, promo, z, ww = 10, wh = 5.5, wz = -.55) {
    const g = grp(scene, [0, 0, z]), frame = mat('#141418', .35, { metalness: .75 }), col = new T.Color(P_col(promo));
    mesh(GEO.box, frame, [-1.65, 1.95, 0], [.38, 3.9, .7], g); mesh(GEO.box, frame, [1.65, 1.95, 0], [.38, 3.9, .7], g); mesh(GEO.box, frame, [0, 4.05, 0], [3.7, .55, .7], g);
    const led = new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.4) });
    for (const x of [-1.44, 1.44]) mesh(GEO.box, led, [x, 1.95, .36], [.06, 3.7, .02], g, false);
    mesh(GEO.box, led, [0, 3.76, .36], [2.94, .06, .02], g, false);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding;
    mesh(GEO.box, new T.MeshBasicMaterial({ map: tx, color: new T.Color(1.5, 1.5, 1.5) }), [0, 4.05, .36], [3.3, .46, .01], g, false);
    // LED video wall behind the arch
    const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 512; const wt = new T.CanvasTexture(wc); wt.encoding = T.sRGBEncoding;
    mesh(new T.PlaneGeometry(ww, wh), new T.MeshBasicMaterial({ map: wt, color: new T.Color(1.1, 1.1, 1.1) }), [0, wh / 2 - .3, wz], null, g, false);
    mesh(GEO.box, mat('#0a0a0c', .5, { metalness: .4 }), [0, wh / 2 - .3, wz - .08], [ww + .3, wh + .3, .1], g, false);
    mesh(GEO.box, mat('#030303', 1), [0, 1.9, -.35], [2.9, 3.7, .05], g, false);
    const rw = mesh(GEO.box, mat('#0b0b0d', .25, { metalness: .4 }), [0, -.12, (-4.6 - z) / 2], [2.3, .36, -4.6 - z], g); rw.receiveShadow = true;
    const dot = new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.3, 2) }), DT = [];
    for (let q = .4; q < -4.8 - z; q += .55) for (const x of [-1.16, 1.16]) DT.push([GEO.sph, [x, .08, q], [.028, .028, .028]]);
    bake(g, dot, DT);
    const T0 = { g, cv, tx, wc, wt, z, col: '#' + col.getHexString(), promo, name: '', corner: '', wT: 0 };
    wallDraw(T0, 0); return T0;
  }
  function wallDraw(T0, t) {
    const c = T0.wc.getContext('2d'), w = T0.wc.width, h = T0.wc.height, on = !!T0.name, cc = on ? (T0.corner === 'RED CORNER' ? '#c0261d' : '#1f4fd1') : T0.col;
    const g = c.createRadialGradient(w / 2, h * .55, 20, w / 2, h * .55, w * .62); g.addColorStop(0, new T.Color(cc).multiplyScalar(.9).getStyle()); g.addColorStop(1, '#040406'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = -2; i < 12; i++) { const x = ((i * 120 + t * 160) % (w + 400)) - 200; c.fillStyle = `rgba(255,255,255,${.035 + (i % 3) * .02})`; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 140, h); c.lineTo(x - 200, h); c.fill(); } c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (on) { c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'bold 34px Arial, sans-serif'; c.fillText('N O W   E N T E R I N G', w / 2, 120); c.fillStyle = '#fff'; c.shadowColor = cc; c.shadowBlur = 30; c.font = 'italic 900 104px Arial Black, Arial, sans-serif'; c.fillText(String(T0.name).toUpperCase(), w / 2, 250, w - 80); c.shadowBlur = 0; c.font = 'bold 36px Arial'; c.fillStyle = cc === '#c0261d' ? '#ff8b7e' : '#8fb8ff'; c.fillText(T0.corner, w / 2, 350); }
    else { c.fillStyle = '#fff'; c.font = 'italic 900 92px Arial Black, Arial, sans-serif'; c.fillText(T0.promo.toUpperCase(), w / 2, 230, w - 80); c.font = 'bold 34px Arial'; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('★  LIVE  FIGHT  NIGHT  ★', w / 2, 320); }
    c.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h);
    T0.wt.needsUpdate = true;
  }
  function tunnelScreen(T0, name, corner) {
    const c = T0.cv.getContext('2d'), w = T0.cv.width, h = T0.cv.height, gr = c.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#050505'); gr.addColorStop(.5, corner === 'RED CORNER' ? '#4a0a0a' : '#0a1a4a'); gr.addColorStop(1, '#050505');
    c.fillStyle = gr; c.fillRect(0, 0, w, h); c.textAlign = 'center';
    c.fillStyle = corner === 'RED CORNER' ? '#ff6b5e' : '#6fa8ff'; c.font = '700 18px Roboto, sans-serif'; c.fillText(corner, w / 2, 26);
    c.fillStyle = '#fff'; c.font = 'italic 900 46px Roboto, sans-serif'; c.fillText(String(name || '').toUpperCase(), w / 2, 76, w - 30);
    T0.tx.needsUpdate = true; T0.name = name; T0.corner = corner; wallDraw(T0, 0);
  }
  function walkPath(v, i, p) {
    const A = new T.Vector3(0, 0, fx.tun.z + .2), B = new T.Vector3(0, 0, -4.7), C = new T.Vector3((v.x[i] - 450) / 70, 0, 0);
    if (p < .8) return [A.lerp(B, p / .8), new T.Vector3(0, 0, 1)];
    const d = C.clone().sub(B); return [B.lerp(C, (p - .8) / .2), d.lengthSq() > 1e-4 ? d.normalize() : new T.Vector3(0, 0, 1)];
  }
  function walk(i, name, corner) {
    if (!fx || !fx.tun) return;
    if (fx.walk && fx.walk.who >= 0) fx.wd[fx.walk.who] = true;
    if (i < 0) { try { HK.gear && fx.chars.forEach(c => HK.gear(c, 'fight')); } catch (e) { } if (fx.tun.name) { fx.tun.name = ''; wallDraw(fx.tun, fx.t); } fx.walk = null; fx.wd = [true, true]; fx.chars.forEach(c => { c.root.visible = true; }); fx.wsp.intensity = 0; fx.wbeam.visible = false;
      fx.ent.forEach((e, k) => { e.root.visible = true; e.root.position.set(-5.1, 0, k ? .7 : -.7); e.root.rotation.y = PI / 2; e.cur = null; applyPose(e, POSE3.stand, 1); }); return; }
    fx.walk = { who: i, t: 0, dur: 7.2 }; tunnelScreen(fx.tun, name, corner); try { HK.gear && HK.gear(fx.chars[i], 'walk'); } catch (e) { }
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
    if ((fx.tun.wT -= dt) <= 0) { fx.tun.wT = HI ? .15 : .5; wallDraw(fx.tun, W.t); }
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
  // kick chamber / retraction (knee lifted and folded before the leg whips out), knee-strike pull, high cover-up
  POSE3.headC = P(GD, { rH: [-1.8, 0, .8], rK: [2.15, 0, 0], lK: [.22, 0, 0], sp: [-.12, 0, 0], ry: -.75, h: .95 });
  POSE3.bodyC = P(GD, { rH: [-1.5, 0, .65], rK: [2.05, 0, 0], lK: [.2, 0, 0], sp: [-.1, 0, 0], ry: -.7, h: .95 });
  POSE3.legC = P(GD, { rH: [-1.0, 0, .45], rK: [1.75, 0, 0], lK: [.2, 0, 0], sp: [-.05, 0, 0], ry: -.65 });
  POSE3.kneeC = P(POSE3.knee, { rH: [-.55, 0, .08], rK: [1.7, 0, 0], sp: [.15, 0, 0] });
  POSE3.block = P(GD, { lS: [-1.05, 0, .18], lE: [-2.5, 0, 0], rS: [-.95, 0, .22], rE: [-2.55, 0, 0], hd: [.28, 0, 0], sp: [.22, 0, 0], h: .9 });
  // strike timeline (render-time s): [impact, chamber end, hold at full extension, chamber pose]
  const SK3 = { jab: [.1, 0, .06], cross: [.12, 0, .07], hook: [.13, 0, .07], upper: [.13, 0, .07], sbf: [.16, 0, .07], head: [.21, .1, .08, 'headC'], shk: [.24, .1, .08],
    body: [.19, .09, .08, 'bodyC'], sbk: [.22, .08, .08], leg: [.16, .075, .07, 'legC'], knee: [.15, .07, .08, 'kneeC'] };
  // ---------- strike clips (timing/angles from motion capture) ----------
  // keys: [u, pose]; u <= 1 is a fraction of the impact time, then 'hit' (held at contact) or 'miss' (follow-through), then [secs after hold, pose] recovery.
  // A new strike starts from wherever the body is (spring state), so combos chain without snapping back to guard.
  const K = o => P(GD, o);
  const kick = (C, I, M, R) => ({ pre: [[.3, K(C.l)], [.6, K(C.c)], [1, K(I)]], miss: K(Object.assign({}, I, M)), post: [[.12, K(R)], [.3, GD]] });
  const CLIP = {
    // rear roundhouse: pivot on the lead foot, hips open ~80 deg before contact, knee chambers then snaps, kicking-side arm swings down/back, lead arm reaches
    body: kick({ l: { h: .95, ry: -.1, sp: [.05, 0, -.1], rH: [-.55, 0, .25], rK: [1.0, 0, 0], lK: [.42, 0, 0], rS: [-.2, 0, .6], rE: [-1.6, 0, 0], lS: [-.9, 0, .25], lE: [-1.6, 0, 0] },
        c: { h: 1.0, ry: .55, sp: [-.1, 0, -.25], ch: [0, -.15, 0], hd: [-.1, -.35, 0], rH: [-1.3, 0, 1.0], rK: [1.95, 0, 0], lK: [.45, 0, 0], rS: [.15, 0, .5], rE: [-.7, 0, 0], lS: [-1.05, 0, .25], lE: [-1.4, 0, 0] } },
      { h: 1.03, ry: 1.05, sp: [-.18, 0, -.3], ch: [0, -.42, 0], hd: [-.1, -.6, 0], rH: [-1.45, 0, 1.35], rK: [.22, 0, 0], lH: [-.1, 0, .06], lK: [.45, 0, 0], rS: [.5, 0, .3], rE: [-.3, 0, 0], lS: [-1.0, 0, .25], lE: [-1.3, 0, 0] },
      { ry: 1.75, ch: [0, -.2, 0], rK: [.1, 0, 0] },
      { h: .97, ry: .6, sp: [-.1, 0, -.2], ch: [0, -.1, 0], rH: [-1.2, 0, .85], rK: [1.8, 0, 0], lK: [.4, 0, 0], rS: [0, 0, .45], rE: [-1.2, 0, 0], lS: [-1.0, 0, .2], lE: [-1.6, 0, 0] }),
    head: kick({ l: { h: .96, ry: -.05, sp: [0, 0, -.15], rH: [-.7, 0, .3], rK: [1.1, 0, 0], lK: [.4, 0, 0], rS: [-.1, 0, .6], rE: [-1.5, 0, 0], lS: [-1.0, 0, .2], lE: [-1.5, 0, 0] },
        c: { h: 1.02, ry: .6, sp: [-.15, 0, -.28], ch: [0, -.2, 0], hd: [-.1, -.4, 0], rH: [-1.75, 0, 1.1], rK: [2.15, 0, 0], lK: [.45, 0, 0], rS: [.25, 0, .5], rE: [-.6, 0, 0], lS: [-1.05, 0, .25], lE: [-1.35, 0, 0] } },
      { h: 1.06, ry: 1.15, sp: [-.3, 0, -.38], ch: [0, -.45, 0], hd: [0, -.65, 0], rH: [-1.95, 0, 1.45], rK: [.15, 0, 0], lH: [-.1, 0, .06], lK: [.4, 0, 0], rS: [.6, 0, .3], rE: [-.3, 0, 0], lS: [-1.05, 0, .25], lE: [-1.25, 0, 0] },
      { ry: 1.7, ch: [0, -.15, 0], rK: [.1, 0, 0] },
      { h: .97, ry: .65, sp: [-.15, 0, -.25], rH: [-1.5, 0, .95], rK: [2.0, 0, 0], lK: [.4, 0, 0], rS: [0, 0, .45], rE: [-1.2, 0, 0], lS: [-1.0, 0, .2], lE: [-1.6, 0, 0] }),
    // low kick: shorter chamber, shin chops down through the thigh, hips turn over a bit less
    leg: kick({ l: { h: .94, ry: -.15, rH: [-.45, 0, .2], rK: [.9, 0, 0], lK: [.45, 0, 0], rS: [-.2, 0, .55], rE: [-1.6, 0, 0] },
        c: { h: .97, ry: .4, sp: [-.05, 0, -.15], ch: [0, -.1, 0], hd: [-.1, -.3, 0], rH: [-1.05, 0, .75], rK: [1.6, 0, 0], lK: [.45, 0, 0], rS: [.1, 0, .5], rE: [-.9, 0, 0], lS: [-1.1, 0, .2], lE: [-1.3, 0, 0] } },
      { h: .95, ry: .8, sp: [-.12, 0, -.22], ch: [0, -.35, 0], hd: [-.15, -.45, 0], rH: [-.75, 0, .85], rK: [.3, 0, 0], lK: [.5, 0, 0], rS: [.4, 0, .3], rE: [-.4, 0, 0], lS: [-1.0, 0, .25], lE: [-1.3, 0, 0] },
      { ry: 1.4, rH: [-.55, 0, .6], rK: [.2, 0, 0] },
      { h: .94, ry: .2, rH: [-.6, 0, .4], rK: [1.4, 0, 0], lK: [.4, 0, 0], rS: [-.2, 0, .45], rE: [-1.5, 0, 0] }),
    // knee: hips thrust through, rise on the support toe, hands pull the head down
    knee: { pre: [[.35, K({ h: .95, ry: -.2, rH: [-.6, 0, .1], rK: [1.6, 0, 0], lS: [-1.4, 0, .15], lE: [-.6, 0, 0], rS: [-1.4, 0, .15], rE: [-.6, 0, 0], sp: [.15, 0, 0] })],
        [1, K({ h: 1.03, ry: .1, rH: [-1.75, 0, .1], rK: [2.2, 0, 0], lK: [.3, 0, 0], lS: [-1.1, 0, .1], lE: [-1.2, 0, 0], rS: [-1.1, 0, .1], rE: [-1.2, 0, 0], sp: [.05, 0, 0], ch: [0, 0, 0], hd: [.25, 0, 0] })]],
      miss: K({ h: 1.03, ry: .2, rH: [-1.9, 0, .1], rK: [2.1, 0, 0], sp: [-.1, 0, 0], ch: [0, 0, 0] }), post: [[.12, K({ rH: [-.8, 0, .1], rK: [1.7, 0, 0] })], [.28, GD]] },
    // punches: small dip/load, hips + shoulders drive the hand, chin tucked, retract along the same line
    jab: { pre: [[.35, K({ h: .91, ry: -.5, lS: [-.85, 0, .22], lE: [-1.5, 0, 0] })], [1, K({ ry: -.62, sp: [.2, 0, 0], ch: [0, .1, 0], hd: [-.1, .25, 0], lS: [-1.55, 0, .08], lE: [-.08, 0, 0], lK: [.42, 0, 0] })]],
      miss: K({ ry: -.7, sp: [.3, 0, 0], ch: [0, .1, 0], hd: [-.1, .25, 0], lS: [-1.6, 0, .06], lE: [-.02, 0, 0], lK: [.5, 0, 0] }), post: [[.07, K({ lS: [-1.0, 0, .2], lE: [-1.2, 0, 0] })], [.17, GD]] },
    cross: { pre: [[.3, K({ h: .91, ry: -.55, rK: [.55, 0, 0], rS: [-.55, 0, .3], rE: [-2.0, 0, 0] })], [1, K({ ry: .12, sp: [.25, 0, .05], ch: [0, .55, 0], hd: [-.1, -.25, 0], rS: [-1.55, 0, .08], rE: [-.08, 0, 0], lS: [-.75, 0, .3], lE: [-2.15, 0, 0], rK: [.22, 0, 0], lK: [.45, 0, 0] })]],
      miss: K({ ry: .3, sp: [.38, 0, .08], ch: [0, .65, 0], hd: [-.1, -.3, 0], rS: [-1.6, 0, .05], rE: [-.02, 0, 0], lS: [-.75, 0, .3], lE: [-2.15, 0, 0], rK: [.2, 0, 0], lK: [.55, 0, 0] }), post: [[.08, K({ ry: -.2, rS: [-.9, 0, .25], rE: [-1.4, 0, 0] })], [.2, GD]] },
    hook: { pre: [[.3, K({ h: .9, ry: -.3, ch: [0, .45, 0], lS: [-.8, 0, .55], lE: [-1.5, 0, 0], lK: [.45, 0, 0] })], [1, K({ h: .9, ry: -.95, sp: [.15, 0, .12], ch: [0, -.35, 0], hd: [-.1, .4, 0], lS: [-1.3, 0, 1.2], lE: [-1.5, 0, 0], lK: [.4, 0, 0] })]],
      miss: K({ h: .89, ry: -1.3, sp: [.2, 0, .18], ch: [0, -.45, 0], hd: [-.1, .45, 0], lS: [-1.3, 0, 1.0], lE: [-1.3, 0, 0], lK: [.4, 0, 0] }), post: [[.08, K({ ry: -.6, lS: [-.9, 0, .6], lE: [-1.7, 0, 0] })], [.2, GD]] },
    upper: { pre: [[.4, K({ h: .84, sp: [.3, 0, .05], ry: -.3, rS: [-.35, 0, .2], rE: [-2.2, 0, 0], rK: [.6, 0, 0], lK: [.55, 0, 0] })], [1, K({ h: .96, sp: [.02, 0, 0], ry: .05, ch: [0, .6, 0], hd: [-.15, -.2, 0], rS: [-1.05, 0, .25], rE: [-2.35, 0, 0], rK: [.25, 0, 0] })]],
      miss: K({ h: .98, sp: [-.05, 0, 0], ry: .15, ch: [0, .7, 0], rS: [-1.35, 0, .2], rE: [-2.0, 0, 0], rK: [.2, 0, 0] }), post: [[.09, K({ h: .9, rS: [-.7, 0, .3], rE: [-2.2, 0, 0] })], [.2, GD]] },
  };
  for (const k of ['body', 'head', 'leg', 'knee']) POSE3[k] = CLIP[k].pre[CLIP[k].pre.length - 1][1]; // static poses match the clips' contact frames
  const easeS = t => t * t * (3 - 2 * t);
  function lerpPose(a, b, s, o) { o.h = a.h + (b.h - a.h) * s; o.rx = a.rx + (b.rx - a.rx) * s; o.ry = a.ry + (b.ry - a.ry) * s; for (const j of JN) { const x = a[j], y = b[j], z = o[j] || (o[j] = [0, 0, 0]); z[0] = x[0] + (y[0] - x[0]) * s; z[1] = x[1] + (y[1] - x[1]) * s; z[2] = x[2] + (y[2] - x[2]) * s; } return o; }
  // sample a clip at strike time t; returns null once fully recovered. start = spring pose when the strike began (combo chaining)
  // living stance: bounce on the balls of the feet, weight shifts, head movement, pumping hands, random feints; strikes get a little per-throw variation
  const nz = x => Math.sin(x) + .5 * Math.sin(2.3 * x + 1.7);
  function livePose(i, p, t, disp, dt, sk) {
    const L = fx.lf[i] || (fx.lf[i] = { f: 1.75 + R() * .55, ph: R() * 6, ft: .8 + R() * 2, fk: 0, fd: 0, sd: 1 });
    const g = disp === 'guard', a = g ? 1 : sk ? .3 : .55, ph = t * L.f * 6.2832 + L.ph, bb = .5 - .5 * Math.cos(ph);
    p.h -= bb * .03 * a; p.lK[0] += bb * .2 * a; p.rK[0] += bb * .2 * a; p.lH[0] -= bb * .1 * a; p.rH[0] -= bb * .1 * a;
    p.sp[2] += nz(t * .7 + i * 3) * .05 * a; p.ry += nz(t * .5 + i) * .09 * a; p.sp[0] += nz(t * .6 + 5 + i) * .035 * a;
    p.hd[1] += nz(t * .9 + i * 2) * .08 * a; p.hd[2] += nz(t * 1.1 + i) * .05 * a;
    p.lS[0] += Math.sin(ph + 1) * .05 * a; p.rS[0] += Math.sin(ph + 2.5) * .04 * a; p.lE[0] -= Math.sin(ph + 1) * .07 * a;
    if (g) { L.ft -= dt; if (L.ft < 0 && !L.fk) { L.fk = 1 + Math.floor(R() * 4); L.fd = 0; L.sd = R() < .5 ? 1 : -1; L.ft = 1 + R() * 2.6; } }
    if (L.fk) { L.fd += dt; const s = Math.sin(Math.min(1, L.fd / .34) * Math.PI);
      if (L.fk === 1) { p.lS[0] -= .45 * s; p.lE[0] += .65 * s; p.ry -= .12 * s; p.sp[0] += .06 * s; }
      else if (L.fk === 2) { p.h -= .07 * s; p.lK[0] += .35 * s; p.rK[0] += .35 * s; p.lH[0] -= .22 * s; p.rH[0] -= .22 * s; p.sp[0] += .14 * s; }
      else if (L.fk === 3) { p.sp[2] += .2 * s * L.sd; p.hd[2] += .15 * s * L.sd; p.ry += .1 * s; }
      else { p.lH[0] -= .35 * s; p.lK[0] += .5 * s; }
      if (L.fd > .34 || !g) L.fk = 0; }
    if (sk && sk.jr != null) { const S = SK3[sk.kind], e = S ? Math.sin(Math.PI * Math.min(1, sk.t / (S[0] + S[2] + .18))) : 0; p.ry += sk.jr * e; p.sp[0] += sk.jl * e; p.hd[1] += sk.jh * e; }
    return p;
  }
  function clipPose(cl, S, sk, o) {
    const tI = S[0], tH = tI + S[2], t = sk.t;
    if (t < tI) { const ks = cl.pre; let a = sk.p0, u0 = 0;
      for (let k = 0; k < ks.length; k++) { const u1 = ks[k][0] * tI; if (t <= u1) { const s = (t - u0) / Math.max(1e-3, u1 - u0); return lerpPose(a, ks[k][1], k === ks.length - 1 ? s * s * (1.6 - .6 * s) : easeS(s), o); } a = ks[k][1]; u0 = u1; } }
    const hitP = cl.pre[cl.pre.length - 1][1], end = sk.land || sk.blk ? hitP : cl.miss;
    if (t < tH) return lerpPose(hitP, end, easeS((t - tI) / Math.max(1e-3, S[2])), o);
    let a = end, u0 = 0; for (const [d, p] of cl.post) { if (t - tH <= d) return lerpPose(a, p, easeS((t - tH - u0) / (d - u0)), o); a = p; u0 = d; }
    return null;
  }
  // critically damped spring toward a pose (exact step: stable at any frame time, keeps velocity so motion flows between strikes)
  function cdS(x, v, g, w, dt) { const e = x - g, q = (v + w * e) * dt, ex = Math.exp(-w * dt); return [g + (e + q) * ex, (v - w * q) * ex]; }
  function applyPoseS(c, p, dt, w) {
    if (!c.cur) c.cur = JSON.parse(JSON.stringify(p));
    if (!c.vel) c.vel = JSON.parse(JSON.stringify(Z)), Object.keys(c.vel).forEach(k => { if (Array.isArray(c.vel[k])) c.vel[k] = [0, 0, 0]; else c.vel[k] = 0; });
    const C = c.cur, V = c.vel; let r;
    for (const k of ['h', 'rx', 'ry']) { r = cdS(C[k], V[k], p[k], w, dt); C[k] = r[0]; V[k] = r[1]; }
    for (const j of JN) for (let i = 0; i < 3; i++) { r = cdS(C[j][i], V[j][i], p[j][i], w, dt); C[j][i] = r[0]; V[j][i] = r[1]; }
    applyPose(c, C, 1);
  }
  // root-to-root distance at contact for a 1.8 m fighter (calibrated so the limb lands at ~93% extension and IK closes the rest)
  const GAP3 = { jab: .84, cross: .82, hook: .7, upper: .62, sbf: .78, head: .97, shk: .8, body: 1.0, sbk: .82, leg: .97, knee: .53 }; // kicks: shin (not foot) meets the target
  const LEFT = { jab: 1, hook: 1 }; // lead-hand strikes (others: rear hand / right leg)
  // hit reactions: damped springs (stiffness, damping) and per-strike impulses (rad/s, m/s); y/z channels mirror with the striking side
  const RCH = ['hx', 'hy', 'hz', 'cx', 'cy', 'by', 'bx', 'kb'];
  const RK = { hx: [260, 13], hy: [220, 12], hz: [240, 12], cx: [150, 11], cy: [150, 11], by: [110, 12], bx: [26, 9], kb: [100, 9] };
  const RIMP = { jab: { hx: -4.5, hy: 2, bx: .3 }, cross: { hx: -6, hy: 4, hz: -1.5, cy: 2, bx: .5 }, hook: { hy: 9, hz: -5, hx: -1.5, cy: 3.5, bx: .35 }, upper: { hx: -9, cx: -2.5, by: .5, bx: .3 },
    sbf: { hy: 8.5, hz: -4.5, hx: -2, cy: 3, bx: .4 }, head: { hz: -9, hy: 7, hx: -2, cy: 4.5, cx: -1, bx: .6 }, shk: { hz: -9, hy: 8, hx: -2, cy: 4.5, bx: .7 },
    body: { cx: 9, cy: 3, by: -1, hx: 5, bx: .5 }, sbk: { cx: 11, by: -1.2, hx: 6, bx: .9 }, knee: { cx: 11, by: -.4, hx: 6, bx: .3 }, leg: { kb: 11, by: -1.1, cy: -2, bx: .15 }, gnp: { hx: -8 } };
  const mkSpring = () => ({ x: Object.fromEntries(RCH.map(k => [k, 0])), v: Object.fromEntries(RCH.map(k => [k, 0])), dir: 1, e: 0 });
  function springStep(r, dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; let e = 0;
    for (let s = 0; s < n; s++) for (const k of RCH) { const [K, C] = RK[k]; r.v[k] += (-K * r.x[k] - C * r.v[k]) * h; r.x[k] += r.v[k] * h; }
    for (const k of RCH) e += Math.abs(r.x[k]) + Math.abs(r.v[k]) * .05; r.e = e;
  }
  const sstep3 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // world contact point of a fighter's active striking limb (glove front / lower shin / knee), from the IK rig
  function limbEnd(c, out) {
    const st = c._ik; if (!st || !st.limb) return null; const L = st.limb, sd = L[0] === 'l' ? 0 : 1;
    if (L[1] === 'A') return out.copy(st['a' + sd].end).applyMatrix4(st['a' + sd].b2.matrixWorld);
    if (L[1] === 'N') return out.setFromMatrixPosition(st.f[sd].b2.matrixWorld);
    return out.copy(st['k' + sd].end).applyMatrix4(st.f[sd].b2.matrixWorld);
  }
  const hkBone = (c, n) => c.hm && window.HUMAN ? c.hm.bones[HUMAN.bones.indexOf(n)] : null;
  function blobTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#c8c8c8'); g.addColorStop(.45, '#707070'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
  let fightR = null;
  function fightInit(canvas, v, promo, A, B) {
    fightDispose();
    const P = PROMOS.find(p => p.n === promo) || { lvl: 'pro', tier: 3 };
    // one renderer for every fight: per-fight renderers were retained by shared caches (~10MB/fight)
    let r = fightR;
    if (r) { const c = r.domElement; if (c !== canvas) { c.id = canvas.id; c.className = canvas.className; c.style.cssText = canvas.style.cssText; c.width = canvas.width; c.height = canvas.height; canvas.replaceWith(c); canvas = c; } r._w = r._h = 0; r.setRenderTarget(null); r.toneMappingExposure = .98; }
    else r = fightR = mkRenderer(canvas, { shadow: true, exp: .98 });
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
      tun = kind === 'arena' ? tunnel(scene, promo, -12.6, 12, 6.6, -.55) : tunnel(scene, promo, -10.4, 8.4, 4.6, -.42);
      const tc = kind === 'arena' ? '#121215' : '#1a0f22';
      for (let k = 0; k < 2; k++) { const e = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#111', bald: R() < .4, beard: R() < .5 }, { h: rf(1.72, 1.86), bulk: rf(1, 1.15), noGloves: true, shirt: tc, outfit: { shirt: tc, pants: '#0d0d10' }, fid: 'ent' + k + Math.floor(R() * 1e5), age: ri(28, 48), mus: .5, fat: rf(.2, .35) }); e.root.visible = false; scene.add(e.root); ent.push(e); }
      wsp = new T.SpotLight(0xffffff, 0, 0, .16, .45, 1); scene.add(wsp); scene.add(wsp.target);
      wbeam = beam(scene, new T.Vector3(0, 9, 0), new T.Vector3(0, 0, 0), 0xffffff, 1, 1.4); wbeam.visible = false;
      pyL = new T.PointLight(0xffb060, 0, 9); pyL.position.set(0, 3.5, tun.z + 1); scene.add(pyL);
      ph = phones(scene, per || []);
    }
    // ring announcer (introductions) and ring-card holder (walks the cage at each round)
    let an = null, rc = null;
    if (kind === 'arena' || kind === 'club') {
      an = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#111', bald: R() < .3, beard: R() < .3 }, { h: 1.8, bulk: 1.02, noGloves: true, shirt: '#0d0d10', outfit: { shirt: '#0d0d10', pants: '#0a0a0c' }, fid: 'ann' + Math.floor(R() * 1e5), age: 50, mus: .35, fat: .3 });
      an.root.visible = false; scene.add(an.root);
      const pc = P_col(promo), rcc = makeChar({ skin: pick(SKIN), hair: pick(HAIR), shorts: '#111', bald: false, beard: false, hs: 5 }, { h: 1.7, bulk: .86, noGloves: true, shirt: pc, outfit: { shirt: pc, pants: '#111' }, fid: 'rcg' + Math.floor(R() * 1e5), age: 25, mus: .3, fat: .2 });
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const ctx2 = new T.CanvasTexture(cv); ctx2.encoding = T.sRGBEncoding;
      const card = grp(rcc.root, [0, 2.12, .05]), cm = new T.MeshStandardMaterial({ map: ctx2, roughness: .5, emissive: '#ffffff', emissiveMap: ctx2, emissiveIntensity: .25 });
      mesh(new T.PlaneGeometry(.62, .39), cm, [0, 0, .01], null, card, false); mesh(new T.PlaneGeometry(.62, .39), cm, [0, 0, -.01], null, card, false).rotation.y = PI;
      rcc.root.visible = false; scene.add(rcc.root); rc = { c: rcc, cv, tx: ctx2, t: null, col: pc, promo };
    }
    const bT = blobTex(), blobs = chars.map(() => { const m = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ color: 0x000000, alphaMap: bT, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -PI / 2; m.renderOrder = 1; scene.add(m); return m; });
    fx = { r, scene, cam, chars, blobs, flashes, per, parts, t: 0, tun, ent, wsp, wbeam, pyL, ph, walk: null, an, rc, rnd: 0, clk: 300, wd: [true, true], ang: .35, kind, react: [null, null], stop: 0, slow: 0, kick: 0, flash, decals: [], ref,
      all: [...chars, ref, ...ent].filter(Boolean), rec: [], rt: 0, dmg: [0, 0], shot: 'main', shotT: 6, cut: false, koRT: null, rp: null,
      sk: [null, null], lv: [{}, {}], lf: [null, null], th: 0, thT: 0, thV: 0, thC: 1, sk3: v.sk3 || null, ox: [0, 0], disp: ['guard', 'guard'], pend: null, cp: [{}, {}], gp: [{}, {}], gpv: ['', ''], gh: [false, false], ge: [false, false], spr: [mkSpring(), mkSpring()], sq: [null, null], kdR: [false, false], cpo: new T.Vector3(), kickP: null,
      ikv: { tp: ['guard', 'guard'], ikw: [null, null], ikt: [null, null], ikr: [0, 0] }, ikT: [new T.Vector3(), new T.Vector3()] };
    { const host = canvas.parentElement; let ov = host.querySelector('#rpov'); if (!ov) { ov = document.createElement('div'); ov.id = 'rpov'; ov.innerHTML = '<i></i><i></i><b>REPLAY</b>'; host.appendChild(ov); } ov.classList.remove('on'); fx.ov = ov; if (!host.querySelector('#vign')) { const vg = document.createElement('div'); vg.id = 'vign'; host.appendChild(vg); } }
    try { if (window.FX && FX.ok) FX.init(scene, { renderer: r, host: canvas.parentElement }); } catch (e) { console.error(e); }
    try { if (HK.gear) { chars.forEach((c, i) => HK.gear(c, 'fight', { col: v.col[i] })); if (ref) HK.dressRef(ref); ent.forEach(e => HK.dressCorner(e)); } } catch (e) { console.error(e); }
    try { if (window.PHYS && !v.bk) PHYS.init({ arena: 'cage' }); } catch (e) { }
    sfx.start(kind, P.tier);
    return fx;
  }
  function cardDraw(rc, n) {
    const c = rc.cv.getContext('2d'), w = rc.cv.width, h = rc.cv.height; c.fillStyle = '#f4f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = rc.col; c.fillRect(0, 0, w, 30); c.fillRect(0, h - 12, w, 12);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = 'italic 900 18px Arial Black, Arial'; c.fillText(rc.promo.toUpperCase(), w / 2, 16, w - 16);
    c.fillStyle = '#111'; c.font = 'bold 22px Arial'; c.fillText('ROUND', w / 2, 52); c.font = '900 84px Arial Black, Arial'; c.fillText(String(n), w / 2, 108); rc.tx.needsUpdate = true;
  }
  // one strike landing: reactions (live only), sweat spray, shock ring, blood, flash, sound
  function hitFx(h, live) {
 const dc = fx.chars[h.d], ac = fx.chars[h.a];
      const pos = new T.Vector3(), le = new T.Vector3(), hb = h.zone === 'head' || h.zone === 'ground' ? hkBone(dc, 'head') : null;
      if (hb) { pos.setFromMatrixPosition(hb.matrixWorld); pos.y += .1 * (dc.root.scale.y || 1); } else (h.zone === 'head' || h.zone === 'ground' ? dc.hd : h.zone === 'body' ? dc.J.chest : dc.J.lK).getWorldPosition(pos);
      if (h.zone === 'body' && !hb) pos.y += .05;
      const dir = Math.sign(dc.root.position.x - ac.root.position.x) || 1, pw = h.ko ? 1.4 : h.big ? 1 : .55;
      // contact point: target surface facing the striking limb; spray along the strike line
      let sdir = dir;
      if (h.zone !== 'ground' && limbEnd(ac, le) && le.distanceTo(pos) < .6) {
        const rad = { head: .1, body: .14, leg: .075 }[h.zone] || .1, n = le.clone().sub(pos); const d = n.length();
        if (d > 1e-3) { n.divideScalar(d); pos.addScaledVector(n, Math.min(rad, d)); sdir = { x: -n.x, y: Math.max(-.3, -n.y), z: -n.z }; }
      }
      const sd = LEFT[h.kind] ? 1 : -1;
      if (live) {
        const sp = fx.spr[h.d], im = RIMP[h.kind] || (h.zone === 'body' ? RIMP.body : h.zone === 'leg' ? RIMP.leg : h.zone === 'ground' ? RIMP.gnp : RIMP.cross), j = pw * rf(.85, 1.15);
        sp.dir = dir; for (const k in im) sp.v[k] += im[k] * j * (k === 'hy' || k === 'hz' || k === 'cy' ? sd : 1);
        fx.stop = h.ko ? .22 : .035 + .075 * pw; if (h.ko) fx.slow = 1.1;
        if (h.zone === 'head' || h.zone === 'ground') fx.dmg[h.d] = Math.min(1, fx.dmg[h.d] + (h.ko ? .35 : h.big ? .1 : .03));
        if (h.big && !h.ko && R() < .3) { fx.shot = 'tight'; fx.shotT = rf(2.5, 4); fx.cut = true; }
      }
      if (h.zone === 'head') fx.sq[h.d] = { t: 0, a: pw, lat: !!(RIMP[h.kind] && Math.abs(RIMP[h.kind].hy || 0) > 8) };
      fx.kick = Math.max(fx.kick, pw); if (pw >= 1) fx.kickP = pos.clone();
      if (window.FX && FX.active) {
        FX.impact(pos, sdir, pw, h.zone, live);
        if ((h.big || h.ko) && h.zone === 'head' && R() < (fx.kind === 'bk' ? .9 : .55)) FX.blood(pos, h.ko ? .9 : .5, sdir, live);
        const kd = live && !h.ko && fx.sk3 && fx.sk3.kd && fx.sk3.a === h.a;
        if (live && (h.ko || kd)) { if (h.ko) FX.flash(.25); try { if (window.PHYS && PHYS.ready() && PHYS.ragdoll(dc, { x: dir, y: .15, z: sd * .15 }, h.ko ? 1.2 : .8, { now: fx.rt }) && kd) fx.kdR[h.d] = true; } catch (e) { } }
        fx.flash.position.copy(pos); fx.flash.intensity = h.big ? 2.2 : 1; sfx.hit(h.zone, pw); if (h.big) sfx.crowd(.9); fx.hype = Math.max(fx.hype || 0, h.ko ? 3 : h.big ? 1.4 : .5);
        return;
      }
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
  const _bv = new T.Vector3();
  function fightRender(canvas, v, dt) {
    if (!fx) return; canvas = fx.r.domElement;
    if (fx.blobs) fx.chars.forEach((c, i) => { const b = fx.blobs[i], h = (c.J && c.J.body) || c.root; if (!b || !h) return; h.getWorldPosition(_bv); b.position.set(_bv.x, c.root.position.y + .012, _bv.z); const k = clamp(1.25 - (_bv.y - c.root.position.y) * .35, .5, 1.1); b.scale.setScalar(k); b.material.opacity = clamp(k, .3, 1); });
    if (!fit(fx.r, fx.cam, canvas, 1.75)) return;
    const rdt = dt;
    if (fx.stop > 0) { fx.stop -= dt; dt *= .06; } else if (fx.slow > 0) { fx.slow -= dt; dt *= .35; }
    if (window.FX && FX.active) dt *= FX.timeScale;
    fx.t += dt; const t = fx.t;
    fx.rt += rdt;
    let ground = false;
    // new strike from the event layer: start its 3D choreography (chamber -> extension -> contact -> retraction)
    if (v.sk3 && v.sk3 !== fx.sk3) { const k = v.sk3; fx.sk3 = k; const ac = fx.chars[k.a], dc = fx.chars[1 - k.a];
      if (SK3[k.kind] && !fx.walk && !v.intro) { const hb = hkBone(dc, 'head'), hp = new T.Vector3(); if (hb) { hp.setFromMatrixPosition(hb.matrixWorld); hp.y += .1 * (dc.root.scale.y || 1); } else dc.hd.getWorldPosition(hp);
        fx.sk[k.a] = { ...k, t: 0, spd: .86 + R() * .32, jr: (R() - .5) * .3, jl: (R() - .5) * .14, jh: (R() - .5) * .35, hit: false, x0: ac.root.position.x, sc: ac.s || 1, goal: null, blkd: false, hp }; } }
    // 3D spacing: keep the TV distance compact (fighters ~1.6 m apart instead of 2 m when circling)
    const bx = [(v.x[0] - 450) / 70, (v.x[1] - 450) / 70];
    for (let i = 0; i < 2; i++) v.x[i] += (v.tx[i] - v.x[i]) * Math.min(1, dt * 9);
    bx[0] = (v.x[0] - 450) / 70; bx[1] = (v.x[1] - 450) / 70;
    if (!fx.walk && !v.intro) { const m = (bx[0] + bx[1]) / 2, hd = (bx[1] - bx[0]) / 2, ad = Math.abs(hd); if (ad > .6) { const nd = (.6 + (ad - .6) * .55) * Math.sign(hd); bx[0] = m - nd; bx[1] = m + nd; } }
    for (let i = 0; i < 2; i++) {
      if (fx.walk && (i === fx.walk.who || !fx.wd[i])) continue;
      const name = PNAME.get(v.tp[i]) || 'guard'; if (['bottom', 'top', 'gnpUp', 'gnpDn', 'subTop', 'ko'].includes(name)) ground = true;
      const c = fx.chars[i];
      let disp = name, rate = 13, ikn = name, ikw = null, ikt = null, ikr = 0, clipP = null;
      const sk = fx.sk[i], so = fx.sk[1 - i];
      if (sk && ((name !== sk.kind && !(name === 'guard' && CLIP[sk.kind])) || fx.rp)) fx.sk[i] = null; // the sim dropping back to guard lets the clip finish its recovery
      else if (sk) {
        sk.t += dt * (sk.spd || 1); const S = SK3[sk.kind], tH = S[0] + S[2], cl = CLIP[sk.kind]; ikn = sk.kind;
        if (cl) { if (!sk.p0) sk.p0 = JSON.parse(JSON.stringify(c.cur || GD)); const cp = clipPose(cl, S, sk, fx.cp[i]); if (cp) { disp = sk.kind; clipP = cp; rate = 26; if (sk.t > tH + .1) ikn = 'guard'; } else { disp = 'guard'; ikn = 'guard'; rate = 12; if (name === 'guard') fx.sk[i] = null; } }
        else if (S[3] && sk.t < S[1]) { disp = S[3]; rate = 22; }
        else if (sk.t < tH) { disp = sk.kind; rate = 26; }
        else if (S[3] && sk.t < tH + .12) { disp = S[3]; rate = 18; }
        else { disp = 'guard'; rate = 12; ikn = 'guard'; }
        ikw = sstep3(S[1] + (S[0] - S[1]) * .3, S[0], sk.t) * (1 - sstep3(tH, tH + .09, sk.t));
        if (!sk.land) { const dc = fx.chars[1 - i];
          if (sk.blk) { const a = hkBone(dc, 'hand_l'), b = hkBone(dc, 'hand_r'); if (a && b) { const pa = fx.ikT[i].setFromMatrixPosition(a.matrixWorld), pb = new T.Vector3().setFromMatrixPosition(b.matrixWorld); if (Math.abs(pb.y - sk.hp.y) < Math.abs(pa.y - sk.hp.y)) pa.copy(pb); ikt = pa; ikr = .05; } }
          else { ikt = fx.ikT[i].copy(sk.hp); ikr = .02; } // slipped: punch goes through where the head was
          if (sk.blk && !sk.blkd && sk.t >= S[0]) { sk.blkd = true; const sp = fx.spr[1 - i]; sp.dir = v.fc[i]; sp.v.hx -= 3; sp.v.bx += .25; sp.v.cx -= 1.5;
            if (window.FX && FX.active && ikt) FX.impact(ikt, v.fc[i], .25, 'leg', true); } }
        if (sk.land && (sk.kind === 'head' || sk.kind === 'shk')) { const hb = hkBone(fx.chars[1 - i], 'head'); if (hb) { ikt = fx.ikT[i].setFromMatrixPosition(hb.matrixWorld); ikt.y += .04; ikr = .09; } } // head kicks land on the jaw/temple
        // step in so the limb meets the target at ~full extension; freeze the spot at contact
        if (!sk.hit && sk.t <= S[0]) { const g = bx[1 - i] - v.fc[i] * GAP3[sk.kind] * sk.sc, mx = .45 * sk.sc; sk.goal = sk.x0 + Math.max(-mx, Math.min(mx, g - sk.x0)); } // lunge at most a step; the feet can follow that
        if (sk.goal != null) fx.ox[i] = sk.x0 + (sk.goal - sk.x0) * sstep3(0, S[0] * .9, sk.t) - bx[i];
      }
      if (!fx.sk[i]) fx.ox[i] *= Math.exp(-dt * 5);
      if (so && !so.land && name !== 'ko' && so.t > SK3[so.kind][0] * .25 && so.t < SK3[so.kind][0] + .3 && !(fx.sk[i] && fx.sk[i].t < SK3[fx.sk[i].kind][0] + SK3[fx.sk[i].kind][2])) { disp = so.blk ? 'block' : 'slip'; rate = 18; clipP = null; }
      if ((fx.pend && fx.pend.h.d === i) || (v.hit3 && v.hit3.d === i && fx.sk[v.hit3.a] && !fx.sk[v.hit3.a].hit)) disp = fx.disp[i]; // brace until the shot actually lands
      if (fx.kdR[i] && name !== 'ko') { fx.kdR[i] = false; try { PHYS.recover(c, 800, { wait: .2 }); } catch (e) { } }
      fx.disp[i] = disp; const iv = fx.ikv; iv.tp[i] = ikn; iv.ikw[i] = ikw; iv.ikt[i] = ikt; iv.ikr[i] = ikr;
      c.root.position.set(bx[i] + fx.ox[i], 0, 0); c.root.rotation.y = v.fc[i] > 0 ? PI / 2 : -PI / 2;
      { const sp = disp === 'sbk' || disp === 'shk' || disp === 'sbf'; if (c.cur && c.wasSpin && !sp) c.cur.ry -= 2 * PI; c.wasSpin = sp; } // spins carry on round instead of unwinding
      // ground: alternating hands / elbows in ground-and-pound, living top & bottom positions, cover-ups, submission squeezes
      if (!clipP && (name === 'top' || name === 'bottom' || name === 'gnpUp' || name === 'gnpDn' || name === 'subTop') && disp === name) {
        const g = lerpPose(POSE3[name], POSE3[name], 0, fx.gp[i]), tt = t + i * 1.7, oN = PNAME.get(v.tp[1 - i]), sn = Math.sin;
        if (name === 'gnpUp' && fx.gpv[i] !== 'gnpUp') { fx.gh[i] = R() < .5; fx.ge[i] = R() < .3; }
        if (name === 'gnpUp' || name === 'gnpDn') {
          if (fx.ge[i]) { if (name === 'gnpUp') { g.rS = [-2.3, 0, .6]; g.rE = [-2.4, 0, 0]; } else { g.rS = [-1.2, 0, .45]; g.rE = [-2.3, 0, 0]; g.sp[0] += .15; } }
          g.sp[0] += name === 'gnpDn' ? .35 : .15; g.lS = [-.95, 0, .15]; g.lE = [-.15, 0, 0]; // posting hand on the chest/face
          if (fx.gh[i]) { const a1 = g.lS, a2 = g.lE; g.lS = g.rS; g.lE = g.rE; g.rS = a1; g.rE = a2; g.sp[2] -= .12; } else g.sp[2] += .12;
        } else if (name === 'top') { g.sp[0] += .15 + sn(tt * 1.3) * .06; g.sp[2] += sn(tt * .7) * .09; g.h += sn(tt * 1.9) * .015; g.lS[0] += sn(tt * .9) * .18; g.rS[0] += sn(tt * .9 + 2) * .18; g.lH[2] += sn(tt * .6) * .1; }
        else if (name === 'bottom') {
          if (oN === 'gnpUp' || oN === 'gnpDn') { g.lS = [-2.5, 0, .25]; g.lE = [-2.4, 0, 0]; g.rS = [-2.5, 0, .25]; g.rE = [-2.4, 0, 0]; g.hd[0] += .25; g.sp[2] += sn(tt * 3) * .1; }
          else { g.lS[0] += sn(tt * 1.1) * .22; g.rS[0] += sn(tt * 1.1 + 1) * .22; g.lH[0] += sn(tt * .8) * .25; g.rH[0] += sn(tt * .8 + 2) * .25; g.lK[0] += sn(tt * .8 + 1) * .2; g.h += Math.pow(Math.max(0, sn(tt * .45)), 8) * .08; g.sp[2] += sn(tt * .5) * .08; }
        } else if (name === 'subTop') { const q = sn(tt * 2.2) * .5 + .5; g.sp[0] += q * .15; g.lE[0] -= q * .25; g.rE[0] -= q * .25; g.hd[1] += sn(tt * .7) * .2; }
        clipP = g;
      }
      fx.gpv[i] = name;
      let tgt = clipP || POSE3[disp] || GD;
      if (!fx.rp && !c.wasSpin && !ground && name !== 'ko' && !fx.walk && !v.intro) tgt = livePose(i, lerpPose(tgt, tgt, 0, fx.lv[i]), t, disp, dt, fx.sk[i]);
      if (fx.rp || c.wasSpin) { applyPose(c, tgt, Math.min(1, dt * (c.wasSpin ? 16 : rate))); if (c.vel) c.vel = null; }
      else applyPoseS(c, tgt, Math.min(dt, .05), clipP ? 34 : rate * 1.4);
      if (window.FX && FX.active && !fx.rp && !v.intro) FX.feet(i, c.root.position.x, c.root.position.z);
      // spring hit reactions: head snap, torso fold, knee buckle, stumble
      const r = fx.spr[i];
      if (!fx.rp) { springStep(r, dt); if (r.e > 1e-4) { const x = r.x, J = c.J;
        J.head.rotation.x += x.hx; J.head.rotation.y += x.hy; J.head.rotation.z += x.hz; J.chest.rotation.x += x.cx; J.chest.rotation.y += x.cy; J.spine.rotation.x += x.cx * .5;
        J.body.position.y += x.by * .12 - Math.max(0, x.kb) * .05; J.lK.rotation.x += x.kb; J.lH.rotation.x -= x.kb * .45; J.body.rotation.z += x.kb * .08 * r.dir;
        if (name !== 'ko') c.root.position.x += r.dir * x.bx; } }
      if (!fx.walk && !v.intro) { const m = (bx[0] + bx[1]) / 2, dxm = c.root.position.x - m, th = fx.th; c.root.position.x = m + dxm * Math.cos(th); c.root.position.z = -dxm * Math.sin(th); c.root.rotation.y += th; }
    }
    // footwork: the pair circles (target angle wanders); frozen on the ground / in the clinch, eased home for walkouts
    { const nm0 = PNAME.get(v.tp[0]) || '', nm1 = PNAME.get(v.tp[1]) || '', lock = ground || /clinch|ko|td|sprawl/.test(nm0 + nm1);
      if (fx.walk || v.intro) fx.th *= Math.exp(-rdt * 3);
      else if (!lock) { fx.thC -= dt; if (fx.thC < 0) { fx.thT = (R() - .5) * 1.1; fx.thC = 1.6 + R() * 2.8; } const a = (fx.thT - fx.th) * 1.8 - fx.thV * 1.9; fx.thV += a * dt; fx.th += fx.thV * dt; }
      else fx.thV *= Math.exp(-dt * 6); }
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
    const fire = h => { const sk = fx.sk[h.a]; if (sk) sk.hit = true; fx.lastHit = h; hitFx(h, true); };
    if (v.hit3 && !fx.rp) { const h = v.hit3, sk = fx.sk[h.a]; v.hit3 = null;
      if (sk && sk.land && !sk.hit && sk.t < SK3[sk.kind][0]) fx.pend = { h, w: 0 }; else fire(h); } // contact is deferred to the impact frame
    else if (fx.rp) { v.hit3 = null; fx.pend = null; }
    if (fx.pend) { const p = fx.pend, sk = fx.sk[p.h.a]; p.w += dt; if (!sk || sk.t >= SK3[sk.kind][0] || p.w > .2) { fx.pend = null; fire(p.h); } }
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
    // round tracking (screens, clocks) + ring-card walk + announcer
    { const m = v.banner && v.banner.life > 0 && /round\s*(\d+)/i.exec(v.banner.t || '');
      if (m && +m[1] !== fx.rnd) { fx.rnd = +m[1]; fx.clk = 300; if (fx.rc) { fx.rc.t = 0; cardDraw(fx.rc, fx.rnd); } }
      if (!v.intro && fx.rnd && !fx.rp) fx.clk = Math.max(1, fx.clk - rdt * 4); }
    if (fx.rc) { const rc = fx.rc, c = rc.c;
      if (rc.t != null && rc.t < 5 && !v.intro) { rc.t += rdt; const a = -1.96 + rc.t / 5 * 3.9; c.root.visible = true; c.root.position.set(Math.cos(a) * 3.7, 0, Math.sin(a) * 3.7); c.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) + .5;
        applyPose(c, Math.sin(rc.t * 5) > 0 ? POSE3.cardA : POSE3.cardB, Math.min(1, rdt * 6)); }
      else c.root.visible = false; }
    if (fx.an) { const a = fx.an; a.root.visible = !!v.intro && !fx.rp; if (a.root.visible) { a.root.position.set(0, 0, -.7); a.root.rotation.y = fx.walk && fx.walk.who >= 0 ? Math.atan2(fx.chars[fx.walk.who].root.position.x, fx.chars[fx.walk.who].root.position.z + .7) : 0; applyPose(a, POSE3.mic, Math.min(1, rdt * 4)); } }
    for (const f of fx.scene.userData.anim || []) f(fx.t, rdt, v, fx);
    // crowd camera flashes
    for (const fl of fx.flashes) { if (fl.material.opacity > 0) fl.material.opacity -= dt * 6; else if (R() < .01) { const p = pick(fx.per); fl.position.set(p[0], p[1] + 1.1, p[2]); fl.material.opacity = 1; } }
    // TV camera
    fx.cam.position.sub(fx.cpo); fx.cpo.set(0, 0, 0);
    const mid = ((v.x[0] + v.x[1]) / 2 - 450) / 70;
    fx.ang += (Math.sin(t * .12) * .45 - fx.ang) * dt;
    const ko = v.tp.some(p => p === POSES.ko);
    const dist = ko ? 3.6 : ground ? 5.2 : 6.3, hgt = ko ? 2.2 : ground ? 3.1 : 3.4;
    const sh = v.shake ? rf(-v.shake, v.shake) * .006 : 0; v.shake = Math.max(0, (v.shake || 0) - dt * 60);
    if (!v.intro && !fx.rp) { fx.shotT -= rdt; if (fx.shotT <= 0) { fx.shot = ko ? 'tight' : ground ? pick(['main', 'high', 'main']) : pick(fx.kind === 'arena' || fx.kind === 'club' ? ['main', 'main', 'tight', 'low', 'high', 'wide'] : ['main', 'main', 'tight', 'low', 'high']); fx.shotT = rf(4, 8); fx.cut = true; } }
    const SH = { main: [dist, hgt, ground ? .5 : 1.05, 0], tight: [dist * .58, ko ? 1.6 : 1.75, ground || ko ? .45 : 1.3, .25], low: [3.6, .8, 1.25, .6], high: [3.3, 6.2, .35, -.2], wide: [9.6, 2.7, 3.6, .1] }[fx.shot] || [dist, hgt, 1.05, 0];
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
    fx.cam.fov = (fx.rp ? 34 : fx.shot === 'wide' && !v.intro && !fx.walk ? 50 : 40) - fx.kick * 6; fx.cam.updateProjectionMatrix();
    if (fx.kickP && fx.kick > .02 && !v.intro && !fx.rp && !fx.walk) { fx.cpo.subVectors(fx.kickP, fx.cam.position).multiplyScalar(Math.min(.16, fx.kick * .11)); fx.cam.position.add(fx.cpo); }
    if (fx.dbgCam && !v.intro) { const m = (fx.chars[0].root.position.x + fx.chars[1].root.position.x) / 2; fx.cam.position.set(m + fx.dbgCam.x, fx.dbgCam.y, fx.dbgCam.z); fx.cam.fov = fx.dbgCam.fov; fx.cam.updateProjectionMatrix(); fx.cam.lookAt(m, fx.dbgCam.ly, 0); fx.cpo.set(0, 0, 0); }
    if (!v.intro && !fx.rp && !fx.dbgCam) fx.cam.lookAt(mid + sh, SH[2], 0);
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
    if (HK.ready) { if (!fx.scene.environment) fx.scene.environment = HK.env(fx.r); HK.syncAll(fx.scene);
      try { if (window.IK && IK.enabled) IK.apply(fx.chars[0], fx.chars[1], fx.walk || v.intro || fx.rp ? null : fx.ikv, dt); } catch (e) { }
      // face squash + cheek ripple on head contact (short head-bone scale wobble, frozen during hit-stop)
      for (let i = 0; i < 2; i++) { const q = fx.sq[i], hb = q && hkBone(fx.chars[i], 'head'); if (!q) continue; if (!hb) { fx.sq[i] = null; continue; }
        q.t += dt; const a = q.a * .11 * Math.exp(-q.t * 14) * Math.cos(q.t * 52) * Math.min(1, q.t / .012);
        if (q.t > .4) { hb.scale.set(1, 1, 1); fx.sq[i] = null; } else if (q.lat) hb.scale.set(1 - a, 1 + a * .35, 1 + a * .45); else hb.scale.set(1 + a * .45, 1 + a * .3, 1 - a); }
      try { if (window.PHYS && PHYS.ready()) { if (fx.rp) PHYS.show(fx.rp.pt); else PHYS.step(dt, fx.rt); } } catch (e) { } }
    if (window.FX && FX.active) FX.update(dt, fx.cam, rdt);
    if (typeof RBF !== "undefined") RBF.followAll();
    if (!fx.noDraw) POST(fx.r, fx.scene, fx.cam, .45);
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
      octagon(sc, 4.4, 'IRON WILL', 'IRON WILL');
      // volumetric cone
      const cone = new T.Mesh(new T.ConeGeometry(2.6, 9, 32, 1, true), new T.MeshBasicMaterial({ color: '#ffe6c0', transparent: true, opacity: .05, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); cone.position.set(0, 4.5, .7); sc.add(cone);
      // dust motes
      const n = 260, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rf(-2.5, 2.5); p[i * 3 + 1] = rf(0, 6); p[i * 3 + 2] = rf(-2, 3); }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); tt.dust = new T.Points(g, new T.PointsMaterial({ color: '#ffe9c8', size: .025, transparent: true, opacity: .55, depthWrite: false })); sc.add(tt.dust);
      tt.t = 0; tt.hk = null;
    }
    if (!fit(tt.r, tt.cam, canvas, 2)) return;
    if (window.NO3D) { // empty ring, slow orbit
      tt.t += dt; const t = tt.t, p = tt.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * .08; if (y > 6) y = 0; p.setY(i, y); } p.needsUpdate = true;
      const a = t * .09; tt.cam.position.set(Math.sin(a) * 9.5, 4.2 + Math.sin(t * .2) * .4, Math.cos(a) * 9.5); tt.cam.lookAt(-Math.cos(a) * 3, .4, Math.sin(a) * 3);
      POST(tt.r, tt.scene, tt.cam, .3); return;
    }
    if (typeof MENU3D !== 'undefined' && MENU3D.ok) {
      if (!tt.m3 || (HK.ready && tt.hk !== true)) { if (!tt.m3) { [...tt.scene.children].forEach(o => { tt.scene.remove(o); disposeObj(o); }); tt.c = null; }
        MENU3D.build(tt.scene, { makeChar, applyPose, POSE3, disposeObj, beam, octagon, low: LOWGFX, env: HK.ready ? HK.env(tt.r) : null }); tt.m3 = true; tt.hk = HK.ready; }
      MENU3D.update(dt, 0, tt.cam); if (HK.ready) HK.syncAll(tt.scene); POST(tt.r, tt.scene, tt.cam, .35); return;
    }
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
  function titleDispose() { if (!tt.r) return; if (tt.m3) { MENU3D.dispose(); tt.m3 = false; } disposeObj(tt.scene); POST.release(tt.r); tt.r.dispose(); tt.r.forceContextLoss?.(); tt.r = null; tt.c = null; }
  function fightDispose() { if (!fx) return; sfx.stop(); try { window.FX && FX.dispose(); window.PHYS && PHYS.ready() && PHYS.reset(); window.IK && fx.chars.forEach(c => IK.reset(c)); } catch (e) { } disposeObj(fx.scene); POST.release(fx.r); fx.r.renderLists && fx.r.renderLists.dispose(); fx.r.info.reset?.(); if (fx.r._dl) fx.r._dl = fx.r._dl.filter(([w]) => w.deref()); fx = null; }

  // NO3D: game 3D (gym, fights, 3D portraits) off; only the title backdrop (empty octagon, circling camera) renders
  return { ok: !window.NO3D, menu: true, walk: (i, n, c) => walk(i, n, c), canWalk: () => !!(fx && fx.tun), sfx, titleRender, titleDispose, gymInit, gymRender, gymLabels, heroRender, artRender, portrait, fightInit, fightRender, fightDispose, replaying, replayStop: rpEnd, _dev: { makeChar, mkRenderer, applyPose, POSE3, hkBone, bulkOf } };
})();
