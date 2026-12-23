"""Option 2 : écrit 3d/mannequin.glb (corps + squelette + matériel + mouvements) pour three.js.
usage : python exporter.py corps.npz [triangles]     (corps.npz : écrit par humain.py)"""
import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, corps as C, mouvements as M, materiel as K
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, "..", "..", "3d", "mannequin.glb")
gl = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)     # z en haut → y en haut
CH = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)

def leger(d, cible):
    """Version pour téléphone : peu de triangles, mais les normales et les creux du corps détaillé."""
    import fast_simplification as fs
    from scipy.spatial import cKDTree
    import bpy  # noqa : rend mathutils disponible
    from mathutils.bvhtree import BVHTree
    # le short, fin et replié à l'entrejambe, se déchire si on l'allège autant que la peau : il garde sa propre part
    court = d["hab"][d["f"][:, 0]] == C.Z["short"]; part = 6000; L = []; o = 0
    for g, t in ((d["f"][~court], cible - part), (d["f"][court], part)):
        q, g = np.unique(g, return_inverse=True); vv, ff = fs.simplify(d["v"][q], g.reshape(-1, 3).astype(np.int32), target_count=t, agg=4); L.append((vv, ff + o, np.full(len(vv), len(L)))); o += len(vv)
    v, f, lot = (np.concatenate(x) for x in zip(*L)); v, f = v.astype(np.float32), f.astype(np.int64)
    # voisin le plus proche, dans la même matière et du même côté de la surface
    g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, f[:, i], g)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); di, ii = cKDTree(d["v"]).query(v, k=12); accord = (d["n"][ii] * n[:, None]).sum(2) - 2. * ((d["hab"][ii] == C.Z["short"]) != (lot[:, None] == 1)); j = ii[np.arange(len(v)), np.argmin(di + (accord < .5) * .05, 1)]
    r = {k: d[k][j] for k in ("z", "z2", "marge", "hab", "W")}
    # normales : moyenne des voisins, puis relief accentué (écart à la forme lissée), sinon les muscles s'effacent en petit
    import humain as H
    doux = H.lisser(d["f"], len(d["v"]), d["n"].astype(float), 40); vif = d["n"] + .9 * (d["n"] - doux); w = np.where(accord > .5, 1 / (di + .002), 1e-6)[:, :6, None]
    r["n"] = (vif[ii[:, :6]] * w).sum(1); r["n"] /= np.linalg.norm(r["n"], axis=1, keepdims=True)
    arbre = BVHTree.FromPolygons(d["v"][::1].tolist(), d["f"].tolist()); rng = np.random.RandomState(1); ao = np.zeros(len(v)); R = 40
    s = rng.normal(size=(R, 3)); s /= np.linalg.norm(s, axis=1, keepdims=True)
    for i, (p, m) in enumerate(zip(v, r["n"])):
        o = p + m * .003; c = 0.
        for q in s:
            q = m + q * .98; h = arbre.ray_cast(o.tolist(), q.tolist(), .16)[3]; c += 1 if h is None else (h / .16) ** .8
        ao[i] = c / R
    return dict(v=v, f=f, ao=np.clip((ao - .25) / .75, 0, 1), **r)
d = leger(dict(np.load(sys.argv[1])), int(sys.argv[2]) if len(sys.argv) > 2 else 30000)
blob = bytearray(); vues, acc = [], []
def ajoute(a, comp, typ, norm=False, cible=None, bornes=False, pas=0):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); w = dict(buffer=0, byteOffset=o, byteLength=len(blob) - o)
    if cible: w["target"] = cible
    if pas: w["byteStride"] = pas
    vues.append(w); r = dict(bufferView=len(vues) - 1, componentType=comp, count=len(a), type=typ)
    if norm: r["normalized"] = True
    if bornes: r["min"], r["max"] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
    acc.append(r); return len(acc) - 1
