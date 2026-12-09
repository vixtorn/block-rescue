import bpy
from mathutils import Vector
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'artifacts/p3-premium/source/pointing-hand.glb'))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
mat=bpy.data.materials.new('Matte white glove'); mat.diffuse_color=(0.86,0.9,0.96,1); mat.use_nodes=True; bsdf=mat.node_tree.nodes.get('Principled BSDF'); bsdf.inputs['Base Color'].default_value=(0.86,0.9,0.96,1); bsdf.inputs['Roughness'].default_value=0.72
for o in meshes:
 o.data.materials.clear(); o.data.materials.append(mat)
points=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]; low=Vector(tuple(min(p[i] for p in points) for i in range(3))); high=Vector(tuple(max(p[i] for p in points) for i in range(3))); center=(low+high)/2
print('BOUNDS',tuple(low),tuple(high))
data=bpy.data.cameras.new('Camera'); cam=bpy.data.objects.new('Camera',data); bpy.context.collection.objects.link(cam); cam.location=center+Vector((6,-1,3)); cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler(); data.type='ORTHO'; data.ortho_scale=max(high-low)*1.35; bpy.context.scene.camera=cam
for name,loc,energy,size in [('key',(2,-4,6),900,5),('fill',(-4,-2,3),400,5),('rim',(1,4,4),650,4)]:
 d=bpy.data.lights.new(name,'AREA'); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.location=center+Vector(loc); o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler(); d.energy=energy; d.shape='DISK'; d.size=size
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.render.resolution_x=256; s.render.resolution_y=256; s.render.resolution_percentage=100; s.render.film_transparent=True; s.render.image_settings.file_format='PNG'; s.render.filepath=str(ROOT / 'artifacts/p3-premium/source/hand-side.png'); s.world.color=(0.18,0.18,0.18); bpy.ops.render.render(write_still=True)
