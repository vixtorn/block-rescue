import bpy
from mathutils import Vector
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
mat=bpy.data.materials.new('warm steel'); mat.diffuse_color=(0.39,0.49,0.61,1); mat.use_nodes=True; bsdf=mat.node_tree.nodes.get('Principled BSDF'); bsdf.inputs['Base Color'].default_value=(0.39,0.49,0.61,1); bsdf.inputs['Metallic'].default_value=0.55; bsdf.inputs['Roughness'].default_value=0.42
back=[]; door=[]
def bar(name,a,b,group,r=0.038):
 a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=d.length, location=(a+b)/2); o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(mat); bpy.ops.object.shade_smooth(); group.append(o)
# Cuboid cage, front faces the camera at negative Y.
for z in (0,2.1):
 for y in (-0.8,0.8): bar('horizontal',(-1,y,z),(1,y,z),back,0.048)
 for x in (-1,1): bar('depth',(x,-0.8,z),(x,0.8,z),back,0.048)
for x in (-1,1):
 for y in (-0.8,0.8): bar('corner',(x,y,0),(x,y,2.1),back,0.048)
for x in (-0.5,0,0.5): bar('rear',(x,0.8,0),(x,0.8,2.1),back,0.024)
for x in (-1,1):
 for y in (-0.4,0,0.4): bar('side',(x,y,0),(x,y,2.1),back,0.024)
for x in (-0.92,-0.46,0,0.46,0.92): bar('door bar',(x,-0.82,0.10),(x,-0.82,2.00),door,0.027)
for z in (0.10,2.00): bar('door frame',(-0.92,-0.82,z),(0.92,-0.82,z),door,0.038)
center=Vector((0,0,1.05)); camdata=bpy.data.cameras.new('Camera'); cam=bpy.data.objects.new('Camera',camdata); bpy.context.collection.objects.link(cam); cam.location=center+Vector((3,-6,2)); cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler(); camdata.type='ORTHO'; camdata.ortho_scale=3.65; bpy.context.scene.camera=cam
for name,loc,energy,size in [('key',(2,-4,6),700,5),('fill',(-4,-2,3),350,5),('rim',(1,4,4),550,4)]:
 d=bpy.data.lights.new(name,'AREA'); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.location=center+Vector(loc); o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler(); d.energy=energy; d.shape='DISK'; d.size=size
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.render.resolution_x=320; s.render.resolution_y=320; s.render.resolution_percentage=100; s.render.film_transparent=True; s.render.image_settings.file_format='PNG'; s.world.color=(0.18,0.18,0.18)
for objects, hidden, file in [(back,door,'cage-back.png'),(door,back,'cage-door.png')]:
 for o in objects:o.hide_render=False
 for o in hidden:o.hide_render=True
 s.render.filepath=str(ROOT / 'artifacts/p3-premium/source' / file); bpy.ops.render.render(write_still=True)