def pad(a, n): return np.concatenate([a, np.zeros((len(a), n - a.shape[1]), a.dtype)], 1)
def positions(p):                                                   # 16 bits sur ±2 m : pas de 0,06 mm
    q = pad(np.round(p / 2 * 32767).astype(np.int16), 4); i = ajoute(q, 5122, "VEC3", True, 34962, pas=8)
    acc[i]["min"], acc[i]["max"] = q[:, :3].min(0).tolist(), q[:, :3].max(0).tolist(); return i
def norm8(n): return ajoute(pad(np.round(n * 127).astype(np.int8), 4), 5120, "VEC3", True, 34962, pas=4)
def octets(a, norm): return ajoute(a.astype(np.uint8), 5121, "VEC4", norm, 34962, pas=4)
def indices(f):
    f = f.ravel(); g = f.max() > 65535; return ajoute(f.astype(np.uint32 if g else np.uint16), 5125 if g else 5123, "SCALAR", cible=34963)

noeuds, mailles = [], []
# squelette : au repos toutes les rotations sont nulles
for n in C.NOMS_OS:
    p, x = C.OS[n]; noeuds.append(dict(name=n, translation=gl(M.REPOS[n] - (M.REPOS[p] if p else 0)).astype(float).round(5).tolist(), children=[]))
for i, n in enumerate(C.NOMS_OS):
    p = C.OS[n][0]
    if p: noeuds[C.NOMS_OS.index(p)]["children"].append(i)
for x in noeuds:
    if not x["children"]: del x["children"]
# le maillage est quantifié sur ±2 m : la matrice inverse de repos remet à l'échelle
ibm = np.zeros((len(C.NOMS_OS), 4, 4), np.float32)
for i, n in enumerate(C.NOMS_OS): ibm[i] = np.diag([2, 2, 2, 1]); ibm[i, 3, :3] = -gl(M.REPOS[n])      # colonnes d'abord
W = d["W"]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w8 = np.floor(w / w.sum(1, keepdims=True) * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
o = np.where(w8 > 0, o, 0)
# par sommet : zone, zone voisine (+ 32 × tenue), distance à leur frontière (0-255 = 0-25 mm), creux
TENUES = ["peau", "short", "chaussure", "semelle"]; tenue = np.array([TENUES.index(C.ZONES[h]) for h in d["hab"]])
info = np.stack([d["z"], d["z2"] + 32 * tenue, np.round(np.clip(d["marge"] / .025, 0, 1) * 255), np.round(d["ao"] * 255)], 1)
mailles.append(dict(name="corps", primitives=[dict(attributes=dict(POSITION=positions(gl(d["v"])), NORMAL=norm8(gl(d["n"])), JOINTS_0=octets(o, False), WEIGHTS_0=octets(w8, True), _INFO=octets(info, False)), indices=indices(d["f"]), material=0)]))
noeuds.append(dict(name="corps", mesh=0, skin=0)); racines = [0, len(noeuds) - 1]
for nom, pieces in K.DECORS.items():
    prims = []
    for mi, m in enumerate(K.MATIERES):
        ps = [p for p in pieces if p[3] == m]
        if not ps: continue
        dec = np.cumsum([0] + [len(p[0]) for p in ps])
        prims.append(dict(attributes=dict(POSITION=positions(gl(np.concatenate([p[0] for p in ps]))), NORMAL=norm8(gl(np.concatenate([p[1] for p in ps])))),
                          indices=indices(np.concatenate([p[2] + k for p, k in zip(ps, dec)])), material=mi + 1))
    mailles.append(dict(name=nom, primitives=prims)); noeuds.append(dict(name=nom, mesh=len(mailles) - 1, scale=[2, 2, 2])); racines.append(len(noeuds) - 1)

def quat(R):
    t = np.trace(R)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + R[i, i] - R[j, j] - R[k, k]) * 2; q = [0] * 4
        q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s; q[3] = (R[k, j] - R[j, k]) / s
    return np.array(q)
