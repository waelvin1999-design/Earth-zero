# Sample looks for the gym mode (2026-12-27)
Pictures: Look A Iron Gym, Look B Fight Night, Look C Champion. Not part of the app (the build copies only index.html, js, css, img).
- `src/mk.js` + `base.css` + `look1..3.css` draw the screens (`node mk.js <1|2|3> <home|offers|start> <out.png> "" 2.5`), `final.py` puts the sheets together. Paths inside point to the session scratchpad.
- `src/gym.py`, `garage.py`, `arena.py` (helpers `bl.py`) render the rooms with Blender's Python module, `tex.py` makes the paint, steel, leather and gold.
- Portraits: `src/src.py` finds every face in the owner's original sheets, `big.py` enlarges it 4x with Real-ESRGAN x4plus (BSD-3, ONNX: huggingface.co/bukuroo/RealESRGAN-ONNX), `cutout.py` cuts it out with BiRefNet lite (MIT, ONNX: huggingface.co/onnx-community/BiRefNet_lite-ONNX). About 20 seconds a face here. Belts: the owner's belt photo, `belts.py` and `beltcut.py`.
- Fonts: Anton, Kanit, Oswald, Roboto Condensed (open licence, from @fontsource).
