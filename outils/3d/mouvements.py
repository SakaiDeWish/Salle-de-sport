"""Mouvements 3D : chaque exercice est une fonction de l'avancement s (0 = départ, 1 = fin de la phase active).

Les phases, durées et amplitudes sont celles des schémas 2D (js/motion-ex.js). La profondeur, absente du 2D
(largeur de prise, écart des pieds, ouverture des coudes), est ajoutée ici.
Une pose = rotation globale de chaque os + position du bassin ; les mains et les pieds sont résolus
par cinématique inverse, donc la barre reste dans les mains et les pieds ne glissent pas.
"""
import json, os
import numpy as np
import corps as C, materiel as K
from corps import OS, NOMS_OS

A = lambda *a: np.array(a, dtype=float)
_S = json.load(open(os.environ.get("SQUELETTE") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "squelette.json")))     # écrit par humain.py
REPOS = {n: np.array(p, float) for n, p in _S["os"].items()}
PRISE = np.array(_S["prise"], float)                              # du poignet gauche à l'axe de la barre, au repos
_l = lambda a, b: float(np.linalg.norm(REPOS[a] - REPOS[b]))
CHEV_Z = REPOS["piedG"][2]
L_BRAS, L_AVB, L_CUISSE, L_TIBIA = _l("brasG", "avbG"), _l("avbG", "mainG"), _l("cuisseG", "tibiaG"), _l("tibiaG", "piedG")
u = lambda v: v / np.linalg.norm(v)
rad = np.radians

def rot(axe, ang):
    x, y, z = u(np.asarray(axe, float)); c, s = np.cos(ang), np.sin(ang); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K
def base(t, f):
    """Repère direct : axe t, avant f (orthogonalisé)."""
    t = u(t); f = u(f - (f @ t) * t); return np.stack([t, f, np.cross(t, f)], 1)
def puissance(R, k):
    a = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1))
    if a < 1e-6: return np.eye(3)
    ax = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    if np.linalg.norm(ax) < 1e-6: return np.eye(3)
    return rot(ax, a * k)
def ik(o, cible, l1, l2, pole):
    """Milieu d'un membre à deux segments, plié vers `pole`."""
    d = cible - o; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = u(d)
    a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - a * a, 0))
    p = u(pole - (pole @ d) * d)
    return o + a * d + h * p

class Pose:
    def __init__(s, bassin, R=np.eye(3)):
        s.pos = {"bassin": np.asarray(bassin, float)}; s.R = {"bassin": R}
        for n in ("lombes", "thorax", "cou", "tete"): s.R[n] = R
    def axe(s):
        for n in ("lombes", "thorax", "cou", "tete"): s.place(n)
        for c in "GD": s.place("bras" + c); s.place("cuisse" + c)
        return s
    def place(s, n):
        p = OS[n][0]; s.pos[n] = s.pos[p] + s.R[p] @ (REPOS[n] - REPOS[p]); return s.pos[n]
    def jambe(s, c, cheville, pole, pointe):
        """pointe : direction du pied à plat."""
        k = 1 if c == "G" else -1
        h = s.pos["cuisse" + c]; g = ik(h, cheville, L_CUISSE, L_TIBIA, pole)
        for nom, d, r in (("cuisse", g - h, REPOS["tibia" + c] - REPOS["cuisse" + c]), ("tibia", cheville - g, REPOS["pied" + c] - REPOS["tibia" + c])):
            s.R[nom + c] = base(d, pole) @ base(r, A(0, -1, 0)).T
        s.pos["tibia" + c] = g; s.pos["pied" + c] = s.pos["tibia" + c] + s.R["tibia" + c] @ (REPOS["pied" + c] - REPOS["tibia" + c])
        s.R["pied" + c] = base(A(0, 0, 1), pointe) @ base(A(0, 0, 1), A(0, -1, 0)).T
    def bras(s, c, coude, prise_dir, pouce):
        """coude : position ; prise_dir : direction de l'avant-bras ; pouce : direction du pouce, le long de la barre."""
        k = 1 if c == "G" else -1; m = A(k, 1, 1)
        e = s.pos["bras" + c]; t0 = C.D45.astype(float) * m; f0 = A(0, -1, 0)
        t1 = u(coude - e); t2 = u(prise_dir)
        f = t2 - (t2 @ t1) * t1                                   # l'avant du bras regarde vers là où le coude se plie
        f1 = f; f2 = -(t1 - (t1 @ t2) * t2)
        s.R["bras" + c] = base(t1, f1) @ base(t0, f0).T
        s.R["avb" + c] = base(t2, f2) @ base(t0, f0).T
        th = u(t2 - (t2 @ pouce) * pouce)
        s.R["main" + c] = base(th, pouce) @ base(t0, f0).T
        # la torsion se répartit le long de l'avant-bras, autour de son axe
        tw = base(t2, pouce) @ base(t0, f0).T @ s.R["avb" + c].T
        s.R["torsion" + c] = puissance(tw, .55) @ s.R["avb" + c]
        s.pos["avb" + c] = e + s.R["bras" + c] @ (REPOS["avb" + c] - REPOS["bras" + c])
        s.place("torsion" + c); s.pos["main" + c] = s.pos["torsion" + c] + s.R["avb" + c] @ (REPOS["main" + c] - REPOS["torsion" + c])
        s.pos["main" + c] = s.pos["avb" + c] + s.R["avb" + c] @ (REPOS["main" + c] - REPOS["avb" + c])
    def bras_ik(s, c, prise, pole, pouce):
        """Amène l'axe de la barre dans le poing à la position `prise`."""
        e = s.pos["bras" + c]; w = prise - .11 * u(prise - e); m = A(1 if c == "G" else -1, 1, 1); B0 = base(C.D45.astype(float) * m, A(0, -1, 0)).T
        for _ in range(10):
            cd = ik(e, w, L_BRAS, L_AVB, pole); t = w - cd; th = u(t - (t @ pouce) * pouce); w = prise - base(th, pouce) @ B0 @ (PRISE * m)
        s.bras(c, cd, w - cd, pouce); return cd

