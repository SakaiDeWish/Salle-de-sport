"""GymCoach — corps du mannequin, version naturelle et massive.

Base : le corps libre de MakeHuman / MPFB (licence CC0, domaine public : usage commercial permis, sans mention obligatoire),
récupéré dans le paquet pip « anny » (dossier data/mpfb2). On règle sa morphologie, on lui ferme les poings,
on ajoute le relief des muscles et un short moulant, puis on le range sur notre squelette simplifié.
Les zones musculaires viennent de l'atlas de corps.py, projeté sur cette nouvelle surface.

usage : python humain.py <dossier mpfb2> <sortie.npz> [mains]      → écrit aussi squelette.json (positions des os) et appuis.json (contours) ; « mains » : ne refait que les mains ouvertes
"""
import sys, os, json, gzip, warnings; warnings.filterwarnings("ignore")
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import corps as C
u = lambda v: v / np.linalg.norm(v)
A = lambda *a: np.array(a, float)
AV = A(0, -1, 0); D45, O45 = C.D45.astype(float), C.O45.astype(float)

# ---------- Morphologie : (forme, dose) ----------
def carrure(poids, pec, dos, v, prof, epaules, tonus, cou, fessiers, bras, delto, avb, cuisse, mollet, ampleur=1., plus=()):
    """Liste des formes MakeHuman et de leur dose. `poids` : mélange des corps de base ; `epaules` : plus larges (+) ou plus étroites (-)."""
    m = [("macrodetails/caucasian-male-young", .6), ("macrodetails/african-male-young", .4)] + [(f"macrodetails/universal-male-young-{n}", k) for n, k in poids.items()]
    m += [("torso/torso-muscle-pectoral-incr", pec), ("torso/torso-muscle-dorsi-incr", dos), ("torso/torso-vshape-incr", v), ("torso/torso-scale-depth-incr", prof), ("torso/measure-shoulder-dist-" + ("incr" if epaules > 0 else "decr"), abs(epaules)), ("stomach/stomach-tone-incr", tonus),
          ("neck/neck-scale-horiz-incr", cou), ("neck/neck-scale-depth-incr", .7 * cou), ("neck/neck-back-scale-depth-incr", .85 * cou), ("buttocks/buttocks-volume-incr", fessiers)]
    return m + [(f"{d}/{c}-{n}", k) for c in "lr" for d, n, k in (
        ("arms", "upperarm-muscle-incr", bras), ("arms", "upperarm-shoulder-muscle-incr", delto), ("arms", "lowerarm-muscle-incr", avb), ("arms", "upperarm-scale-depth-incr", .20 * ampleur), ("arms", "lowerarm-scale-horiz-incr", .15 * ampleur),
        ("legs", "upperleg-muscle-incr", cuisse), ("legs", "lowerleg-muscle-incr", mollet), ("legs", "upperleg-scale-horiz-incr", .15 * ampleur), ("legs", "upperleg-scale-depth-incr", .20 * ampleur))] + list(plus)
MM, MG, MS, NN, NS = "maxmuscle-averageweight", "maxmuscle-maxweight", "maxmuscle-minweight", "averagemuscle-averageweight", "averagemuscle-minweight"
CORPS = {
    "confirme": carrure({MM: .72, NN: .20, MG: .08}, .45, .40, .15, .20, -.35, .8, .35, .30, .70, .45, .70, .80, .80),
    "naturel": carrure({NN: .75, MM: .25}, .20, .15, .05, .05, -.20, .5, .10, .15, .30, .20, .30, .35, .40, .3),
    "fin": carrure({NS: .45, NN: .30, MS: .25}, .25, .20, .15, 0, -.25, .8, 0, .15, .35, .30, .35, .35, .40, 0),
    "sec": carrure({MS: .55, MM: .45}, .45, .45, .30, .05, -.15, 1, .20, .30, .70, .55, .70, .70, .75, .4),
    "nageur": carrure({MM: .50, MS: .30, NN: .20}, .35, .70, .60, .05, .20, .9, .25, .20, .50, .55, .50, .40, .50, .4),
    "massif": carrure({MM: .70, MG: .30}, .75, .70, .35, .35, 0, .8, .60, .40, 1., .80, .95, 1., .95, 1.5),
    "culturiste": carrure({MM: .85, MG: .15}, 1., 1., .85, .35, .35, 1, .70, .45, 1.2, 1.15, 1.1, 1.15, 1.05, 1.8),
    "trapu": carrure({MG: .55, MM: .45}, .60, .60, -.0, .55, .10, .2, .80, .55, .90, .70, .95, 1.05, .95, 1.9, plus=[("torso/measure-waist-circ-incr", .35)]),
}
# Corps enrobés : plus de graisse, taille moins creusée, muscles moins découpés
NG = "averagemuscle-maxweight"
gras = lambda k: [(f"{d}/{c}-{n}-fat-incr", k) for c in "lr" for d, n in (("arms", "upperarm"), ("arms", "lowerarm"), ("legs", "upperleg"), ("legs", "lowerleg"))]
CORPS["enrobe-1"] = carrure({MM: .48, MG: .27, NN: .15, NG: .10}, .35, .30, .08, .20, -.30, .40, .30, .30, .55, .40, .55, .65, .65, .8, plus=gras(.10) + [("torso/measure-waist-circ-incr", .08)])
CORPS["enrobe-2"] = carrure({MM: .32, MG: .33, NN: .10, NG: .25}, .28, .20, 0, .22, -.28, .15, .30, .32, .45, .35, .45, .55, .55, .7, plus=gras(.20) + [("torso/measure-waist-circ-incr", .16)])
CORPS["enrobe-3"] = carrure({MM: .18, MG: .35, NG: .47}, .20, .10, 0, .25, -.25, 0, .30, .35, .35, .30, .35, .45, .45, .6, plus=gras(.32) + [("torso/measure-waist-circ-incr", .26)])
NOM_CORPS = os.environ.get("CORPS", "enrobe-2"); MORPHO = CORPS[NOM_CORPS]
NETTETE = {"enrobe-1": .75, "enrobe-2": .52, "enrobe-3": .34}.get(NOM_CORPS, 1.)                      # découpe des muscles : relief et dessin

