import test from 'node:test';
import assert from 'node:assert/strict';
import { createMap } from '../map.js';
import { until } from './helpers.js';

function setup(t, { withDocument = true, width = 390, height = 520 } = {}) {
  const globals = { window: globalThis.window, document: globalThis.document, ResizeObserver: globalThis.ResizeObserver, requestAnimationFrame: globalThis.requestAnimationFrame };
  t.after(() => { for (const [k, v] of Object.entries(globals)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; } });
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.ResizeObserver = class { constructor(cb) { this.cb = cb; } observe() { this.cb([{ contentRect: { width, height } }]); } };
  globalThis.requestAnimationFrame = cb => setTimeout(cb, 0);
  const stats = { polygons: 0, drawImage: 0, fills: new Set(), miniFills: 0 };
  const makeCtx = isMini => new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: s => ({ width: s.length * 6 }),
    fill: () => { stats.polygons++; },
    drawImage: () => { stats.drawImage++; },
    fillRect: () => { if (isMini) stats.miniFills++; },
  }, {
    get: (target, key) => key in target ? target[key] : () => {},
    set: (target, key, value) => { if (key === 'fillStyle' && typeof value === 'string') stats.fills.add(value); target[key] = value; return true; }
  });
  if (withDocument) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx(true) }) };
  else delete globalThis.document;
  const listeners = {};
  const canvas = { width: 0, height: 0, getContext: () => makeCtx(false), getBoundingClientRect: () => ({ left: 0, top: 0 }),
    addEventListener: (n, cb) => { listeners[n] = cb; }, setPointerCapture() {} };
  return { canvas, listeners, stats, width, height };
}
const world = { worldSize: 512, agents: [{ name: 'Ari', alive: true, x: 10, y: 10 }], buildings: [{ x: 9, y: 12 }], vehicles: [] };

test('detailed terrain uses many shaded colors and draws a minimap', async t => {
  const { canvas, stats } = setup(t);
  const map = createMap(canvas);
  map.update(world);
  await until(() => stats.polygons > 0);
  assert.ok(stats.fills.size > 25, `expected varied terrain shading, got ${stats.fills.size} colors`);
  assert.ok(stats.miniFills >= 128 * 128, 'minimap layer is painted once per sample');
  await until(() => stats.drawImage > 0);
});

test('tapping or dragging the minimap moves the camera and never selects a person', async t => {
  const { canvas, listeners, stats, width, height } = setup(t);
  let selected = null, zoom = 0;
  const map = createMap(canvas, { onSelect: a => { selected = a; }, onZoom: z => { zoom = z; } });
  map.update(world);
  await until(() => stats.drawImage > 0);
  const before = stats.polygons;
  const x = width - 12 - 44, y = height - 12 - 44; // centre of the 88px minimap
  listeners.pointerdown({ pointerId: 1, clientX: x, clientY: y });
  listeners.pointermove({ pointerId: 1, clientX: x + 10, clientY: y + 10 });
  listeners.pointerup({ pointerId: 1, clientX: x + 10, clientY: y + 10, type: 'pointerup' });
  await until(() => stats.polygons > before);
  assert.equal(selected, null);
  assert.equal(zoom, 100, 'minimap use keeps the zoom level');
  // a second finger on the map while one is on the minimap is ignored, and normal panning still works afterwards
  listeners.pointerdown({ pointerId: 1, clientX: x, clientY: y });
  listeners.pointerdown({ pointerId: 2, clientX: 100, clientY: 150 });
  listeners.pointermove({ pointerId: 2, clientX: 140, clientY: 170 });
  listeners.pointerup({ pointerId: 2, clientX: 140, clientY: 170, type: 'pointerup' });
  listeners.pointerup({ pointerId: 1, clientX: x, clientY: y, type: 'pointerup' });
  listeners.pointerdown({ pointerId: 3, clientX: 100, clientY: 150 });
  listeners.pointermove({ pointerId: 3, clientX: 130, clientY: 150 });
  listeners.pointerup({ pointerId: 3, clientX: 130, clientY: 150, type: 'pointerup' });
  assert.equal(zoom, 100);
});

test('map still works with no DOM document (no minimap, no crash)', async t => {
  const { canvas, stats } = setup(t, { withDocument: false });
  const map = createMap(canvas);
  map.update(world);
  await until(() => stats.polygons > 0);
  assert.equal(stats.drawImage, 0);
  map.overview(); map.zoomIn(); map.focus();
});

test('tiny screens hide the minimap and ignore taps there', async t => {
  const { canvas, listeners, stats } = setup(t, { width: 240, height: 300 });
  let selected = null;
  const map = createMap(canvas, { onSelect: a => { selected = a; } });
  map.update(world);
  await until(() => stats.polygons > 0);
  assert.equal(stats.drawImage, 0);
  listeners.pointerdown({ pointerId: 1, clientX: 200, clientY: 250 });
  listeners.pointerup({ pointerId: 1, clientX: 200, clientY: 250, type: 'pointerup' });
  assert.equal(selected, null);
});
