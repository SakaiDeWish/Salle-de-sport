"""Écrit pour three.js : 3d/mannequin.glb (corps et squelette) et 3d/ex/<exercice>.glb (matériel et mouvement de chacun).
usage : python exporter.py corps.npz [exercice…]     (corps.npz : écrit par humain.py ; « - » à sa place : ne refait pas le corps ; sans exercice : tous)"""
import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, corps as C, mouvements as M, materiel as K
ICI = os.path.dirname(os.path.abspath(__file__)); DOSSIER = os.environ.get("SORTIE3D") or os.path.join(ICI, "..", "..", "3d")
gl = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)     # z en haut → y en haut
CH = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)

def leger(d):
    """Version pour téléphone : la cage d'origine du corps (quadrillage régulier), posée sur la surface détaillée ; le dessin est dans la texture."""
    import bpy  # noqa : rend mathutils disponible
    from mathutils.bvhtree import BVHTree
    nc = int(d["nc"]); f, uv = d["cf"].reshape(-1), d["cuv"].reshape(-1, 2); cle, ix, inv = np.unique(np.concatenate([f[:, None], np.round(uv * 65535)], 1).astype(np.int64), axis=0, return_index=True, return_inverse=True)      # un sommet par couture
    s = f[ix]; v, n = d["v"][:nc], d["n"][:nc]; tri = d["cf"]
    rng = np.random.RandomState(1); R = 40; S = rng.normal(size=(R, 3)); S /= np.linalg.norm(S, axis=1, keepdims=True)
    def creux(v, n, ou):
        """Part de ciel vue de chaque point : les creux sont assombris."""
        arbre = BVHTree.FromPolygons(v.tolist(), tri.tolist()); ao = np.zeros(nc)
        for i in ou:
            o = v[i] + n[i] * .004; c = 0.
            for q in S: h = arbre.ray_cast(o.tolist(), (n[i] + q * .98).tolist(), .16)[3]; c += 1 if h is None else (h / .16) ** .8
            ao[i] = c / R
        return np.clip((ao - .25) / .75, 0, 1)
    ao = creux(v, n, range(nc)); main = np.where(np.abs(d["ouv"]).max(1) > 1e-5)[0]; ao2 = ao.copy(); ao2[main] = creux(v + d["ouv"], d["ouvn"], main)[main]
    return dict(v=v[s], n=n[s], W=d["W"][:nc][s], uv=uv[ix], ao=ao[s], ao2=ao2[s], ouv=d["ouv"][s], ouvn=(d["ouvn"] - n)[s], f=inv.reshape(-1, 3))
noeuds, mailles, vues, acc, blob = [], [], [], [], bytearray()
def neuf():
    for l in (noeuds, mailles, vues, acc, blob): l.clear()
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
def creuse(a, ou, comp, norm=False):
    """Écarts nuls presque partout : seuls les sommets `ou` sont écrits."""
    ajoute(ou.astype(np.uint16), 5123, "SCALAR"); acc.pop(); i = len(vues) - 1; ajoute(a[ou], comp, "VEC3"); acc.pop()
    r = dict(componentType=comp, count=len(a), type="VEC3", sparse=dict(count=len(ou), indices=dict(bufferView=i, componentType=5123), values=dict(bufferView=i + 1)), min=a.min(0).tolist(), max=a.max(0).tolist())
    if norm: r["normalized"] = True
    acc.append(r); return len(acc) - 1
def octets(a, norm): return ajoute(a.astype(np.uint8), 5121, "VEC4", norm, 34962, pas=4)
def indices(f):
    f = f.ravel(); g = f.max() > 65535; return ajoute(f.astype(np.uint32 if g else np.uint16), 5125 if g else 5123, "SCALAR", cible=34963)

def quat(R):
    t = np.trace(R)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + R[i, i] - R[j, j] - R[k, k]) * 2; q = [0] * 4
        q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s; q[3] = (R[k, j] - R[j, k]) / s
    return np.array(q)

def squelette():
    # squelette : au repos toutes les rotations sont nulles
    for n in C.NOMS_OS:
        p, x = C.OS[n]; noeuds.append(dict(name=n, translation=gl(M.REPOS[n] - (M.REPOS[p] if p else 0)).astype(float).round(5).tolist(), children=[]))
    for i, n in enumerate(C.NOMS_OS):
        p = C.OS[n][0]
        if p: noeuds[C.NOMS_OS.index(p)]["children"].append(i)
    for x in noeuds:
        if not x["children"]: del x["children"]
