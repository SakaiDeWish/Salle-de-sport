"""GymCoach — mannequin 3D : forme, zones musculaires, squelette et poids de peau.

Le corps est décrit par une cinquantaine de volumes (os + muscles) fondus en une
surface continue. Rien n'est acheté ni téléchargé : pas de licence à gérer.
Repère : z vers le haut, x vers la gauche du mannequin, il regarde vers -y. Mètres.
Pose de repos : debout, bras écartés à 45°, poings fermés, pouces devant.
"""
import numpy as np

V = lambda *a: np.array(a, dtype=np.float32)

# ---------- Squelette (côté gauche, x > 0) ----------
D45 = V(.70710678, 0, -.70710678)          # direction du bras au repos
O45 = V(.70710678, 0, .70710678)           # côté extérieur du bras au repos
EPAULE = V(.196, .005, 1.455)
L_BRAS, L_AVB, L_PRISE = .305, .262, .075  # épaule→coude, coude→poignet, poignet→axe de la barre
COUDE = EPAULE + L_BRAS * D45
POIGNET = COUDE + L_AVB * D45
HANCHE, GENOU, CHEVILLE = V(.095, 0, .925), V(.105, -.005, .50), V(.105, .015, .085)
OS = {  # nom: (parent, position)
    "bassin": (None, V(0, 0, .96)), "lombes": ("bassin", V(0, .02, 1.07)), "thorax": ("lombes", V(0, .02, 1.21)),
    "cou": ("thorax", V(0, .02, 1.51)), "tete": ("cou", V(0, .01, 1.60)),
}
for s, n in ((1, "G"), (-1, "D")):
    m = V(s, 1, 1)
    OS["bras" + n] = ("thorax", EPAULE * m)
    OS["avb" + n] = ("bras" + n, COUDE * m)
    OS["torsion" + n] = ("avb" + n, (COUDE + .13 * D45) * m)
    OS["main" + n] = ("torsion" + n, POIGNET * m)
    OS["cuisse" + n] = ("bassin", HANCHE * m)
    OS["tibia" + n] = ("cuisse" + n, GENOU * m)
    OS["pied" + n] = ("tibia" + n, CHEVILLE * m)
NOMS_OS = list(OS)

# ---------- Zones ----------
ZONES = ["peau", "pectoraux", "deltoide-ant", "deltoide-lat", "deltoide-post", "biceps", "triceps", "avant-bras",
         "abdos", "obliques", "trapezes", "dorsaux", "lombaires", "fessiers", "quadriceps", "ischios",
         "adducteurs", "mollets", "short", "chaussure", "semelle"]
Z = {n: i for i, n in enumerate(ZONES)}

# ---------- Primitives (distances signées) ----------
def _u(v): return v / np.linalg.norm(v)

def cone(p, a, b, ra, rb):
    ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)

def ell(p, c, axes, r):
    q = np.stack([(p - c) @ ax for ax in axes], -1)
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k1 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))

def fuseau(a, b, larg, ep, avant):
    """Muscle : ellipsoïde allongé de a à b, d'épaisseur `ep` dans la direction `avant`."""
    t = _u(b - a); n = _u(avant - (avant @ t) * t); w = np.cross(t, n)
    return ("e", (a + b) / 2, (t, w, n), V(np.linalg.norm(b - a) / 2, larg, ep))

def boule(c, r): return ("e", c, (V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)), r)
def os_(a, b, ra, rb): return ("c", a, b, ra, rb)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25

AV, AR, EXT = V(0, -1, 0), V(0, 1, 0), V(1, 0, 0)
bras = lambda t, av=0., ex=0.: EPAULE + t * D45 + av * AV + ex * O45      # point du bras : distance, avant, extérieur
main = lambda t, o, y: POIGNET + t * D45 + o * O45 + V(0, y, 0)

# (zone, rayon de fusion, primitive) — côté gauche, le droit est le miroir
F = []
def add(zone, k, *prims): F.extend((Z[zone], k, pr) for pr in prims)

