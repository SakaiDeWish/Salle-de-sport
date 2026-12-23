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
    def jambe(s, c, cheville, pole, pointe, dessus=A(0, 0, 1)):
        """pointe : direction du pied ; dessus : perpendiculaire à la semelle (à plat par défaut)."""
        k = 1 if c == "G" else -1
        h = s.pos["cuisse" + c]; g = ik(h, cheville, L_CUISSE, L_TIBIA, pole)
        for nom, d, r in (("cuisse", g - h, REPOS["tibia" + c] - REPOS["cuisse" + c]), ("tibia", cheville - g, REPOS["pied" + c] - REPOS["tibia" + c])):
            s.R[nom + c] = base(d, pole) @ base(r, A(0, -1, 0)).T
        s.pos["tibia" + c] = g; s.pos["pied" + c] = s.pos["tibia" + c] + s.R["tibia" + c] @ (REPOS["pied" + c] - REPOS["tibia" + c])
        s.R["pied" + c] = base(dessus, pointe) @ base(A(0, 0, 1), A(0, -1, 0)).T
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
vers = lambda d: rot((1, 0, 0), -np.arctan2(d[1], d[2]))                  # tourne z vers d, dans le plan du corps
HAUT_PILE = K.Z_PILE + K.N_PLAQUES * K.E_PLAQUE + .05
def poulie(P, an, an0, pieces):
    """Anneau en `an` (an0 au départ) : câbles tendus et charge levée d'autant."""
    p = A(0, K.Y_POULIE, K.Z_POULIE); d = p - an; L = np.linalg.norm(d); leve = L - np.linalg.norm(p - an0); z = HAUT_PILE + leve
    return P, {**pieces, "cable-avant": (an, vers(d), L), "cable-arriere": (A(0, K.Y_COLONNE, z), np.eye(3), K.Z_POULIE - z), "charge-poulie-haute": (A(0, 0, leve), np.eye(3))}
def tirage_vertical(s):
    """s : 0 bras tendus → 1 barre en haut de la poitrine."""
    P = assis(lerp(3, 16, s), lerp(4, 0, s)); b0 = A(0, -.150, 1.640); b1 = A(0, -.055, 1.030); b = A(0, lerp(b0[1], b1[1], s) - .030 * np.sin(np.pi * s), lerp(b0[2], b1[2], s))
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * PRISE_TIRAGE, 0, 0), A(k * 1.0, .05, -.9), A(-k, 0, 0))
    return poulie(P, b + A(0, 0, .072), b0 + A(0, 0, .072), {"barre-tirage": (b, np.eye(3))})
def tirage_serre(s):
    """Poignée triangle, paumes face à face : jusqu'au bas du sternum."""
    P = assis(lerp(4, 17, s), lerp(4, 0, s)); p = A(0, K.Y_POULIE, K.Z_POULIE); b0, b1 = A(0, -.150, 1.650), A(0, -.146, .955); b = lerp(b0, b1, s) - A(0, .030 * np.sin(np.pi * s), 0); R = vers(p - b)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * .072, 0, 0), A(k * .55, .30, -.9), R @ A(0, 1, 0))
    return poulie(P, b + R @ A(0, 0, .150), b0 + vers(p - b0) @ A(0, 0, .150), {"triangle": (b, R)})

# ---------------------------------------------------------------- Colonne à poulie réglable
def tangente(a, c, r, sens):
    """Point où le câble qui vient de `a` touche le galet de centre c."""
    v = a - c; g = np.arctan2(v[2], v[1]) + sens * np.arccos(r / np.hypot(v[1], v[2])); return c + r * A(0, np.cos(g), np.sin(g))
def colonne(geste, y, z, sens=1):
    """geste(s) → pose, anneau, pièces. La colonne est en y, son galet à la hauteur z ; sens : le câble passe sur (+1) ou sous (-1) le galet."""
    g = A(0, y, z); bout = lambda an: tangente(an, g, K.R_GALET, sens); an0 = geste(0)[1]; L0 = np.linalg.norm(bout(an0) - an0)
    def f(s):
        P, an, pieces = geste(s); d = bout(an) - an; L = np.linalg.norm(d); h = HAUT_PILE + L - L0; I = np.eye(3)
        return P, {**pieces, "cable-avant": (an, vers(d), L), "machine-colonne": (A(0, y, 0), I), "machine-chariot": (g, I), "charge-colonne": (A(0, y, L - L0), I), "cable-arriere": (A(0, y + K.Y_PILE, h), I, K.H_COLONNE - h)}
    f.galet = g; return f
