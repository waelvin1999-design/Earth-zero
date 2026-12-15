// ===== Asset decode shim: runs after js/vendor/human.js + js/vendor/meshopt_decoder.js and before js/hk.js.
// human.js ships its geometry meshoptimizer-encoded (H.mo descriptor + H.mob base64 blob). This rebuilds the exact
// raw buffer layout described by H.meta and hands it to hk.js through the H.bin field it already reads
// (base64 of a gzip stream; we emit uncompressed "stored" deflate blocks, so no compressor is needed here).
// Also exposes window.HK_LOD: simplified index buffers (body, crowd) that reuse the full-res vertex buffers. =====
(() => {
  const H = window.HUMAN, D = window.MeshoptDecoderSync;
  if (!H || !H.mo || !H.mob || !D) return;
  const t0 = performance.now();
  const b64 = s => { const bs = atob(s), u = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) u[i] = bs.charCodeAt(i); return u; };
  const SZ = { float32: 4, int16: 2, uint16: 2, uint8: 1, int8: 1 };
  const src = b64(H.mob), raw = new Uint8Array(H.mo.size), lodIdx = {};
  for (const [k, c, n, s, f, x, o, len] of H.mo.parts) {
    const enc = src.subarray(o, o + len), tmp = new Uint8Array(n * s);
    if (c === 't') D.decodeIndexBuffer(tmp, n, s, enc);
    else if (c === 's') D.decodeIndexSequence(tmp, n, s, enc);
    else D.decodeVertexBuffer(tmp, n, s, enc, f || undefined);
    if (!H.meta[k]) { lodIdx[k] = new Uint16Array(tmp.buffer); continue; }
    const [off, cnt, dt] = H.meta[k], bytes = cnt * SZ[dt];
    if (x) { // drop the 4th (padding) component of each element: x = component size in bytes
      for (let i = 0, d = off; i < n; i++) for (let b = 0; b < 3 * x; b++) raw[d++] = tmp[i * s + b];
    } else raw.set(tmp.subarray(0, bytes), off);
  }
  // gzip container with stored deflate blocks + crc32 so hk.js's DecompressionStream('gzip') accepts it
  const crcT = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c; }
  let crc = -1; for (let i = 0; i < raw.length; i++) crc = crcT[(crc ^ raw[i]) & 255] ^ (crc >>> 8); crc = ~crc;
  const BLK = 65535, nb = Math.max(1, Math.ceil(raw.length / BLK)), gz = new Uint8Array(10 + raw.length + nb * 5 + 8);
  gz.set([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 255]); let p = 10;
  for (let b = 0; b < nb; b++) { const s = b * BLK, l = Math.min(BLK, raw.length - s);
    gz[p++] = b === nb - 1 ? 1 : 0; gz[p++] = l & 255; gz[p++] = l >> 8; gz[p++] = ~l & 255; gz[p++] = (~l >> 8) & 255; gz.set(raw.subarray(s, s + l), p); p += l; }
  for (const v of [crc, raw.length]) for (let k = 0; k < 4; k++) gz[p++] = (v >>> (8 * k)) & 255;
  let bs = ''; for (let i = 0; i < gz.length; i += 0x8000) bs += String.fromCharCode.apply(null, gz.subarray(i, i + 0x8000));
  H.bin = btoa(bs); H.mob = null;
  // LOD API (not wired into rendering yet): HK_LOD.levels.body / .crowd = [{ratio, tris, err, index}] ordered fine -> coarse.
  // HK_LOD.geometry(geo, 'body'|'crowd', level) returns a geometry sharing geo's attributes/morphs with the LOD index.
  const levels = {};
  for (const [name, list] of Object.entries(H.mo.lod || {})) levels[name] = list.map(([ratio, key, tris, err]) => ({ ratio, tris, err, index: lodIdx[key] }));
  window.HK_LOD = {
    levels,
    geometry(geo, name, level) {
      const L = levels[name] && levels[name][level]; if (!L || !window.THREE) return geo;
      const g = new THREE.BufferGeometry();
      for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      g.morphAttributes = geo.morphAttributes; g.morphTargetsRelative = geo.morphTargetsRelative;
      g.setIndex(new THREE.BufferAttribute(L.index, 1));
      if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere.clone();
      g._shared = true; return g;
    },
  };
  window.HK_ASSETS = { decodeMs: performance.now() - t0 };
})();