# Masses de base
add("peau", .05, boule(V(0, .005, 1.31), V(.145, .098, .185)), boule(V(0, .0, 1.12), V(.122, .084, .17)),
    boule(V(0, .008, .965), V(.150, .098, .105)))
add("peau", .03, os_(V(0, .03, 1.47), V(0, .008, 1.62), .060, .054), os_(V(.02, .012, 1.485), V(.18, .010, 1.468), .044, .046))
# Tête : crâne, mâchoire, nez, oreille
add("peau", .035, boule(V(0, .008, 1.702), V(.074, .094, .098)), boule(V(0, -.026, 1.632), V(.052, .062, .058)))
add("peau", .030, os_(V(0, -.082, 1.690), V(0, -.090, 1.664), .005, .009), boule(V(0, -.060, 1.600), V(.030, .024, .020)))

add("peau", .008, boule(V(.076, .012, 1.672), V(.008, .018, .028)))
add("peau", .012, os_(V(.052, .02, 1.63), V(.016, -.045, 1.492), .013, .011))
# Tronc
add("trapezes", .02, fuseau(V(.012, .030, 1.590), V(.175, .014, 1.478), .034, .028, V(0, .4, 1)),
    fuseau(V(.035, .070, 1.525), V(.022, .092, 1.19), .046, .020, AR), fuseau(V(.0, .080, 1.455), V(.165, .040, 1.468), .034, .024, AR))
add("pectoraux", .012, fuseau(V(-.004, -.088, 1.330), V(.176, -.052, 1.395), .058, .034, V(.25, -1, .1)),
    fuseau(V(.004, -.074, 1.418), V(.172, -.040, 1.440), .040, .028, V(.2, -1, .3)))
for zc, w in ((1.222, .030), (1.158, .031), (1.094, .030)):
    add("abdos", .010, boule(V(.032, -.082, zc), V(w, .020, .034)))
add("abdos", .012, fuseau(V(.030, -.080, 1.065), V(.022, -.080, .90), .030, .018, AV))
add("obliques", .018, fuseau(V(.112, -.030, 1.225), V(.108, -.030, 1.015), .058, .030, V(1, -.4, 0)))
for i in range(3):
    add("obliques", .010, fuseau(V(.150, -.010, 1.300 - i * .038), V(.112, -.068, 1.268 - i * .038), .015, .013, V(1, -.8, 0)))
add("dorsaux", .015, fuseau(V(.176, .022, 1.405), V(.050, .070, 1.070), .066, .030, V(.7, 1, 0)),
    fuseau(V(.045, .080, 1.375), V(.176, .042, 1.415), .050, .028, AR))
add("lombaires", .010, fuseau(V(.030, .080, 1.275), V(.034, .074, .985), .027, .024, AR))
add("fessiers", .020, fuseau(V(.045, .060, 1.010), V(.105, .062, .845), .072, .064, V(.15, 1, 0)), boule(V(.128, .022, .985), V(.036, .055, .062)))
# Épaule et bras
add("peau", .030, os_(EPAULE, COUDE, .046, .036))
add("deltoide-ant", .010, fuseau(bras(-.058, .034, .012), bras(.160, .020, .020), .036, .036, V(.2, -1, .3)))
add("deltoide-lat", .010, fuseau(bras(-.066, -.004, .030), bras(.178, .002, .028), .042, .038, O45))
add("deltoide-post", .010, fuseau(bras(-.058, -.038, .012), bras(.155, -.022, .020), .036, .034, V(.2, 1, .3)))
add("biceps", .009, fuseau(bras(.075, .020, .004), bras(.292, .024, -.002), .035, .036, AV))
add("triceps", .010, fuseau(bras(.055, -.022, -.008), bras(.262, -.020, -.006), .037, .037, AR),
    fuseau(bras(.085, -.018, .020), bras(.240, -.016, .016), .025, .025, V(.5, 1, .5)), os_(bras(.25, -.018), bras(.300, -.020), .020, .019))
