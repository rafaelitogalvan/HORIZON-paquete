"""
Generador de activos CAD PBR profesionales para HORIZON RF Dynamics Studio en Blender 4.2+.
Ejecución:
  blender -b --factory-startup -P tools/blender/build_horizon_assets.py
Produce:
  - p3_dashboard/web/public/models/vhlp1_head.glb
  - p3_dashboard/web/public/models/mast_footing.glb
  - p3_dashboard/web/public/models/obstacle_carriage.glb
  - tools/blender/preview_vhlp1_station.png (render de verificación)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_MODELS = os.path.join(ROOT_DIR, "p3_dashboard", "web", "public", "models")
OUT_PREVIEW = os.path.join(ROOT_DIR, "tools", "blender", "preview_vhlp1_station.png")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def make_pbr_material(name, color_rgba, metallic=0.0, roughness=0.5, transmission=0.0, ior=1.45):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color_rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Transmission Weight" in bsdf.inputs:
            bsdf.inputs["Transmission Weight"].default_value = transmission
        if "IOR" in bsdf.inputs:
            bsdf.inputs["IOR"].default_value = ior
    return mat


def link_obj(obj, collection=None):
    col = collection or bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_cylinder(name, radius, depth, segments, location, rotation=(0.0, 0.0, 0.0), mat=None):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segments,
        radius=radius,
        depth=depth,
        location=location,
        rotation=rotation,
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def add_box(name, size, location, rotation=(0.0, 0.0, 0.0), bevel_width=0.0, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_width > 0.0:
        bev = obj.modifiers.new(name="Bevel", type="BEVEL")
        bev.width = bevel_width
        bev.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_parabolic_shroud_assembly(mats):
    """
    Construye el conjunto parabólico VHLP1-26-D (~0,36 m diámetro exterior,
    eje de radiación hacia +X en coordenadas Three.js -> en Blender Z-up exportado a glTF Y-up:
    Three +X = Blender +X, Three +Y = Blender +Z, Three +Z = Blender -Y).
    """
    objs = []

    # 1. Plato parabólico hueco trasero mediante bmesh de revolución en eje X
    mesh = bpy.data.meshes.new("ParabolicDishMesh")
    bm = bmesh.new()
    segs = 48
    # Perfil (r, x) desde el centro trasero hacia el borde
    profile_outer = [
        (0.012, -0.095),
        (0.055, -0.088),
        (0.110, -0.068),
        (0.155, -0.040),
        (0.180, -0.012),
        (0.182, 0.095),  # Cilindro shroud protector frontal
        (0.188, 0.104),  # Labio enrollado
        (0.172, 0.104),
        (0.170, 0.000),  # Cara interna del shroud
        (0.140, -0.036),
        (0.085, -0.066),
        (0.025, -0.080),
        (0.012, -0.080),
    ]
    rings = []
    for r, px in profile_outer:
        ring = []
        for s in range(segs):
            ang = 2.0 * math.pi * s / segs
            v = bm.verts.new((px, r * math.cos(ang), r * math.sin(ang)))
            ring.append(v)
        rings.append(ring)

    for i in range(len(rings) - 1):
        r1 = rings[i]
        r2 = rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    dish_obj = bpy.data.objects.new("VHLP1_Dish_Shroud", mesh)
    link_obj(dish_obj)
    dish_obj.data.materials.append(mats["shroud_white"])
    set_smooth(dish_obj)
    objs.append(dish_obj)

    # 2. Radomo dieléctrico frontal suavemente convexo
    rmesh = bpy.data.meshes.new("RadomeMesh")
    rbm = bmesh.new()
    rad_prof = [
        (0.001, 0.106),
        (0.055, 0.104),
        (0.115, 0.098),
        (0.168, 0.088),
        (0.173, 0.082),
    ]
    rrings = []
    for r, px in rad_prof:
        ring = []
        for s in range(segs):
            ang = 2.0 * math.pi * s / segs
            ring.append(rbm.verts.new((px, r * math.cos(ang), r * math.sin(ang))))
        rrings.append(ring)
    for i in range(len(rrings) - 1):
        r1, r2 = rrings[i], rrings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            rbm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))
    bmesh.ops.recalc_face_normals(rbm, faces=rbm.faces)
    rbm.to_mesh(rmesh)
    rbm.free()

    radome_obj = bpy.data.objects.new("VHLP1_Radome", rmesh)
    link_obj(radome_obj)
    radome_obj.data.materials.append(mats["radome"])
    set_smooth(radome_obj)
    objs.append(radome_obj)

    # 3. Collarín y alimentación coaxial central (Feed horn interno visible a través del borde)
    feed = add_cylinder(
        "VHLP1_FeedHorn",
        radius=0.024,
        depth=0.11,
        segments=24,
        location=(0.015, 0.0, 0.0),
        rotation=(0.0, math.pi / 2.0, 0.0),
        mat=mats["brass"],
    )
    objs.append(feed)

    # 4. Anillo trasero de montaje y placa adaptadora circular
    rear_hub = add_cylinder(
        "VHLP1_RearHub",
        radius=0.072,
        depth=0.055,
        segments=32,
        location=(-0.115, 0.0, 0.0),
        rotation=(0.0, math.pi / 2.0, 0.0),
        mat=mats["aluminum"],
    )
    objs.append(rear_hub)

    # 5. Unidad RF ODU posterior con aletas disipadoras CNC
    odu_body = add_box(
        "VHLP1_ODU_Chassis",
        size=(0.11, 0.135, 0.155),
        location=(-0.185, 0.0, -0.015),
        bevel_width=0.008,
        mat=mats["odu_slate"],
    )
    objs.append(odu_body)

    for idx in range(7):
        off_y = -0.054 + idx * 0.018
        fin = add_box(
            f"VHLP1_HeatFin_{idx}",
            size=(0.022, 0.0045, 0.135),
            location=(-0.246, off_y, -0.015),
            bevel_width=0.001,
            mat=mats["dark_metal"],
        )
        objs.append(fin)

    # Conector coaxial / puerto inferior en la ODU
    n_conn = add_cylinder(
        "VHLP1_RF_Port",
        radius=0.011,
        depth=0.032,
        segments=16,
        location=(-0.19, 0.032, -0.105),
        rotation=(0.0, 0.0, 0.0),
        mat=mats["brass"],
    )
    objs.append(n_conn)

    # 6. Guía de onda curva entre alimentador trasero y puerto superior de ODU
    curve_data = bpy.data.curves.new("WaveguideCurve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.010
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new("BEZIER")
    pts = [
        Vector((-0.095, 0.0, 0.0)),
        Vector((-0.145, 0.0, 0.075)),
        Vector((-0.185, 0.0, 0.068)),
    ]
    spline.bezier_points.add(len(pts) - 1)
    for i, pt in enumerate(pts):
        bp = spline.bezier_points[i]
        bp.co = pt
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    wg_obj = bpy.data.objects.new("VHLP1_Waveguide", curve_data)
    link_obj(wg_obj)
    wg_obj.data.materials.append(mats["brass"])
    bpy.context.view_layer.objects.active = wg_obj
    wg_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    objs.append(wg_obj)

    # 7. Soporte de elevación/azimut con doble abrazadera al mástil (mástil situado en x = -0.295)
    boom = add_box(
        "VHLP1_AzEl_Arm",
        size=(0.155, 0.044, 0.056),
        location=(-0.215, 0.0, 0.045),
        bevel_width=0.004,
        mat=mats["galv_steel"],
    )
    objs.append(boom)

    for idx, zc in enumerate((0.068, -0.068)):
        clamp = add_cylinder(
            f"VHLP1_MastClamp_{idx}",
            radius=0.056,
            depth=0.036,
            segments=28,
            location=(-0.295, 0.0, zc),
            rotation=(0.0, 0.0, 0.0),
            mat=mats["galv_steel"],
        )
        objs.append(clamp)
        # Tornillos laterales de fijación
        for sy in (-0.062, 0.062):
            bolt = add_cylinder(
                f"VHLP1_ClampBolt_{idx}_{sy}",
                radius=0.007,
                depth=0.038,
                segments=8,
                location=(-0.275, sy, zc),
                rotation=(0.0, math.pi / 2.0, 0.0),
                mat=mats["dark_metal"],
            )
            objs.append(bolt)

    # Varilla de ajuste fino de elevación
    turnbuckle = add_cylinder(
        "VHLP1_ElevRod",
        radius=0.009,
        depth=0.145,
        segments=12,
        location=(-0.245, 0.045, -0.01),
        rotation=(0.35, 0.25, 0.0),
        mat=mats["brass"],
    )
    objs.append(turnbuckle)
    return objs


def build_mast_footing(mats):
    """Placa de anclaje estructural con cartelas y 4 pernos en origen (0,0,0)."""
    objs = []
    base = add_box(
        "Mast_BasePlate",
        size=(0.56, 0.56, 0.045),
        location=(0.0, 0.0, 0.0225),
        bevel_width=0.006,
        mat=mats["dark_metal"],
    )
    objs.append(base)

    collar = add_cylinder(
        "Mast_BaseCollar",
        radius=0.088,
        depth=0.14,
        segments=32,
        location=(0.0, 0.0, 0.09),
        mat=mats["galv_steel"],
    )
    objs.append(collar)

    # 4 cartelas radiales
    for i in range(4):
        ang = i * (math.pi / 2.0) + math.pi / 4.0
        gusset = add_box(
            f"Mast_Gusset_{i}",
            size=(0.14, 0.018, 0.11),
            location=(0.115 * math.cos(ang), 0.115 * math.sin(ang), 0.085),
            rotation=(0.0, 0.0, ang),
            bevel_width=0.002,
            mat=mats["galv_steel"],
        )
        objs.append(gusset)

    # 4 pernos hexagonales con arandela
    for sx in (-0.20, 0.20):
        for sy in (-0.20, 0.20):
            bolt = add_cylinder(
                f"Mast_AnchorBolt_{sx}_{sy}",
                radius=0.022,
                depth=0.055,
                segments=6,
                location=(sx, sy, 0.052),
                mat=mats["aluminum"],
            )
            objs.append(bolt)
    return objs


def build_obstacle_carriage(mats):
    """
    Estructura de obstáculo parametrizable en cubo unitario [-0.5..0.5]^3
    para ser escalada dinámicamente a (obsWidth, topVis, obsDepth) en Three.js.
    """
    objs = []
    # Cuerpo estructural metálico central (z de -0.5 a +0.44 en coordenadas Blender Z-up)
    body = add_box(
        "Obstacle_CoreFrame",
        size=(0.94, 0.94, 0.92),
        location=(0.0, 0.0, -0.04),
        bevel_width=0.015,
        mat=mats["obs_slate"],
    )
    objs.append(body)

    # Nervaduras / columnas verticales laterales
    for sx in (-0.43, 0.43):
        col = add_box(
            f"Obstacle_Pillar_{sx}",
            size=(0.08, 0.98, 0.94),
            location=(sx, 0.0, -0.03),
            bevel_width=0.008,
            mat=mats["dark_metal"],
        )
        objs.append(col)

    # Tope superior biselado de referencia (hasta exactamente Z = +0.50)
    cap = add_box(
        "Obstacle_TopCrest",
        size=(1.0, 1.0, 0.08),
        location=(0.0, 0.0, 0.46),
        bevel_width=0.012,
        mat=mats["amber_crest"],
    )
    objs.append(cap)

    # Patín inferior de acoplamiento
    skid = add_box(
        "Obstacle_SkidBase",
        size=(1.0, 1.0, 0.06),
        location=(0.0, 0.0, -0.47),
        bevel_width=0.008,
        mat=mats["galv_steel"],
    )
    objs.append(skid)
    return objs


def export_selected_glb(objs, filepath):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )


def render_studio_preview(mats):
    scene = reset_scene()
    mats_local = create_materials()
    head = add_parabolic_shroud_assembly(mats_local)
    for o in head:
        o.location.x += 0.295
        o.location.z += 0.55
    foot = build_mast_footing(mats_local)
    mast = add_cylinder(
        "Preview_Mast",
        radius=0.046,
        depth=0.65,
        segments=28,
        location=(0.0, 0.0, 0.34),
        mat=mats_local["galv_steel"],
    )
    # Piso neutro técnico
    bpy.ops.mesh.primitive_plane_add(size=6.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.data.materials.append(make_pbr_material("StudioFloor", (0.86, 0.89, 0.93, 1.0), metallic=0.0, roughness=0.75))

    # Iluminación de estudio
    bpy.ops.object.light_add(type="AREA", location=(1.4, -1.6, 1.8), rotation=(0.9, 0.0, 0.7))
    key = bpy.context.active_object
    key.data.energy = 120.0
    key.data.size = 1.6

    bpy.ops.object.light_add(type="AREA", location=(-1.5, 1.2, 1.2), rotation=(1.0, 0.0, -2.3))
    fill = bpy.context.active_object
    fill.data.energy = 55.0
    fill.data.size = 2.0

    world = bpy.data.worlds.new("HorizonWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.94, 0.96, 0.98, 1.0)
        bg.inputs["Strength"].default_value = 1.2

    bpy.ops.object.camera_add(location=(0.92, -0.95, 0.72))
    cam = bpy.context.active_object
    direction = Vector((0.12, 0.0, 0.48)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "CYCLES"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 640
    scene.render.filepath = OUT_PREVIEW
    bpy.ops.render.render(write_still=True)


def create_materials():
    return {
        "shroud_white": make_pbr_material("ShroudComposite", (0.92, 0.94, 0.96, 1.0), metallic=0.08, roughness=0.40),
        "radome": make_pbr_material("RadomeDielectric", (0.83, 0.88, 0.93, 1.0), metallic=0.02, roughness=0.28),
        "aluminum": make_pbr_material("BrushedAluminum", (0.76, 0.80, 0.84, 1.0), metallic=0.88, roughness=0.26),
        "galv_steel": make_pbr_material("GalvanizedSteel", (0.48, 0.54, 0.60, 1.0), metallic=0.78, roughness=0.38),
        "dark_metal": make_pbr_material("AnodizedSteel", (0.14, 0.18, 0.24, 1.0), metallic=0.68, roughness=0.42),
        "odu_slate": make_pbr_material("OduChassis", (0.18, 0.24, 0.31, 1.0), metallic=0.42, roughness=0.36),
        "brass": make_pbr_material("WaveguideBrass", (0.78, 0.59, 0.18, 1.0), metallic=0.92, roughness=0.22),
        "obs_slate": make_pbr_material("ObstacleSlate", (0.21, 0.26, 0.34, 1.0), metallic=0.22, roughness=0.58),
        "amber_crest": make_pbr_material("ObstacleCrest", (0.85, 0.45, 0.08, 1.0), metallic=0.12, roughness=0.45),
    }


def main():
    os.makedirs(OUT_MODELS, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_PREVIEW), exist_ok=True)

    # 1. Exportar cabeza parabólica + ODU + guía de onda VHLP1-26-D
    reset_scene()
    mats = create_materials()
    head_objs = add_parabolic_shroud_assembly(mats)
    export_selected_glb(head_objs, os.path.join(OUT_MODELS, "vhlp1_head.glb"))

    # 2. Exportar base estructural del mástil
    reset_scene()
    mats = create_materials()
    foot_objs = build_mast_footing(mats)
    export_selected_glb(foot_objs, os.path.join(OUT_MODELS, "mast_footing.glb"))

    # 3. Exportar carro de obstáculo parametrizable
    reset_scene()
    mats = create_materials()
    obs_objs = build_obstacle_carriage(mats)
    export_selected_glb(obs_objs, os.path.join(OUT_MODELS, "obstacle_carriage.glb"))

    # 4. Render de verificación visual de estudio
    render_studio_preview(mats)
    print("HORIZON BLENDER ASSETS EXPORTED:", OUT_MODELS)


if __name__ == "__main__":
    main()
