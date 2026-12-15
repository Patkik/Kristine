import bpy, os
from mathutils import Vector
path=os.path.abspath('.work/models/')
bpy.context.preferences.filepaths.use_scripts_auto_execute=False
bpy.ops.wm.open_mainfile(filepath=path+'/2 - Rigify rig v2.blend',use_scripts=False)
def scan():
 print('count',len(bpy.data.objects))
 for o in bpy.data.objects:
  if o.type=='MESH' and not o.name.startswith('WGT') and len(o.data.vertices)>35:
   print(o.name,len(o.data.vertices),len(o.vertex_groups),[m.name for m in o.data.materials if m],tuple(round(x,4) for x in o.dimensions),tuple(round(x,4) for x in (o.matrix_world @ (sum((Vector(x) for x in o.bound_box),Vector())/8))),[m.type for m in o.modifiers])
  if o.type=='ARMATURE':
   print(o.name,len(o.data.bones),[b.name for b in o.data.bones][:27])
scan()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=path+'/Female Hand.fbx',use_image_search=False)
scan()
bpy.ops.wm.save_as_mainfile(filepath=path+'/hand.blend')