add("avant-bras", .016, os_(COUDE, POIGNET, .035, .026), fuseau(bras(.250, .010, .016), bras(.470, .012, .010), .028, .027, V(.5, -.8, .5)),
    fuseau(bras(.285, .006, -.014), bras(.480, .002, -.008), .031, .028, -O45), fuseau(bras(.290, -.016, .010), bras(.490, -.008, .006), .024, .022, AR))
# Poing fermé autour d'une barre d'axe y (rayon 1,4 cm), à L_PRISE du poignet
A45 = (D45, V(0, 1, 0), O45)
add("peau", .012, ("e", main(.050, .019, 0), A45, V(.052, .043, .015)), os_(main(-.02, .002, 0), main(.022, .010, 0), .024, .023))
for y in (-.032, -.011, .010, .030):
    P = [main(.092, .020, y), main(.108, -.002, y), main(.092, -.024, y), main(.066, -.027, y)]
    for a, b in zip(P, P[1:]): add("peau", .005, os_(a, b, .0105, .0098))
add("peau", .008, os_(main(.022, .004, -.032), main(.050, -.016, -.044), .013, .011), os_(main(.050, -.016, -.044), main(.082, -.036, -.030), .011, .0095))
# Jambes
add("peau", .040, os_(HANCHE, GENOU, .076, .047), os_(GENOU, CHEVILLE, .045, .033))
j = lambda x, y, z: V(x, y, z)
add("quadriceps", .010, fuseau(j(.098, -.036, .915), j(.106, -.036, .535), .043, .043, AV), fuseau(j(.146, -.012, .890), j(.142, -.020, .535), .048, .042, V(1, -.6, 0)),
    fuseau(j(.068, -.020, .720), j(.074, -.024, .520), .037, .036, V(-.7, -1, 0)))
add("adducteurs", .018, fuseau(j(.048, .008, .900), j(.076, .010, .600), .042, .034, V(-1, 0, 0)))
add("ischios", .010, fuseau(j(.072, .040, .880), j(.074, .034, .505), .035, .041, AR), fuseau(j(.120, .036, .870), j(.138, .030, .500), .034, .040, AR))
add("peau", .012, boule(j(.105, -.040, .505), V(.026, .020, .032)))
add("mollets", .010, fuseau(j(.080, .030, .490), j(.090, .034, .250), .036, .041, AR), fuseau(j(.130, .028, .490), j(.122, .032, .270), .034, .038, AR),
    os_(j(.105, .036, .30), j(.105, .045, .12), .022, .013))
add("peau", .012, fuseau(j(.118, -.020, .460), j(.110, -.008, .180), .022, .024, V(.5, -1, 0)), boule(j(.140, .018, .100), V(.012, .016, .018)), boule(j(.074, .012, .108), V(.012, .016, .018)))
CHAUSSURE = [(.05, os_(V(.105, .038, .050), V(.107, -.050, .046), .037, .035)), (.05, boule(V(.112, -.122, .030), V(.047, .078, .036))),
             (.02, os_(V(.105, .018, .075), V(.105, .016, .115), .041, .039)), (.03, boule(V(.105, .045, .035), V(.036, .040, .040)))]

def _ev(p, pr): return cone(p, *pr[1:]) if pr[0] == "c" else ell(p, pr[1], pr[2], pr[3])
TAILLE_SHORT, OURLET = 1.035, .765

