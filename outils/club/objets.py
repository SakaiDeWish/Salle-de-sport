"""Les trois objets des onglets du club, rendus sous Blender (bpy) : barre, photos, podium.
usage : python objets.py <barre|photos|podium> <dossier> <images/club> [images "0,8,16" ou "toutes"] [échantillons]
Les 26 images sont ensuite mises bout à bout dans images/club/onglet-<nom>.webp (7488 × 264, qualité 72).
Chaque mouvement part de la pose de repos et y revient : la première image sert aussi d'icône fixe."""
import sys, os, math, bpy
from mathutils import Matrix, Vector, Euler
NOM, SORTIE, PHOTOS = sys.argv[1:4]; N = 26; ECH = int(sys.argv[5]) if len(sys.argv) > 5 else 40
FR = range(N) if len(sys.argv) < 5 or sys.argv[4] == "toutes" else [int(x) for x in sys.argv[4].split(",")]
MENTHE, VIOLET, BLANC, NUIT = (.30, .86, .66), (.33, .22, .88), (.70, .77, .75), (.012, .03, .026)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def mat(coul, rough=.35, metal=0., vernis=0., image=None, emis=0.):
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*coul, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = vernis; b.inputs["Coat Roughness"].default_value = .08
    if image: t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(image); m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"]); m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emis
    elif emis: b.inputs["Emission Color"].default_value = (*coul, 1); b.inputs["Emission Strength"].default_value = emis
    return m
def objet(V, F, m, parent=None, doux=40, uv=None):
    me = bpy.data.meshes.new("o"); me.from_pydata([tuple(v) for v in V], [], F); me.validate(); me.materials.append(m)
    if doux: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(doux))
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], "uv", uv(me.vertices[me.loops[i].vertex_index].co)) for i in range(len(me.loops))]
    o = bpy.data.objects.new("o", me); col.objects.link(o); o.parent = parent; return o
def vide(parent=None): o = bpy.data.objects.new("v", None); col.objects.link(o); o.parent = parent; return o
def tour(profil, m, parent, n=96):                                  # solide de révolution autour de x : profil = [(x, rayon)…]
    V = [(x, r * math.cos(a), r * math.sin(a)) for x, r in profil for a in (2 * math.pi * k / n for k in range(n))]; F = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(profil) - 1) for k in range(n)]
    return objet(V, F, m, parent)
def contour(l, h, r, n=8): return [(sx * (l / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)) for sx, sy, d in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in (math.radians(d + 90 * k / n) for k in range(n + 1))]
def plaque(l, h, e, r, m, parent, y=0, uv=None):                    # carte aux coins ronds, dans le plan xz, épaisse selon y
    c = contour(l, h, r); n = len(c); V = [(x, y - e / 2, z) for x, z in c] + [(x, y + e / 2, z) for x, z in c]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)]
    return objet(V, F, m, parent, uv=uv)
def bloc(x, l, p, h, m, parent):                                    # marche aux arêtes adoucies, posée au sol
    c = contour(l, p, .07); n = len(c); e = .035; et = [(0, 1), (h - e, 1), (h - e * .3, 1 - e * .35), (h, 1 - e * 1.6)]; V = [(x + a * k, b * k, z) for z, k in et for a, b in c]; F = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(3) for k in range(n)] + [tuple(range(3 * n, 4 * n))]
    return objet(V, F, m, parent, 35)
