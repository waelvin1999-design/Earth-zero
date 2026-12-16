# Hero textures and gear: channel packing

Sources: `art_src/hero/tex/scripts` (skin: `make_skin.py`, `skin_gen.py`, `variants.json`, `lookdev.py`) and
`art_src/hero/gear` (`gear_build.py`, `gear_tex.py`, `gear_export.py`). Everything is procedural or original; there
are no brands, logos or text. The skin uses the CC0 MakeHuman `base.obj` UV atlas. Every pattern is evaluated on
3D surface positions, so values match across UV seams. Empty texels are filled with the nearest covered texel,
so no seam bleeds at any mip level.

## Conventions
- Textures load with `flipY = false`, as for glTF. Atlas row 0 is v = 1.
- Normal maps are tangent space, OpenGL style (+Y = +V), and work with three.js `normalMap` (normalScale 1,1).
- Colour (albedo) maps are sRGB. Set `texture.encoding = sRGBEncoding` (r149). All other maps are linear.

## Skin (body atlas, 1024 runtime; 2048 masters in art_src/hero/tex/out)
| file | channels |
|---|---|
| `skin_albedo.webp` / `.jpg` | Albedo in sRGB. Lighting-free; cavity AO is not baked in. Includes mottling, redness zones, freckles, moles, scars, stubble and buzz-cut shadow, veins, nails, lips, plus teeth, tongue and eyes in the helper islands. |
| `skin_albedo_<variant>.webp` | Roster variants: `v1_fair_freckled`, `v2_olive`, `v3_warm_golden`, `v4_brown`, `v5_deep`. Parameters are in `skin_variants.json`. They share the hero's normal, ORT and masks maps. |
| `skin_detail_n.png` | Detail normal: pores (face-weighted), fine grain, forehead lines, crow's feet, under-eye and neck lines, finger and knuckle creases, palm lines, scar relief, raised veins. The model's `hero_body_n` covers the large forms; blend the two (whiteout) or use this as the only normal map on the base mesh. |
| `skin_ort.png` | R = cavity AO (feed to `aoMap`, which needs uv2 = uv, or multiply in a shader). G = roughness: oily T-zone, glossy lips and nails, rough knuckles, elbows, knees and soles. B = translucency (1 = thin: ears, nostrils, fingers) for SSS or wrap lighting. Do not bind it as `metalnessMap`. |
| `skin_masks.png` | Runtime damage masks, all 0..1 susceptibility: R = bruise zones; G = swelling (brow, cheekbone, under-eye, lips, ears, nose); B = cut sites (a line core ramps to 1, so `mask > 1 - severity` opens a cut progressively); A = exertion flush. |
| `skin_sweat.png` | R = wet zone; G = sweat bead height (derive the bead normal from it, or use it as gloss); B = per-bead random id (show the bead when `id < sweatAmount`); A = drip runnels inside wet zones. |

To drive these, use the masks to lerp albedo (bruise: multiply toward a dark purple/yellow over time; flush: toward
red) and roughness (wet: about 0.15).

## Gear (`gear_lod0/1/2.glb` plus textures)
The gear is skinned to the same `game_engine` skeleton (bone names match the hero rig): Root, pelvis, spine_01..03,
neck_01, head, and the limb and finger bones. To use it, rebind each SkinnedMesh to the hero's Skeleton by bone name.
The GLBs embed no images: assign the maps below by material name (`gear_gloves`, `gear_shorts`, `gear_wraps`,
`gear_mouthguard`).

| LOD | gloves (L+R) | shorts + drawcord | wraps | mouthguard | size |
|---|---|---|---|---|---|
| 0 | 14.4k tris | 7.7k | 3.1k | 2.3k | 1.26 MB |
| 1 | 7.2k | 3.8k | 1.6k | 1.2k | 0.71 MB |
| 2 | 2.9k | 1.5k | none | 0.5k | 0.31 MB |

Each `gear_<piece>_{albedo,n,orm,mask}_{1024,512}.webp` set has:
- albedo: sRGB, the default hero colourway (charcoal with crimson accents and off-white trim).
- n: tangent-space OpenGL normal (leather grain, stitches, quilting, velcro, fabric folds, waistband ribbing).
- orm: R = AO, G = roughness, B = metalness (0). This is the three.js `aoMap`/`roughnessMap`/`metalnessMap` layout.
- mask: recolour masks. R = primary panel, G = secondary (glove cuff, shorts side panel), B = trim (stitching, piping,
  hem and vent binding, waistband). To recolour: `col = albedo * mix(1, tint_i / default_i, mask_i)`, or multiply
  luminance by a tint.

Use 1024 maps with LOD0 and 512 maps with LOD1/2. The mouthguard reads fine at 512 or 256. For the mouthguard, add
clearcoat and slight transmission or SSS in the material.
