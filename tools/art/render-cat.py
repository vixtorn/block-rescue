import bpy, math
from mathutils import Vector
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'artifacts/p3-premium/source/cartoon-kitten.glb'))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
points = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
center = (low + high) / 2
print('MODEL_BOUNDS', tuple(low), tuple(high))
camera_data = bpy.data.cameras.new('Camera'); camera = bpy.data.objects.new('Camera', camera_data); bpy.context.collection.objects.link(camera)
camera.location = center + Vector((3,-6,2.0)); camera.rotation_euler = (center - camera.location).to_track_quat('-Z','Y').to_euler(); camera_data.type='ORTHO'; camera_data.ortho_scale = max(high-low)*1.38
bpy.context.scene.camera = camera
for name, loc, energy, size in [('key',(2,-4,6),900,5),('fill',(-4,-2,3),400,5),('rim',(1,4,4),650,4)]:
 data=bpy.data.lights.new(name,'AREA'); obj=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(obj); obj.location=center+Vector(loc); obj.rotation_euler=(center-obj.location).to_track_quat('-Z','Y').to_euler(); data.energy=energy; data.shape='DISK'; data.size=size
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=24; scene.render.resolution_x=320; scene.render.resolution_y=320; scene.render.resolution_percentage=100; scene.render.film_transparent=True; scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(ROOT / 'artifacts/p3-premium/source/cat-render.png'); scene.world.color=(0.18,0.18,0.18)
bpy.ops.render.render(write_still=True)