# Visage : « sans » (tête lisse de mannequin, sans cheveux : celle de l'app) ou « neutre » (traits sobres, mâchoire, pommettes et arcades marquées)
VISAGE = os.environ.get("VISAGE", "sans")
TRAITS = [("head/head-square", .22), ("head/head-fat-decr", .4), ("chin/chin-width-incr", .3), ("chin/chin-bones-incr", .6), ("chin/chin-prominent-incr", .3), ("eyebrows/eyebrows-trans-forward", .4),
          ("nose/nose-scale-horiz-decr", .3), ("nose/nose-flaring-decr", .35), ("mouth/mouth-lowerlip-volume-decr", .35), ("mouth/mouth-upperlip-volume-decr", .25), ("mouth/mouth-angles-up", .25)]
TRAITS += [(f"{d}/{c}-{n}", k) for c in "lr" for d, n, k in (("cheek", "cheek-bones-incr", .6), ("cheek", "cheek-volume-decr", .12), ("eyes", "eye-corner2-up", .45), ("eyes", "eye-height2-incr", .35))]

def rot(axe, ang):
    x, y, z = u(np.asarray(axe, float)); c, s = np.cos(ang), np.sin(ang); M = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * M + (1 - c) * M @ M
def base(t, f): t = u(t); f = u(f - (f @ t) * t); return np.stack([t, f, np.cross(t, f)], 1)
def tourne(a, b):
    """Plus petite rotation amenant a sur b."""
    a, b = u(a), u(b); ax = np.cross(a, b); s = np.linalg.norm(ax); return np.eye(3) if s < 1e-7 else rot(ax, np.arctan2(s, a @ b))
def fraction(R, k):
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)); return np.eye(3) if a < 1e-6 else rot(A(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]), a * k)

def lire(rep):
    V, F, G, g, UV, FU = [], [], [], "", [], []
    for l in open(os.path.join(rep, "3dobjs/base.obj")):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("vt "): UV.append([float(x) for x in l.split()[1:3]])
        elif l.startswith("g "): g = l.split()[1]
        elif l.startswith("f "): F.append([int(x.split("/")[0]) - 1 for x in l.split()[1:]]); FU.append([int(x.split("/")[1]) - 1 for x in l.split()[1:]]); G.append(g)
    V = np.array(V)
    corps_ = sorted({i for f, g in zip(F, G) if g == "body" for i in f})
    def former(liste):
        for nom, k in liste:
            for l in gzip.open(os.path.join(rep, "targets", nom + ".target.gz"), "rt"):
                q = l.split()
                if len(q) >= 4 and q[0][0] != "#": V[int(q[0])] += k * A(*map(float, q[1:4]))
    former(MORPHO); b = V[corps_][:, [0, 2, 1]]; former(TRAITS if VISAGE != "sans" else []); V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)      # la taille se règle avant les traits : le visage ne change pas le corps
    e = 1.80 / (b[:, 2].max() - b[:, 2].min()); V = (V - A(0, 0, b[:, 2].min())) * e
    cubes = {}
    for f, g in zip(F, G):
        if g.startswith("joint"): cubes.setdefault(g, set()).update(f)
    rig = json.load(open(os.path.join(rep, "rigs/standard/rig.default.json"))); rig = rig.get("bones", rig); W = json.load(open(os.path.join(rep, "rigs/standard/weights.default.json")))["weights"]
    def pt(d):
        s = d["strategy"]; return V[list(cubes[d["cube_name"]])].mean(0) if s == "CUBE" else V[d["vertex_indices"]].mean(0) if s == "MEAN" else V[d["vertex_index"]]
    J = {n: pt(b["head"]) for n, b in rig.items()}; Q = {n: pt(b["tail"]) for n, b in rig.items()}
    return V, F, G, rig, W, J, Q, np.array(UV), FU