mat = lambda n, c, m, r: dict(name=n, pbrMetallicRoughness=dict(baseColorFactor=[*c, 1], metallicFactor=m, roughnessFactor=r))
MATERIAUX = [mat("corps", (1, 1, 1), 0, .55), mat("acier", (.42, .42, .43), 1, .34), mat("caoutchouc", (.022, .022, .023), 0, .6), mat("accent", (.16, .16, .165), 0, .5), mat("sellerie", (.020, .020, .021), 0, .5), mat("chassis", (.20, .20, .205), 0, .5)]
def ecrire(nom, racines, anims=None, extras=None, skins=None):
    while len(blob) % 4: blob.append(0)
    g = dict(asset=dict(version="2.0", generator="GymCoach outils/3d"), extensionsUsed=["KHR_mesh_quantization"], extensionsRequired=["KHR_mesh_quantization"], scene=0, scenes=[dict(nodes=racines, extras=extras or {})], nodes=noeuds,
             meshes=mailles, materials=MATERIAUX, accessors=acc, bufferViews=vues, buffers=[dict(byteLength=len(blob))])
    if anims: g["animations"] = anims
    if skins: g["skins"] = skins
    f = os.path.join(DOSSIER, nom); os.makedirs(os.path.dirname(f), exist_ok=True); j = json.dumps(g, separators=(",", ":"), ensure_ascii=False).encode(); j += b" " * (-len(j) % 4)
    with open(f, "wb") as fo:
        fo.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(blob))); fo.write(struct.pack("<II", len(j), 0x4E4F534A)); fo.write(j); fo.write(struct.pack("<II", len(blob), 0x004E4942)); fo.write(blob)
    return os.path.getsize(f) // 1024

