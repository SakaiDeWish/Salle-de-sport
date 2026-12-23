"""Option 3 : rendu vidéo réaliste (Blender / Cycles) du même mannequin et des mêmes mouvements.
usage : python rendu.py <corps.npz> <exercice> <dossier> [taille] [échantillons] [« s=12,40 » : seulement ces instants, en % du cycle]
"""
import sys, os, math, warnings; warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from mathutils import Vector
import corps as C, mouvements as M, materiel as K

IPS = 24
ORANGE = (.92, .135, .022)                                          # muscle visé (linéaire)
def melange(ex, fort):
    """Couleur de la peau pour un exercice : encre sur blanc, orange sur les muscles visés (l'encre et les reflets des fibres restent visibles)."""
    from PIL import Image; from scipy import ndimage as nd
    dos = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "3d"); e = np.asarray(Image.open(os.path.join(dos, "peau.webp")).convert("L")).astype(np.float32) / 255; N = len(e)
    z = np.asarray(Image.open(os.path.join(dos, "zones.png"))); vis = np.zeros(256, np.float32)
    for k, p in M.EXERCICES[ex]["muscles"].items(): vis[C.Z[k]] = .55 + .45 * min(1, max(0, (p - .4) / .6))
    m = nd.zoom(nd.gaussian_filter(vis[z[..., 0]] * (.30 + .70 * z[..., 1] / 255.), 1.6), N / len(z), order=1); t = nd.zoom(z[..., 2] / 255., N / len(z), order=1).astype(np.float32)
    enc = e ** 1.35; base = (.016 + (.80 - .016) * t ** 1.6) * enc                       # du noir du short au blanc de la peau
    clair = np.clip((e - .80) / .20, 0, 1)[..., None] ** 2 * .30; o = np.array(ORANGE) * enc[..., None] ** 1.15; o = o * (1 - clair) + np.array([1., .42, .20]) * clair
    a = (np.clip(m, 0, 1) * (.96 if fort else .74) * np.where(t < .5, .80, 1))[..., None]; return np.clip(base[..., None] * (1 - a) + o * a, 0, 1)

def scene(npz, ex, taille, ech):
    d = np.load(npz); v, f, W, uvf = (d[k] for k in ("v", "f", "W", "uvf")); n = d["n"]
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
    corps = objet("corps", v, None, f, mat("peau", (1, 1, 1), .52)); me = corps.data; corps.cycles.shadow_terminator_geometry_offset = .15
    me.uv_layers.new(name="uv").data.foreach_set("uv", uvf.astype(np.float32).ravel())
    nt = me.materials[0].node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Specular IOR Level"].default_value = .35
    def image_(nom, a):
        N = a.shape[0]; im = bpy.data.images.new(nom, N, N, float_buffer=True, is_data=True); im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((N, N, 1))], 2).astype(np.float32).ravel()); im.pack()
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; return t
    doux, vif = image_("doux", melange(ex, False)), image_("vif", melange(ex, True)); force = nt.nodes.new("ShaderNodeValue")
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; ent = [i for i in mix.inputs if i.type == "RGBA"]; nt.links.new(force.outputs[0], mix.inputs[0]); nt.links.new(doux.outputs["Color"], ent[0]); nt.links.new(vif.outputs["Color"], ent[1])
    # les bords fuyants foncent, comme un ombrage au crayon : le corps blanc se détache du fond blanc
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .5; ra = nt.nodes.new("ShaderNodeMapRange"); ra.inputs["From Min"].default_value = .45; ra.inputs["To Min"].default_value = 1.; ra.inputs["To Max"].default_value = .30
    ml = nt.nodes.new("ShaderNodeMix"); ml.data_type = "RGBA"; ml.blend_type = "MULTIPLY"; ml.inputs[0].default_value = 1.; en2 = [i for i in ml.inputs if i.type == "RGBA"]
    nt.links.new(lw.outputs["Facing"], ra.inputs[0]); nt.links.new([o for o in mix.outputs if o.type == "RGBA"][0], en2[0]); nt.links.new(ra.outputs[0], en2[1]); nt.links.new([o for o in ml.outputs if o.type == "RGBA"][0], b.inputs["Base Color"])
    mats = dict(acier=mat("acier", (.42, .42, .43), .32, 1.), caoutchouc=mat("caoutchouc", (.020, .020, .021), .55), accent=mat("accent", (.16, .16, .165), .5),
                sellerie=mat("sellerie", (.018, .018, .019), .5), chassis=mat("chassis", (.20, .20, .205), .5))
    mob = []
    for nom in E["decor"]:
        for i, (V, N, F, m) in enumerate(K.DECORS[nom]):
            o = objet(f"{nom}{i}", V, N, F, mats[m])
            if nom.startswith("barre"): mob.append(o)
    # studio blanc : le sol ne garde que l'ombre, le fond blanc est ajouté à l'encodage
    cam = E["camera"]; az = math.radians(cam["azimut"]); cd = np.array([math.sin(az), -math.cos(az), 0.])
    bpy.ops.mesh.primitive_plane_add(size=14); bpy.context.object.is_shadow_catcher = True; sc.render.film_transparent = True
    cen = Vector(cam["centre"])
    def lum(d, h, dist, e, s, c):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new("l", l)
        r = np.array([math.sin(az + d), -math.cos(az + d), 0]) * dist; o.location = (cen.x + r[0], cen.y + r[1], h); o.rotation_euler = (cen - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
    lum(-.80, 3.0, 2.3, 74, 1.3, (1, .99, .97)); lum(1.0, 1.7, 2.6, 16, 2.0, (.96, .98, 1)); lum(2.5, 2.4, 2.0, 34, 1.0, (1, 1, 1))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .42
    ca = bpy.data.cameras.new("c"); ca.lens = 70; ca.sensor_width = 36; co = bpy.data.objects.new("c", ca); bpy.context.collection.objects.link(co); sc.camera = co
    D = cam["dist"] * 2.0; co.location = cen + Vector(cd) * D * math.cos(cam["haut"]) + Vector((0, 0, D * math.sin(cam["haut"]))); co.rotation_euler = (cen - co.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.engine = "CYCLES"; cy = sc.cycles; cy.samples = ech; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 3; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04
    sc.render.use_persistent_data = True; sc.render.resolution_x = sc.render.resolution_y = taille; sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.render.image_settings.compression = 20
    def image(pct, chemin):
        s = M.avancement(ex, pct); P, dec = E["f"](s); vo, _ = M.deforme(P, v, n, W)
        me.vertices.foreach_set("co", vo.astype(np.float32).ravel()); me.update(); force.outputs[0].default_value = np.clip((M.intensite(ex, pct) - .6) / .4, 0, 1)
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
