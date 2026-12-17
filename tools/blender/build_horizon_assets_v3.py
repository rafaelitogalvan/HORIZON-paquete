"""
HORIZON v3.0 · Activos CAD RF de alta fidelidad en Blender 4.2.9 LTS.
Ejecución:
  blender -b --factory-startup -P tools/blender/build_horizon_assets_v3.py
Produce:
  - p3_dashboard/web/public/models/vhlp1_head.glb        (reflector parabólico con costillas traseras, shroud con reborde, radomo, feed, ODU con 9 aletas CNC, guía de onda con bridas y tornillos, soporte Az/El)
  - p3_dashboard/web/public/models/mast_footing.glb      (pedestal de hormigón biselado, placa base con 8 cartelas, 4 pernos de anclaje con tuerca, gabinete RF IP66 lateral con prensaestopas y puesta a tierra)
  - p3_dashboard/web/public/models/obstacle_carriage.glb (pórtico técnico de obstrucción con rieles laterales, arriostramiento en X, carro deslizante y cresta superior calibrada en z = +0.50)
  - tools/blender/preview_v3_cad_station.png             (render de estudio de verificación)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_MODELS = os.path.join(ROOT_DIR, "p3_dashboard", "web", "public", "models")
OUT_PREVIEW = os.path.join(ROOT_DIR, "tools", "blender", "preview_v3_cad_station.png")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def make_pbr_material(name, color_rgba, metallic=0.0, roughness=0.5, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color_rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def link_obj(obj):
    col = bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True


def add_cylinder(name, radius, depth, segments, location, rotation=(0.0, 0.0, 0.0), mat=None):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segments, radius=radius, depth=depth, location=location, rotation=rotation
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


def create_materials():
    return {
        "shroud_white": make_pbr_material("ShroudComposite", (0.94, 0.96, 0.98, 1.0), metallic=0.06, roughness=0.34, coat=0.25),
        "radome": make_pbr_material("RadomeDielectric", (0.86, 0.91, 0.96, 1.0), metallic=0.02, roughness=0.22, coat=0.35),
        "rim_accent": make_pbr_material("RimNavy", (0.05, 0.17, 0.28, 1.0), metallic=0.35, roughness=0.38),
        "aluminum": make_pbr_material("MachinedAluminum", (0.78, 0.82, 0.87, 1.0), metallic=0.92, roughness=0.22),
        "galv_steel": make_pbr_material("GalvanizedSteel", (0.56, 0.62, 0.69, 1.0), metallic=0.84, roughness=0.32),
        "dark_metal": make_pbr_material("AnodizedGraphite", (0.16, 0.21, 0.28, 1.0), metallic=0.76, roughness=0.36),
        "odu_body": make_pbr_material("OduDieCast", (0.22, 0.29, 0.38, 1.0), metallic=0.55, roughness=0.34),
        "brass": make_pbr_material("WaveguideBrass", (0.85, 0.64, 0.20, 1.0), metallic=0.95, roughness=0.18),
        "concrete": make_pbr_material("ConcretePedestal", (0.64, 0.67, 0.70, 1.0), metallic=0.02, roughness=0.86),
        "cabinet_light": make_pbr_material("CabinetIP66", (0.80, 0.84, 0.88, 1.0), metallic=0.25, roughness=0.42),
        "obs_steel": make_pbr_material("ObstacleSteel", (0.24, 0.30, 0.39, 1.0), metallic=0.65, roughness=0.38),
        "obs_crest": make_pbr_material("CalibratedCrest", (0.92, 0.52, 0.08, 1.0), metallic=0.18, roughness=0.32, coat=0.3),
        "cyan_led": make_pbr_material("StatusCyan", (0.05, 0.75, 0.92, 1.0), metallic=0.1, roughness=0.2),
    }


def build_vhlp1_head(mats):
    """Cabezal parabólico de microondas 26 GHz con costillas, ODU CNC, guía de onda y soporte Az/El."""
    objs = []

    # 1. Reflector parabólico + shroud cilíndrico con reborde mecánico
    mesh = bpy.data.meshes.new("ParabolicShroudV3")
    bm = bmesh.new()
    segs = 64
    profile = [
        (0.015, -0.105),
        (0.062, -0.098),
        (0.125, -0.074),
        (0.172, -0.042),
        (0.194, -0.010),
        (0.196, 0.102),
        (0.205, 0.112),
        (0.188, 0.114),
        (0.184, 0.004),
        (0.152, -0.036),
        (0.092, -0.068),
        (0.028, -0.086),
        (0.015, -0.086),
    ]
    rings = []
    for r, px in profile:
        ring = [bm.verts.new((px, r * math.cos(2.0 * math.pi * s / segs), r * math.sin(2.0 * math.pi * s / segs))) for s in range(segs)]
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((rings[i][s], rings[i][ns], rings[i + 1][ns], rings[i + 1][s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    dish = bpy.data.objects.new("VHLP1_Shroud", mesh)
    link_obj(dish)
    dish.data.materials.append(mats["shroud_white"])
    set_smooth(dish)
    objs.append(dish)

    # Aro perimetral azul marino de identificación HORIZON
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.198, minor_radius=0.0085, major_segments=56, minor_segments=14,
        location=(0.104, 0.0, 0.0), rotation=(0.0, math.pi / 2.0, 0.0)
    )
    rim = bpy.context.active_object
    rim.name = "VHLP1_RimRing"
    rim.data.materials.append(mats["rim_accent"])
    set_smooth(rim)
    objs.append(rim)

    # 2. Radomo dieléctrico convexo
    rmesh = bpy.data.meshes.new("RadomeV3")
    rbm = bmesh.new()
    rprof = [(0.001, 0.116), (0.060, 0.114), (0.125, 0.107), (0.180, 0.095), (0.186, 0.088)]
    rrings = [
        [rbm.verts.new((px, r * math.cos(2.0 * math.pi * s / segs), r * math.sin(2.0 * math.pi * s / segs))) for s in range(segs)]
        for r, px in rprof
    ]
    for i in range(len(rrings) - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            rbm.faces.new((rrings[i][s], rrings[i][ns], rrings[i + 1][ns], rrings[i + 1][s]))
    bmesh.ops.recalc_face_normals(rbm, faces=rbm.faces)
    rbm.to_mesh(rmesh)
    rbm.free()
    radome = bpy.data.objects.new("VHLP1_Radome", rmesh)
    link_obj(radome)
    radome.data.materials.append(mats["radome"])
    set_smooth(radome)
    objs.append(radome)

    # 3. 6 costillas radiales traseras de rigidez en el reflector
    for i in range(6):
        ang = i * (math.pi / 3.0)
        rib = add_box(
            f"VHLP1_RearRib_{i}",
            size=(0.055, 0.012, 0.12),
            location=(-0.092, 0.095 * math.cos(ang), 0.095 * math.sin(ang)),
            rotation=(ang, 0.25, 0.0),
            bevel_width=0.002,
            mat=mats["aluminum"],
        )
        objs.append(rib)

    # 4. Brida trasera mecanizada + 6 pernos radiales
    objs.append(add_cylinder("VHLP1_RearFlange", 0.078, 0.055, 36, (-0.122, 0.0, 0.0), (0.0, math.pi / 2.0, 0.0), mats["aluminum"]))
    for i in range(6):
        ang = i * (math.pi / 3.0) + math.pi / 6.0
        objs.append(add_cylinder(
            f"VHLP1_FlangeBolt_{i}", 0.006, 0.018, 6,
            (-0.152, 0.058 * math.cos(ang), 0.058 * math.sin(ang)),
            (0.0, math.pi / 2.0, 0.0), mats["dark_metal"]
        ))

    # 5. Unidad ODU posterior con 9 aletas disipadoras CNC y puertos RF/fibra
    objs.append(add_box("VHLP1_ODU_Housing", (0.12, 0.155, 0.175), (-0.195, 0.0, -0.012), bevel_width=0.009, mat=mats["odu_body"]))
    for i in range(9):
        oy = -0.064 + i * 0.016
        objs.append(add_box(f"VHLP1_Fin_{i}", (0.028, 0.0045, 0.155), (-0.262, oy, -0.012), bevel_width=0.001, mat=mats["dark_metal"]))
    objs.append(add_cylinder("VHLP1_Port_IF", 0.012, 0.036, 16, (-0.195, 0.038, -0.114), mat=mats["brass"]))
    objs.append(add_cylinder("VHLP1_Port_Power", 0.010, 0.032, 16, (-0.195, -0.038, -0.112), mat=mats["aluminum"]))
    objs.append(add_box("VHLP1_StatusLED", (0.012, 0.022, 0.008), (-0.195, 0.079, 0.045), mat=mats["cyan_led"]))

    # 6. Guía de onda rectangular/curva en latón con bridas
    curve_data = bpy.data.curves.new("WG_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.011
    curve_data.bevel_resolution = 5
    sp = curve_data.splines.new("BEZIER")
    pts = [Vector((-0.102, 0.0, 0.0)), Vector((-0.152, 0.0, 0.090)), Vector((-0.195, 0.0, 0.078))]
    sp.bezier_points.add(len(pts) - 1)
    for i, pt in enumerate(pts):
        bp = sp.bezier_points[i]
        bp.co = pt
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    wg = bpy.data.objects.new("VHLP1_Waveguide", curve_data)
    link_obj(wg)
    wg.data.materials.append(mats["brass"])
    bpy.context.view_layer.objects.active = wg
    wg.select_set(True)
    bpy.ops.object.convert(target="MESH")
    objs.append(wg)

    # 7. Soporte Azimut/Elevación con doble abrazadera al mástil (x = -0.315) y varilla micrométrica
    objs.append(add_box("VHLP1_AzEl_Boom", (0.165, 0.048, 0.062), (-0.232, 0.0, 0.048), bevel_width=0.004, mat=mats["galv_steel"]))
    for idx, zc in enumerate((0.078, -0.078)):
        objs.append(add_cylinder(f"VHLP1_Clamp_{idx}", 0.062, 0.040, 32, (-0.315, 0.0, zc), mat=mats["galv_steel"]))
        for sy in (-0.068, 0.068):
            objs.append(add_cylinder(f"VHLP1_ClampBolt_{idx}_{sy}", 0.008, 0.046, 6, (-0.290, sy, zc), (0.0, math.pi / 2.0, 0.0), mats["dark_metal"]))
    objs.append(add_cylinder("VHLP1_MicrometerRod", 0.010, 0.165, 14, (-0.258, 0.052, -0.012), (0.32, 0.24, 0.0), mats["brass"]))
    return objs


def build_mast_footing(mats):
    """Pedestal estructural de hormigón + brida galvanizada + 8 cartelas + gabinete RF IP66 lateral."""
    objs = []
    # Pedestal de hormigón biselado
    objs.append(add_box("Footing_Concrete", (0.84, 0.84, 0.14), (0.0, 0.0, 0.07), bevel_width=0.014, mat=mats["concrete"]))
    # Placa base de acero
    objs.append(add_box("Footing_BasePlate", (0.62, 0.62, 0.045), (0.0, 0.0, 0.162), bevel_width=0.006, mat=mats["dark_metal"]))
    # Collarín tubular
    objs.append(add_cylinder("Footing_Collar", 0.095, 0.18, 36, (0.0, 0.0, 0.25), mat=mats["galv_steel"]))
    # 8 cartelas radiales
    for i in range(8):
        ang = i * (math.pi / 4.0)
        objs.append(add_box(
            f"Footing_Gusset_{i}", (0.145, 0.016, 0.135),
            (0.125 * math.cos(ang), 0.125 * math.sin(ang), 0.24),
            rotation=(0.0, 0.0, ang), bevel_width=0.002, mat=mats["galv_steel"]
        ))
    # 4 pernos de anclaje con tuerca hexagonal
    for sx in (-0.23, 0.23):
        for sy in (-0.23, 0.23):
            objs.append(add_cylinder(f"Footing_Bolt_{sx}_{sy}", 0.024, 0.075, 6, (sx, sy, 0.195), mat=mats["aluminum"]))
    # Gabinete IP66 de telemetría/alimentación adosado al pedestal
    objs.append(add_box("Footing_Cabinet", (0.24, 0.30, 0.42), (-0.26, 0.24, 0.35), bevel_width=0.008, mat=mats["cabinet_light"]))
    objs.append(add_box("Footing_CabinetDoor", (0.012, 0.25, 0.36), (-0.382, 0.24, 0.35), bevel_width=0.003, mat=mats["galv_steel"]))
    objs.append(add_box("Footing_CabinetLED", (0.015, 0.03, 0.012), (-0.388, 0.31, 0.48), mat=mats["cyan_led"]))
    return objs


def build_obstacle_carriage(mats):
    """Pórtico estructural de obstáculo calibrado en [-0.5..0.5]^3 con arriostramiento en X y cresta biselada."""
    objs = []
    # Base patín de acero
    objs.append(add_box("Obs_BaseSkid", (1.0, 1.0, 0.065), (0.0, 0.0, -0.4675), bevel_width=0.008, mat=mats["galv_steel"]))
    # Panel central absorbente metálico
    objs.append(add_box("Obs_CoreBody", (0.86, 0.86, 0.86), (0.0, 0.0, -0.02), bevel_width=0.012, mat=mats["obs_steel"]))
    # 4 columnas estructurales en esquinas
    for sx in (-0.45, 0.45):
        for sy in (-0.45, 0.45):
            objs.append(add_box(f"Obs_CornerCol_{sx}_{sy}", (0.085, 0.085, 0.90), (sx, sy, -0.02), bevel_width=0.008, mat=mats["dark_metal"]))
    # Barras de arriostramiento diagonal en las caras laterales
    for sy in (-0.46, 0.46):
        objs.append(add_box(f"Obs_BraceA_{sy}", (0.98, 0.03, 0.045), (0.0, sy, -0.02), rotation=(0.0, 0.72, 0.0), mat=mats["aluminum"]))
        objs.append(add_box(f"Obs_BraceB_{sy}", (0.98, 0.03, 0.045), (0.0, sy, -0.02), rotation=(0.0, -0.72, 0.0), mat=mats["aluminum"]))
    # Cresta superior calibrada (plano exacto de referencia h(t) en z = +0.50)
    objs.append(add_box("Obs_CrestCap", (1.0, 1.0, 0.075), (0.0, 0.0, 0.4625), bevel_width=0.010, mat=mats["obs_crest"]))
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


def render_studio_preview():
    scene = reset_scene()
    mats = create_materials()
    head = build_vhlp1_head(mats)
    for o in head:
        o.location.x += 0.315
        o.location.z += 0.88
    build_mast_footing(mats)
    add_cylinder("Preview_Mast", 0.052, 0.82, 32, (0.0, 0.0, 0.56), mat=mats["galv_steel"])

    bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.data.materials.append(make_pbr_material("DarkCADFloor", (0.14, 0.19, 0.26, 1.0), metallic=0.1, roughness=0.72))

    bpy.ops.object.light_add(type="AREA", location=(1.5, -1.7, 2.0), rotation=(0.85, 0.0, 0.7))
    key = bpy.context.active_object
    key.data.energy = 160.0
    key.data.size = 1.6

    bpy.ops.object.light_add(type="AREA", location=(-1.6, 1.3, 1.4), rotation=(1.0, 0.0, -2.3))
    fill = bpy.context.active_object
    fill.data.energy = 70.0
    fill.data.size = 2.0

    world = bpy.data.worlds.new("CarbonCADWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.12, 0.17, 0.24, 1.0)
        bg.inputs["Strength"].default_value = 1.1

    bpy.ops.object.camera_add(location=(1.25, -1.30, 0.92))
    cam = bpy.context.active_object
    direction = Vector((0.08, 0.04, 0.58)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "CYCLES"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 640
    scene.render.filepath = OUT_PREVIEW
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT_MODELS, exist_ok=True)
    os.makedirs(os.path.dirname(OUT_PREVIEW), exist_ok=True)

    reset_scene()
    mats = create_materials()
    export_selected_glb(build_vhlp1_head(mats), os.path.join(OUT_MODELS, "vhlp1_head.glb"))

    reset_scene()
    mats = create_materials()
    export_selected_glb(build_mast_footing(mats), os.path.join(OUT_MODELS, "mast_footing.glb"))

    reset_scene()
    mats = create_materials()
    export_selected_glb(build_obstacle_carriage(mats), os.path.join(OUT_MODELS, "obstacle_carriage.glb"))

    render_studio_preview()
    print("HORIZON V3 BLENDER CAD ASSETS READY:", OUT_MODELS)


if __name__ == "__main__":
    main()
