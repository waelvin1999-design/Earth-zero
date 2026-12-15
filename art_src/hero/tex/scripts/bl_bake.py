# Blender bake: mesh cavity AO and inverted-normal "thickness" for base.obj body UV layout.
import bpy, sys, os, time
argv=sys.argv[sys.argv.index('--')+1:]
RES=int(argv[0]); SAMP=int(argv[1]); OUT=argv[2]
OBJ='/tmp/claude-0/s/820015355886/scratchpad/mpfb2/src/mpfb/data/3dobjs/base.obj'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=OBJ, use_split_groups=True)
keep=None
for o in list(bpy.data.objects):
    if o.name.endswith('body') or o.name=='body': keep=o
    else: bpy.data.objects.remove(o)
ob=keep; print('obj',ob.name,len(ob.data.polygons))
bpy.context.view_layer.objects.active=ob; ob.select_set(True)
bpy.ops.object.shade_smooth()
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'
sc.cycles.samples=SAMP; sc.render.bake.margin=16
mat=bpy.data.materials.new('m'); mat.use_nodes=True; ob.data.materials.clear(); ob.data.materials.append(mat)
nt=mat.node_tree
def bake(name, kind, dist, flip):
    img=bpy.data.images.new(name,RES,RES,float_buffer=True)
    tn=nt.nodes.new('ShaderNodeTexImage'); tn.image=img; nt.nodes.active=tn
    if flip:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
    sc.world=bpy.data.worlds.new('w') if sc.world is None else sc.world
    sc.world.light_settings.distance=dist
    t=time.time(); bpy.ops.object.bake(type='AO'); print(name,'bake s',time.time()-t)
    img.filepath_raw=os.path.join(OUT,name+'.exr'); img.file_format='OPEN_EXR'; img.save()
    if flip:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.flip_normals(); bpy.ops.object.mode_set(mode='OBJECT')
bake('bake_ao_local','AO',0.25,False)
bake('bake_ao_wide','AO',1.2,False)
bake('bake_thick','AO',0.6,True)
