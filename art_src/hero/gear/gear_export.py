# Export hero gear LODs as skinned GLBs (game_engine skeleton, no embedded images): assets/hero/gear_lod{0,1,2}.glb
import bpy, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); ASSET = '/home/user/Earth-zero/mma-manager/assets/hero'
RATIOS = {0: 0.7, 1: 0.35, 2: 0.14}
stats = {}
for lod, r in RATIOS.items():
    bpy.ops.wm.open_mainfile(filepath=HERE + '/out/gear_src.blend')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('gear_')]
    for o in meshes:
        if lod == 2 and o.name == 'gear_wraps':  # hidden under gloves at distance
            bpy.data.objects.remove(o); continue
        rr = r if o.name != 'gear_mouthguard' else min(1.0, r * 0.8)
        if rr < 1.0:
            bpy.context.view_layer.objects.active = o
            d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = rr; d.use_collapse_triangulate = True
            bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
            bpy.ops.object.modifier_apply(modifier='dec')
    for o in bpy.data.objects: o.select_set(o.type in ('MESH', 'ARMATURE'))
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    stats[lod] = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes}
    fp = f'{ASSET}/gear_lod{lod}.glb'
    bpy.ops.export_scene.gltf(filepath=fp, export_format='GLB', use_selection=True, export_skins=True,
                              export_image_format='NONE', export_animations=False, export_yup=True,
                              export_apply=False, export_morph=False)
    stats[lod]['bytes'] = os.path.getsize(fp)
print('LODSTATS', json.dumps(stats))
json.dump(stats, open(HERE + '/out/lod_stats.json', 'w'), indent=1)
