"""Option 3 : rendu vidéo réaliste (Blender / Cycles) du même mannequin et des mêmes mouvements.
usage : python rendu.py <corps.npz> <exercice> <dossier> [taille] [échantillons] [« s=12,40 » : seulement ces instants, en % du cycle]
"""
import sys, os, math, warnings; warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from mathutils import Vector
import corps as C, mouvements as M, materiel as K

IPS = 24
ACCENT = (1.0, .16, .035)                                           # rouge-orangé des planches d'anatomie
def scene(npz, ex, taille, ech):
    d = np.load(npz); v, f, n, z, z2, marge, hab, W = (d[k] for k in ("v", "f", "n", "z", "z2", "marge", "hab", "W"))
    E = M.EXERCICES[ex]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    def mat(nom, coul, rough, metal=0., **kw):
        m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*coul, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
        for k, x in kw.items(): b.inputs[k].default_value = x
        return m
    def objet(nom, V, N, F, m):
        me = bpy.data.meshes.new(nom); me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist()); me.polygons.foreach_set("use_smooth", [True] * len(F))
        if N is not None: me.normals_split_custom_set_from_vertices(np.asarray(N).tolist())
        me.materials.append(m); o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); return o
    # corps : peau mate, muscles visés en couleur, short, chaussures
    # corps gris clair neutre : le rouge ressort par la luminosité autant que par la teinte (mêmes règles que la vue 3D)
    vis = np.zeros(len(C.ZONES))
    for k, p in E["muscles"].items(): vis[C.Z[k]] = p
    f1, f2 = vis[z], vis[z2]; bord = np.where(f1 > 0, np.where(f2 > 0, 1, marge / .025), np.where(f2 > 0, -marge / .025, -1)).clip(-1, 1)
    act = np.clip(bord / .04 + .5, 0, 1) * (.72 + .28 * np.clip((np.maximum(f1, f2) - .4) / .6, 0, 1))
    trait = 1 - .55 * np.clip(1 - np.abs(bord) / .12, 0, 1)             # fin contour sombre autour du muscle
    col = np.tile([.40, .40, .397], (len(v), 1)); rg = np.full(len(v), .60)
    for k, c, r in (("short", (.018, .020, .026), .72), ("chaussure", (.030, .032, .038), .55), ("semelle", (.75, .75, .74), .6)):
        col[hab == C.Z[k]] = c; rg[hab == C.Z[k]] = r
    col *= np.where((hab == C.Z["chaussure"]) | (hab == C.Z["semelle"]), 1, trait)[:, None]
    act = np.where((hab == C.Z["chaussure"]) | (hab == C.Z["semelle"]), 0, act)
    corps = objet("corps", v, None, f, mat("peau", (1, 1, 1), .5)); me = corps.data; corps.cycles.shadow_terminator_geometry_offset = .15
    a = me.color_attributes.new("Coul", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[col, rg].ravel())
    a = me.attributes.new("Act", "FLOAT", "POINT"); a.data.foreach_set("value", act)
    nt = me.materials[0].node_tree; b = nt.nodes["Principled BSDF"]
    vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Coul"; at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "Act"
    force = nt.nodes.new("ShaderNodeValue"); mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(at.outputs["Fac"], mul.inputs[0]); nt.links.new(force.outputs[0], mul.inputs[1])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs["B"].default_value = (.80, .045, .012, 1)
    ent = [i for i in mix.inputs if i.type == "RGBA"]; ent[1].default_value = (.80, .045, .012, 1)
    nt.links.new(mul.outputs[0], mix.inputs[0]); nt.links.new(vc.outputs["Color"], ent[0])
    nt.links.new([o for o in mix.outputs if o.type == "RGBA"][0], b.inputs["Base Color"]); nt.links.new(vc.outputs["Alpha"], b.inputs["Roughness"])
    b.inputs["Emission Color"].default_value = (*ACCENT, 1); em = nt.nodes.new("ShaderNodeMath"); em.operation = "MULTIPLY"; em.inputs[1].default_value = .0
    nt.links.new(mul.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], b.inputs["Emission Strength"])
    b.inputs["Subsurface Weight"].default_value = .06; b.inputs["Subsurface Radius"].default_value = (.02, .008, .005); b.inputs["Coat Weight"].default_value = .05; b.inputs["Coat Roughness"].default_value = .35
    mats = dict(acier=mat("acier", (.62, .63, .66), .24, 1.), caoutchouc=mat("caoutchouc", (.016, .016, .018), .50), accent=mat("accent", (.42, .07, .035), .45),
                sellerie=mat("sellerie", (.022, .022, .026), .42), chassis=mat("chassis", (.10, .10, .11), .35, .8))
    mob = []
    for nom in E["decor"]:
        for i, (V, N, F, m) in enumerate(K.DECORS[nom]):
            o = objet(f"{nom}{i}", V, N, F, mats[m])
            if nom.startswith("barre"): mob.append(o)
    # studio : sol qui remonte en fond, trois lumières
    sol = mat("sol", (.045, .047, .054), .55)
    cam = E["camera"]; az = math.radians(cam["azimut"]); cd = np.array([math.sin(az), -math.cos(az), 0.])
    yy = [(-5, 0)] + [(1.6, 0)] + [(1.6 + 1.4 * math.sin(t), 1.4 - 1.4 * math.cos(t)) for t in np.linspace(.05, math.pi / 2, 16)] + [(3.0, 6)]
    lat = np.array([-cd[1], cd[0], 0]); V = [(-cd * y + lat * s + np.array([0, 0, h])) for y, h in yy for s in (-7, 7)]
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(yy) - 1)]
    me2 = bpy.data.meshes.new("sol"); me2.from_pydata([tuple(p) for p in V], [], F); me2.polygons.foreach_set("use_smooth", [True] * len(F)); me2.materials.append(sol)
    bpy.context.collection.objects.link(bpy.data.objects.new("sol", me2))
    cen = Vector(cam["centre"])
    def lum(d, h, dist, e, s, c):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new("l", l)
        r = np.array([math.sin(az + d), -math.cos(az + d), 0]) * dist; o.location = (cen.x + r[0], cen.y + r[1], h); o.rotation_euler = (cen - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
    lum(-.85, 2.9, 2.3, 125, 1.1, (1, .96, .90)); lum(1.0, 1.5, 2.6, 26, 1.8, (.80, .88, 1)); lum(2.55, 2.3, 1.9, 120, .8, (.85, .92, 1)); lum(-2.4, 2.0, 2.0, 70, .8, (1, .9, .82))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.05, .055, .065, 1)
    ca = bpy.data.cameras.new("c"); ca.lens = 70; ca.sensor_width = 36; co = bpy.data.objects.new("c", ca); bpy.context.collection.objects.link(co); sc.camera = co
    D = cam["dist"] * 2.0; co.location = cen + Vector(cd) * D * math.cos(cam["haut"]) + Vector((0, 0, D * math.sin(cam["haut"]))); co.rotation_euler = (cen - co.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.engine = "CYCLES"; cy = sc.cycles; cy.samples = ech; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04
    sc.render.use_persistent_data = True; sc.render.resolution_x = sc.render.resolution_y = taille; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.compression = 20
    def image(pct, chemin):
        s = M.avancement(ex, pct); P, dec = E["f"](s); vo, _ = M.deforme(P, v, n, W)
        me.vertices.foreach_set("co", vo.astype(np.float32).ravel()); me.update(); e = M.intensite(ex, pct); force.outputs[0].default_value = 1.
        ent[1].default_value = (.20 + .15 * e, .036 + .022 * e, .022 + .012 * e, 1)      # rouge brique plein, un peu plus vif à l'effort (jamais mêlé de gris : il virait au rose)
        for o in mob: o.location = dec["barre"][0]
        sc.render.filepath = chemin; bpy.ops.render.render(write_still=True)
    return image

if __name__ == "__main__":
    npz, ex, out = sys.argv[1:4]; taille = int(sys.argv[4]) if len(sys.argv) > 4 else 720; ech = int(sys.argv[5]) if len(sys.argv) > 5 else 32
    img = scene(npz, ex, taille, ech); N = round(M.EXERCICES[ex]["dur"] * IPS); os.makedirs(out, exist_ok=True)
    if len(sys.argv) > 6 and sys.argv[6].startswith("s="):
        for i, p in enumerate(map(float, sys.argv[6][2:].split(","))): img(p, f"{out}/{ex}-p{i}.png")
    else:
        import shutil; vus = {}                                      # temps de maintien : la même image n'est calculée qu'une fois
        for i in range(N):
            pct = i / N * 100; cle = (round(M.avancement(ex, pct), 3), round(M.intensite(ex, pct), 2)); ch = f"{out}/{ex}-{i:04d}.png"
            if cle in vus: shutil.copy(vus[cle], ch)
            else: img(pct, ch); vus[cle] = ch