DECOR_COLONNE = ["machine-colonne", "machine-chariot", "charge-colonne", "cable-avant", "cable-arriere"]; CORDE = ["brin-G", "brin-D", "embout-G", "embout-D", "anneau"]
def debout(pen=2., recul=0., ecart=.135, genoux=.957):
    """Debout, genoux souples, buste penché de `pen` degrés depuis la hanche."""
    R = PENCHE(pen); han = A(0, recul, genoux - .030); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["cou"] = PENCHE(pen * .6); P.R["tete"] = PENCHE(pen * .4); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * ecart, .015, CHEV_Z), A(k * .14, -1, 0), A(k * .16, -1, 0))
    return P
def avant_bras(P, av, ouvre, flex, rentre, pouce):
    """Coude fixe : bras avancé de `av`°, écarté de `ouvre`° ; avant-bras plié de `flex`°, dévié de `rentre` vers le milieu. pouce(k, t) → direction du pouce."""
    H = {}
    for c, k in (("G", 1), ("D", -1)):
        cd = P.pos["bras" + c] + L_BRAS * u(A(k * np.tan(rad(ouvre)), -np.tan(rad(av)), -1)); an = rad(av + flex); t = u(A(-k * rentre, -np.sin(an), -np.cos(an)))
        q = u(pouce(k, t)); P.bras(c, cd, t, q); H[k] = (P.pos["main" + c] + P.R["main" + c] @ (PRISE * A(k, 1, 1)), q)
    return H
def barre_droite(P, H, galet):
    b = (H[1][0] + H[-1][0]) / 2; R = vers(galet - b); return P, b + R @ A(0, 0, .072), {"barre-poulie": (b, R)}
def corde(P, H, galet, cote):
    """Corde à deux brins ; cote +1 : elle arrive côté pouce (poulie haute), -1 : côté petit doigt."""
    m = (H[1][0] + H[-1][0]) / 2; w = abs(H[1][0][0]); an = m + u(galet - m) * np.sqrt(max(.30 ** 2 - w * w, .01)); pieces = {"anneau": (an, np.eye(3))}
    for k, c in ((1, "G"), (-1, "D")):
        h, q = H[k]; q = q * cote; a = h + .050 * q; d = an - a; L = np.linalg.norm(d)
        pieces["embout-" + c] = (h, aligne(q)); pieces["brin-" + c] = (a, aligne(d / L), L)
    return P, an, pieces
def aligne(d):
    """Rotation qui amène z sur d."""
    x = np.cross(A(0, 0, 1), d); n = np.linalg.norm(x); return np.eye(3) if n < 1e-6 else rot(x, np.arctan2(n, d[2]))
def poing(t, bascule):
    """Axe du poing en prise neutre : perpendiculaire à l'avant-bras t, basculé vers le coude (degrés)."""
    n = u(-np.cross(A(1, 0, 0), t)); return n * np.cos(rad(bascule)) - t * np.sin(rad(bascule))

G_TRICEPS, G_CURL, G_TENDU, G_VISAGE, G_ROW = A(0, -.56, 1.95), A(0, -.62, .22), A(0, -1.02, 1.95), A(0, -1.30, 1.62), A(0, -1.32, .52)
def triceps_barre(s): return barre_droite(*(lambda P: (P, avant_bras(P, 14, 5, lerp(100, 6, s), .10, lambda k, t: A(-k, 0, 0))))(debout(9, .03)), G_TRICEPS)
def triceps_corde(s): return corde(*(lambda P: (P, avant_bras(P, 14, 5, lerp(100, 6, s), lerp(.32, .10, lisse(s)), lambda k, t: poing(t, 32))))(debout(9, .03)), G_TRICEPS, 1)
def curl_poulie(s): return barre_droite(*(lambda P: (P, avant_bras(P, 8, 7, lerp(10, 128, s), .06, lambda k, t: A(k, 0, 0))))(debout(-1)), G_CURL)
def curl_corde(s): return corde(*(lambda P: (P, avant_bras(P, 14, 7, lerp(16, 122, s), lerp(.24, .22, s), lambda k, t: poing(t, lerp(34, -25, s)))))(debout(-1)), G_CURL, -1)
def bras_tendus(s):
    """Bras presque tendus : la barre descend en arc de cercle jusqu'aux cuisses."""
    P = debout(lerp(26, 18, s), .09); e = P.pos["brasG"]; a = rad(lerp(128, 24, s)); b = A(0, e[1], e[2]) + .649 * A(0, -np.sin(a), -np.cos(a))
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * .205, 0, 0), A(k * 1., .5, -.2) if s < .5 else A(k * 1., .5, 0), A(-k, 0, 0))
    R = vers(G_TENDU - b); return P, b + R @ A(0, 0, .072), {"barre-poulie": (b, R)}
def tirage_visage(s):
    """Face pull : coudes hauts, les mains finissent de chaque côté de la tête."""
    P = debout(lerp(0, -5, s), .0); H = {}; e = P.pos["brasG"]
    for c, k in (("G", 1), ("D", -1)):
        h = lerp(A(k * .075, e[1] - .610, 1.56), A(k * .235, e[1] - .165, 1.640), s) + A(0, 0, .02 * np.sin(np.pi * s)); q = u(lerp(A(0, .55, .84), A(-k * .15, .95, .25), s))
        P.bras_ik(c, h, A(k * 1., .35, lerp(-.5, -.05, s)), q); H[k] = (h, q)
    return corde(P, H, G_VISAGE, -1)
