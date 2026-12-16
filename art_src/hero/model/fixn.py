"""Post-fix baked normal map: flatten texels where the ray hit a neighbouring surface (bent normals) and soften."""
import numpy as np
from PIL import Image, ImageFilter
p = '/home/user/Earth-zero/mma-manager/assets/hero/hero_body_n.png'
a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255 * 2 - 1
z = a[..., 2]
bad = np.clip((0.72 - z) / 0.2, 0, 1)
bad = np.asarray(Image.fromarray((bad * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255
flat = np.array([0, 0, 1.0]); a = a * (1 - bad[..., None]) + flat * bad[..., None]
a /= np.linalg.norm(a, axis=-1, keepdims=True)
Image.fromarray(((a * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(p, optimize=True)
print('fixed texels', int((bad > 0.5).sum()))
