"""GymCoach — corps du mannequin, version naturelle et massive.

Base : le corps libre de MakeHuman / MPFB (licence CC0, domaine public : usage commercial permis, sans mention obligatoire),
récupéré dans le paquet pip « anny » (dossier data/mpfb2). On règle sa morphologie, on lui ferme les poings,
on ajoute le relief des muscles, un short et des chaussures, puis on le range sur notre squelette simplifié.
Les zones musculaires viennent de l'atlas de corps.py, projeté sur cette nouvelle surface.

usage : python humain.py <dossier mpfb2> <sortie.npz>      → écrit aussi squelette.json (positions des os)
"""
import sys, os, json, gzip, warnings; warnings.filterwarnings("ignore")
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import corps as C
u = lambda v: v / np.linalg.norm(v)
A = lambda *a: np.array(a, float)
AV = A(0, -1, 0); D45, O45 = C.D45.astype(float), C.O45.astype(float)

# ---------- Morphologie : (forme, dose) ----------
K = .92
MORPHO = [("macrodetails/caucasian-male-young", .6), ("macrodetails/african-male-young", .4),
          ("macrodetails/universal-male-young-maxmuscle-averageweight", .75), ("macrodetails/universal-male-young-maxmuscle-maxweight", .25),
          ("torso/torso-muscle-pectoral-incr", K), ("torso/torso-muscle-dorsi-incr", K), ("torso/torso-vshape-incr", .7 * K), ("torso/torso-scale-horiz-incr", .35 * K),
          ("torso/torso-scale-depth-incr", .35 * K), ("stomach/stomach-tone-incr", 1), ("neck/neck-scale-horiz-incr", .7 * K), ("neck/neck-scale-depth-incr", .5 * K),
          ("neck/neck-back-scale-depth-incr", .5 * K), ("buttocks/buttocks-volume-incr", .35 * K), ("head/head-scale-horiz-incr", .25), ("head/head-scale-depth-incr", .25), ("head/head-scale-vert-incr", .25)]
MORPHO += [(f"{d}/{c}-{n}", k * K) for c in "lr" for d, n, k in (
    ("arms", "upperarm-muscle-incr", 1.1), ("arms", "upperarm-shoulder-muscle-incr", 1.1), ("arms", "lowerarm-muscle-incr", 1.), ("arms", "upperarm-scale-depth-incr", .3), ("arms", "lowerarm-scale-horiz-incr", .3),
    ("legs", "upperleg-muscle-incr", 1.1), ("legs", "lowerleg-muscle-incr", 1.), ("legs", "upperleg-scale-horiz-incr", .35), ("legs", "upperleg-scale-depth-incr", .35))]

def rot(axe, ang):
    x, y, z = u(np.asarray(axe, float)); c, s = np.cos(ang), np.sin(ang); M = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * M + (1 - c) * M @ M
def base(t, f): t = u(t); f = u(f - (f @ t) * t); return np.stack([t, f, np.cross(t, f)], 1)
def tourne(a, b):
    """Plus petite rotation amenant a sur b."""
    a, b = u(a), u(b); ax = np.cross(a, b); s = np.linalg.norm(ax); return np.eye(3) if s < 1e-7 else rot(ax, np.arctan2(s, a @ b))
def fraction(R, k):
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)); return np.eye(3) if a < 1e-6 else rot(A(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]), a * k)

def lire(rep):
    V, F, G, g = [], [], [], ""
    for l in open(os.path.join(rep, "3dobjs/base.obj")):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "): g = l.split()[1]
        elif l.startswith("f "): F.append([int(x.split("/")[0]) - 1 for x in l.split()[1:]]); G.append(g)
    V = np.array(V)
    for nom, k in MORPHO:
        for l in gzip.open(os.path.join(rep, "targets", nom + ".target.gz"), "rt"):
            q = l.split()
            if len(q) >= 4 and q[0][0] != "#": V[int(q[0])] += k * A(*map(float, q[1:4]))
    corps_ = sorted({i for f, g in zip(F, G) if g == "body" for i in f}); V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    b = V[corps_]; e = 1.80 / (b[:, 2].max() - b[:, 2].min()); V = (V - A(0, 0, b[:, 2].min())) * e
    cubes = {}
    for f, g in zip(F, G):
        if g.startswith("joint"): cubes.setdefault(g, set()).update(f)
    rig = json.load(open(os.path.join(rep, "rigs/standard/rig.default.json"))); rig = rig.get("bones", rig); W = json.load(open(os.path.join(rep, "rigs/standard/weights.default.json")))["weights"]
    def pt(d):
        s = d["strategy"]; return V[list(cubes[d["cube_name"]])].mean(0) if s == "CUBE" else V[d["vertex_indices"]].mean(0) if s == "MEAN" else V[d["vertex_index"]]
    J = {n: pt(b["head"]) for n, b in rig.items()}; Q = {n: pt(b["tail"]) for n, b in rig.items()}
    return V, F, G, rig, W, J, Q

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
                a = np.radians(ang); cible = np.cos(a) * d + np.sin(a) * paume                     # phalange dans le plan du crochet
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

