"""Figure du suivi : le corps du mannequin, de face et de dos, en deux images (matière en gris) et un tracé SVG par muscle.
usage : python figure.py corps.npz images/corps js/corps-traces.js [échantillons]"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from PIL import Image
import corps as C, mouvements as M
npz, sortie, js = sys.argv[1:4]; ECH = int(sys.argv[4]) if len(sys.argv) > 4 else 48
W_, H_ = 400, 860; HAUT = 1.86                                      # cadre : 1,86 m de haut
ICI = os.path.dirname(os.path.abspath(__file__)); DOS = os.path.join(ICI, "..", "..", "3d"); os.makedirs(sortie, exist_ok=True)
GROUPES = {"pectoraux": ["pectoraux"], "dos": ["trapezes", "dorsaux"], "epaules": ["deltoide-ant", "deltoide-lat", "deltoide-post"], "biceps": ["biceps"], "triceps": ["triceps"],
           "quadriceps": ["quadriceps", "adducteurs"], "ischios-fessiers": ["ischios", "fessiers"], "mollets": ["mollets"], "abdos": ["abdos", "obliques"], "lombaires": ["lombaires"]}
d = np.load(npz); v, f, W, uvf, n = (d[k] for k in ("v", "f", "W", "uvf", "n"))
P = M.debout(1); M.pendant(P, "G"); M.pendant(P, "D"); vo, _ = M.deforme(P, v, n, W)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new("corps"); me.from_pydata(vo.tolist(), [], f.tolist()); me.polygons.foreach_set("use_smooth", [True] * len(f)); me.uv_layers.new(name="uv").data.foreach_set("uv", uvf.astype(np.float32).ravel())
ob = bpy.data.objects.new("corps", me); bpy.context.collection.objects.link(ob); ob.cycles.shadow_terminator_geometry_offset = .15
def image_(nt, nom, a, proche=False):
    N = a.shape[0]; im = bpy.data.images.new(nom, N, N, float_buffer=True, is_data=True); im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((N, N, 1))], 2).astype(np.float32).ravel()); im.pack()
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; t.interpolation = "Closest" if proche else "Linear"; return t
e = np.asarray(Image.open(os.path.join(DOS, "peau.webp")).convert("L")).astype(np.float32) / 255; z = np.asarray(Image.open(os.path.join(DOS, "zones.png")))
from scipy import ndimage as nd
t = nd.zoom(z[..., 2] / 255., len(e) / len(z), order=1).astype(np.float32); base = (.24 + .42 * t ** 1.6) * e ** 2.2
peau = bpy.data.materials.new("peau"); peau.use_nodes = True; nt = peau.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .5; b.inputs["Specular IOR Level"].default_value = .4
nt.links.new(image_(nt, "peau", np.repeat(base[..., None], 3, 2)).outputs["Color"], b.inputs["Base Color"])
num = bpy.data.materials.new("num"); num.use_nodes = True; nt = num.node_tree; nt.nodes.clear(); em = nt.nodes.new("ShaderNodeEmission"); so = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(em.outputs[0], so.inputs[0])
idz = np.zeros(z.shape, np.float32); idz[..., 0] = z[..., 0] / 32.; idz[..., 1] = z[..., 1] / 255.; idz[..., 2] = 1
nt.links.new(image_(nt, "num", idz, True).outputs["Color"], em.inputs[0])
me.materials.append(peau)
ca = bpy.data.cameras.new("c"); ca.type = "ORTHO"; ca.ortho_scale = HAUT; co = bpy.data.objects.new("c", ca); bpy.context.collection.objects.link(co); sc.camera = co
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
lampes = []
def eclaire(s):
    from mathutils import Vector
    for x in lampes: bpy.data.objects.remove(x)
    lampes.clear(); cen = Vector((0, 0, 1.0))
    for x, y, h, en, t in ((-1.5, -1.8, 2.9, 80, 1.2), (1.9, -1.4, 1.5, 18, 1.8), (1.5, 1.6, 2.6, 40, 1.), (-1.6, 1.5, 1.4, 22, 1.)):
        l = bpy.data.lights.new("l", "AREA"); l.energy = en * .8; l.size = t; o = bpy.data.objects.new("l", l); o.location = (x * s, y * s, h); o.rotation_euler = (cen - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o); lampes.append(o)
sc.render.engine = "CYCLES"; cy = sc.cycles; cy.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W_ * 2, H_ * 2
def rend(ch, exr=False):
    sc.render.image_settings.file_format = "OPEN_EXR" if exr else "PNG"; sc.render.image_settings.color_mode = "RGBA"
    if exr: sc.render.image_settings.color_depth = "32"
    else: sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Raw" if exr else "Standard"; sc.render.filepath = ch; bpy.ops.render.render(write_still=True)
def contours(m):
    """Contours fermés d'un masque lissé, simplifiés, en unités du cadre."""
    from skimage import measure
    a = nd.gaussian_filter(np.pad(m.astype(float), 2), 2.2); out = []
    for c in measure.find_contours(a, .5):
        aire = .5 * abs(np.dot(c[:-1, 0], c[1:, 1]) - np.dot(c[1:, 0], c[:-1, 1]))
        if aire < 260: continue
        c = measure.approximate_polygon(c, .9)[:-1] - 2; mil = (c + np.roll(c, -1, 0)) / 2 / 4      # adouci : chaque sommet devient un point de contrôle
        c = c / 4; r = lambda q: f"{q[1]:.1f} {q[0]:.1f}"
        out.append("M" + r(mil[-1]) + "".join(f"Q{r(c[i])} {r(mil[i])}" for i in range(len(c))) + "Z")
    return "".join(out).replace(".0", "")
traces = {}
for nom, s in (("face", 1), ("dos", -1)):
    co.location = (0, -4 * s, HAUT / 2 - .03); co.rotation_euler = (math.pi / 2, 0, 0 if s > 0 else math.pi); eclaire(s)
    w.node_tree.nodes["Background"].inputs[1].default_value = .35; me.materials[0] = peau; cy.samples = ECH; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; rend(f"{sortie}/{nom}.png")
    me.materials[0] = num; cy.samples = 1; cy.use_denoising = False; cy.pixel_filter_type = "BOX"; cy.filter_width = .01; ch = f"{sortie}/{nom}-num.exr"; rend(ch, True)
    im = bpy.data.images.load(ch); im.colorspace_settings.name = "Non-Color"; a = np.array(im.pixels[:], np.float32).reshape(H_ * 2, W_ * 2, 4)[::-1]; os.remove(ch)
    zone = np.where(a[..., 3] > .5, np.round(a[..., 0] * 32), -1).astype(int); fort = a[..., 1]
    traces[nom] = {g: contours(np.isin(zone, [C.Z[k] for k in l]) & (fort > .35)) for g, l in GROUPES.items()}; traces[nom] = {g: p for g, p in traces[nom].items() if p}
    im = Image.open(f"{sortie}/{nom}.png"); im.resize((W_ + W_ // 2, H_ + H_ // 2), Image.LANCZOS).save(f"{sortie}/{nom}.webp", quality=86, method=6); os.remove(f"{sortie}/{nom}.png")
open(js, "w").write("/* Écrit par outils/3d/figure.py : le contour de chaque muscle sur images/corps/face.webp et dos.webp (cadre 200 × 430). */\nconst CORPS_TRACES = " + json.dumps(traces, separators=(",", ":")) + ";\n")