# courbes : tout est en fraction 0..1 du mouvement
def cran(t, a, b): x = min(1, max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x)
def ressort(t, a, b): x = min(1, max(0, (t - a) / (b - a))); return 1 - math.exp(-5.2 * x) * math.cos(9.5 * x) * (1 - x) if x < 1 else 1.
R = vide()
if NOM == "barre":
    B = vide(R); D = vide(B); acier = mat((.62, .66, .67), .22, 1.); f = mat(NUIT, .5)
    tour([(-1.12, 0), (-1.12, .05), (-1.10, .062), (-.42, .062), (-.42, .034), (.42, .034), (.42, .062), (1.10, .062), (1.12, .05), (1.12, 0)], acier, D)
    for s in (-1, 1):
        for x, r, e, c in ((.50, .64, .17, VIOLET), (.69, .54, .15, MENTHE), (.86, .36, .12, BLANC)):
            tour([(s * (x), .06), (s * x, r - .05), (s * (x + .02), r - .012), (s * (x + .045), r), (s * (x + e - .045), r), (s * (x + e - .02), r - .012), (s * (x + e), r - .05), (s * (x + e), r * .80), (s * (x + e - .025), r * .76), (s * (x + e - .025), r * .46), (s * (x + e), r * .42), (s * (x + e), .06)], mat(c, .34, 0, .6), D)
        tour([(s * .98, .06), (s * .98, .10), (s * 1.04, .10), (s * 1.04, .06)], f, D)
        for k in range(3):                                          # trois repères : sans eux, on ne voit pas les disques tourner
            a = 2 * math.pi * k / 3 + .5; c = Vector((s * .982, .235 * math.cos(a), .235 * math.sin(a))); V = [c + Vector((0, .045 * math.cos(q), .045 * math.sin(q))) for q in (2 * math.pi * j / 20 for j in range(20))]; objet(V, [tuple(range(20))], f, D, 0)
    def pose(t):
        h = math.sin(math.pi * min(1, t / .62)) ** .85 if t < .62 else .13 * abs(math.sin(math.pi * (t - .62) / .2)) * (t < .82); q = cran(t, .02, .62)
        B.location = (0, 0, .64 + .62 * h); D.rotation_euler = (-2 * math.pi * q, 0, 0); B.rotation_euler = Euler((0, .22 * math.sin(2 * math.pi * min(1, t / .62)) * (t < .62), math.radians(-38) + math.radians(24) * math.sin(math.pi * q)), "XYZ")
    cadre = (0, 0, .82, 2.75)
elif NOM == "photos":
    cartes = []; papier = mat((.93, .95, .94), .42, 0, .3)
    for k, im in enumerate(("mains", "course", "squat")):
        P = vide(R); plaque(1.10, 1.36, .05, .11, papier, P); m = mat((1, 1, 1), .25, 0, .7, f"{PHOTOS}/{im}.webp", .22); uv = lambda c: (c.x / 1.24 + .5, (c.z - .07) / 1.24 * .8 + .5)
        plaque(.94, 1.02, .012, .06, m, P, -.031, uv); plaque(.94, 1.02, .012, .06, mat([MENTHE, VIOLET, MENTHE][k], .3, 0, .6), P, .031); cartes.append(P)
    def pose(t):
        o = math.sin(math.pi * cran(t, 0, .9)) ; r = ressort(t, .5, 1)
        for k, P in enumerate(cartes):
            s = (-1, 1, 0)[k]; a = s * (13 + 17 * o); P.rotation_mode = "XYZ"; M = Matrix.Translation((0, 0, .12)) @ Matrix.Rotation(math.radians(a), 4, "Y") @ Matrix.Translation((s * (.10 + .20 * o), (.16, .08, 0)[k] + .10 * o * (k < 2), .72 + (.10 * o if k == 2 else .20 * o)))
            if k == 2: M = M @ Matrix.Translation((0, -.30 * o, 0)) @ Matrix.Rotation(2 * math.pi * cran(t, .06, .78), 4, "Z")
            P.matrix_basis = M
        R.rotation_euler = (math.radians(-9), 0, math.radians(17))
    cadre = (0, 0, .92, 2.75)