anims, scenes = [], {}
for ex, E in M.EXERCICES.items():
    N = round(E["dur"] * 20); T = np.linspace(0, E["dur"], N + 1); Q = {n: [] for n in C.NOMS_OS}; B = []; D = {}
    for t in T:
        P, dec = E["f"](M.avancement(ex, t / E["dur"] * 100)); B.append(gl(P.pos["bassin"]))
        for n in C.NOMS_OS:
            p = C.OS[n][0]; R = P.R[n] if not p else P.R[p].T @ P.R[n]; q = quat(CH @ R @ CH.T)
            if Q[n] and q @ Q[n][-1] < 0: q = -q
            Q[n].append(q)
        for k, (pos, _) in dec.items(): D.setdefault(k, []).append(gl(pos))
    ti = ajoute(T.astype(np.float32), 5126, "SCALAR", bornes=True); S, Ca = [], []
    def piste(noeud, chemin, sortie): S.append(dict(input=ti, output=sortie, interpolation="LINEAR")); Ca.append(dict(sampler=len(S) - 1, target=dict(node=noeud, path=chemin)))
    piste(0, "translation", ajoute(np.array(B, np.float32), 5126, "VEC3"))
    for i, n in enumerate(C.NOMS_OS): piste(i, "rotation", ajoute(np.round(np.array(Q[n]) * 32767).astype(np.int16), 5122, "VEC4", True))
    for k, v in D.items(): piste([x["name"] for x in noeuds].index(next(z for z in E["decor"] if z.startswith(k))), "translation", ajoute(np.array(v, np.float32), 5126, "VEC3"))
    anims.append(dict(name=ex, samplers=S, channels=Ca))
    c = E["camera"]; scenes[ex] = dict(duree=E["dur"], decor=E["decor"], muscles={str(C.Z[k]): p for k, p in E["muscles"].items()},
        eclat=[round(M.intensite(ex, p), 3) for p in range(0, 101, 2)], camera=dict(azimut=c["azimut"], haut=c["haut"], centre=gl(np.array(c["centre"], float)).tolist(), dist=c["dist"] * c.get("serre", 1)))
ibmi = ajoute(ibm.reshape(-1, 16), 5126, "MAT4")
mat = lambda n, c, m, r: dict(name=n, pbrMetallicRoughness=dict(baseColorFactor=[*c, 1], metallicFactor=m, roughnessFactor=r))
g = dict(asset=dict(version="2.0", generator="GymCoach outils/3d"), extensionsUsed=["KHR_mesh_quantization"], extensionsRequired=["KHR_mesh_quantization"], scene=0,
         scenes=[dict(nodes=racines, extras=dict(exercices=scenes, tenues=TENUES))], nodes=noeuds, meshes=mailles, skins=[dict(joints=list(range(len(C.NOMS_OS))), inverseBindMatrices=ibmi)], animations=anims,
         materials=[mat("corps", (1, 1, 1), 0, .55), mat("acier", (.62, .63, .66), 1, .28), mat("caoutchouc", (.018, .018, .02), 0, .55), mat("accent", (.8, .1, .02), 0, .45), mat("sellerie", (.024, .024, .028), 0, .45), mat("chassis", (.11, .11, .12), .7, .4)],
         accessors=acc, bufferViews=vues, buffers=[dict(byteLength=0)])
while len(blob) % 4: blob.append(0)
g["buffers"][0]["byteLength"] = len(blob); j = json.dumps(g, separators=(",", ":"), ensure_ascii=False).encode(); j += b" " * (-len(j) % 4)
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
with open(SORTIE, "wb") as fo:
    fo.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(blob))); fo.write(struct.pack("<II", len(j), 0x4E4F534A)); fo.write(j); fo.write(struct.pack("<II", len(blob), 0x004E4942)); fo.write(blob)
print(len(d["v"]), "sommets", len(d["f"]), "triangles", os.path.getsize(SORTIE) // 1024, "Ko")
