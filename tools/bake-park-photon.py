"""Generate original linear irradiance for rebuilt Park Street with Cycles.
Run: blender -b -t 8 -P tools/bake-park-photon.py -- 96
The file stores diffuse light only, no reflectance or copied photo pixels.
"""
import array, base64, bpy, math, struct, sys, zlib
from pathlib import Path
from mathutils import Vector

L, W, H = 27.31912784532596, 2.46, 2.36
B = W/2
NX, NY = 1536, 512
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(sys.argv[-1]) if '--' in sys.argv else 96
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 7
scene.cycles.diffuse_bounces = 5
scene.world = bpy.data.worlds.new('Open stair ends, no exterior sunlight')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.36,.40,.43,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .14

def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color,1);m.use_nodes = True
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*color,1)
    m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .76
    return m

tex = bpy.data.images.new('Linear incident transport', width=NX,height=NY,alpha=True,float_buffer=True)
tex.colorspace_settings.name='Non-Color'
def shell_mat(name,color):
    m=material(name,color)
    node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=tex
    m.node_tree.nodes.active=node; node.select=True
    return m

# Bake coordinates x=across, y=along hall, z=height. Winding points into the volume.
faces=[
    [(-B,0,0),(B,0,0),(B,L,0),(-B,L,0)],
    [(-B,0,0),(-B,L,0),(-B,L,H),(-B,0,H)],
    [(B,L,0),(B,0,0),(B,0,H),(B,L,H)],
    [(B,0,H),(-B,0,H),(-B,L,H),(B,L,H)],
]
verts=sum(faces,[]); mesh=bpy.data.meshes.new('Four receiving strips')
mesh.from_pydata(verts,[],[list(range(i*4,i*4+4)) for i in range(4)]);mesh.update()
room=bpy.data.objects.new('Park underpass irradiance receivers',mesh);scene.collection.objects.link(room)
for name,albedo in [('grouted floor',(.27,.26,.23)),('east glazed ceramic',(.09,.086,.068)),('west glazed ceramic',(.09,.086,.068)),('aged plaster',(.52,.51,.47))]:
    mesh.materials.append(shell_mat(name,albedo))
uv=mesh.uv_layers.new().data
for i,p in enumerate(mesh.polygons):
    p.material_index=i
    for idx in p.loop_indices:
        v=verts[mesh.loops[idx].vertex_index]
        span=(v[0]+B)/W if i in (0,3) else v[2]/H
        uv[idx].uv=((4+(NX-8)*v[1]/L)/NX,(128*i+5+118*span)/NY)

def cube(name, xyz, size, m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz);o=bpy.context.object;o.name=name;o.scale=size;o.data.materials.append(m);return o
plaster=material('coated beam',(.50,.48,.44));metal=material('painted tube channel',(.19,.20,.19));cap=material('turn walls',(.12,.12,.10))
for i in range(round(L/2.45)):
    z=L*(i+.46)/round(L/2.45)
    cube('Plaster beam',(0,z,(H+2.115)/2),(W+.20,.31 if i%2 else .24,H-2.115),plaster)
for z in (-.8,L+.8):
    cube('Landing end proxy',(0,z,H/2),(W+.2,.08,H+.02),cap)
    light=bpy.data.lights.new('Light from actual landing',type='AREA')
    light.energy=24;light.shape='RECTANGLE';light.size=1.4;light.size_y=.36
    o=bpy.data.objects.new(light.name,light);scene.collection.objects.link(o);o.location=(0,z*.987+(0.1 if z<0 else -.54),1.95)
    o.rotation_euler=(Vector((0,1 if z<0 else -1,-.65))).to_track_quat('-Z','Y').to_euler()
n=int(L/1.28);d=L/n
for side in (-1,1):
    for i in range(n):
        z=(i+.50)*d;x=side*(B+.034)
        cube('Existing diffuser housing',(x,z,2.094),(.184,d-.05,.076),metal)
        light=bpy.data.lights.new('Broad fluorescent diffuser',type='AREA')
        light.shape='RECTANGLE';light.size=.116;light.size_y=d-.123
        light.energy=14.4*(1+.085*math.sin(i*3.71+side));light.color=(1,.91,.80) if i%5==3 else (.86,.96,1)
        ob=bpy.data.objects.new(light.name,light);scene.collection.objects.link(ob)
        ob.location=(side*(B-.040),z,2.015);ob.rotation_euler= (Vector((-side*.51,0,-.86))).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.select_all(action='DESELECT');room.select_set(True);bpy.context.view_layer.objects.active=room
scene.render.bake.use_pass_color=False
scene.render.bake.use_pass_direct=True
scene.render.bake.use_pass_indirect=True
scene.render.bake.margin=4
scene.render.bake.margin_type='EXTEND'
bpy.ops.object.bake(type='DIFFUSE')
raw=array.array('f',[0])*(NX*NY*4);tex.pixels.foreach_get(raw)
# Bake diffuse pass is outgoing radiance for unit-reflectance diffuse
# (cycles includes Lambert factor). Convert to incident irradiance for Three.
def encode(x):return round(255*math.sqrt(max(0,min(1,x*math.pi/8))))
def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
pixels=b''.join(b'\0'+bytes(encode(raw[(y*NX+x)*4+k]) for x in range(NX) for k in range(3)) for y in range(NY-1,-1,-1))
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',NX,NY,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(pixels,9))+chunk(b'IEND',b'')
out=Path(__file__).resolve().parents[1]/'src'/'park-photon-bake.js'
out.write_text("// Original Cycles transport, generated by tools/bake-park-photon.py. No photo pixels.\nexport default '"+base64.b64encode(png).decode()+"';\n")
print('Baked',len(png),'bytes', 'peak',max(raw[0::4]))