def lisse(t): return t * t * (3 - 2 * t)
lerp = lambda a, b, t: a + (b - a) * t
PENCHE = lambda deg: rot((1, 0, 0), rad(deg))                     # > 0 : le buste s'incline vers l'avant (-y)

# ---------------------------------------------------------------- Développé couché
def developpe_couche(s):
    """s : 0 bras tendus → 1 barre à la poitrine."""
    allonge = rot((1, 0, 0), rad(-90))
    P = Pose(A(0, -.25, .561), allonge)
    P.R["lombes"] = rot((1, 0, 0), rad(-84)); P.R["thorax"] = rot((1, 0, 0), rad(-93)); P.R["cou"] = rot((1, 0, 0), rad(-88)); P.R["tete"] = rot((1, 0, 0), rad(-86))
    P.axe()
    for c, k in (("G", 1), ("D", -1)):
        P.jambe(c, A(k * .235, -.585, CHEV_Z), A(k * .35, -.45, 1), A(k * .30, -1, 0))
    ep = P.pos["brasG"]
    L = np.hypot((L_BRAS + L_AVB) * .998 + PRISE @ C.D45, PRISE @ C.O45)      # bras tendus : la hauteur de départ suit la longueur des bras
    haut = A(0, ep[1] - .015, ep[2] + np.sqrt(L ** 2 - (.405 - ep[0]) ** 2 - .015 ** 2) - .004); bas = A(0, ep[1] - .128, HAUT_POITRINE + .016)
    y = lerp(haut[1], bas[1], s ** .85); z = lerp(haut[2], bas[2], s)       # trajectoire en léger arc, comme une vraie barre
    b = A(0, y, z)
    for c, k in (("G", 1), ("D", -1)):
        P.bras_ik(c, b + A(k * .405, 0, 0), A(k * 1.0, -.62, -.9), A(-k, 0, 0))
    return P, {"barre": (b, np.eye(3))}
HAUT_POITRINE = .755   # dessus de la poitrine, mesuré sur le maillage

