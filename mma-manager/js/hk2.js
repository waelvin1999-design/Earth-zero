// ===== Fighter gear detail for the realistic human kit (extends HK from js/hk.js; load right after it) =====
// Everything is skinned to (or parented under) the existing 52-bone skeleton built by HK.attach:
//   HK.gear(c, 'walk' | 'fight' | 'spar' | 'none', opts)  walkout hoodie / team tee, mouthguard, sparring headgear
//   HK.dressCorner(c, colours)                             cornerman / coach: team jacket or polo, cap, towel, bottle / spit bucket
//   HK.dressRef(c, opts)                                    referee: collared patterned shirt, black gloves, optional bow tie
// Cheap by design: clothing pieces are body-topology shells (one draw call each) sharing one shader program,
// rigid props are merged into a single skinned mesh per character, geometry/materials are cached and shared.
// All calls are safe no-ops (return false) when HK is not ready or the character has no realistic body.
(() => {
  if (typeof HK === 'undefined' || !HK) return;
  const noop = () => false;
  if (!HK.ok || !window.THREE || !window.HUMAN) { Object.assign(HK, { gear: noop, dressCorner: noop, dressRef: noop }); return; }
  const T = THREE, H = window.HUMAN, BI = {}; H.bones.forEach((b, i) => BI[b] = i);
  const HP = H.head.map(h => new T.Vector3(h[0], h[1], h[2]));
  const JP = n => HP[BI[n]];
  const LO = () => window.LOWGFX === true || (() => { try { return localStorage.getItem('mmaGfx') === 'lo'; } catch (e) { return false; } })();
  const sst = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const hash = s => [...String(s)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const lightOf = c => { const o = new T.Color(c); return (Math.max(o.r, o.g, o.b) + Math.min(o.r, o.g, o.b)) / 2; };
  const G2 = {}; // geometry cache (shared by every character)
  const EYE = new T.Vector3((H.eyes[0][0] + H.eyes[1][0]) / 2, (H.eyes[0][1] + H.eyes[1][1]) / 2, (H.eyes[0][2] + H.eyes[1][2]) / 2);
  const G = () => HK._G || {};

  // ---- shell: copy of the body triangles pushed out along the normals (keeps skin weights + body-shape morphs) ----
  function shell(key, wfn, sm) { // sm: Taubin smoothing passes (fabric drapes over muscle detail instead of hugging it)
    if (G2[key] !== undefined) return G2[key];
    const g0 = G(), src = g0.body; if (!src || !g0.dom) return null;
    const P = src.attributes.position.array, N = src.attributes.normal.array, nv = P.length / 3, tk = new Float32Array(nv);
    for (let i = 0; i < nv; i++) tk[i] = wfn(g0.dom[i], P[i * 3], P[i * 3 + 1], P[i * 3 + 2], i);
    const idx = src.index.array, map = new Int32Array(nv).fill(-1), keep = [], tri = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      if (tk[a] <= 0 || tk[b] <= 0 || tk[c] <= 0) { if (tk[a] <= 0 && tk[b] <= 0 && tk[c] <= 0) continue; if ((tk[a] > 0) + (tk[b] > 0) + (tk[c] > 0) < 2) continue; }
      for (const v of [a, b, c]) { if (map[v] < 0) { map[v] = keep.length; keep.push(v); } tri.push(map[v]); }
    }
    if (!tri.length) return (G2[key] = null);
    const g = new T.BufferGeometry(), n = keep.length;
    const cp = (attr, sz, off) => { const A = new attr.array.constructor(n * sz); keep.forEach((v, j) => { for (let c = 0; c < sz; c++) A[j * sz + c] = attr.array[v * sz + c] + (off ? off(v, c) : 0); }); return new T.BufferAttribute(A, sz); };
    const pa = cp(src.attributes.position, 3, (v, c) => N[v * 3 + c] * Math.max(0, tk[v]));
    if (sm) { const A = pa.array, nb = keep.map(() => new Set()), B = new Float32Array(A.length);
      for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { nb[tri[i + k]].add(tri[i + (k + 1) % 3]); nb[tri[i + (k + 1) % 3]].add(tri[i + k]); }
      const L = nb.map(s => [...s]), ec = new Map(), pin = new Uint8Array(n); // boundary vertices stay put (hems/necklines keep their place)
      for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const a = tri[i + k], b = tri[i + (k + 1) % 3], e = a < b ? a * 1e6 + b : b * 1e6 + a; ec.set(e, (ec.get(e) || 0) + 1); }
      for (const [e, c] of ec) if (c === 1) { pin[Math.floor(e / 1e6)] = 1; pin[e % 1e6] = 1; }
      for (let it = 0; it < sm * 2; it++) { const f = it % 2 ? -.53 : .5; B.set(A);
        for (let j = 0; j < n; j++) { const l = L[j]; if (!l.length || pin[j] || A[j * 3 + 1] > 1.42) continue; for (let c = 0; c < 3; c++) { let a = 0; for (const k of l) a += B[k * 3 + c]; A[j * 3 + c] = B[j * 3 + c] + f * (a / l.length - B[j * 3 + c]); } } } }
    g.setAttribute('position', pa);
    g.setAttribute('normal', cp(src.attributes.normal, 3));
    g.setAttribute('skinIndex', cp(src.attributes.skinIndex, 4)); g.setAttribute('skinWeight', cp(src.attributes.skinWeight, 4));
    g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(tri), 1) : new T.BufferAttribute(new Uint16Array(tri), 1));
    const mk = [], ma = [];
    (src.morphAttributes.position || []).forEach((m, k) => { let nz = false; for (const v of keep) { if (m.array[v * 3] || m.array[v * 3 + 1] || m.array[v * 3 + 2]) { nz = true; break; } } if (nz) { mk.push(H.morphs[k]); ma.push(cp(m, 3)); } });
    if (ma.length) { g.morphAttributes.position = ma; g.morphTargetsRelative = true; }
    g.userData.mk = mk; g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; g._shared = true;
    return (G2[key] = g);
  }
  const TORSO = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01']);
  const UARM = new Set(['upperarm_l', 'upperarm_r']), LARM = new Set(['lowerarm_l', 'lowerarm_r']);
  const HAND = b => /^(hand|index|middle|ring|pinky|thumb)/.test(b);
  // thickness grows towards the hood so there is no tear at the neck
  const geoHoodie = () => shell('hoodie', (b, x, y, z) => {
    if (y < .885) return -1;
    if (TORSO.has(b) || b === 'head' || b === 'thigh_l' || b === 'thigh_r') return .024 + .008 * sst(1.25, 1.05, y) * sst(-.02, .08, z) + .014 * sst(1.06, .95, y) + .016 * sst(1.45, 1.6, y) + .006 * sst(1.62, 1.76, y);
    if (UARM.has(b)) return .02; if (LARM.has(b)) return .017; return -1;
  }, 4);
  const geoLong = () => shell('long', (b, x, y) => { // track jacket: long sleeves, stand collar
    if (y < .885 || y > 1.56) return -1;
    if (TORSO.has(b) || b === 'thigh_l' || b === 'thigh_r') return .02 + .003 * sst(1.45, 1.53, y) + .016 * sst(1.08, .95, y); if (UARM.has(b)) return .017; if (LARM.has(b)) return .015; return -1;
  }, 3);
  const geoShort = () => shell('short', (b, x, y) => { // tee / polo / referee shirt
    if (y < .885 || y > 1.56) return -1;
    if (TORSO.has(b) || b === 'thigh_l' || b === 'thigh_r') return .016 + .003 * sst(1.45, 1.53, y) + .02 * sst(1.08, .95, y); if (UARM.has(b)) return .015; return -1;
  }, 3);
  const geoHead = () => shell('headgear', (b, x, y, z) => b === 'head' && y - EYE.y > -.16 ? .017 + .004 * sst(.02, .1, y - EYE.y) : -1);
  const geoGloves = () => shell('rgloves', (b, x, y, z) => HAND(b) ? .0026 : LARM.has(b) ? .0026 : -1);

  // ---- one clothing shader for every garment (pattern picked by a uniform -> a single GL program) ----
  const v3 = v => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
  const CLOTH_FRAG = `
    vec3 p = vRp, a = vec3( abs( p.x ), p.y, p.z ), col = uMain, q = p - EYE;
    float ru, rf; float tu = segT( a, SHO, ELB, ru ), tf = segT( a, ELB, WRI, rf );
    bool uarm = ru < .09 && tu > -.05 && a.x > .15, farm = rf < .08 && tf > .05, arm = uarm || farm;
    float det = uDet;
    if ( uKind < .5 ) { // ---- 0: hooded walkout top ----
      if ( p.y < uHem ) discard;
      if ( farm && tf > .97 ) discard;
      float edge = -.03 + .032 * smoothstep( .03, .11, q.y ) - .01 * smoothstep( -.04, -.1, q.y );
      bool hood = p.y > 1.5 && !arm;
      if ( hood && q.z > edge && q.y > -.15 ) discard;
      if ( hood && q.z > edge - .011 && q.y > -.15 ) col = uTrim;
      else if ( hood && abs( p.x ) < .0025 && q.z < -.02 ) col *= .7;                          // hood seam
      if ( farm && tf > .85 ) col = mix( col * .82, col * .7, det * step( .5, fract( atan( p.z - WRI.z, a.x - WRI.x ) * 9. ) ) ); // rib cuff
      if ( !arm && p.y < uHem + .05 ) col = mix( col * .82, col * .7, det * step( .5, fract( atan( p.x, p.z ) * 40. ) ) ); // rib hem
      if ( !arm && p.z > .02 ) {
        float px = abs( p.x ), top = 1.075;                                                         // kangaroo pocket
        float inP = step( px, .125 - ( p.y - uHem ) * .25 ) * step( uHem + .055, p.y ) * step( p.y, top );
        float ol = inP * ( 1. - step( px, .118 - ( p.y - uHem ) * .25 ) * step( uHem + .062, p.y ) * step( p.y, top - .007 ) );
        float mouth = inP * step( .07, px ) * step( p.y, top - .02 ) * step( px, .118 - ( p.y - uHem ) * .25 ) * step( top - .06 + ( px - .07 ) * 1.6, p.y ) ;
        col *= 1. - .1 * inP - .25 * ol * det - .35 * mouth * smoothstep( .07, .1, px );
        if ( p.y < 1.47 && p.y > 1.3 && abs( px - .042 ) < .0032 ) col = uTrim * ( p.y < 1.322 ? .6 : 1. ); // drawstrings + aglets
      }
      if ( !arm && p.z < -.06 && p.y < 1.48 ) { float e = emb( vec2( p.x, p.y - 1.22 ) / .13, uPat ); col = e > 1.5 ? uTrim : e > .5 ? uAcc : col; }
      if ( !arm && p.z > .06 && p.y > 1.3 && p.y < 1.4 ) { float e = emb( vec2( p.x - .085, p.y - 1.35 ) / .032, uPat ); col = e > .5 ? uAcc : col; }
    } else if ( uKind < 1.5 ) { // ---- 1: team tee (contrast raglan sleeves, abstract chest graphic) ----
      if ( p.y < uHem ) discard;
      if ( uarm && tu > .52 ) discard;
      float ny = 1.505 - .05 * smoothstep( -.01, .07, p.z ) * ( 1. - smoothstep( .025, .085, a.x ) );
      if ( !uarm && a.x < .1 && p.y > ny ) discard;
      bool rag = uarm && tu > .02 + .2 * smoothstep( 1.46, 1.36, p.y ) ;
      if ( rag ) col = uAcc;
      if ( uarm && tu > .46 ) col = uTrim;                                                          // sleeve band
      if ( !uarm && a.x < .1 && p.y > ny - .013 ) col = uTrim;                                                  // rib collar
      if ( !arm && p.y < uHem + .02 ) col *= .85;
      if ( !arm && p.z > .04 ) { float e = emb( vec2( p.x, p.y - 1.26 ) / .095, uPat ); col = e > 1.5 ? uTrim : e > .5 ? uAcc : col; }
      if ( !arm && p.z < -.06 ) { float e = emb( vec2( p.x, p.y - 1.35 ) / .05, uPat + 1. ); col = e > .5 ? uAcc : col; }
    } else if ( uKind < 4.5 ) { // ---- 2: polo, 3: referee shirt, 4: track jacket ----
      bool jk = uKind > 3.5, rf3 = uKind > 2.5 && !jk;
      if ( p.y < uHem ) discard;
      if ( !jk && uarm && tu > ( rf3 ? .56 : .5 ) ) discard;
      if ( jk && farm && tf > .96 ) discard;
      float cb = 1.47 - .03 * smoothstep( -.02, .08, p.z ), ct = cb + ( jk ? .055 : .042 ) - .012 * smoothstep( 0., .08, p.z );
      bool nk = !arm && a.x < .1;
      if ( nk && p.y > ct ) discard;
      float opn = jk ? .004 : .01 + max( 0., p.y - cb ) * .55;
      if ( nk && p.z > .03 && p.y > cb - ( jk ? 0. : .004 ) && abs( p.x ) < opn ) discard;    // collar opening
      bool col2 = nk && p.y > cb;
      if ( rf3 && det > .5 && !col2 ) col *= .93 + .07 * step( .82, fract( ( p.x + .002 ) * 55. ) ); // referee pinstripe
      if ( col2 ) { col *= .92; if ( !jk && p.y > ct - .005 ) col = rf3 ? col : uAcc; }
      if ( nk && abs( p.y - cb ) < .0022 ) col *= .6;                                                // collar fold
      if ( !jk && !arm && p.z > .03 && abs( p.x ) < .011 && p.y > cb - .13 && p.y < cb ) {               // button placket
        col = mix( col, col * .88, 1. ); if ( abs( abs( p.x ) - .011 ) < .0012 ) col *= .7;
        float by = fract( ( cb - p.y ) / .042 ); if ( length( vec2( p.x, ( by - .5 ) * .042 ) ) < .0035 ) col = rf3 ? vec3( .05 ) : uTrim;
      }
      if ( jk && !arm && p.z > .03 && abs( p.x ) < .0035 ) col = abs( p.x ) < .0015 ? vec3( .55, .55, .57 ) : col * .45; // zip
      if ( !rf3 && !arm && p.y > 1.4 && p.y < cb ) col = uAcc;                                     // contrast shoulder yoke
      if ( !rf3 && !arm && abs( p.y - 1.4 ) < .003 ) col = uTrim;
      if ( uarm && !jk && tu > ( rf3 ? .5 : .44 ) ) col = rf3 ? col * .8 : uAcc;                     // sleeve band
      if ( jk && arm ) {                                                                            // twin stripes down the sleeves
        vec3 A = uarm ? SHO : ELB, B = uarm ? ELB : WRI, d = normalize( B - A ), o = normalize( vec3( 1., 0., 0. ) - d * d.x ), w = cross( d, o );
        vec3 rv = a - A - d * dot( a - A, d ); float s = dot( normalize( rv ), w );
        if ( dot( rv, o ) > 0. && ( abs( s - .13 ) < .07 || abs( s + .13 ) < .07 ) ) col = uAcc;
        if ( farm && tf > .86 ) col = uMain * .7;
      }
      if ( jk && !arm && p.y < uHem + .04 ) col = uMain * .7;
      if ( rf3 && !arm && p.z > .03 && abs( p.x - .085 ) < .028 && p.y > 1.265 && p.y < 1.335 ) {    // chest pocket (wearer's left)
        float ex = .028 - abs( p.x - .085 ), ey = min( p.y - 1.265, 1.335 - p.y ); if ( min( ex, ey ) < .0025 ) col *= .72; if ( p.y > 1.318 && p.y < 1.321 ) col *= .75; }
      if ( rf3 && uarm && tu > .25 && tu < .38 && p.z > -.01 ) { float e = emb( vec2( p.z - .01, p.y - mix( SHO.y, ELB.y, .31 ) ) / .026, 3. ); col = e > .5 ? uAcc : col; } // sleeve patch
      if ( !rf3 && !jk && !arm && p.z > .06 && p.y > 1.28 && p.y < 1.38 ) { float e = emb( vec2( p.x - .085, p.y - 1.33 ) / .03, uPat ); col = e > .5 ? uAcc : col; }
      if ( jk && !arm && p.z < -.06 && p.y < 1.4 ) { float e = emb( vec2( p.x, p.y - 1.22 ) / .12, uPat ); col = e > 1.5 ? uTrim : e > .5 ? uAcc : col; }
    } else if ( uKind < 5.5 ) { // ---- 5: sparring headgear ----
      float ax = abs( q.x );
      float fz = -.05;
      float fe = length( vec2( q.x / .058, ( q.y + .04 ) / ( q.y > -.04 ? .07 : .1 ) ) );           // rounded face opening
      bool face = q.z > fz && fe < 1., face2 = q.z > fz - .012 && fe < 1.17;
      if ( face ) discard;
      float low = -.065 - .045 * smoothstep( -.12, -.04, q.z );
      bool strap = abs( q.z + .062 ) < .007 && ax > .02;
      if ( q.y < low && !strap ) discard;
      if ( q.y < low + .008 || face2 ) col = uMain * .55;
      if ( strap && q.y < low ) col = vec3( .07 );
      float de = length( vec2( q.y + .025, q.z + .1 ) );
      if ( ax > .04 && de < .011 ) discard; if ( ax > .04 && de < .017 ) col = uMain * .55;              // ear holes
      if ( det > .5 && !face2 ) { float qu = abs( fract( ( q.y + .5 ) * 28. ) - .5 ); if ( q.z < -.04 && q.y > .03 ) col *= .82 + .18 * smoothstep( 0., .12, qu ); } // quilted crown
      if ( q.z > fz - .03 && q.y > .03 && q.y < .085 && ax < .07 ) { float e = emb( vec2( q.x, q.y - .058 ) / .024, uPat ); col = e > .5 ? uAcc : col; }
    } else { // ---- 6: thin black gloves (referee) ----
      if ( rf < .07 && tf > .05 && tf < .9 ) discard;
      if ( rf < .07 && tf < .93 && tf > .05 ) col *= 1.25;
    }
    if ( !gl_FrontFacing ) col *= .45;
    diffuseColor.rgb = col;`;
  const CLOTH_PARS = `
    uniform float uKind, uPat, uHem, uDet; uniform vec3 uMain, uAcc, uTrim;
    const vec3 EYE = ${v3(EYE)}, SHO = ${v3(JP('upperarm_l'))}, ELB = ${v3(JP('lowerarm_l'))}, WRI = ${v3(JP('hand_l'))};
    float segT( vec3 a, vec3 A, vec3 B, out float r ) { vec3 d = B - A; float t = dot( a - A, d ) / dot( d, d ); r = length( a - A - d * t ); return t; }
    float box( vec2 u, vec2 b ) { vec2 d = abs( u ) - b; return max( d.x, d.y ); }
    float emb( vec2 u, float k ) { // original abstract emblems in [-1,1]^2: 0 none, 1 accent, 2 trim
      float r = length( u ), an = atan( u.y, u.x ); k = mod( k, 6. );
      if ( r > 1.2 ) return 0.;
      if ( k < .5 ) { float ring = step( abs( r - .78 ), .13 ), sl = step( abs( u.x * .7 + u.y * .7 ), .16 ) * step( r, .62 ); return sl > .5 ? 2. : ring; }
      if ( k < 1.5 ) { float d = abs( u.x ) + abs( u.y ), o = step( abs( d - .82 ), .12 ); float ch = step( fract( ( u.y + abs( u.x ) ) * 2.4 + .1 ), .42 ) * step( d, .6 ); return o > .5 ? 1. : ch > .5 ? 2. : 0.; }
      if ( k < 2.5 ) { float sh = step( abs( u.x ), .78 - max( 0., -u.y ) * .7 ) * step( u.y, .85 ) * step( -1., u.y ), in2 = step( abs( u.x ), .64 - max( 0., -u.y ) * .7 ) * step( u.y, .72 ) * step( -.85, u.y );
        return sh < .5 ? 0. : in2 < .5 ? 1. : step( .5, fract( ( u.x + u.y ) * 2.2 ) ) > .5 ? 2. : 0.; }
      if ( k < 3.5 ) { float w = step( .5, fract( an * 8. / 6.2832 ) ) * step( r, .95 ) * step( .38, r ); return r < .26 ? 2. : w; }
      if ( k < 4.5 ) { float o = step( abs( r - .86 ), .1 ), m1 = step( u.y, .45 - abs( u.x + .12 ) * 1.25 ) * step( -.5, u.y ), m2 = step( u.y, .1 - abs( u.x - .38 ) * 1.25 ) * step( -.5, u.y );
        return o > .5 ? 1. : m1 > .5 ? 1. : m2 > .5 ? 2. : 0.; }
      float hx = max( abs( u.x ) * .866 + abs( u.y ) * .5, abs( u.y ) ); return step( abs( hx - .78 ), .11 ) > .5 ? 1. : hx < .38 ? 2. : step( abs( u.x ), .07 ) * step( hx, .7 ) > .5 ? 1. : 0.;
    }`;
  const matCache = new Map();
  function clothMat(kind, main, acc, trim, pat, hem, rough) {
    const det = LO() ? 0 : 1, key = [kind, main, acc, trim, pat, hem, det].join('|');
    if (matCache.has(key)) return matCache.get(key);
    const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: rough ?? .88, side: T.DoubleSide, envMapIntensity: .5 });
    const u = { uKind: { value: kind }, uPat: { value: pat || 0 }, uHem: { value: hem ?? .87 }, uDet: { value: det }, uMain: { value: new T.Color(main) }, uAcc: { value: new T.Color(acc) }, uTrim: { value: new T.Color(trim) } };
    m.userData.u = u;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vRp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = position;');
      sh.fragmentShader = 'varying vec3 vRp;\n' + CLOTH_PARS + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{' + CLOTH_FRAG + '}');
    };
    m.customProgramCacheKey = () => 'hk2cloth1';
    m._shared = true; matCache.set(key, m); return m;
  }
  const stdCache = new Map();
  function stdMat(key, o) { if (stdCache.has(key)) return stdCache.get(key); const m = new T.MeshStandardMaterial(o); m._shared = true; stdCache.set(key, m); return m; }

  // ---- per-character helpers ----
  const ok = c => !!(c && c.hm && c.hm.parts && c.hm.parts[0] && c.hm.skel && c.hm.hk && G().body);
  function st(c) { return c.hm.g2 || (c.hm.g2 = { mode: null, m: {} }); }
  function addSkinned(c, geo, mat, name) {
    const body = c.hm.parts[0], s = new T.SkinnedMesh(geo, mat);
    s.bind(c.hm.skel, body.bindMatrix); s.frustumCulled = false; s.castShadow = !LO(); s.receiveShadow = false; s.name = 'hk2_' + name; s.userData.hk2 = 1;
    const mk = geo.userData.mk; if (mk && mk.length && body.morphTargetInfluences) s.morphTargetInfluences = mk.map(k => body.morphTargetInfluences[H.morphs.indexOf(k)] || 0);
    c.hm.hk.add(s); return s;
  }
  const partBy = (c, g) => g ? c.hm.parts.find(p => p.geometry === g) : null;
  const colOf = (p, i) => { if (!p) return null; const m = Array.isArray(p.material) ? p.material[i || 0] : p.material; return m && m.color ? '#' + m.color.getHexString() : null; };
  const contrast = (c, a) => Math.abs(lightOf(c) - lightOf(a)) < .2 ? (lightOf(c) > .45 ? '#141414' : '#f0f0f0') : a;
  // hair (not beard) fur shells + bun/ponytail: hidden under hoods, caps and headgear
  function hairBits(c) {
    const s = st(c); if (s.hair) return s.hair;
    const g0 = G(), fh = Object.keys(g0).filter(k => /^fh\d/.test(k)).map(k => g0[k]).filter(Boolean);
    const list = c.hm.parts.filter(p => fh.includes(p.geometry)), hb = c.hm.bones[BI.head];
    if (hb) hb.children.forEach(o => { if (o.isMesh && !o.userData.hk2 && o.geometry && !o.geometry._shared) list.push(o); });
    return (s.hair = list);
  }
  function setHair(c, on) { for (const p of hairBits(c)) p.visible = on; }

  // ---- mouthguard: an arch behind the lips, its front edge showing in the lip seam ----
  let LIP = null;
  function lipInfo() {
    if (LIP) return LIP;
    const g0 = G(), A = g0.body.attributes, P = A.position.array, dm = A.aDm && A.aDm.array; if (!dm) return null;
    let sy = 0, n = 0, zf = -9, xw = 0; const ids = [];
    for (let i = 0; i < g0.dom.length; i++) if (g0.dom[i] === 'head' && dm[i * 4 + 2] > .5) { ids.push(i); sy += P[i * 3 + 1]; n++; zf = Math.max(zf, P[i * 3 + 2]); xw = Math.max(xw, Math.abs(P[i * 3])); }
    if (!n) return null;
    // lip seam = lowest point of the outer centre-line profile between the fullest points of both lips
    const bins = new Map(); for (const i of ids) if (Math.abs(P[i * 3]) < .005) { const k = Math.round(P[i * 3 + 1] / .0016); bins.set(k, Math.max(bins.get(k) ?? -9, P[i * 3 + 2])); }
    const ks = [...bins.keys()].sort((a, b) => a - b), yc = sy / n; let lo = null, hi = null;
    for (const k of ks) { if (k * .0016 < yc && (lo == null || bins.get(k) > bins.get(lo))) lo = k; if (k * .0016 >= yc && (hi == null || bins.get(k) > bins.get(hi))) hi = k; }
    let y = yc, zs = zf - .005; if (lo != null && hi != null) { let best = 9; for (const k of ks) if (k > lo && k < hi && bins.get(k) < best) { best = bins.get(k); y = k * .0016; zs = best; } }
    const ms = A.position && g0.body.morphAttributes.position, md = (ms || []).map(m => { const d = [0, 0, 0]; for (const i of ids) for (let c = 0; c < 3; c++) d[c] += m.array[i * 3 + c]; return d.map(v => v / n); });
    return (LIP = { y, zf, zs, xw, md, yc });
  }
  function mgGeo() {
    if (G2.mg) return G2.mg;
    const L = lipInfo(); if (!L) return null;
    const R = Math.max(.02, L.xw * .72), g = new T.TorusGeometry(R, .0048, 6, 18, Math.PI);
    g.rotateX(Math.PI / 2); g.rotateY(Math.PI); g.scale(1, .6, 1.15); // arch opening backwards, slightly taller than thick
    g._shared = true; g.userData.R = R * 1.15; return (G2.mg = g);
  }
  function mouthguard(c, colr) {
    const s = st(c); const geo = mgGeo(); if (!geo) return null;
    const mat = stdMat('mg' + colr, { color: colr, roughness: .28, envMapIntensity: .8 });
    if (s.m.mg) { s.m.mg.material = mat; return s.m.mg; }
    const hb = c.hm.bones[BI.head]; if (!hb) return null;
    const L = lipInfo(), body = c.hm.parts[0], inf = body.morphTargetInfluences || [], d = [0, 0, 0];
    L.md.forEach((m, k) => { const w = inf[k] || 0; if (w) for (let j = 0; j < 3; j++) d[j] += m[j] * w; });
    const m = new T.Mesh(geo, mat); m.userData.hk2 = 1; m.name = 'hk2_mg';
    m.position.set(d[0], L.y + d[1], L.zs + d[2] - geo.userData.R - .0055 + .0024).sub(JP('head'));
    hb.add(m); return (s.m.mg = m);
  }

  // ---- rigid props merged into one skinned mesh (vertex colours; one draw call per character) ----
  function mergeRigid(items) { // items: [geometry, boneName, colour]
    let nv = 0, ni = 0; items.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), ix = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
    let o = 0, oi = 0; const cc = new T.Color();
    for (const [g, bn, c] of items) {
      const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); cc.set(c);
      const b = BI[bn] || 0, vc = g.userData.col; for (let i = 0; i < n; i++) { if (vc) col.set(vc.slice(i * 3, i * 3 + 3), (o + i) * 3); else cc.toArray(col, (o + i) * 3); si[(o + i) * 4] = b; sw[(o + i) * 4] = 1; }
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) ix[oi++] = I[i] + o; } else for (let i = 0; i < n; i++) ix[oi++] = o + i;
      o += n; g.dispose();
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nrm, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.setIndex(new T.BufferAttribute(ix, 1));
    g.computeBoundingSphere(); g.boundingSphere.radius *= 2; g._shared = true; g.userData.mk = []; return g;
  }
  const propMat = () => stdMat('props', { vertexColors: true, roughness: .62, side: T.DoubleSide, envMapIntensity: .6 });
  const place = (g, pos, q) => { const m = new T.Matrix4().compose(pos, q || new T.Quaternion(), new T.Vector3(1, 1, 1)); g.applyMatrix4(m); return g; };
  const yTo = d => new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
  // body measurements in the bind pose (computed once)
  let MEAS = null;
  function meas() {
    if (MEAS) return MEAS;
    const g0 = G(), P = g0.body.attributes.position.array, D = g0.dom;
    let xm = 0, zmn = 9, zmx = -9, ymx = -9, nz = -9;
    for (let i = 0; i < D.length; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (D[i] === 'head' && y - EYE.y > .025) { xm = Math.max(xm, Math.abs(x)); zmn = Math.min(zmn, z); ymx = Math.max(ymx, y); if (y - EYE.y > .04) zmx = Math.max(zmx, z); }
      if (D[i] === 'neck_01' && Math.abs(x) < .015 && y > 1.47 && y < 1.5) nz = Math.max(nz, z); }
    // shoulder profile for the towel: per x slice, outer radius around an axis through the shoulder, by angle from vertical
    const C = new T.Vector2(1.3, -.02), NA = 22, A0 = -1.95, A1 = 1.95, XS = [.06, .1, .145, .19], prof = XS.map(() => new Float32Array(NA).fill(0));
    for (let i = 0; i < D.length; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 1.08 || HAND(D[i]) || D[i] === 'head' || LARM.has(D[i])) continue;
      XS.forEach((xs, k) => { if (Math.abs(x - xs) > .028) return; const a = Math.atan2(z - C.y, y - C.x), r = Math.hypot(z - C.y, y - C.x), j = Math.round((a - A0) / (A1 - A0) * (NA - 1)); if (j >= 0 && j < NA) prof[k][j] = Math.max(prof[k][j], r); }); }
    prof.forEach(pr => { for (let j = 0; j < NA; j++) if (!pr[j]) pr[j] = pr[j - 1] || .15; });
    return (MEAS = { hx: xm, hz0: zmn, hz1: zmx, hy: ymx, nz, C, NA, A0, A1, XS, prof });
  }
  function towelGeo(acc) {
    const M = meas(), NA = M.NA, XS = M.XS, pos = [], col = [], idx = [], cA = new T.Color('#f2f1ec'), cB = new T.Color(acc);
    // drape: centre slice angles limited, ends hang down front and back
    const j0 = 3, j1 = NA - 4;
    for (let k = 0; k < XS.length; k++) for (let j = j0; j <= j1; j++) {
      const a = M.A0 + (M.A1 - M.A0) * j / (NA - 1), r = Math.max(M.prof[k][j], M.prof[Math.min(XS.length - 1, k + 1)][j] * .97) + .024 + .006 * Math.sin(j * 1.7 + k);
      pos.push(XS[k] + (k === 0 ? -.01 : k === XS.length - 1 ? .012 : 0), M.C.x + Math.cos(a) * r, M.C.y + Math.sin(a) * r);
      const band = (j - j0 < 3 || j1 - j < 3) && ((j - j0 === 1) || (j1 - j === 1)); (band ? cB : cA).toArray(col, col.length);
    }
    const W = j1 - j0 + 1;
    for (let k = 0; k < XS.length - 1; k++) for (let j = 0; j < W - 1; j++) { const a = k * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.col = col; return g;
  }
  function capGeos(main, acc) {
    const M = meas(), rx = M.hx + .014, rz = (M.hz1 - M.hz0) / 2 + .013, cz = (M.hz0 + M.hz1) / 2, by = EYE.y + .028, ry = M.hy - by + .014;
    const dome = new T.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(rx, ry, rz); dome.translate(0, by, cz);
    const brim = new T.CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI / 2, Math.PI); brim.scale(rx * .92, .006, .085); brim.rotateX(.18); brim.translate(0, by + .006, cz + rz - .012);
    const btn = new T.SphereGeometry(.007, 6, 4); btn.translate(0, by + ry, cz);
    const band = new T.CylinderGeometry(1, 1, .012, 16, 1, true); band.scale(rx * 1.005, 1, rz * 1.005); band.translate(0, by + .006, cz);
    return [[dome, 'head', main], [brim, 'head', acc], [btn, 'head', acc], [band, 'head', acc]];
  }
  function grip(side) { // fist grip point + hand axes in the bind pose
    const g0 = G(), h = JP('hand_' + side), m = JP('middle_01_' + side), d = m.clone().sub(h).normalize(), pm = (g0.palm && g0.palm[side] ? g0.palm[side].clone() : new T.Vector3(0, 0, 1));
    pm.addScaledVector(d, -pm.dot(d)).normalize(); const ax = new T.Vector3().crossVectors(d, pm).normalize();
    return { c: h.clone().lerp(m, .75).addScaledVector(pm, .028), d, pm, ax };
  }
  function bottleGeos(side, main) {
    const G0 = grip(side), q = yTo(G0.ax.clone().multiplyScalar(side === 'r' ? -1 : 1)), up = G0.ax.clone().multiplyScalar(side === 'r' ? -1 : 1);
    const body = place(new T.CylinderGeometry(.031, .031, .19, 12), G0.c.clone().addScaledVector(up, .03), q);
    const cap = place(new T.CylinderGeometry(.02, .026, .03, 10), G0.c.clone().addScaledVector(up, .14), q);
    const sp = place(new T.CylinderGeometry(.006, .009, .02, 6), G0.c.clone().addScaledVector(up, .163), q);
    const lab = place(new T.CylinderGeometry(.0315, .0315, .05, 12, 1, true), G0.c.clone().addScaledVector(up, .02), q);
    return [[body, 'hand_' + side, main], [cap, 'hand_' + side, '#efefef'], [sp, 'hand_' + side, '#d8d8d8'], [lab, 'hand_' + side, '#efefef']];
  }
  function bucketGeos(side, main) {
    const G0 = grip(side), dn = G0.d.clone(), q = yTo(dn.clone().negate()), c0 = G0.c.clone().addScaledVector(dn, .2);
    const wall = place(new T.CylinderGeometry(.1, .085, .2, 16, 1, true), c0, q);
    const bot = place(new T.CircleGeometry(.085, 16).rotateX(Math.PI / 2), c0.clone().addScaledVector(dn, .1), q);
    const rim = place(new T.TorusGeometry(.1, .006, 4, 18).rotateX(Math.PI / 2), c0.clone().addScaledVector(dn, -.1), q);
    const hq = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), G0.pm).premultiply(new T.Quaternion()), hd = new T.TorusGeometry(.1, .003, 4, 14, Math.PI);
    hd.rotateZ(0); // arch from rim to rim through the fist
    const hm = new T.Matrix4().makeBasis(G0.ax, dn.clone().negate(), G0.ax.clone().cross(dn.clone().negate())).setPosition(c0.clone().addScaledVector(dn, -.1)); hd.applyMatrix4(hm);
    void hq;
    return [[wall, 'hand_' + side, main], [bot, 'hand_' + side, main], [rim, 'hand_' + side, '#d9d9d9'], [hd, 'hand_' + side, '#9a9a9a']];
  }
  function bowGeos() {
    const M = meas(), z = M.nz + .016, y = 1.478, it = [];
    for (const s of [-1, 1]) { const w = new T.ConeGeometry(.016, .036, 4); w.rotateZ(s * Math.PI / 2); w.scale(1, 1, .45); w.translate(s * .019, y, z); it.push([w, 'neck_01', '#0b0b0b']); }
    const k = new T.BoxGeometry(.012, .013, .01); k.translate(0, y, z + .002); it.push([k, 'neck_01', '#151515']);
    return it;
  }
  function rigid(c, key, items) {
    const s = st(c); if (s.m.props) { s.m.props.parent && s.m.props.parent.remove(s.m.props); s.m.props = null; }
    if (!items.length) return null;
    let g = G2['p_' + key]; if (!g) { g = mergeRigid(items); G2['p_' + key] = g; } else items.forEach(([gg]) => gg.dispose());
    return (s.m.props = addSkinned(c, g, propMat(), 'props'));
  }

  // ---------------- public API ----------------
  // HK.gear(c, mode, opts): mode 'walk' (walkout top on, no mouthguard), 'fight' (mouthguard), 'spar' (mouthguard + headgear), 'none'.
  // opts: { colors: [main, accent], style: 'hoodie'|'tee', pattern: 0..5, mg: colour, headgear: colour, guard: bool }
  function gear(c, mode, o = {}) {
    if (!HK.ready || !ok(c)) return false;
    try {
      const s = st(c), g0 = G(), key = mode + JSON.stringify(o);
      if (s.key === key) return true; s.key = key;
      const shortsP = partBy(c, g0.shorts), glovesP = partBy(c, g0.gloves);
      const main = (o.colors && o.colors[0]) || colOf(shortsP, 0) || '#1a1a1a', acc0 = (o.colors && o.colors[1]) || colOf(glovesP, 0) || '#b3261e';
      const acc = contrast(main, acc0), trim = lightOf(main) > .5 ? '#141414' : '#f2f2f2', seed = hash(main + acc0);
      const pat = o.pattern != null ? o.pattern : seed % 6;
      // walkout top
      const style = o.style || (seed % 3 ? 'hoodie' : 'tee');
      if (mode === 'walk') {
        const k = style === 'tee' ? 'tee' : 'hoodie', geo = k === 'tee' ? geoShort() : geoHoodie();
        const mat = k === 'tee' ? clothMat(1, main, acc, trim, pat, .915) : clothMat(0, main, acc, trim, pat, .915, .92);
        if (geo) { if (!s.m[k]) s.m[k] = addSkinned(c, geo, mat, k); s.m[k].material = mat; s.m[k].visible = true; }
        const other = k === 'tee' ? 'hoodie' : 'tee'; if (s.m[other]) s.m[other].visible = false;
        if (shortsP) { const b = c.hm.parts.find(p => p.userData.band); if (b) b.visible = false; }
        setHair(c, k !== 'hoodie');
      } else { for (const k of ['tee', 'hoodie']) if (s.m[k]) s.m[k].visible = false; const b = c.hm.parts.find(p => p.userData.band); if (b) b.visible = true; }
      // mouthguard
      const wantMg = (mode === 'fight' || mode === 'spar') && o.guard !== false;
      if (wantMg) { const mg = mouthguard(c, o.mg || (lightOf(acc0) > .85 ? '#e8e2d0' : acc0)); if (mg) mg.visible = true; } else if (s.m.mg) s.m.mg.visible = false;
      // sparring headgear
      if (mode === 'spar') {
        const geo = geoHead(), hc = o.headgear || (lightOf(main) < .12 ? acc0 : main), mat = clothMat(5, hc, contrast(hc, '#f2f2f2'), lightOf(hc) > .5 ? '#202020' : '#101010', pat, 0, .5);
        if (geo) { if (!s.m.hg) s.m.hg = addSkinned(c, geo, mat, 'headgear'); s.m.hg.material = mat; s.m.hg.visible = true; }
        setHair(c, false);
      } else { if (s.m.hg) s.m.hg.visible = false; if (mode !== 'walk') setHair(c, true); }
      s.mode = mode; return true;
    } catch (e) { console.error('HK.gear', e); return false; }
  }
  // HK.dressCorner(c, colours): colours = '#hex' | [main, accent] | { main, acc, style: 'jacket'|'polo', cap, towel, item: 'bottle'|'bucket'|'none' }
  function dressCorner(c, col) {
    if (!HK.ready || !ok(c)) return false;
    try {
      const s = st(c), g0 = G(), o = typeof col === 'string' ? { main: col } : Array.isArray(col) ? { main: col[0], acc: col[1] } : (col || {});
      const shirtP = partBy(c, g0.shirt), main = o.main || colOf(shirtP) || '#15151a', acc = contrast(main, o.acc || '#c0261d'), trim = lightOf(main) > .5 ? '#151515' : '#efefef';
      const seed = hash(main + (o.acc || '') + c.hm.skinM.uuid), style = o.style || (seed % 2 ? 'jacket' : 'polo');
      const geo = style === 'jacket' ? geoLong() : geoShort(); if (!geo) return false;
      const mat = clothMat(style === 'jacket' ? 4 : 2, main, acc, trim, o.pattern != null ? o.pattern : hash(main) % 6, .9, .85);
      if (s.m.top) s.m.top.parent && s.m.top.parent.remove(s.m.top);
      s.m.top = addSkinned(c, geo, mat, 'corner'); if (shirtP) shirtP.visible = false;
      const items = [], cap = o.cap ?? (seed % 3 !== 0), towel = o.towel ?? true, item = o.item || ['bottle', 'bucket', 'bottle'][seed % 3];
      if (cap) { items.push(...capGeos(main, acc)); for (const p of hairBits(c)) p.visible = !!(p.isSkinnedMesh && /^fh[127]$/.test(Object.keys(g0).find(k => g0[k] === p.geometry) || '')); }
      if (towel) items.push([towelGeo(acc), 'spine_03', '#ffffff']);
      if (item === 'bottle') items.push(...bottleGeos('r', acc)); else if (item === 'bucket') items.push(...bucketGeos('r', main === '#ffffff' ? '#222' : '#2a2a2e'));
      rigid(c, ['c', main, acc, cap ? 1 : 0, towel ? 1 : 0, item].join('|'), items);
      s.corner = true; return true;
    } catch (e) { console.error('HK.dressCorner', e); return false; }
  }
  // HK.dressRef(c, opts): opts { shirt: colour (default: the char's outfit shirt), acc, bow: bool, gloves: bool }
  function dressRef(c, o = {}) {
    if (!HK.ready || !ok(c)) return false;
    try {
      const s = st(c), g0 = G(), shirtP = partBy(c, g0.shirt), main = o.shirt || colOf(shirtP) || '#2a2e36', acc = o.acc || (lightOf(main) > .5 ? '#1d3f9a' : '#d8d8d8');
      const geo = geoShort(); if (!geo) return false;
      const mat = clothMat(3, main, acc, '#111', 0, .9, .8);
      if (s.m.top) s.m.top.parent && s.m.top.parent.remove(s.m.top);
      s.m.top = addSkinned(c, geo, mat, 'ref'); if (shirtP) shirtP.visible = false;
      if (o.gloves !== false) { const gg = geoGloves(); if (gg && !s.m.gl) s.m.gl = addSkinned(c, gg, clothMat(6, '#0c0c0e', '#0c0c0e', '#0c0c0e', 0, 0, .38), 'gloves'); }
      if (o.bow) rigid(c, 'bow', bowGeos()); else if (s.m.props) { s.m.props.parent && s.m.props.parent.remove(s.m.props); s.m.props = null; }
      s.ref = true; return true;
    } catch (e) { console.error('HK.dressRef', e); return false; }
  }
  // wrap HK.dispose so gear state is dropped with the character (geometry/materials are shared caches and stay alive)
  const disp0 = HK.dispose;
  HK.dispose = c => { if (c && c.hm) c.hm.g2 = null; return disp0 ? disp0(c) : undefined; };
  Object.assign(HK, { gear, dressCorner, dressRef, _G2: G2 });
})();
