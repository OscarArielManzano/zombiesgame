"""Construye los modelos de las cuatro armas (tarea 4.2) y los exporta a glTF.

Uso (Blender 4.x, sin interfaz):
    blender -b -P tools/blender/build_weapons.py

Salida: assets/models/weapon-<nombre>.glb, uno por arma. Después, `npm run assets` los comprime.

Convención de ejes (Blender, Z arriba):
    +Y es hacia donde sale el disparo. Al exportar a glTF, +Y de Blender pasa a -Z, que es hacia
    delante en el juego.
    -Y es hacia la culata. -Z es hacia abajo (empuñadura).
    Medidas en metros. Origen en la empuñadura, a la altura de la mano.
"""

import math
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(ROOT, "assets", "models")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, roughness=0.5, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def box(name, loc, dims, mat):
    """Caja con medidas (ancho en X, largo en Y, alto en Z)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = dims
    obj.data.materials.append(mat)
    return obj


def barrel(name, loc, radius, length, mat):
    """Cilindro horizontal a lo largo de Y, con el centro en `loc`."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=12,
        radius=radius,
        depth=length,
        location=loc,
        rotation=(math.radians(90), 0, 0),
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def build_pistol(m):
    """Glock 18: corredera, marco con empuñadura, cañón y guardamonte."""
    box("slide", (0, 0.07, 0.03), (0.03, 0.18, 0.035), m["metal"])
    box("frame", (0, 0.0, -0.005), (0.03, 0.12, 0.03), m["polymer"])
    box("grip", (0, -0.02, -0.06), (0.03, 0.05, 0.1), m["polymer"])
    barrel("barrel", (0, 0.17, 0.02), 0.0065, 0.04, m["metal"])
    box("trigger_guard", (0, 0.0, -0.025), (0.012, 0.05, 0.012), m["metal"])
    box("sight", (0, 0.15, 0.055), (0.006, 0.01, 0.01), m["metal"])


def build_shotgun(m):
    """Escopeta de corredera: receptor, cañón con tubo de cargador, corredera y culata."""
    box("receiver", (0, 0.05, 0.0), (0.05, 0.16, 0.07), m["metal"])
    barrel("barrel", (0, 0.38, 0.03), 0.014, 0.5, m["metal"])
    barrel("magazine_tube", (0, 0.3, -0.005), 0.009, 0.42, m["metal"])
    box("pump", (0, 0.27, -0.03), (0.055, 0.1, 0.035), m["wood"])
    box("stock", (0, -0.2, 0.0), (0.05, 0.22, 0.09), m["wood"])
    box("grip", (0, -0.06, -0.08), (0.04, 0.05, 0.1), m["wood"])


def build_smg(m):
    """Subfusil: cuerpo compacto, cargador recto, culata plegada y empuñadura."""
    box("body", (0, 0.03, 0.0), (0.05, 0.2, 0.08), m["polymer"])
    box("magazine", (0, -0.01, -0.11), (0.03, 0.04, 0.16), m["metal"])
    barrel("barrel", (0, 0.2, 0.0), 0.01, 0.16, m["metal"])
    box("stock", (0, -0.13, 0.02), (0.03, 0.1, 0.05), m["polymer"])
    box("grip", (0, -0.02, -0.08), (0.035, 0.04, 0.08), m["polymer"])
    box("top_rail", (0, 0.05, 0.05), (0.02, 0.14, 0.012), m["metal"])


def build_assault_rifle(m):
    """Fusil de asalto: receptor, guardamanos, cañón, culata y cargador curvo simplificado."""
    box("receiver", (0, 0.02, 0.0), (0.055, 0.28, 0.08), m["polymer"])
    box("handguard", (0, 0.28, -0.005), (0.06, 0.2, 0.07), m["polymer"])
    barrel("barrel", (0, 0.44, 0.0), 0.009, 0.3, m["metal"])
    box("stock", (0, -0.22, 0.02), (0.05, 0.22, 0.1), m["polymer"])
    box("magazine", (0, -0.02, -0.12), (0.04, 0.06, 0.2), m["metal"])
    box("grip", (0, -0.1, -0.08), (0.04, 0.05, 0.1), m["polymer"])
    box("top_rail", (0, 0.02, 0.06), (0.02, 0.2, 0.012), m["metal"])


WEAPONS = {
    "glock18": build_pistol,
    "shotgun": build_shotgun,
    "smg": build_smg,
    "assault_rifle": build_assault_rifle,
}


def export_weapon(name, build):
    reset_scene()
    materials = {
        "metal": make_material("metal", (0.18, 0.18, 0.19), roughness=0.35, metallic=0.9),
        "polymer": make_material("polymer", (0.08, 0.08, 0.09), roughness=0.6),
        "wood": make_material("wood", (0.35, 0.2, 0.1), roughness=0.7),
    }
    build(materials)
    bpy.ops.object.select_all(action="SELECT")
    path = os.path.join(OUT_DIR, f"weapon-{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )
    print(f"Exportado: {path}")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, build in WEAPONS.items():
        export_weapon(name, build)


main()