# ---------------------------------------------------------------- Soulevé de terre
R_DISQUE = .225
def souleve_de_terre(s):
    """s : 0 barre au sol → 1 debout."""
    chev = A(.130, .015, CHEV_Z); L_bras = np.hypot((L_BRAS + L_AVB) * .9992 + PRISE @ C.D45, PRISE @ C.O45) - .0005
    g = lerp(91, 176, 1 - (1 - s) ** 1.35)                          # genou : il s'ouvre surtout au décollage
    tib = lerp(19, 1.0, 1 - (1 - s) ** 1.6)
    # buste : cherché pour que les bras, tendus, tiennent la barre à la bonne hauteur
    zb = lerp(R_DISQUE, HAUT_BARRE_FIN, s)
    gen = A(0, chev[1] - L_TIBIA * np.sin(rad(tib)), chev[2] + L_TIBIA * np.cos(rad(tib)))
    a = 180 - g - tib
    han = gen + L_CUISSE * A(0, np.sin(rad(a)), np.cos(rad(a)))
    yb = -.093 - .010 * np.sin(np.pi * s) - .034 * lisse(np.clip((s - .40) / .50, 0, 1))
    def pose(pen):
        R = PENCHE(pen); ax = A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]
        P = Pose(han - R @ ax, R); P.R["lombes"] = PENCHE(pen); P.R["thorax"] = PENCHE(pen + 2 * (1 - s))
        P.R["cou"] = PENCHE(pen * .72); P.R["tete"] = PENCHE(pen * .52); return P.axe()
    def ecart(pen):
        e = pose(pen).pos["brasG"]; dx = PRISE_SDT - e[0]; dy = yb - e[1]
        return e[2] - np.sqrt(max(L_bras ** 2 - dx * dx - dy * dy, 1e-6)) - zb
    lo, hi = -4., 88.                                                # écart décroissant quand le buste se penche
    if ecart(lo) < 0: pen = lo
    else:
        for _ in range(40):
            m = (lo + hi) / 2
            if ecart(m) > 0: lo = m
            else: hi = m
        pen = (lo + hi) / 2
    P = pose(pen); b = A(0, yb, zb)
    for c, k in (("G", 1), ("D", -1)):
        P.jambe(c, chev * A(k, 1, 1), A(k * .16, -1, 0), A(k * .17, -1, 0))
        P.bras_ik(c, b + A(k * PRISE_SDT, 0, 0), A(k * .5, 1, 0), A(-k, 0, 0))
    P.info = dict(penche=pen, genou=g)
    return P, {"barre": (b, np.eye(3))}
PRISE_SDT = .300; HAUT_BARRE_FIN = .783

# ---------------------------------------------------------------- Curl barre
def curl_barre(s):
    """s : 0 bras tendus → 1 barre aux épaules. Seul le coude bouge."""
    P = Pose(A(0, 0, .957), np.eye(3)); P.R["thorax"] = PENCHE(-2); P.R["lombes"] = PENCHE(-1); P.R["tete"] = PENCHE(1); P.axe()
    flex = lerp(10, 130, s); av = 9.
    for c, k in (("G", 1), ("D", -1)):
        P.jambe(c, A(k * .135, .015, CHEV_Z), A(k * .14, -1, 0), A(k * .16, -1, 0))
        e = P.pos["bras" + c]
        t1 = u(A(k * np.tan(rad(10)), -np.tan(rad(av)), -1)); cd = e + L_BRAS * t1
        an = rad(av + flex); t2 = A(0, -np.sin(an), -np.cos(an))
        P.bras(c, cd, t2, A(k, 0, 0))
    m = P.pos["mainG"] + P.R["mainG"] @ PRISE
    P.info = dict(prise=m[0])
    return P, {"barre": (A(0, m[1], m[2]), np.eye(3))}

# ---------------------------------------------------------------- Tirage vertical (poulie haute)
HANCHE_ASSISE, PRISE_TIRAGE = .565, .420
def assis(incline, haut=0.):
    """Assis, pieds à plat, cuisses sous les boudins ; incline > 0 : le buste part en arrière."""
    R = PENCHE(-incline * .55); han = A(0, .03, HANCHE_ASSISE); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R)
    P.R["lombes"] = PENCHE(-incline * .8); P.R["thorax"] = PENCHE(-incline); P.R["cou"] = PENCHE(-incline * .8 - haut); P.R["tete"] = PENCHE(-incline * .5 - haut); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .215, -.395, CHEV_Z), A(k * .28, -1, .9), A(k * .30, -1, 0))
    return P
