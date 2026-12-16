# Hero model notes (owner: model specialist)

Pipeline (art_src/hero/model, run in order; reads MakeHuman/MPFB CC0 *data files only*, never MPFB code):
`shape.py` (targets -> out/V_hero.npy + weight-class deltas) -> `hi.py` (subdiv L3 + procedural anatomy -> out/hi_*.npy)
-> `bake.py` (normal + AO -> assets/hero/hero_body_n.png, hero_body_ao.png; runs `fixn.py`) -> `build.py` (eyes/teeth,
rig, weights, shape keys -> out/hero.blend) -> `export.py` (LODs, gltfpack) -> `qa.py prefix view@light,...` renders.

## UVs
- Body = base.obj body group UV layout, unchanged (MakeHuman 0..1 single atlas). All skin maps share it.
- hero_body_n.png: 2048 tangent-space normal, OpenGL/glTF convention (+Y = +V), anatomy only (muscle separation,
  veins, tendons, clavicles, ribs/serratus, knuckles, nails, ear/eyelid/lip sharpening). No pores - layer
  skin_detail_n on top (e.g. detail normal or blend in shader).
- hero_body_ao.png: 2048 grey AO of the sculpt, already softened (0.35..1). Multiply into diffuse / aoMap (uv0 ok in r149 if uv2 = uv).
- Eyes: material `hero_eye`, front-projected UV, iris centred at (0.5,0.5), iris radius 0.25 UV; texture hero_eye.png (256px).
  `hero_cornea` = separate transparent dome (use transparent, opacity ~0.1, roughness 0, high envMap).
- teeth/gum/tongue: no UVs needed (constant UV 0.5), use flat colours.

## Skeleton
game_engine skeleton, 53 bones (Root, pelvis, spine_01..03, neck_01, head, clavicle/upperarm/lowerarm/hand, 3-joint fingers
+ thumb, thigh/calf/foot/ball; _l = character left = +X in Blender / +X in glTF). No twist, jaw or eye bones: jaw/eyes are morphs.
Weights: MakeHuman game_engine weights, Laplacian-smoothed around shoulder/elbow/wrist/hip/knee, max 4 influences.
Eyes/teeth/tongue are 100% `head`.

## Morph targets (names exactly as in GLB extras.targetNames)
wc_fly, wc_heavy (weight class: 0 = middleweight base; fly = -height/-mass, heavy = +mass/+height; eyes/teeth follow)
blink_L, blink_R, jaw_open (lower teeth/gum/tongue rotate with it), wince, snarl, breathe (chest+belly)
Correctives (drive from joint angles, all 0..1):
- corr_elbow_L/R : angle(upperarm, lowerarm) / 1.9 rad
- bicep_flex_L/R : angle(upperarm, lowerarm) / 2.2 rad (or effort)
- corr_knee_L/R  : angle(thigh, calf) / 2.1 rad
- corr_shoulder_L/R : clamp((upperarm dir world-up component + 0.3) / 1.1)
LOD2 drops wince/snarl; LOD3 keeps only wc_fly/wc_heavy.

## Files
assets/hero/hero_lod0..3.glb - skinned, morphs, KHR_mesh_quantization + EXT_meshopt_compression (loader.setMeshoptDecoder),
no images. Materials: hero_skin, hero_eye, hero_cornea, hero_teeth, hero_gum, hero_tongue (LOD2/3: skin + eye).
Rest pose = MakeHuman A-pose; metres; Y-up in glTF; feet at y = -0.82 (mesh origin at hips) - offset in engine.
