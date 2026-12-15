"""Build and export rigged, stylized GLB assets (assets/pj.glb and assets/hand.glb)
from the source Blender character rig and Female Hand FBX.
Run via:
  .work/b3/Scripts/python.exe scripts/build_models.py
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC_DIR = r'c:\Users\patri\Downloads\base-mesh-low-poly-character'
WORK_MODELS = os.path.join(ROOT, '.work', 'models')
ASSETS_DIR = os.path.join(ROOT, 'assets')
os.makedirs(ASSETS_DIR, exist_ok=True)


def pick_source(filename):
    p1 = os.path.join(SRC_DIR, filename)
    if os.path.exists(p1):
        return p1
    p2 = os.path.join(WORK_MODELS, filename)
    if os.path.exists(p2):
        return p2
    raise FileNotFoundError(f'Missing source asset: {filename}')


def make_pbr_material(name, hex_rgb, roughness=0.75, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    r = ((hex_rgb >> 16) & 255) / 255.0
    g = ((hex_rgb >> 8) & 255) / 255.0
    b = (hex_rgb & 255) / 255.0
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    bsdf.inputs['Base Color'].default_value = (s2l(r), s2l(g), s2l(b), 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
    return mat


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True
    for e in obj.data.edges:
        e.use_edge_sharp = False


def limit_and_normalize_weights(obj, limit=4):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='OBJECT')
    if obj.vertex_groups:
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=limit)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)


def build_hand():
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fbx_path = pick_source('Female Hand.fbx')
    bpy.ops.import_scene.fbx(filepath=fbx_path, use_image_search=False)

    for o in list(bpy.data.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)

    hand = bpy.data.objects['Hand']
    hand.name = 'HandMesh'
    bpy.ops.object.select_all(action='DESELECT')
    hand.select_set(True)
    bpy.context.view_layer.objects.active = hand

    # Apply FBX transforms cleanly
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # IMPORTANT: Clear Cinema 4D custom split normals & merge duplicate seam verts
    # so smooth skin shading has zero faceted/chrome creases!
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0015)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass

    # Recenter wrist base cleanly around X=0, Y=0, Z=0
    verts = [v.co for v in hand.data.vertices]
    zmin = min(v.z for v in verts)
    wrist_slice = [v for v in verts if v.z < zmin + 0.35]
    wx = sum(v.x for v in wrist_slice) / len(wrist_slice)
    wy = sum(v.y for v in wrist_slice) / len(wrist_slice)
    for v in hand.data.vertices:
        v.co.x -= wx
        v.co.y -= wy
        v.co.z -= zmin
    hand.data.update()

    # Cap open bottom wrist ring cleanly
    bm = bmesh.new()
    bm.from_mesh(hand.data)
    bm.verts.ensure_lookup_table()
    bottom_edges = [e for e in bm.edges if e.is_boundary and all(v.co.z < 0.25 for v in e.verts)]
    if bottom_edges:
        bmesh.ops.contextual_create(bm, geom=bottom_edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hand.data)
    bm.free()

    # Gentle collapse decimate + tiny Laplacian/corrective smooth to remove harsh micro-facets
    dec = hand.modifiers.new('Decimate', 'DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = 0.45
    bpy.ops.object.modifier_apply(modifier=dec.name)

    sm = hand.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.45
    sm.iterations = 3
    bpy.ops.object.modifier_apply(modifier=sm.name)

    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception:
        pass
    set_smooth(hand)

    # Matte warm peach skin + subtle warm nail + crisp linen sleeve
    skin_mat = make_pbr_material('HandSkin', 0xd69678, roughness=0.72, metallic=0.0, coat=0.0)
    nail_mat = make_pbr_material('HandNail', 0xe2af98, roughness=0.42, metallic=0.0, coat=0.15)
    sleeve_mat = make_pbr_material('SleeveLinen', 0xf3e4c7, roughness=0.88)
    cuff_trim_mat = make_pbr_material('SleeveTrim', 0xe8d6b4, roughness=0.84)

    hand.data.materials.clear()
    hand.data.materials.append(skin_mat)
    hand.data.materials.append(nail_mat)

    verts = [v.co for v in hand.data.vertices]
    zmax = max(v.z for v in verts)
    for poly in hand.data.polygons:
        c = poly.center
        is_finger_tip = (c.z > zmax * 0.84 and poly.normal.y > 0.65 and poly.normal.z > 0.12 and c.y > -0.15)
        poly.material_index = 1 if is_finger_tip else 0

    # Measure exact forearm center & radius around Z=0.85 so sleeve cuff fits snugly
    cuff_ring = [v for v in verts if 0.72 <= v.z <= 0.96]
    cx = sum(v.x for v in cuff_ring) / len(cuff_ring)
    cy = sum(v.y for v in cuff_ring) / len(cuff_ring)
    rx = max(abs(v.x - cx) for v in cuff_ring)
    ry = max(abs(v.y - cy) for v in cuff_ring)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.0, depth=1.18, location=(cx, cy, 0.34))
    sleeve = bpy.context.active_object
    sleeve.name = 'HandSleeve'
    bm = bmesh.new()
    bm.from_mesh(sleeve.data)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.2], cuts=6)
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        t = (v.co.z + 0.59) / 1.18
        ang = math.atan2(v.co.y, v.co.x)
        flare = 1.22 - 0.16 * t
        lip = 0.045 * math.sin(((t - 0.82) / 0.18) * math.pi) if t > 0.82 else 0.0
        # Slight tuck inside at top lip (t > 0.96) so there's zero dark shadow gap
        tuck = -0.08 * ((t - 0.94) / 0.06) if t > 0.94 else 0.0
        v.co.x = math.cos(ang) * ((rx + 0.05) * flare + lip + tuck)
        v.co.y = math.sin(ang) * ((ry + 0.05) * flare + lip + tuck)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(sleeve.data)
    bm.free()
    set_smooth(sleeve)
    sleeve.data.materials.append(sleeve_mat)
    sleeve.data.materials.append(cuff_trim_mat)
    for poly in sleeve.data.polygons:
        poly.material_index = 1 if poly.center.z > 0.38 else 0

    arm_data = bpy.data.armatures.new('HandRig')
    arm_obj = bpy.data.objects.new('HandRig', arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    def add_bone(name, head, tail, parent=None, connect=False):
        b = arm_data.edit_bones.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = True
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b

    b_forearm = add_bone('forearm', (0, 0, -0.25), (0, 0, 1.35))
    b_wrist = add_bone('wrist', (0, 0, 1.35), (0, 0, 2.05), b_forearm, True)

    finger_specs = [
        ('thumb',  [(0.34, -0.06, 1.68), (0.50, -0.14, 2.15), (0.56, -0.24, 2.55), (0.54, -0.34, 2.86)]),
        ('index',  [(0.12, -0.04, 2.38), (0.14, -0.02, 2.82), (0.11, -0.11, 3.24), (0.04, -0.22, 3.55)]),
        ('middle', [(-0.08, 0.02, 2.42), (-0.12, -0.04, 2.88), (-0.18, -0.18, 3.30), (-0.23, -0.34, 3.60)]),
        ('ring',   [(-0.29, 0.02, 2.36), (-0.34, -0.12, 2.78), (-0.36, -0.28, 3.10), (-0.35, -0.44, 3.28)]),
        ('pinky',  [(-0.47, -0.03, 2.25), (-0.54, -0.14, 2.58), (-0.54, -0.28, 2.84), (-0.52, -0.40, 3.00)]),
    ]
    finger_bones = []
    for fname, pts in finger_specs:
        parent = b_wrist
        for k in range(len(pts) - 1):
            b = add_bone(f'{fname}_{k+1}', pts[k], pts[k+1], parent, k > 0)
            finger_bones.append((fname, k + 1, Vector(pts[k]), Vector(pts[k+1]), b.name))
            parent = b

    bpy.ops.object.mode_set(mode='OBJECT')

    for b in arm_data.bones:
        hand.vertex_groups.new(name=b.name)
        sleeve.vertex_groups.new(name=b.name)

    sleeve.vertex_groups['forearm'].add([v.index for v in sleeve.data.vertices], 1.0, 'REPLACE')

    def seg_dist(p, a, b):
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    for v in hand.data.vertices:
        p = v.co
        if p.z < 1.25:
            hand.vertex_groups['forearm'].add([v.index], 1.0, 'REPLACE')
            continue
        if p.z < 1.55:
            w = (p.z - 1.25) / 0.30
            hand.vertex_groups['forearm'].add([v.index], 1.0 - w, 'REPLACE')
            hand.vertex_groups['wrist'].add([v.index], w, 'REPLACE')
            continue
        weights = {}
        if p.z < 2.38 and not (p.x > 0.30 and p.z > 1.72):
            weights['wrist'] = max(0.0, min(1.0, (2.42 - p.z) / 0.38)) * 1.4
        for fname, seg_idx, a, b, bname in finger_bones:
            if fname == 'thumb' and p.x < 0.22:
                continue
            if fname != 'thumb' and p.x > 0.34 and p.z < 2.60:
                continue
            d = seg_dist(p, a, b)
            w = math.exp(-(d * d) / (0.14 * 0.14))
            if w > 0.01:
                weights[bname] = max(weights.get(bname, 0.0), w)
        if not weights:
            weights['wrist'] = 1.0
        top4 = sorted(weights.items(), key=lambda kv: kv[1], reverse=True)[:4]
        tot = sum(w for _, w in top4) or 1.0
        for bname, w in top4:
            hand.vertex_groups[bname].add([v.index], w / tot, 'REPLACE')

    for obj in (hand, sleeve):
        obj.parent = arm_obj
        mod = obj.modifiers.new('Armature', 'ARMATURE')
        mod.object = arm_obj
        limit_and_normalize_weights(obj, 4)

    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    hand.select_set(True)
    sleeve.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    out_path = os.path.join(ASSETS_DIR, 'hand.glb')
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_def_bones=True,
        export_materials='EXPORT',
    )
    print(f'Exported {out_path} ({os.path.getsize(out_path)} bytes), hand verts={len(hand.data.vertices)}')


def bisect_shell(src_obj, name, cuts, offset=0.012, mat=None, trim_pred=None, trim_mat=None, flatten_z0=False, extra_filter=None):
    """Duplicate src_obj preserving vertex weights and slice cleanly with exact geometric bisect planes."""
    bpy.ops.object.select_all(action='DESELECT')
    src_obj.select_set(True)
    bpy.context.view_layer.objects.active = src_obj
    bpy.ops.object.duplicate(linked=False)
    obj = bpy.context.active_object
    obj.name = name

    mw = obj.matrix_world
    mwi = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    # Optional pre-filter (e.g. isolate torso vs arms before plane cuts)
    if extra_filter:
        del_faces = [f for f in bm.faces if not extra_filter(f, mw @ f.calc_center_median())]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context='FACES')

    # Run crisp geometric bisect cuts in world space -> transform into local space
    for plane_pt, plane_no, clear_inner, clear_outer in cuts:
        local_pt = mwi @ Vector(plane_pt)
        local_no = (mwi.to_3x3() @ Vector(plane_no)).normalized()
        geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
        if not geom:
            break
        bmesh.ops.bisect_plane(
            bm,
            geom=geom,
            plane_co=local_pt,
            plane_no=local_no,
            clear_inner=clear_inner,
            clear_outer=clear_outer,
            dist=1e-4,
        )

    orphans = [v for v in bm.verts if not v.link_faces]
    if orphans:
        bmesh.ops.delete(bm, geom=orphans, context='VERTS')

    bm.normal_update()
    scale_inv = 1.0 / max(0.01, obj.scale.x)
    for v in bm.verts:
        v.co += v.normal * (offset * scale_inv)
        if flatten_z0:
            wv = mw @ v.co
            if wv.z < 0.018:
                wv.z = 0.0
                v.co = mwi @ wv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()

    set_smooth(obj)
    obj.data.materials.clear()
    if mat:
        obj.data.materials.append(mat)
    if trim_mat:
        obj.data.materials.append(trim_mat)
    if trim_pred and trim_mat:
        for f in obj.data.polygons:
            wc = mw @ f.center
            f.material_index = 1 if trim_pred(f, wc) else 0
    return obj


def build_pj():
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    blend_path = pick_source('2 - Rigify rig v2.blend')
    bpy.ops.wm.open_mainfile(filepath=blend_path, use_scripts=False)

    cube = bpy.data.objects['Cube']
    rig = bpy.data.objects['RIG-Armature']

    # Reconnect Rigify DEF-* bones stripped of MCH/ORG intermediate helpers
    # so fingers follow hands, upper arms follow collars/spine, and legs follow pelvis/spine.
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    def reparent(cname, pname):
        if cname in eb and pname in eb:
            eb[cname].parent = eb[pname]
    reparent('DEF-collar.L', 'DEF-spine.003')
    reparent('DEF-upper_arm.L', 'DEF-collar.L')
    if 'DEF-collar.R' in eb:
        reparent('DEF-collar.R', 'DEF-spine.003')
        reparent('DEF-upper_arm.R', 'DEF-collar.R')
    else:
        reparent('DEF-upper_arm.R', 'DEF-spine.003')
    for side in ('L', 'R'):
        for suffix in ('', '.001', '.002'):
            reparent(f'DEF-f_pinky.01.{side}{suffix}', f'DEF-hand.{side}')
    reparent('DEF-pelvis.L', 'DEF-spine')
    reparent('DEF-thigh.L', 'DEF-pelvis.L')
    reparent('DEF-thigh.R', 'DEF-spine')
    bpy.ops.object.mode_set(mode='OBJECT')

    bpy.context.view_layer.objects.active = cube
    bpy.ops.object.select_all(action='DESELECT')
    cube.select_set(True)

    for m in list(cube.modifiers):
        if m.type == 'ARMATURE' and m.object is None:
            cube.modifiers.remove(m)
        elif m.type == 'MIRROR':
            bpy.ops.object.modifier_apply(modifier=m.name)

    # Subsurf level 1 keeps clean stylized smoothness + keeps file size compact (~220 KB total!)
    sub = cube.modifiers.new('Subsurf', 'SUBSURF')
    sub.levels = 1
    sub.render_levels = 1
    bpy.ops.object.modifier_move_up(modifier=sub.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)
    set_smooth(cube)

    skin_mat = make_pbr_material('PJ_Skin', 0xca8b6c, roughness=0.68)
    cheek_mat = make_pbr_material('PJ_Cheek', 0xc26e5a, roughness=0.75)
    tee_mat = make_pbr_material('PJ_Tee', 0x182f57, roughness=0.86)
    shirt_mat = make_pbr_material('PJ_Shirt', 0xf6ead0, roughness=0.82)
    trim_mat = make_pbr_material('PJ_ShirtTrim', 0xebdab9, roughness=0.80)
    pants_mat = make_pbr_material('PJ_Pants', 0x112140, roughness=0.84)
    shoe_mat = make_pbr_material('PJ_Shoe', 0xf6f2ea, roughness=0.58)
    shoe_trim = make_pbr_material('PJ_ShoeAccent', 0x1b345e, roughness=0.58)
    hair_mat = make_pbr_material('PJ_Hair', 0x181726, roughness=0.64, coat=0.0)
    hair_shine = make_pbr_material('PJ_HairShine', 0x222136, roughness=0.58, coat=0.0)
    eye_dark = make_pbr_material('PJ_EyeDark', 0x13121e, roughness=0.14, coat=0.65)
    eye_white = make_pbr_material('PJ_EyeWhite', 0xfffcf6, roughness=0.10, coat=0.4)
    lip_mat = make_pbr_material('PJ_Lip', 0x723331, roughness=0.52)

    cube.name = 'PJ_Body'
    cube.data.materials.clear()
    cube.data.materials.append(skin_mat)

    mw = cube.matrix_world
    min_z = min((mw @ v.co).z for v in cube.data.vertices)
    if abs(min_z) > 1e-4:
        for v in cube.data.vertices:
            wv = mw @ v.co
            wv.z -= min_z
            v.co = mw.inverted() @ wv
        cube.data.update()

    # Build BVH of smoothed head before deleting hidden torso/leg faces from PJ_Body
    bm_head = bmesh.new()
    bm_head.from_mesh(cube.data)
    bm_head.transform(mw)
    bmesh.ops.delete(bm_head, geom=[f for f in bm_head.faces if f.calc_center_median().z < 1.76], context='FACES')
    bvh_head = BVHTree.FromBMesh(bm_head)

    bm_body = bmesh.new()
    bm_body.from_mesh(cube.data)
    bm_body.transform(mw)
    bvh_body = BVHTree.FromBMesh(bm_body)

    # 1. Tailored Navy Trousers (crisp horizontal bisect at waist z=1.13 and ankles z=0.16)
    pants = bisect_shell(
        cube, 'PJ_Pants',
        cuts=[((0, 0, 1.13), (0, 0, 1), False, True),
              ((0, 0, 0.16), (0, 0, 1), True, False)],
        extra_filter=lambda f, c: abs(c.x) < 0.27 and c.z < 1.25,
        offset=0.011, mat=pants_mat,
        trim_pred=lambda f, c: c.z < 0.195, trim_mat=shoe_trim
    )

    # 2. Stylized Sneakers (crisp bisect at ankle z=0.165, flat sole at z=0)
    shoes = bisect_shell(
        cube, 'PJ_Shoes',
        cuts=[((0, 0, 0.165), (0, 0, 1), False, True)],
        extra_filter=lambda f, c: abs(c.x) < 0.28 and c.z < 0.25,
        offset=0.013, mat=shoe_mat,
        trim_pred=lambda f, c: c.z < 0.032 or c.z > 0.145, trim_mat=shoe_trim,
        flatten_z0=True
    )

    # 3. Navy Crew Tee (crisp torso bisect z=1.02..1.73, |x| < 0.22)
    tee = bisect_shell(
        cube, 'PJ_Tee',
        cuts=[((0, 0, 1.02), (0, 0, 1), True, False),
              ((0, 0, 1.735), (0, 0, 1), False, True),
              ((0.215, 0, 1.4), (1, 0, 0), False, True),
              ((-0.215, 0, 1.4), (-1, 0, 0), False, True)],
        offset=0.008, mat=tee_mat
    )

    # 4. Open Cream Overshirt = Left Panel + Right Panel + Left Sleeve + Right Sleeve (zero jagged cuts!)
    shirt_parts = []
    for sx, lbl in [(1, 'L'), (-1, 'R')]:
        # Side chest panel: cut cleanly at z=1.00 (hem), z=1.74 (shoulder), x=sx*0.068 (front placket edge)
        # Keep back joined behind Y > 0.02
        panel = bisect_shell(
            cube, f'PJ_ShirtSide_{lbl}',
            cuts=[
                ((0, 0, 1.00), (0, 0, 1), True, False),
                ((0, 0, 1.768), (0, 0, 1), False, True),
                ((sx * 0.24, 0, 1.4), (sx, 0, 0), False, True),
                ((sx * 0.065, 0, 1.4), (-sx, 0, 0), False, True),
            ],
            offset=0.016, mat=shirt_mat
        )
        shirt_parts.append(panel)

        # Back center strip bridging L and R panels behind the torso (Y > -0.01)
        if sx == 1:
            back = bisect_shell(
                cube, 'PJ_ShirtBack',
                cuts=[
                    ((0, 0, 1.00), (0, 0, 1), True, False),
                    ((0, 0, 1.768), (0, 0, 1), False, True),
                    ((0.072, 0, 1.4), (1, 0, 0), False, True),
                    ((-0.072, 0, 1.4), (-1, 0, 0), False, True),
                    ((0, 0.00, 1.4), (0, 1, 0), True, False),
                ],
                offset=0.016, mat=shirt_mat
            )
            shirt_parts.append(back)

        # Crisp 3/4 sleeve bisected perpendicular to arm vector from shoulder (0.20, 0.055, 1.66) -> wrist (0.59, -0.006, 1.18)
        arm_dir = Vector((sx * 0.39, -0.06, -0.48)).normalized()
        cuff_pt = Vector((sx * 0.20, 0.055, 1.66)) + arm_dir * 0.37
        sleeve = bisect_shell(
            cube, f'PJ_Sleeve_{lbl}',
            cuts=[
                ((sx * 0.16, 0, 1.55), (sx, 0, 0), True, False),
                (tuple(cuff_pt), tuple(arm_dir), False, True),
            ],
            extra_filter=lambda f, c, s=sx: (c.x * s) > 0.12 and c.z > 1.02,
            offset=0.022, mat=shirt_mat,
            trim_pred=lambda f, c, cp=cuff_pt, ad=arm_dir: (c - cp).dot(ad) > -0.055,
            trim_mat=trim_mat
        )
        shirt_parts.append(sleeve)

    # Join all shirt pieces cleanly into PJ_Shirt (all share Cube's vertex groups!)
    bpy.ops.object.select_all(action='DESELECT')
    for sp in shirt_parts:
        sp.select_set(True)
    bpy.context.view_layer.objects.active = shirt_parts[0]
    bpy.ops.object.join()
    shirt = bpy.context.active_object
    shirt.name = 'PJ_Shirt'
    set_smooth(shirt)

    # Tailored flat V-lapel shirt collar conformed cleanly onto neck & upper chest
    def project_chest(x, z, push=0.019):
        hit, norm, _, _ = bvh_body.ray_cast(Vector((x, -0.5, z)), Vector((0.0, 1.0, 0.0)))
        if hit is not None:
            return hit + norm * push
        return Vector((x, -0.10, z))

    lapel_objs = []
    for sx in (-1, 1):
        lp_pos = project_chest(sx * 0.070, 1.70, push=0.015)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=lp_pos)
        lp = bpy.context.active_object
        lp.scale = (0.044, 0.014, 0.082)
        lp.rotation_euler = (math.radians(-16), sx * math.radians(28), sx * math.radians(-14))
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        b = lp.modifiers.new('Sub', 'SUBSURF')
        b.levels = 1
        bpy.ops.object.modifier_apply(modifier=b.name)
        set_smooth(lp)
        lp.data.materials.append(shirt_mat)
        lapel_objs.append(lp)

    # Solid curved collar wrap hugging ONLY the back/sides of neck behind Y > -0.005
    bpy.ops.mesh.primitive_torus_add(major_radius=0.068, minor_radius=0.017, major_segments=20, minor_segments=8, location=(0.0, 0.020, 1.738))
    bcol = bpy.context.active_object
    bcol.scale = (1.06, 1.12, 1.30)
    bpy.ops.object.transform_apply(scale=True)
    bm_bc = bmesh.new()
    bm_bc.from_mesh(bcol.data)
    bmesh.ops.delete(bm_bc, geom=[f for f in bm_bc.faces if f.calc_center_median().y < -0.002], context='FACES')
    bmesh.ops.recalc_face_normals(bm_bc, faces=bm_bc.faces)
    bm_bc.to_mesh(bcol.data)
    bm_bc.free()
    bcol.data.materials.append(shirt_mat)
    set_smooth(bcol)
    lapel_objs.append(bcol)

    bpy.ops.object.select_all(action='DESELECT')
    for lo in lapel_objs:
        lo.select_set(True)
    bpy.context.view_layer.objects.active = lapel_objs[0]
    bpy.ops.object.join()
    collar = bpy.context.active_object
    collar.name = 'PJ_Collar'
    collar.vertex_groups.new(name='DEF-spine.003').add([v.index for v in collar.data.vertices], 1.0, 'REPLACE')
    c_mod = collar.modifiers.new('Armature', 'ARMATURE')
    c_mod.object = rig
    collar.parent = rig

    # Placket buttons along right side of open overshirt
    btn_objs = []
    for bz in [1.14, 1.28, 1.42, 1.56]:
        loc, norm, _, _ = bvh_body.ray_cast(Vector((-0.084, -0.5, bz)), Vector((0.0, 1.0, 0.0)))
        if loc is None:
            loc = Vector((-0.084, -0.11, bz))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.011, location=(loc.x, loc.y - 0.019, loc.z))
        bo = bpy.context.active_object
        bo.scale = (1.0, 0.52, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        btn_objs.append(bo)
    bpy.ops.object.select_all(action='DESELECT')
    for bo in btn_objs:
        bo.select_set(True)
    bpy.context.view_layer.objects.active = btn_objs[0]
    bpy.ops.object.join()
    buttons = bpy.context.active_object
    buttons.name = 'PJ_Buttons'
    set_smooth(buttons)
    buttons.data.materials.append(trim_mat)
    buttons.vertex_groups.new(name='DEF-spine.002').add([v.index for v in buttons.data.vertices], 1.0, 'REPLACE')
    bmod = buttons.modifiers.new('Armature', 'ARMATURE')
    bmod.object = rig
    buttons.parent = rig

    # Remove hidden inner torso/leg faces from PJ_Body so skin never pokes out & GLB stays compact!
    bm_skin = bmesh.new()
    bm_skin.from_mesh(cube.data)
    bm_skin.verts.ensure_lookup_table()
    bm_skin.faces.ensure_lookup_table()
    hidden_skin = []
    for f in bm_skin.faces:
        wc = mw @ f.calc_center_median()
        # Keep head/neck (z > 1.64) and exposed arms/hands (|x| > 0.28 and z < 1.50)
        is_head_neck = wc.z > 1.64
        is_forearm_hand = abs(wc.x) > 0.34 and wc.z < 1.44
        if not (is_head_neck or is_forearm_hand):
            hidden_skin.append(f)
    bmesh.ops.delete(bm_skin, geom=hidden_skin, context='FACES')
    orph = [v for v in bm_skin.verts if not v.link_faces]
    if orph:
        bmesh.ops.delete(bm_skin, geom=orph, context='VERTS')
    bm_skin.to_mesh(cube.data)
    bm_skin.free()

    # 5. Sculpted Hair Cap + Natural Swept Locks + Ears + Expressive Face
    hair_cap = bisect_shell(
        cube, 'PJ_HairCap',
        cuts=[((0, -0.02, 2.06), (0, 0.48, 0.87), True, False)],
        extra_filter=lambda f, c: c.z > 1.88,
        offset=0.015, mat=hair_mat
    )

    def project_front(x, z, push=0.004):
        hit, norm, _, _ = bvh_head.ray_cast(Vector((x, -0.55, z)), Vector((0.0, 1.0, 0.0)))
        if hit is not None:
            return hit + norm * push
        return Vector((x, -0.15, z))

    head_parts = []
    # Natural swept locks conforming seamlessly to hair cap with zero forehead gaps
    lock_specs = [
        ((-0.01, -0.01, 2.172), (0.145, 0.132, 0.044), (0.14, 0.0, -0.10), hair_shine),
        ((-0.038, -0.072, 2.132), (0.118, 0.072, 0.032), (0.38, -0.16, -0.28), hair_mat),
        ((0.060, -0.078, 2.138), (0.092, 0.062, 0.030), (0.34, 0.18, 0.34), hair_mat),
        ((0.0, 0.055, 2.155), (0.146, 0.134, 0.044), (-0.15, 0.0, 0.08), hair_mat),
    ]
    for loc, scl, rot, lmat in lock_specs:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1.0, location=loc)
        lo = bpy.context.active_object
        lo.scale = scl
        lo.rotation_euler = rot
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        lo.data.materials.append(lmat)
        set_smooth(lo)
        head_parts.append(lo)

    for sx in (-1, 1):
        # Soft rounded ear
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.028, location=(sx * 0.152, 0.005, 2.012))
        ear = bpy.context.active_object
        ear.scale = (0.48, 0.72, 1.18)
        bpy.ops.object.transform_apply(scale=True)
        ear.data.materials.append(skin_mat)
        set_smooth(ear)
        head_parts.append(ear)

        # Smooth curved eyebrow (7 sample points along forehead)
        pts_brow = [
            project_front(sx * (0.022 + 0.046 * t), 2.070 + 0.008 * math.sin(t * math.pi), push=0.007)
            for t in (0.0, 0.17, 0.34, 0.5, 0.67, 0.84, 1.0)
        ]
        cd = bpy.data.curves.new('Brow', 'CURVE')
        cd.dimensions = '3D'
        cd.bevel_depth = 0.0058
        cd.bevel_resolution = 2
        sp = cd.splines.new('POLY')
        sp.points.add(len(pts_brow) - 1)
        for i, pt in enumerate(pts_brow):
            sp.points[i].co = (pt.x, pt.y, pt.z, 1.0)
        bo = bpy.data.objects.new('BrowMesh', cd)
        bpy.context.collection.objects.link(bo)
        bpy.ops.object.select_all(action='DESELECT')
        bo.select_set(True)
        bpy.context.view_layer.objects.active = bo
        bpy.ops.object.convert(target='MESH')
        bm_o = bpy.context.active_object
        set_smooth(bm_o)
        bm_o.data.materials.append(hair_mat)
        head_parts.append(bm_o)

        # Soft subtle cheek warmth
        cpos = project_front(sx * 0.084, 1.976, push=0.003)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.022, location=cpos)
        ck = bpy.context.active_object
        ck.scale = (1.15, 0.30, 0.70)
        bpy.ops.object.transform_apply(scale=True)
        set_smooth(ck)
        ck.data.materials.append(cheek_mat)
        head_parts.append(ck)

    # Nose
    npos = project_front(0.0, 1.988, push=0.013)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.016, location=npos)
    nose = bpy.context.active_object
    nose.scale = (1.05, 0.85, 0.85)
    bpy.ops.object.transform_apply(scale=True)
    set_smooth(nose)
    nose.data.materials.append(skin_mat)
    head_parts.append(nose)

    # Smooth gentle smile (9 points)
    smile_pts = [
        project_front((t - 0.5) * 0.084, 1.936 + 0.013 * ((t - 0.5) * 2.0) ** 2, push=0.006)
        for t in [k / 8.0 for k in range(9)]
    ]
    scurve = bpy.data.curves.new('PJ_Smile', 'CURVE')
    scurve.dimensions = '3D'
    scurve.bevel_depth = 0.0050
    scurve.bevel_resolution = 2
    sspline = scurve.splines.new('POLY')
    sspline.points.add(len(smile_pts) - 1)
    for i, pt in enumerate(smile_pts):
        sspline.points[i].co = (pt.x, pt.y, pt.z, 1.0)
    sobj = bpy.data.objects.new('PJ_Smile', scurve)
    bpy.context.collection.objects.link(sobj)
    bpy.ops.object.select_all(action='DESELECT')
    sobj.select_set(True)
    bpy.context.view_layer.objects.active = sobj
    bpy.ops.object.convert(target='MESH')
    smile_mesh = bpy.context.active_object
    set_smooth(smile_mesh)
    smile_mesh.data.materials.append(lip_mat)
    head_parts.append(smile_mesh)

    bpy.ops.object.select_all(action='DESELECT')
    for hp in head_parts:
        hp.select_set(True)
    bpy.context.view_layer.objects.active = head_parts[0]
    bpy.ops.object.join()
    head_detail = bpy.context.active_object
    head_detail.name = 'PJ_HeadDetail'
    head_detail.vertex_groups.new(name='DEF-head').add([v.index for v in head_detail.data.vertices], 1.0, 'REPLACE')
    hd_mod = head_detail.modifiers.new('Armature', 'ARMATURE')
    hd_mod.object = rig
    head_detail.parent = rig

    # Expressive blinking eyes weighted via Armature (DEF-head) + 'blink' Shape Key!
    # Using Armature modifier guarantees exact alignment with head mesh; morphTarget animates blinking!
    eyes = []
    for side_lbl, sx in [('L', 1), ('R', -1)]:
        epos = project_front(sx * 0.052, 2.025, push=0.009)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.023, location=epos)
        eye = bpy.context.active_object
        eye.name = f'Eye_{side_lbl}'
        eye.scale = (0.86, 0.45, 1.15)
        eye.rotation_euler = (0.0, 0.0, sx * -0.08)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        set_smooth(eye)
        eye.data.materials.append(eye_dark)

        for cx, cz, cr in [(-0.006, 0.010, 0.0068), (0.007, -0.007, 0.0034)]:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=cr, location=(epos.x + cx, epos.y - 0.0095, epos.z + cz))
            sp = bpy.context.active_object
            sp.scale = (1.0, 0.45, 1.0)
            bpy.ops.object.transform_apply(scale=True)
            sp.data.materials.append(eye_white)
            bpy.ops.object.select_all(action='DESELECT')
            sp.select_set(True)
            eye.select_set(True)
            bpy.context.view_layer.objects.active = eye
            bpy.ops.object.join()

        # Add Basis + 'blink' Shape Key collapsing Z smoothly in local space (around 0)!
        eye.shape_key_add(name='Basis', from_mix=False)
        blink_key = eye.shape_key_add(name='blink', from_mix=False)
        for idx, v in enumerate(eye.data.vertices):
            blink_key.data[idx].co = Vector((v.co.x, v.co.y, v.co.z * 0.08))

        eye.vertex_groups.new(name='DEF-head').add([v.index for v in eye.data.vertices], 1.0, 'REPLACE')
        e_mod = eye.modifiers.new('Armature', 'ARMATURE')
        e_mod.object = rig
        eye.parent = rig
        eyes.append(eye)

    export_objs = [rig, cube, pants, shoes, tee, shirt, collar, buttons, hair_cap, head_detail] + eyes
    for obj in export_objs:
        if obj.type == 'MESH' and obj.vertex_groups:
            limit_and_normalize_weights(obj, 4)

    bpy.ops.object.select_all(action='DESELECT')
    for obj in export_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig

    out_path = os.path.join(ASSETS_DIR, 'pj.glb')
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_def_bones=True,
        export_materials='EXPORT',
    )
    print(f'Exported {out_path} ({os.path.getsize(out_path)} bytes)')


if __name__ == '__main__':
    build_hand()
    build_pj()