else:
    marches = [(bloc(x, .70, .70, h, mat(c, .32, 0, .6), R), h, d) for x, h, c, d in ((-.72, .60, VIOLET, .12), (.72, .40, BLANC, .22), (0, .92, MENTHE, 0))]
    c = [(-.02, -.20), (.07, -.20), (.07, .20), (.005, .20), (-.10, .135), (-.10, .05), (-.02, .095)]; m1 = marches[2][0]; objet([(x, -.353, z + .50) for x, z in c], [tuple(range(7))], mat(NUIT, .5), m1, 0)
    G = vide(R); n = 8; H, C, K = .17, .02, -.39; an = lambda k: 2 * math.pi * k / n; rr = .42                 # pierre : table, couronne, ceinture, culasse
    V = [(rr * .58 * math.cos(an(k)), rr * .58 * math.sin(an(k)), H) for k in range(n)] + [(rr * math.cos(an(k + .5)), rr * math.sin(an(k + .5)), C) for k in range(n)] + [(rr * math.cos(an(k + .5)), rr * math.sin(an(k + .5)), C - .03) for k in range(n)] + [(0, 0, K)]
    F = [tuple(range(n))] + [(k, n + k, (k + 1) % n) for k in range(n)] + [(n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)] + [(n + k, 2 * n + k, 2 * n + (k + 1) % n, n + (k + 1) % n) for k in range(n)] + [(2 * n + k, 3 * n, 2 * n + (k + 1) % n) for k in range(n)]
    pierre = objet(V, F, mat((.62, 1., .90), .06, .35, 1., None, .16), G, 0); teintes = [mat(c, .06, .45, 1., None, e) for c, e in (((.75, 1., .94), .30), ((.36, .90, .74), .12), ((.50, .40, 1.), .16))]; pierre.data.materials.clear(); [pierre.data.materials.append(m) for m in teintes]
    for i, p in enumerate(pierre.data.polygons): p.material_index = 0 if i == 0 else (i * 7 // 3) % 3
    def pose(t):
        for o, h, d in marches: b = 1 - .93 * cran(t, 0, .16) if t < .2 + d else .07 + .93 * ressort(t, .2 + d, .80 + d * .8); o.scale = (1, 1, max(.03, b))
        q = cran(t, .05, .85); haut = math.sin(math.pi * cran(t, 0, .95)); G.location = (0, 0, .92 + .54 + .26 * haut); G.rotation_euler = (0, math.radians(9), math.radians(12) + 2 * math.pi * q)
    R.rotation_euler = (0, 0, math.radians(-24)); cadre = (0, 0, .93, 2.75)
# lumière : une grande boîte au-dessus à gauche, un liseré menthe à droite, un liseré violet derrière
def lampe(p, t, e, c=(1, 1, 1)):
    l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = t; l.color = c; o = bpy.data.objects.new("l", l); col.objects.link(o); o.location = p; o.rotation_euler = (Vector((0, 0, .7)) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
lampe((-2.4, -3.0, 4.2), 2.6, 250); lampe((3.4, -.6, 1.6), 1.6, 110, (.55, 1, .84)); lampe((-2.6, 2.6, 2.4), 1.8, 150, (.62, .50, 1)); lampe((.6, -4.2, .9), 2.2, 42)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .70, .72, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .32
sol = objet([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [(0, 1, 2, 3)], mat((.5, .5, .5), .8), None, 0); sol.is_shadow_catcher = True
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = cadre[3]; o = bpy.data.objects.new("c", cam); col.objects.link(o); vise = Vector(cadre[:3]); o.location = vise + Vector((0, -7, 2.1)); o.rotation_euler = (vise - o.location).to_track_quat("-Z", "Y").to_euler(); sc.camera = o
r = sc.render; r.engine = "CYCLES"; sc.cycles.samples = ECH; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; r.film_transparent = True; r.resolution_x, r.resolution_y = 288, 264; r.threads_mode = "FIXED"; r.threads = 1; r.use_persistent_data = True; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "Standard"
os.makedirs(SORTIE, exist_ok=True)
for i in FR: pose(i / N); r.filepath = f"{SORTIE}/{NOM}-{i:02d}.png"; bpy.ops.render.render(write_still=True)