def poulie(P, b, b0):
    """Barre en b (b0 au départ) : câbles tendus et charge levée d'autant."""
    p = A(0, K.Y_POULIE, K.Z_POULIE); an = b + A(0, 0, .072); d = p - an; L = np.linalg.norm(d); leve = L - np.linalg.norm(p - b0 - A(0, 0, .072)); z = K.Z_PILE + K.N_PLAQUES * K.E_PLAQUE + .05 + leve
    return P, {"barre-tirage": (b, np.eye(3)), "cable-avant": (an, rot((1, 0, 0), -np.arctan2(d[1], d[2])), L), "cable-arriere": (A(0, K.Y_COLONNE, z), np.eye(3), K.Z_POULIE - z), "charge-poulie-haute": (A(0, 0, leve), np.eye(3))}
def tirage_vertical(s):
    """s : 0 bras tendus → 1 barre en haut de la poitrine."""
    P = assis(lerp(3, 16, s), lerp(4, 0, s)); b0 = A(0, -.150, 1.640); b1 = A(0, -.055, 1.030); b = A(0, lerp(b0[1], b1[1], s) - .030 * np.sin(np.pi * s), lerp(b0[2], b1[2], s))
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * PRISE_TIRAGE, 0, 0), A(k * 1.0, .05, -.9), A(-k, 0, 0))
    return poulie(P, b, b0)

EXERCICES = {
    "tirage-vertical": dict(f=tirage_vertical, dur=3.9, cles=[(0, 0), (34, 1), (42, 1), (88, 0), (100, 0)], con=(0, 34),
        muscles={"dorsaux": 1, "trapezes": .4}, decor=["machine-poulie-haute", "barre-tirage", "cable-avant", "cable-arriere", "charge-poulie-haute"], camera=dict(azimut=146, haut=.20, centre=(0, -.40, 1.06), dist=2.55)),
    # phases en % du cycle, durée en s : reprises de js/motion-ex.js
    "developpe-couche-barre": dict(f=developpe_couche, dur=3.6, cles=[(0, 0), (45, 1), (52, 1), (80, 0), (100, 0)], con=(52, 80),
        muscles={"pectoraux": 1, "deltoide-ant": .7, "triceps": .7}, decor=["banc", "barre-olympique"], camera=dict(azimut=-24, haut=.62, centre=(-.03, .02, .70), dist=2.3)),
    "souleve-de-terre": dict(f=souleve_de_terre, dur=4.2, cles=[(0, 0), (36, 1), (46, 1), (90, 0), (100, 0)], con=(0, 36),
        muscles={"ischios": 1, "fessiers": 1, "lombaires": .8}, decor=["barre-olympique"], camera=dict(azimut=128, haut=.30, centre=(0, 0, .86), dist=2.25, serre=.93)),
    "curl-barre": dict(f=curl_barre, dur=3.6, cles=[(0, 0), (32, 1), (40, 1), (88, 0), (100, 0)], con=(0, 32),
        muscles={"biceps": 1}, decor=["barre-curl"], camera=dict(azimut=-38, haut=.16, centre=(0, 0, .93), dist=2.15, serre=.96)),
}
def avancement(ex, pct):
    k = EXERCICES[ex]["cles"]
    for (a, x), (b, y) in zip(k, k[1:]):
        if pct <= b: return lerp(x, y, lisse((pct - a) / (b - a)))
    return k[-1][1]
def intensite(ex, pct):
    """Éclat du muscle : doux au retour, fort quand il tire (même courbe que le schéma 2D)."""
    c0, c1 = EXERCICES[ex]["con"]
    pts = [(0, .64), (max(0, c0 - 6), .64), (c0, .85), ((c0 + c1) / 2, 1), (c1, .7), (min(100, c1 + 10), .64), (100, .64)]
    if c0 == 0: pts = [(0, .6)] + pts[3:]; pts[-1] = (100, .6); pts.insert(-1, (94, .64))
    return float(np.interp(pct, *zip(*pts)))
def deforme(P, v, n, W):
    vo = np.zeros_like(v, dtype=float); no = np.zeros_like(vo)
    for i, b in enumerate(NOMS_OS):
        w = W[:, i]; m = w > 0
        if not m.any(): continue
        vo[m] += w[m, None] * ((v[m] - REPOS[b]) @ P.R[b].T + P.pos[b]); no[m] += w[m, None] * (n[m] @ P.R[b].T)
    return vo, no / np.linalg.norm(no, axis=1, keepdims=True)