def champ(p, zones=False):
    """Distance signée au corps en p (n,3) ; avec `zones`, la zone de chaque point et la netteté de son bord."""
    p = np.asarray(p, dtype=np.float32).copy(); p[..., 0] = np.abs(p[..., 0])
    d = np.full(p.shape[:-1], 1e3, np.float32)
    parz = np.full((len(ZONES),) + p.shape[:-1], 1e3, np.float32) if zones else None
    for z, k, pr in F:
        e = _ev(p, pr).astype(np.float32)
        d = smin(d, e, k)
        if zones: parz[z] = np.minimum(parz[z], e)
    x, y, zz = p[..., 0], p[..., 1], p[..., 2]
    # Short : même corps, un peu plus épais, limité entre la taille et l'ourlet
    ourlet = OURLET + .02 * np.clip((x - .1) / .06, -1, 1)
    sh = np.maximum(d - .0075, np.maximum(zz - TAILLE_SHORT, np.maximum(ourlet - zz, x - .27)))
    ch = np.full_like(d, 1e3)
    for k, pr in CHAUSSURE: ch = smin(ch, _ev(p, pr).astype(np.float32), k)
    ch = np.maximum(ch, .004 - zz)
    semelle = np.maximum(ch - .004, np.maximum(zz - .024, -zz))      # semelle débordante, posée au sol
    dd = smin(smin(d, sh, .003), np.minimum(ch, semelle), .004)
    if not zones: return dd
    parz[0] += .010                                                   # à égalité, le muscle l'emporte sur la peau
    o = np.argsort(parz, 0)[:2]
    a = np.take_along_axis(parz, o, 0)
    idz = o[0].copy(); net = np.clip((a[1] - a[0]) / .010, 0, 1)
    habit = np.full(d.shape, Z["peau"])
    habit[sh < d - .004] = Z["short"]
    habit[ch < d - .001] = Z["chaussure"]; habit[(semelle < ch - .0015) & (zz < .027)] = Z["semelle"]
    return dd, idz, net, habit