def tirage_horizontal(s):
    """Assis, buste droit : la poignée vient au nombril, les coudes passent derrière le tronc."""
    inc = lerp(-9, 4, s); R = PENCHE(-inc * .5); han = A(0, .06, .490); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R)
    P.R["lombes"] = PENCHE(-inc * .8); P.R["thorax"] = PENCHE(-inc); P.R["cou"] = PENCHE(-inc * .5); P.R["tete"] = PENCHE(0); P.axe(); d = u(A(0, np.cos(.42), np.sin(.42)))
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .155, K.Y_CALE, K.Z_CALE) + .092 * d + A(0, 0, -.045), A(k * .25, -.3, 1), A(0, -d[2], d[1]), d)
    ep = P.pos["brasG"]; b = lerp(A(0, ep[1] - .600, .775), A(0, -.176, .725), s); D = u(G_ROW - b); R = vers(D); R = R if (R @ A(0, 1, 0))[2] > 0 else R @ rot((0, 0, 1), np.pi)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * .072, 0, 0), A(k * .45, .5, -.9), R @ A(0, 1, 0))
    return P, b + R @ A(0, 0, .150), {"triangle": (b, R)}

def _col(g, galet, sens, dur, c1, c2, c3, muscles, piece, cam, plus=()):
    return dict(f=colonne(g, galet[1], galet[2], sens), dur=dur, cles=[(0, 0), (c1, 1), (c2, 1), (c3, 0), (100, 0)], con=(0, c1), muscles=muscles, decor=DECOR_COLONNE + piece + list(plus), camera=cam)
EXERCICES = {
    "tirage-vertical-prise-serree": dict(f=tirage_serre, dur=4.0, cles=[(0, 0), (34, 1), (42, 1), (88, 0), (100, 0)], con=(0, 34),
        muscles={"dorsaux": 1, "biceps": .6}, decor=["machine-poulie-haute", "triangle", "cable-avant", "cable-arriere", "charge-poulie-haute"], camera=dict(azimut=128, haut=.18, centre=(0, -.42, 1.07), dist=2.34)),
    "tirage-horizontal-poulie": _col(tirage_horizontal, G_ROW, -1, 3.8, 36, 44, 88, {"dorsaux": 1, "trapezes": .7, "biceps": .6}, ["triangle"], dict(azimut=132, haut=.26, centre=(0, -.56, .76), dist=2.20), ["banc-tirage"]),
    "tirage-bras-tendus": _col(bras_tendus, G_TENDU, 1, 3.8, 34, 42, 88, {"dorsaux": 1, "triceps": .6}, ["barre-poulie"], dict(azimut=122, haut=.16, centre=(0, -.48, 1.04), dist=2.34)),
    "face-pull": _col(tirage_visage, G_VISAGE, 1, 3.8, 32, 40, 88, {"deltoide-post": 1, "trapezes": .8}, CORDE, dict(azimut=138, haut=.24, centre=(0, -.58, 1.04), dist=2.38)),
    "extension-poulie": _col(triceps_barre, G_TRICEPS, 1, 3.5, 32, 40, 88, {"triceps": 1}, ["barre-poulie"], dict(azimut=112, haut=.14, centre=(0, -.30, 1.04), dist=2.26)),
    "extension-corde-poulie-haute": _col(triceps_corde, G_TRICEPS, 1, 3.5, 32, 40, 88, {"triceps": 1}, CORDE, dict(azimut=112, haut=.14, centre=(0, -.30, 1.04), dist=2.26)),
    "curl-poulie-basse": _col(curl_poulie, G_CURL, -1, 3.8, 34, 42, 90, {"biceps": 1}, ["barre-poulie"], dict(azimut=68, haut=.14, centre=(0, -.34, 1.04), dist=2.28)),
    "curl-marteau-corde": _col(curl_corde, G_CURL, -1, 3.8, 34, 42, 90, {"biceps": 1, "avant-bras": .7}, CORDE, dict(azimut=68, haut=.14, centre=(0, -.34, 1.04), dist=2.28)),
    "tirage-vertical": dict(f=tirage_vertical, dur=3.9, cles=[(0, 0), (34, 1), (42, 1), (88, 0), (100, 0)], con=(0, 34),
        muscles={"dorsaux": 1, "trapezes": .4}, decor=["machine-poulie-haute", "barre-tirage", "cable-avant", "cable-arriere", "charge-poulie-haute"], camera=dict(azimut=146, haut=.20, centre=(0, -.42, 1.07), dist=2.34)),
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