def poser_repos(V, rig, W, J, Q):
    """Amène le corps dans notre pose de repos : bras tendus à 45°, pieds droit devant, poings fermés autour d'une barre."""
    R = {}
    for c, k in (("L", 1), ("R", -1)):
        m = A(k, 1, 1); n = lambda x: f"{x}.{c}"; d, o = D45 * m, O45 * m
        S, E, P = J[n("upperarm01")], J[n("lowerarm01")], J[n("wrist")]
        pli = (P - E) - ((P - E) @ u(E - S)) * u(E - S); pli2 = -((E - S) - ((E - S) @ u(P - E)) * u(P - E))
        R[n("upperarm01")] = base(d, AV) @ base(E - S, pli).T; R[n("upperarm02")] = R[n("upperarm01")]; R[n("shoulder01")] = fraction(R[n("upperarm01")], .45)
        R[n("lowerarm01")] = base(d, AV) @ base(P - E, pli2).T
        mcp = {i: J[n(f"finger{i}-1")] for i in range(2, 6)}
        H = base(d, AV) @ base((mcp[3] + mcp[4]) / 2 - P, mcp[2] - mcp[5]).T
        R[n("lowerarm02")] = fraction(H @ R[n("lowerarm01")].T, .5) @ R[n("lowerarm01")]
        R[n("wrist")] = H; paume = -o
        for i in range(2, 6):
            f = [J[n(f"finger{i}-{q}")] for q in (1, 2, 3)] + [Q[n(f"finger{i}-3")]]
            for q, (dirs, ang) in enumerate(zip((f[1] - f[0], f[2] - f[1], f[3] - f[2]), CROCHET[i])):
                a = np.radians(ang); cible = np.cos(a) * d + np.sin(a) * paume + (EVENTAIL[i] * AV if CROCHET is not POING[0] else 0)      # phalange dans le plan du crochet ; main ouverte : doigts en éventail
                R[n(f"finger{i}-{q + 1}")] = tourne(H @ dirs, cible) @ H
        f = [J[n(f"finger1-{q}")] for q in (1, 2, 3)] + [Q[n("finger1-3")]]
        for q, (a_, b_, c_) in enumerate(POUCE):
            R[n(f"finger1-{q + 1}")] = tourne(H @ (f[q + 1] - f[q]), a_ * d + b_ * paume + c_ * AV) @ H
        # jambes : verticales, genoux dans l'axe, pieds droit devant
        h, g, a = J[n("upperleg01")], J[n("lowerleg01")], J[n("foot")]
        R[n("upperleg01")] = R[n("upperleg02")] = tourne(g - h, A(k * .035, 0, -1)); L = tourne(a - g, A(k * .005, .03, -1))
        orteil = J[n("toe2-1")] - a; pied = L @ orteil; lacet = np.arctan2(pied[0], -pied[1]); Z = rot((0, 0, 1), -lacet)
        R[n("lowerleg01")] = L; R[n("lowerleg02")] = fraction(Z, .4) @ L; R[n("foot")] = Z
    G, T = {}, {}
    def glob(n):
        if n in G: return
        p = rig[n]["parent"]
        if p: glob(p)
        G[n] = R.get(n, G[p] if p else np.eye(3)); T[n] = T[p] + G[p] @ (J[n] - J[p]) if p else J[n]
    for n in rig: glob(n)
    X, som = np.zeros_like(V), np.zeros(len(V))
    for n, l in W.items():
        l = np.array(l)
        if not len(l): continue
        i, w = l[:, 0].astype(int), l[:, 1]; X[i] += w[:, None] * ((V[i] - J[n]) @ G[n].T + T[n]); som[i] += w
    ok = som > .01; X[ok] /= som[ok, None]; X[~ok] = V[~ok]
    X = X - A(0, 0, 0); return X, T, G