def normales(p, e=.0025):
    g = np.stack([champ(p + e * v) - champ(p - e * v) for v in np.eye(3, dtype=np.float32)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

def occlusion(p, n):
    """Creux entre les muscles : combien le corps se rapproche quand on s'éloigne de la surface."""
    o = 0
    for h, w in ((.006, .30), (.014, .30), (.03, .22), (.06, .18)): o = o + w * np.clip(champ(p + n * h) / h, 0, 1)
    return np.clip(o, 0, 1)

def maillage(pas):
    """Surface complète (les deux côtés) à la maille `pas`."""
    from skimage.measure import marching_cubes
    xs = np.arange(0, .74, pas, np.float32); ys = np.arange(-.235, .20, pas, np.float32); zs = np.arange(-.012, 1.83, pas, np.float32)
    vol = np.empty((len(xs), len(ys), len(zs)), np.float32)
    gy, gz = np.meshgrid(ys, zs, indexing="ij")
    def tranche(i):
        b = xs[i:i + 8]
        q = np.empty((len(b),) + gy.shape + (3,), np.float32); q[..., 0] = b[:, None, None]; q[..., 1] = gy; q[..., 2] = gz
        vol[i:i + 8] = champ(q)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor() as ex: list(ex.map(tranche, range(0, len(xs), 8)))
    vol = np.concatenate([vol[:0:-1], vol], 0)
    v, f, _, _ = marching_cubes(vol, 0, spacing=(pas,) * 3)
    v = v + np.array([-xs[-1], ys[0], zs[0]])
    n = normales(v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (fn * n[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    return v.astype(np.float32), f.astype(np.int64)

# ---------- Poids de peau ----------
def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def poids(v, f, lissage=6):
    W = np.zeros((len(v), len(NOMS_OS)), np.float64); I = {n: i for i, n in enumerate(NOMS_OS)}
    p = v.astype(np.float64).copy(); cote = np.where(p[:, 0] >= 0, 0, 1); p[:, 0] = np.abs(p[:, 0]); z = p[:, 2]
    # bras : proche de l'axe du bras au repos, au-delà de l'épaule
    q = p - EPAULE; t = q @ D45; perp = np.linalg.norm(q - t[:, None] * D45, axis=1)
    dedans = q @ O45                                                   # négatif : côté aisselle
    rayon = np.where(t > .13, .12, .075 + .02 * ss(dedans, -.05, .02))
    A = ss(t, -.045, .075) * (1 - ss(perp, rayon, rayon + .025))
    A = np.where(t > .17, (perp < .13).astype(float), A)
    kc = ss(t, L_BRAS - .040, L_BRAS + .040)                           # coude
    kt = ss(t, L_BRAS + .06, L_BRAS + .20)                             # torsion de l'avant-bras
    km = ss(t, L_BRAS + L_AVB - .025, L_BRAS + L_AVB + .012)           # poignet
    # jambe : plan de l'aine oblique (plus haut dehors que dedans)
    pli = (z - (HANCHE[2] - .012)) - .35 * (p[:, 0] - HANCHE[0]) + .10 * p[:, 1]
    J = (1 - ss(pli, -.075, .070)) * (p[:, 0] < .30) * (1 - A)     # .30 : la main au repos est à la hauteur des cuisses
    kg = 1 - ss(z, GENOU[2] - .045, GENOU[2] + .045)
    kp = 1 - ss(z, .075, .125)
    tronc = 1 - A - J * (z < 1.12); tronc = np.clip(tronc, 0, 1)
    l1 = ss(z, .99, 1.12); l2 = ss(z, 1.13, 1.28); l3 = ss(z, 1.49, 1.555); l4 = ss(z, 1.575, 1.625)
    l3 = l3 * (1 - ss(p[:, 0], .075, .12))
    for n, w in (("bassin", 1 - l1), ("lombes", l1 * (1 - l2)), ("thorax", l2 * (1 - l3)), ("cou", l3 * (1 - l4)), ("tete", l4)): W[:, I[n]] = w * tronc
    for c, n in ((0, "G"), (1, "D")):
        s = cote == c; J2 = J * (z < 1.12)
        for nom, w in (("bras", A * (1 - kc)), ("avb", A * kc * (1 - kt)), ("torsion", A * kt * (1 - km)), ("main", A * km),
                       ("cuisse", J2 * (1 - kg)), ("tibia", J2 * kg * (1 - kp)), ("pied", J2 * kp)): W[s, I[nom + n]] = w[s]
    import scipy.sparse as sp
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    M = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2); M.data[:] = 1
    M = sp.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    fige = (kp > .99) | (km > .99) | (z > 1.66)
    for _ in range(lissage):
        N = .5 * W + .5 * (M @ W); W = np.where(fige[:, None], W, N)
    # 4 os au plus par sommet
    seuil = np.sort(W, 1)[:, -4][:, None]; W = np.where(W >= seuil, W, 0)
    return (W / W.sum(1, keepdims=True)).astype(np.float32)

def relaxe(v, f, tours=4):
    """Égalise les triangles en faisant glisser les sommets sur la surface (évite les points sombres)."""
    import scipy.sparse as sp
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    M = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2); M.data[:] = 1
    M = sp.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(tours):
        n = normales(v); d = M @ v - v; v = (v + .7 * (d - (d * n).sum(1, keepdims=True) * n)).astype(np.float32)
    return (v - np.clip(champ(v), -.003, .003)[:, None] * normales(v)).astype(np.float32)

def complet(pas, cible=None, lissage=12):
    """Maillage prêt à l'emploi ; `cible` : nombre de triangles voulu (version légère pour l'app)."""
    v, f = maillage(pas)
    if cible:
        import fast_simplification as fs
        v = relaxe(v, f, 2); v, f = fs.simplify(v, f.astype(np.int32), target_count=cible, agg=3); v, f = v.astype(np.float32), f.astype(np.int64)
        v = relaxe(v, f, 1)
    else: v = relaxe(v, f)
    n = normales(v); _, z, net, hab = champ(v, True)
    return dict(v=v, f=f, n=n, z=z, net=net, hab=hab, W=poids(v, f, lissage if not cible else 2), ao=occlusion(v, n))