def corps(npz):
    neuf(); d = leger(dict(np.load(npz))); squelette()
    # le maillage est quantifié sur ±2 m : la matrice inverse de repos remet à l'échelle
    ibm = np.zeros((len(C.NOMS_OS), 4, 4), np.float32)
    for i, n in enumerate(C.NOMS_OS): ibm[i] = np.diag([2, 2, 2, 1]); ibm[i, 3, :3] = -gl(M.REPOS[n])      # colonnes d'abord
    W = d["W"]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w8 = np.floor(w / w.sum(1, keepdims=True) * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    o = np.where(w8 > 0, o, 0)
    ou = np.where(np.abs(d["ouv"]).max(1) > 1e-5)[0]                # mains à plat : seconde forme, choisie par l'exercice
    uv = np.stack([d["uv"][:, 0], 1 - d["uv"][:, 1]], 1)
    mailles.append(dict(name="corps", primitives=[dict(attributes=dict(POSITION=positions(gl(d["v"])), NORMAL=norm8(gl(d["n"])), JOINTS_0=octets(o, False), WEIGHTS_0=octets(w8, True),
        TEXCOORD_0=ajoute(np.round(uv * 65535).astype(np.uint16), 5123, "VEC2", True, 34962), _INFO=octets(np.round(np.stack([d["ao"], d["ao2"], d["ao"], d["ao"]], 1) * 255), False)), indices=indices(d["f"]), material=0,
        targets=[dict(POSITION=creuse(np.round(gl(d["ouv"]) / 2 * 32767).astype(np.int16), ou, 5122, True), NORMAL=creuse(gl(d["ouvn"]).astype(np.float32), ou, 5126))])], weights=[0], extras=dict(targetNames=["mains-ouvertes"])))
    noeuds.append(dict(name="corps", mesh=0, skin=0))
    ibmi = ajoute(ibm.reshape(-1, 16), 5126, "MAT4"); print("corps", len(d["v"]), "sommets", len(d["f"]), "triangles", ecrire("mannequin.glb", [0, len(noeuds) - 1], skins=[dict(joints=list(range(len(C.NOMS_OS))), inverseBindMatrices=ibmi)]), "Ko")

def exercice(ex):
    """Matériel et mouvement. Le squelette n'est là que pour nommer les os animés ; l'app garde celui du corps."""
    neuf(); squelette(); E = M.EXERCICES[ex]; racines = [0]; MILIEU, DEJA, anims = {}, {}, []
    for nom in E["decor"]:
        pieces = K.DECORS[nom]
        if (jumeau := DEJA.setdefault(id(pieces), nom)) != nom or (nom[-2:] == "-D" and (jumeau := nom[:-1] + "G") in MILIEU):       # même forme, autre place : le maillage est partagé
            x = next(z for z in noeuds if z["name"] == jumeau); noeuds.append({**x, "name": nom}); racines.append(len(noeuds) - 1); MILIEU[nom] = MILIEU[jumeau]; continue
        prims = []; tout = np.concatenate([p[0] for p in pieces]); milieu = (tout.min(0) + tout.max(0)) / 2 if np.abs(tout).max() > 1.99 else np.zeros(3); pieces = [(p[0] - milieu, *p[1:]) for p in pieces]; MILIEU[nom] = milieu      # plus de 2 m : recentré
        for mi, m in enumerate(K.MATIERES):
            ps = [p for p in pieces if p[3] == m]
            if not ps: continue
            dec = np.cumsum([0] + [len(p[0]) for p in ps])
            prims.append(dict(attributes=dict(POSITION=positions(gl(np.concatenate([p[0] for p in ps]))), NORMAL=norm8(gl(np.concatenate([p[1] for p in ps])))),
                              indices=indices(np.concatenate([p[2] + k for p, k in zip(ps, dec)])), material=mi + 1))
        mailles.append(dict(name=nom, primitives=prims)); noeuds.append(dict(name=nom, mesh=len(mailles) - 1, scale=[2, 2, 2], translation=gl(milieu).tolist())); racines.append(len(noeuds) - 1)

    N = round(E["dur"] * 20); T = np.linspace(0, E["dur"], N + 1); Q = {n: [] for n in C.NOMS_OS}; B = []; D = {}; EP = {"brasG": [], "brasD": []}
    for t in T:
        P, dec = E["f"](M.avancement(ex, t / E["dur"] * 100)); B.append(gl(P.pos["bassin"]))
        for n in EP: EP[n].append(gl(P.R["thorax"].T @ (P.pos[n] - P.pos["thorax"])))
        for n in C.NOMS_OS:
            p = C.OS[n][0]; R = P.R[n] if not p else P.R[p].T @ P.R[n]; q = quat(CH @ R @ CH.T)
            if Q[n] and q @ Q[n][-1] < 0: q = -q
            Q[n].append(q)
        for k, x in dec.items():
            q = quat(CH @ x[1] @ CH.T); l = D.setdefault(k, []); q = -q if l and q @ l[-1][1] < 0 else q; l.append((gl(x[0] + x[1] @ MILIEU[M.nom_decor(E, k)]), q, x[2] if len(x) > 2 else 1.))
    t0 = ajoute(np.zeros(1, np.float32), 5126, "SCALAR", bornes=True); ti = ajoute(T.astype(np.float32), 5126, "SCALAR", bornes=True); S, Ca = [], []
    def piste(noeud, chemin, a, comp, typ, norm=False):
        fixe = np.ptp(a.astype(float), axis=0).max() < (2 if norm else 1e-5)             # immobile : une seule clé suffit
        S.append(dict(input=t0 if fixe else ti, output=ajoute(a[:1] if fixe else a, comp, typ, norm), interpolation="LINEAR")); Ca.append(dict(sampler=len(S) - 1, target=dict(node=noeud, path=chemin)))
    piste(0, "translation", np.array(B, np.float32), 5126, "VEC3")
    for n, a in EP.items():
        if np.abs(np.array(a) - gl(M.REPOS[n] - M.REPOS["thorax"])).max() > 1e-4: piste(C.NOMS_OS.index(n), "translation", np.array(a, np.float32), 5126, "VEC3")      # épaules haussées
    for i, n in enumerate(C.NOMS_OS): piste(i, "rotation", np.round(np.array(Q[n]) * 32767).astype(np.int16), 5122, "VEC4", True)
    for k, v in D.items():
        i = [x["name"] for x in noeuds].index(M.nom_decor(E, k)); piste(i, "translation", np.array([x[0] for x in v], np.float32), 5126, "VEC3")
        if max(abs(x[1][:3]).max() for x in v) > 1e-6: piste(i, "rotation", np.round(np.array([x[1] for x in v]) * 32767).astype(np.int16), 5122, "VEC4", True)
        if any(x[2] != 1 for x in v): piste(i, "scale", np.array([(2, 2 * x[2], 2) for x in v], np.float32), 5126, "VEC3")          # câble étiré
    anims.append(dict(name=ex, samplers=S, channels=Ca))
    c = E["camera"]; scene = dict(duree=E["dur"], decor=E["decor"], muscles={str(C.Z[k]): p for k, p in E["muscles"].items()},
        **({"mains": E["mains"]} if E.get("mains") else {}), eclat=[round(M.intensite(ex, p), 3) for p in range(0, 101, 2)], camera=dict(azimut=c["azimut"], haut=c["haut"], centre=gl(np.array(c["centre"], float)).tolist(), dist=c["dist"] * c.get("serre", 1)))
    return ecrire(f"ex/{ex}.glb", racines, anims, scene)
if __name__ == "__main__":
    if sys.argv[1] != "-": corps(sys.argv[1])
    T_ = [exercice(ex) for ex in (sys.argv[2:] or M.EXERCICES)]; print(len(T_), "exercices", sum(T_), "Ko, le plus lourd", max(T_), "Ko")