CROCHET = {2: (52, 128, 186), 3: (55, 132, 192), 4: (57, 134, 194), 5: (58, 132, 188)}     # angles cumulés des phalanges
POUCE = ((.80, .55, .42), (.62, .80, -.10), (.20, .72, -.62))                                # directions : vers les doigts, vers la paume, vers l'avant

# ---------- os MakeHuman → nos os ----------
def cible_os(n):
    c = {"L": "G", "R": "D"}.get(n[-1], "") if "." in n else ""; b = n.split(".")[0]
    if b in ("root", "pelvis", "spine05"): return {"bassin": 1}
    if b in ("spine04", "spine03"): return {"lombes": 1}
    if b in ("spine02", "spine01", "clavicle", "breast"): return {"thorax": 1}
    if b == "shoulder01": return {"thorax": .55, "bras" + c: .45}
    if b.startswith("neck"): return {"cou": 1}
    if b.startswith("upperarm"): return {"bras" + c: 1}
    if b == "lowerarm01": return {"avb" + c: 1}
    if b == "lowerarm02": return {"torsion" + c: 1}
    if b in ("wrist",) or b.startswith(("metacarpal", "finger")): return {"main" + c: 1}
    if b.startswith("upperleg"): return {"cuisse" + c: 1}
    if b.startswith("lowerleg"): return {"tibia" + c: 1}
    if b == "foot" or b.startswith("toe"): return {"pied" + c: 1}
    return {"tete": 1}

def lisser(f, n, x, tours, k=.5):
    import scipy.sparse as sp
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); M = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); M.data[:] = 1
    M = sp.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(tours): x = (1 - k) * x + k * (M @ x)
    return x
def normales(v, f):
    g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, f[:, i], g)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def subdiviser(X, F, W, niveaux, uv):
    """Catmull-Clark par Blender ; les poids suivent, rangés dans des attributs."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("b"); me.from_pydata(X.tolist(), [], F); m = W.shape[1]; W3 = np.pad(W, ((0, 0), (0, -m % 3)))
    for i in range(0, W3.shape[1], 3): me.attributes.new(f"w{i}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", W3[:, i:i + 3].astype(np.float32).ravel())
    me.uv_layers.new(name="uv").data.foreach_set("uv", uv.astype(np.float32).ravel())
    o = bpy.data.objects.new("b", me); bpy.context.collection.objects.link(o); s = o.modifiers.new("s", "SUBSURF"); s.levels = niveaux; s.subdivision_type = "CATMULL_CLARK"
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n = len(e.vertices)
    v = np.empty(n * 3, np.float32); e.vertices.foreach_get("co", v); t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get("vertices", t); w = []
    lt = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get("loops", lt); lu = np.empty(len(e.loops) * 2, np.float32); e.uv_layers["uv"].data.foreach_get("uv", lu)
    for i in range(0, W3.shape[1], 3): b = np.empty(n * 3, np.float32); e.attributes[f"w{i}"].data.foreach_get("vector", b); w.append(b.reshape(-1, 3))
    return v.reshape(-1, 3).astype(float), t.reshape(-1, 3).astype(np.int64), np.concatenate(w, 1)[:, :m].astype(float), lu.reshape(-1, 2)[lt].reshape(-1, 3, 2)

# Têtes de mannequin. crane, visage : rayons ; machoire : (demi-largeur sous l'oreille, demi-largeur du menton, rayons aux deux bouts, fondu) ; détails facultatifs
TETES = {
    "douce": dict(visage=(.048, .050, .078), machoire=(.044, .003, .0100, .0125, .052)),
    "oeuf": dict(visage=(.052, .050, .072)),
    "carree": dict(visage=(.055, .051, .072), machoire=(.050, .022, .0125, .0140, .040), menton=.013),
    "fine": dict(crane=(.0715, .094, .0975), visage=(.043, .049, .084), machoire=(.038, .001, .0090, .0110, .050)),
    "ronde": dict(crane=(.0800, .094, .0940), visage=(.058, .052, .064), machoire=(.046, .010, .0110, .0140, .060)),
    "oreilles": dict(visage=(.049, .050, .077), machoire=(.046, .006, .0105, .0130, .048), oreilles=1),
    "nez": dict(visage=(.049, .049, .077), machoire=(.046, .007, .0105, .0130, .046), nez=1, arcade=.6),
    "traits": dict(visage=(.050, .049, .076), machoire=(.048, .011, .0110, .0135, .042), nez=1, arcade=1, yeux=1, oreilles=1),
}
TETE = TETES[os.environ.get("TETE", "oeuf")]
def forme_tete(p, t=None):
    """Tête de mannequin (distance signée, repère centré entre les yeux) : crâne, visage lisse, mâchoire de sous l'oreille à la pointe du menton, cou."""
    t = t or TETE; c, s_ = np.cos(.24), np.sin(.24); d = C.ell(p, A(0, .090, .010), np.eye(3), A(*t.get("crane", (.0765, .095, .0965))))
    d = C.smin(d, C.ell(p, A(0, .034, -.052), (A(1, 0, 0), A(0, c, -s_), A(0, s_, c)), A(*t["visage"])), .055)
    g = p * A(0, 1, 1) + A(1, 0, 0) * np.sqrt(p[:, :1] ** 2 + 1e-5)                                    # symétrique
    if "machoire" in t: l, m, r1, r2, k = t["machoire"]; d = C.smin(d, C.cone(g, A(l, .062, -.062), A(m, .014, -.108), r1, r2), k)
    if "menton" in t: d = C.smin(d, C.cone(g, A(0, .015, -.101), A(t["menton"], .017, -.101), .0160, .0145), .048)
    if "arcade" in t: d = C.smin(d, C.cone(g, A(0, .006, .018), A(.036, .017, .016), .0100, .0085), .012 + .012 * t["arcade"])
    if "yeux" in t: d = -C.smin(-d, C.ell(g, A(.030, -.012, -.002), np.eye(3), A(.017, .0125, .0095)), .016)
    if "nez" in t: d = C.smin(d, C.cone(p, A(0, -.0065, .008), A(0, -.0205, -.036), .0050, .0085), .020)
    if "oreilles" in t: d = C.smin(d, C.ell(g, A(.0765, .086, -.012), (A(.94, .34, 0), A(-.34, .94, 0), A(0, 0, 1)), A(.0060, .0165, .0290)), .010)
    return C.smin(d, C.cone(p, A(0, .104, -.05), A(0, .112, -.24), .054, .062), .030)