def subdiviser(X, F, W, niveaux):
    """Catmull-Clark par Blender ; les poids suivent, rangés dans des attributs."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("b"); me.from_pydata(X.tolist(), [], F); m = W.shape[1]; W3 = np.pad(W, ((0, 0), (0, -m % 3)))
    for i in range(0, W3.shape[1], 3): me.attributes.new(f"w{i}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", W3[:, i:i + 3].astype(np.float32).ravel())
    o = bpy.data.objects.new("b", me); bpy.context.collection.objects.link(o); s = o.modifiers.new("s", "SUBSURF"); s.levels = niveaux; s.subdivision_type = "CATMULL_CLARK"
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n = len(e.vertices)
    v = np.empty(n * 3, np.float32); e.vertices.foreach_get("co", v); t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get("vertices", t); w = []
    for i in range(0, W3.shape[1], 3): b = np.empty(n * 3, np.float32); e.attributes[f"w{i}"].data.foreach_get("vector", b); w.append(b.reshape(-1, 3))
    return v.reshape(-1, 3).astype(float), t.reshape(-1, 3).astype(np.int64), np.concatenate(w, 1)[:, :m].astype(float)

def construire(rep, niveaux=2):
    V, F, G, rig, WM, J, Q = lire(rep); X, T, GR = poser_repos(V, rig, WM, J, Q)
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
    v, f, W = subdiviser(X[us], [[ix[i] for i in q] for q in Fc], W[us], niveaux)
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
    zone = o[0]; z2 = o[1]; marge = ea[1] - ea[0]; net = lisser(f, len(v), np.clip((ea[1] - ea[0]) / .007, 0, 1), 2)
    # ---- relief : un sillon là où deux muscles se touchent, un léger galbe au milieu
    e = lisser(f, len(v), np.minimum(e, .2).T, 5).T; s2 = np.sort(e, 0)[:2]; sillon = np.exp(-((s2[1] - s2[0]) / .0055) ** 2) * np.clip((.02 - s2[0]) / .008, 0, 1); galbe = np.clip((s2[1] - s2[0]) / .03, 0, 1) * (zone > 0)
    libre = 1 - np.clip(poids("mainG", "mainD", "piedG", "piedD", "tete") * 1.5, 0, 1); n = normales(v, f)
    dep = lisser(f, len(v), (RELIEF * np.where(np.isin(zone, [C.Z["abdos"], C.Z["obliques"], C.Z["lombaires"]]), 1.5, 1.) * (.55 * galbe - 1. * sillon)) * libre, 3); v = v + dep[:, None] * n
    # ---- tenue : short (coque posée sur le corps) et chaussures
    hab = np.zeros(len(v), int); taille = O["cuisseG"][2] + .135; ourlet = O["cuisseG"][2] - .175
    zf = v[f].mean(1); bras_ = poids("brasG", "brasD", "avbG", "avbD", "torsionG", "torsionD", "mainG", "mainD") > .3
    dans = (zf[:, 2] < taille) & (zf[:, 2] > ourlet) & ~bras_[f].any(1); us = np.unique(f[dans]); re = np.full(len(v), -1); re[us] = np.arange(len(us)); fs = re[f[dans]]; vs = lisser(fs, len(us), v[us], 25)
    bas = np.clip((taille - vs[:, 2]) / (taille - ourlet), 0, 1); nl = lisser(fs, len(us), normales(vs, fs), 12); nl /= np.linalg.norm(nl, axis=1, keepdims=True)
    epais = .0075 + .015 * bas ** 1.6; vs = np.where((np.sum((vs - v[us]) * n[us], 1) < 0)[:, None], v[us] * .6 + vs * .4, vs) + epais[:, None] * nl
    ar = np.sort(np.concatenate([fs[:, [0, 1]], fs[:, [1, 2]], fs[:, [2, 0]]]), 1); ar, nb = np.unique(ar, axis=0, return_counts=True); ar = ar[nb == 1]; bord = np.unique(ar)
    # entrejambe : l'épaisseur du tissu se croiserait entre les cuisses ; on le détend, forme et poids de peau
    pli = np.clip((.085 - np.abs(vs[:, 0])) / .04, 0, 1) * np.clip((O["cuisseG"][2] + .02 - vs[:, 2]) / .05, 0, 1); pli = pli[:, None]; Ws = W[us].copy()
    for _ in range(70): vs = vs + pli * (lisser(fs, len(vs), vs, 1, 1.) - vs) * .6; Ws = Ws + pli * (lisser(fs, len(vs), Ws, 1, 1.) - Ws) * .6
    haut_ = vs[bord, 2] > (taille + ourlet) / 2; vs[bord, 2] = np.where(haut_, taille, ourlet)      # bords nets, puis lissés le long du contour
    vois = np.zeros((len(vs), 3)); nv = np.zeros(len(vs))
    for _ in range(12):
        vois[:] = 0; nv[:] = 0; np.add.at(vois, ar[:, 0], vs[ar[:, 1]]); np.add.at(vois, ar[:, 1], vs[ar[:, 0]]); np.add.at(nv, ar.ravel(), 1); vs[bord] = .5 * vs[bord] + .5 * vois[bord] / nv[bord, None]
    # chaussure moulée sur le pied : enveloppe épaissie et adoucie, semelle plate dessous
    from skimage.measure import marching_cubes; from scipy.spatial import cKDTree; from scipy.ndimage import gaussian_filter
    pi = (poids("piedG", "tibiaG") > .6) & (v[:, 2] < .16); pv, pn = v[pi], n[pi]; pas = .0035; lo, hi = pv.min(0) - .03, pv.max(0) + .03; ax_ = [np.arange(lo[i], hi[i], pas) for i in range(3)]
    gr = np.stack(np.meshgrid(*ax_, indexing="ij"), -1); di, ii = cKDTree(pv).query(gr.reshape(-1, 3), k=4); sd = ((gr.reshape(-1, 3)[:, None] - pv[ii]) * pn[ii]).sum(2).mean(1); sd = np.where(np.abs(sd) < di[:, 0] * .5, np.sign(sd) * di[:, 0], sd).reshape(gr.shape[:3])
    sd = gaussian_filter(np.clip(sd, -.03, .03), 2.6); zg = gr[..., 2]; k0 = int(np.argmin(np.abs(ax_[2] - .022))); plan = sd[:, :, k0:k0 + 1]
    dessus = np.maximum(sd - .0075, np.maximum(zg - (.108 + .10 * np.clip(gr[..., 1] - O["piedG"][1], -.05, .05)), .010 - zg)); semelle_ = np.maximum(np.minimum(plan, sd[:, :, max(k0 - 3, 0):k0 + 1].min(2, keepdims=True)) - .0125, np.maximum(zg - .021, -.004 - zg))
    tout = gaussian_filter(np.minimum(dessus, semelle_), .6); vc, fc, _, _ = marching_cubes(tout, 0, spacing=(pas,) * 3); vc = vc + lo; hc = np.where(vc[:, 2] < .0205, C.Z["semelle"], C.Z["chaussure"]); vc = lisser(fc, len(vc), vc, 2)
    if np.einsum("ij,ij->", vc[fc[:, 0]], np.cross(vc[fc[:, 1]], vc[fc[:, 2]])) < 0: fc = fc[:, ::-1]
    garde = ~((v[:, 2] < .092) & (poids("piedG", "piedD") > .4)); f = f[garde[f].all(1)]      # le pied nu disparaît sous la chaussure
    mince = np.zeros(len(v), bool); mince[us] = True; v = v - (mince * np.clip((taille - .012 - v[:, 2]) / .01, 0, 1) * np.clip((v[:, 2] - ourlet - .012) / .01, 0, 1) * .006)[:, None] * n      # le corps se retire sous le tissu
    f = f[~((mince[f]).all(1) & (v[f][:, :, 2] < taille - .03).all(1) & (v[f][:, :, 2] > ourlet + .05).all(1))]
    Wp = np.zeros((len(vc), W.shape[1])); Wg = Wp.copy(); Wg[:, I("piedG")] = 1; Wd = Wp.copy(); Wd[:, I("piedD")] = 1
    N = len(v); M = len(vs); vf = np.concatenate([v, vs, vc, vc * A(-1, 1, 1)]); ff = np.concatenate([f, fs + N, fc + N + M, fc[:, ::-1] + N + M + len(vc)])
    W = np.concatenate([W, Ws, Wg, Wd]); zone = np.concatenate([zone, zone[us], np.zeros(2 * len(vc), int)]); net = np.concatenate([net, net[us], np.zeros(2 * len(vc))]); z2 = np.concatenate([z2, z2[us], np.zeros(2 * len(vc), int)]); marge = np.concatenate([marge, marge[us], np.zeros(2 * len(vc))])
    hab = np.concatenate([hab, np.full(M, C.Z["short"]), hc, hc])
    ut = np.unique(ff); re = np.full(len(vf), -1); re[ut] = np.arange(len(ut)); ff = re[ff]; vf, W, zone, net, hab, z2, marge = vf[ut], W[ut], zone[ut], net[ut], hab[ut], z2[ut], marge[ut]
    s = np.sort(W, 1)[:, -4][:, None]; W = np.where(W >= s, W, 0); W /= W.sum(1, keepdims=True)
    sol = vf[:, 2].min(); vf[:, 2] -= sol
    for a in O: O[a] = O[a] - A(0, 0, sol)
    return dict(v=vf.astype(np.float32), f=ff, n=normales(vf, ff).astype(np.float32), z=zone, net=net.astype(np.float32), z2=z2, marge=marge.astype(np.float32), hab=hab, W=W.astype(np.float32)), O, prise
RELIEF = .0042

if __name__ == "__main__":
    d, O, prise = construire(sys.argv[1]); np.savez(sys.argv[2], **d)
    json.dump(dict(os={k: np.round(x, 5).tolist() for k, x in O.items()}, prise=np.round(prise, 5).tolist()), open(os.path.join(ICI, "squelette.json"), "w"), indent=1)
    print(len(d["v"]), "sommets", len(d["f"]), "triangles"); [print(k, x.round(3)) for k, x in O.items() if not k.endswith("D")]