def effacer(v, oe, tri):
    """Remplace la tête du modèle par celle de mannequin : chaque point est amené sur la nouvelle surface, vue du centre du crâne."""
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    o = oe * A(0, 1, 1); p = v - o; x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; c = A(0, .088, -.004)
    s = lambda a, b, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a) / (b - a), 0, 1))
    pente = z + .125 - .62 * np.clip(y - .045, 0, .12); m = s(-.022, .012, pente) * (x < .16)                       # du dessous du menton à la nuque
    # la cavité de la bouche descend dans la gorge : reliée à la peau par les seules lèvres, on la replie sur leur ligne
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); libre = ~((x < .045) & (y < .018) & (z > -.10) & (z < -.05)); e = e[libre[e].all(1)]
    lab = connected_components(sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v))), directed=False)[1]
    graine = libre & (x < .035) & (y > .02) & (y < .07) & (z > -.09) & (z < -.05); poche = np.isin(lab, np.unique(lab[graine])); assert poche.sum() < 9000, "cavité mal repérée"
    m[poche] = 1; p[poche] = np.stack([np.clip(p[poche, 0], -.03, .03), np.full(poche.sum(), -.012), np.full(poche.sum(), -.0735)], 1)
    k = np.where(m > 0)[0]; q = p[k] - c; q /= np.linalg.norm(q, axis=1, keepdims=True); a, b = np.zeros(len(k)), np.full(len(k), .30)
    for t in np.linspace(.02, .30, 57): b = np.where((b > .299) & (forme_tete(c + q * t) > 0), t, b)                 # première sortie, puis dichotomie
    a = b - .006
    for _ in range(18): h = (a + b) / 2; dehors = forme_tete(c + q * h[:, None]) > 0; b = np.where(dehors, h, b); a = np.where(dehors, a, h)
    sur = c + q * b[:, None]; n = np.stack([forme_tete(sur + g) - forme_tete(sur - g) for g in np.eye(3) * 1e-3], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
    w = v.copy(); w[k] = o + p[k] + m[k][:, None] * (sur - p[k]); N = np.zeros_like(v); N[k] = n; return w, m, N

def construire(rep, niveaux=2):
    V, F, G, rig, WM, J, Q, UV, FU = lire(rep); X, T, GR = poser_repos(V, rig, WM, J, Q)
    # squelette simplifié
    O = {"bassin": (T["upperleg01.L"] + T["upperleg01.R"]) / 2 + A(0, 0, .03), "lombes": T["spine04"], "thorax": T["spine02"], "cou": T["neck01"], "tete": T["head"]}
    for s, c, k in (("G", "L", 1), ("D", "R", -1)):
        O["bras" + s], O["avb" + s], O["main" + s] = T["upperarm01." + c], T["lowerarm01." + c], T["wrist." + c]; O["torsion" + s] = (O["avb" + s] + O["main" + s]) / 2
        O["cuisse" + s], O["tibia" + s], O["pied" + s] = T["upperleg01." + c], T["lowerleg01." + c], T["foot." + c]
    for a in list(O):                                                                      # symétrie exacte
        if a.endswith("G") : m = (O[a] + O[a[:-1] + "D"] * A(-1, 1, 1)) / 2; O[a] = m; O[a[:-1] + "D"] = m * A(-1, 1, 1)
        elif not a.endswith("D"): O[a] = O[a] * A(0, 1, 1)
    # axe de la barre dans le poing : au creux des doigts repliés
    creux = []
    for i in (2, 3, 4, 5):
        a = T[f"finger{i}-1.L"]; b = T[f"finger{i}-2.L"]; c_ = T[f"finger{i}-3.L"]; e = c_ + GR[f"finger{i}-3.L"] @ (Q[f"finger{i}-3.L"] - J[f"finger{i}-3.L"]); creux.append((a + b + c_ + e) / 4)
    prise = np.mean(creux, 0) - O["mainG"]; print("prise (doigts, paume, avant)", (prise @ D45).round(4), (prise @ -O45).round(4), (prise @ AV).round(4))
    prise = prise - (prise @ AV) * AV
    # maillage du corps seul, poids sur nos os
    Fc = [f for f, g in zip(F, G) if g in ("body", "helper-l-eye", "helper-r-eye")]; us = np.array(sorted({i for f in Fc for i in f})); ix = {o: i for i, o in enumerate(us)}
    W = np.zeros((len(V), len(C.NOMS_OS)))
    for n, l in WM.items():
        l = np.array(l)
        if len(l):
            for b, k in cible_os(n).items(): W[l[:, 0].astype(int), C.NOMS_OS.index(b)] += k * l[:, 1]
    W[W.sum(1) < .01, C.NOMS_OS.index("tete")] = 1; W /= W.sum(1, keepdims=True)
    # les yeux n'ont pas de place dans la texture du corps : vus de face, ils occupent une vignette dans un coin vide (peau.py y dessine l'iris)
    def oeil(q): p = X[q]; c = CO[int(p[:, 0].mean() > 0)]; r = RO; return OEIL * np.stack([.5 + .48 * (p[:, 0] - c[0]) / r, .5 + .48 * (p[:, 2] - c[2]) / r], 1)
    CO = []
    for g_ in ("helper-r-eye", "helper-l-eye"): i_ = sorted({i for f_, g in zip(F, G) if g == g_ for i in f_}); CO.append((X[i_].min(0) + X[i_].max(0)) / 2); RO = np.ptp(X[i_][:, 0]) / 2
    cage = [[ix[i] for i in q] for q in Fc]; uvc = np.concatenate([UV[q] if g == "body" else oeil(p_) for q, p_, g in zip(FU, F, G) if g in ("body", "helper-l-eye", "helper-r-eye")]); nc = len(us)
    v, f, W, uvf = subdiviser(X[us], cage, W[us], niveaux, uvc)
    lisse = np.zeros(len(v)); Nl = np.zeros_like(v)
    if VISAGE == "sans": v, lisse, Nl = effacer(v, CO[1], f)
    I = C.NOMS_OS.index; poids = lambda *n: W[:, [I(a) for a in n]].sum(1)
    # ---- atlas : chaque point ramené dans l'ancien repère, posé sur l'ancienne surface
    vieux = {n: p.astype(float) for n, (_, p) in C.OS.items()}; q = np.zeros_like(v); ez = (vieux["brasG"][2] - vieux["cuisseG"][2]) / (O["brasG"][2] - O["cuisseG"][2]); ex = vieux["brasG"][0] / O["brasG"][0]
    for n in C.NOMS_OS:
        w = poids(n)[:, None]
        if n in ("bassin", "lombes", "thorax", "cou", "tete"): x = np.stack([v[:, 0] * ex, v[:, 1] - O["thorax"][1] + .02, (v[:, 2] - O["cuisseG"][2]) * ez + vieux["cuisseG"][2]], 1)
        else:
            suite = {"bras": "avb", "avb": "main", "torsion": "main", "main": None, "cuisse": "tibia", "tibia": "pied", "pied": None}[n[:-1]]; ax = D45 * (A(1, 1, 1) if n[-1] == "G" else A(-1, 1, 1)); L = 1.
            if n[:-1] in ("cuisse", "tibia"): ax = u(O[suite + n[-1]] - O[n])
            if suite: L = np.linalg.norm(vieux[suite + n[-1]] - vieux[n]) / np.linalg.norm(O[suite + n[-1]] - O[n])
            d = v - O[n]; t = d @ ax; ax2 = u(vieux[suite + n[-1]] - vieux[n]) if suite else ax; x = vieux[n] + (t * L)[:, None] * ax2 + (d - t[:, None] * ax)
        q += w * x
    for _ in range(8): d = C.champ(q); q = q - .8 * np.clip(d, -.03, .03)[:, None] * C.normales(q)
    p = q.astype(np.float32).copy(); p[:, 0] = np.abs(p[:, 0]); e = np.stack([C._ev(p, pr) for z, k, pr in C.F], 0); zp = np.array([z for z, k, pr in C.F]); e[zp == 0] += .024
    par = np.stack([e[zp == z].min(0) if (zp == z).any() else np.full(len(v), 1e3) for z in range(len(C.ZONES))]); par = lisser(f, len(v), np.minimum(par, .2).T, 40).T; o = np.argsort(par, 0)[:2]; ea = np.take_along_axis(par, o, 0)
    zone = o[0]
    # ---- relief : un sillon là où deux muscles se touchent, un léger galbe au milieu
    e = lisser(f, len(v), np.minimum(e, .2).T, 5).T; s2 = np.sort(e, 0)[:2]; sillon = np.exp(-((s2[1] - s2[0]) / .0055) ** 2) * np.clip((.02 - s2[0]) / .008, 0, 1); galbe = np.clip((s2[1] - s2[0]) / .03, 0, 1) * (zone > 0)
    libre = 1 - np.clip(poids("mainG", "mainD", "piedG", "piedD", "tete") * 1.5, 0, 1); n = normales(v, f)
    dep = lisser(f, len(v), (RELIEF * NETTETE * np.where(np.isin(zone, [C.Z["abdos"], C.Z["obliques"], C.Z["lombaires"]]), 1.5, 1.) * (.55 * galbe - 1. * sillon)) * libre, 3); v = v + dep[:, None] * n
    # ---- short moulant : même surface, tendue sur les plis et à peine épaissie ; sa couleur est dans la texture
    haut, bas = O["cuisseG"][2] + .135, O["cuisseG"][2] - .125; bras_ = poids("brasG", "brasD", "avbG", "avbD", "torsionG", "torsionD", "mainG", "mainD") > .3
    dedans = np.minimum(haut - v[:, 2], v[:, 2] - bas) * ~bras_; tendu = np.clip(dedans / .02, 0, 1)[:, None]
    for _ in range(30): v = v + .5 * tendu * (lisser(f, len(v), v, 1, 1.) - v)
    v = v + .0022 * np.clip(dedans / .003, 0, 1)[:, None] * normales(v, f)
    # ---- ce qu'il faut pour dessiner la peau (peau.py) : distances aux muscles, position dans l'atlas, creux et bosses
    n = normales(v, f); creux = [((lisser(f, len(v), v, t) - v) * n).sum(1) for t in (4, 16, 60)]
    loin = v - CO[1]; joue = np.exp(-((np.abs(v[:, 0]) - .062) / .022) ** 2 - ((loin[:, 1] - .055) / .032) ** 2 - ((loin[:, 2] + .055) / .034) ** 2) if VISAGE != "sans" else 0 * lisse      # joues unies : le maillage y laisse une marque
    creux = [a * (1 - np.maximum(lisse, np.clip(1.6 * joue, 0, 1))) for a in creux]; n = n * (1 - lisse[:, None]) + Nl * lisse[:, None]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    peau_ = e[zp == 0].min(0); em = np.concatenate([e[zp > 0], peau_[None]]); em = lisser(f, len(v), em.T, 60)      # contours arrondis
    s = np.sort(W, 1)[:, -4][:, None]; W = np.where(W >= s, W, 0); W /= W.sum(1, keepdims=True)
    sol = v[:, 2].min(); v[:, 2] -= sol
    for a in O: O[a] = O[a] - A(0, 0, sol)
    # version légère : la cage d'origine, posée sur la surface finie (les premiers sommets de la subdivision sont les siens)
    coin = np.cumsum([0] + [len(q) for q in cage]); tri = [(o, o + a, o + a + 1) for q, o in zip(cage, coin) for a in range(1, len(q) - 1)]; plat = np.array([i for q in cage for i in q]); tri = np.array(tri)
    return dict(v=v.astype(np.float32), f=f, n=n.astype(np.float32), uvf=uvf.astype(np.float32), z=zone, W=W.astype(np.float32), dist=em.astype(np.float32), atlas=lisser(f, len(v), q, 14).astype(np.float32), creux=np.stack(creux, 1).astype(np.float32),
                libre=libre.astype(np.float32), short=np.where(bras_, -1., np.minimum(haut - v[:, 2] - sol, v[:, 2] + sol - bas)).astype(np.float32), nc=nc, nettete=NETTETE, sans=VISAGE == "sans", yeux=(CO[1] - A(0, 0, sol)).astype(np.float32), cf=plat[tri], cuv=uvc[tri].astype(np.float32)), O, prise
def mains_ouvertes(rep, d, O):
    """Même corps, mains à plat : écart de chaque sommet de la cage légère (nul hors des mains). Ajoute aussi les points d'appui de chaque os."""
    global CROCHET, POUCE
    V, F, G, rig, WM, J, Q, UV, FU = lire(rep); Fc = [f for f, g in zip(F, G) if g in ("body", "helper-l-eye", "helper-r-eye")]; us = np.array(sorted({i for f in Fc for i in f})); ix = {o: i for i, o in enumerate(us)}
    cage = [[ix[i] for i in q] for q in Fc]; uv = np.concatenate([UV[q] for q, g in zip(FU, G) if g == "body"] + [np.zeros((sum(len(f) for f, g in zip(F, G) if g.startswith("helper-") and g[7:] in ("l-eye", "r-eye")), 2))]); nc = int(d["nc"]); R = []
    for g in ((CROCHET, POUCE), (DOIGTS_PLATS, POUCE_PLAT)): CROCHET, POUCE = g; X = poser_repos(V, rig, WM, J, Q)[0]; v, f, _, _ = subdiviser(X[us], cage, np.zeros((len(us), 3)), 2, uv); R.append((v, normales(v, f)))
    CROCHET, POUCE = POING; m = d["W"][:nc][:, [C.NOMS_OS.index("mainG"), C.NOMS_OS.index("mainD")]].sum(1) > .02; e = R[1][0][:nc] - R[0][0][:nc]; ecart = (d["v"][:nc] - R[0][0][:nc])[m]
    print("mains : corps retrouvé à", (np.ptp(ecart, axis=0) * 1000).round(2), "mm ; plus grand écart hors des mains", round(float(np.linalg.norm(e[~m], axis=1).max() * 1000), 2), "mm"); e[~m] = 0
    d["ouv"], d["ouvn"] = e.astype(np.float32), np.where(m[:, None], R[1][1][:nc], d["n"][:nc]).astype(np.float32)
    # points d'appui : l'enveloppe de chaque os, pour poser le corps au sol sans maillage
    from scipy.spatial import ConvexHull
    q = d["v"][:nc].astype(float); W = d["W"][:nc]; som = W.argmax(1); P = {}
    for i, n in enumerate(C.NOMS_OS):
        w = (som == i) & (W[:, i] > .55)
        for nom, x in [(n, q)] + ([(n.replace("main", "paume"), q + e)] if n.startswith("main") else []):
            x = x[w]
            if len(x) > 8: x = x[ConvexHull(x).vertices]; D = np.random.RandomState(0).normal(size=(160, 3)); P[nom] = x[np.unique((x @ D.T).argmax(0))].round(4).tolist()
    return P
POING = (CROCHET, POUCE)
EVENTAIL = {2: .11, 3: .02, 4: -.07, 5: -.18}; DOIGTS_PLATS = {2: (9, 16, 20), 3: (10, 17, 21), 4: (10, 17, 21), 5: (9, 16, 20)}; POUCE_PLAT = ((.70, .22, .68), (.80, .20, .55), (.86, .22, .44))
RELIEF = .0042
OEIL = 1 / 32                                                        # côté de la vignette de l'œil dans la texture

if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "mains":                 # seulement les mains à plat, sur un corps déjà fait
        d = dict(np.load(sys.argv[2])); json.dump(mains_ouvertes(sys.argv[1], d, None), open(os.path.join(ICI, "appuis.json"), "w"), separators=(",", ":")); np.savez(sys.argv[2], **d); sys.exit()
    d, O, prise = construire(sys.argv[1]); json.dump(mains_ouvertes(sys.argv[1], d, O), open(os.path.join(ICI, "appuis.json"), "w"), separators=(",", ":")); np.savez(sys.argv[2], **d)
    json.dump(dict(os={k: np.round(x, 5).tolist() for k, x in O.items()}, prise=np.round(prise, 5).tolist()), open(os.environ.get("SQUELETTE") or os.path.join(ICI, "squelette.json"), "w"), indent=1)
    print(len(d["v"]), "sommets", len(d["f"]), "triangles"); [print(k, x.round(3)) for k, x in O.items() if not k.endswith("D")]
