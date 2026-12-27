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
        ax = np.cross(cheville - h, pole)                         # axe du genou : le même pour la cuisse et le tibia, quel que soit le pli
        for nom, d, r in (("cuisse", g - h, REPOS["tibia" + c] - REPOS["cuisse" + c]), ("tibia", cheville - g, REPOS["pied" + c] - REPOS["tibia" + c])):
            s.R[nom + c] = base(d, np.cross(ax, d)) @ base(r, A(0, -1, 0)).T
        s.pos["tibia" + c] = g; s.pos["pied" + c] = s.pos["tibia" + c] + s.R["tibia" + c] @ (REPOS["pied" + c] - REPOS["tibia" + c])
        s.R["pied" + c] = base(dessus, pointe) @ base(A(0, 0, 1), A(0, -1, 0)).T
    casse = 0.                                                    # poignet cassé vers le dos de la main (degrés)
    def paume(s, c, t, pouce):
        """Direction de la main : dans l'axe de l'avant-bras, puis cassée."""
        th = u(t - (t @ pouce) * pouce); return th if not s.casse else rot(pouce, rad(s.casse if c == "G" else -s.casse)) @ th
    def bras(s, c, coude, prise_dir, pouce):
        """coude : position ; prise_dir : direction de l'avant-bras ; pouce : direction du pouce, le long de la barre."""
        k = 1 if c == "G" else -1; m = A(k, 1, 1)
        e = s.pos["bras" + c]; t0 = C.D45.astype(float) * m; f0 = A(0, -1, 0)
        t1 = u(coude - e); t2 = u(prise_dir)
        f = t2 - (t2 @ t1) * t1                                   # l'avant du bras regarde vers là où le coude se plie
        f1 = f; f2 = -(t1 - (t1 @ t2) * t2)
        s.R["bras" + c] = base(t1, f1) @ base(t0, f0).T
        s.R["avb" + c] = base(t2, f2) @ base(t0, f0).T
        th = s.paume(c, t2, pouce)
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
        for _ in range(70 if s.casse else 10):                    # poignet cassé : la main est très repliée, on avance à petits pas
            cd = ik(e, w, L_BRAS, L_AVB, pole); th = s.paume(c, w - cd, pouce); n = prise - base(th, pouce) @ B0 @ (PRISE * m); w = lerp(w, n, .35) if s.casse else n
        cd = ik(e, w, L_BRAS, L_AVB, pole)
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
def colonnes(geste, cols):
    """geste(s) → pose, anneaux (un par colonne), pièces. cols : (place au sol sous le galet, angle, hauteur du galet, sens). À 0° la colonne regarde vers +y ;
    sens : le câble passe sur (+1) ou sous (-1) le galet."""
    C_ = [(np.asarray(o, float), rot((0, 0, 1), rad(g)), z, sens) for o, g, z, sens in cols]
    def bout(an, o, R, z, sens):
        a = R.T @ (an - o); t = tangente(A(0, a[1], a[2]), A(0, 0, z), K.R_GALET, sens); return o + R @ t
    L0 = [np.linalg.norm(bout(an, *c) - an) for an, c in zip(geste(0)[1], C_)]
    def f(s):
        P, ans, pieces = geste(s); pieces = dict(pieces)
        for i, (an, c) in enumerate(zip(ans, C_)):
            o, R, z, sens = c; d = bout(an, *c) - an; L = np.linalg.norm(d); h = HAUT_PILE + L - L0[i]; x = "-2" if i else ""
            pieces |= {"cable-avant" + x: (an, aligne(d / L), L), "machine-colonne" + x: (o, R), "machine-chariot" + x: (o + A(0, 0, z), R), "charge-colonne" + x: (o + A(0, 0, L - L0[i]), R), "cable-arriere" + x: (o + R @ A(0, K.Y_PILE, h), np.eye(3), K.H_COLONNE - h)}
        return P, pieces
    return f
def colonne(geste, y, z, sens=1):
    def g(s): P, an, pieces = geste(s); return P, [an], pieces
    return colonnes(g, [(A(0, y, 0), 0, z, sens)])
DECOR_COLONNE = ["machine-colonne", "machine-chariot", "charge-colonne", "cable-avant", "cable-arriere"]; CORDE = ["brin-G", "brin-D", "embout-G", "embout-D", "anneau"]
def debout(pen=2., recul=0., ecart=.135, genoux=.957):
    """Debout, genoux souples, buste penché de `pen` degrés depuis la hanche."""
    R = PENCHE(pen); han = A(0, recul, genoux - .030); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["cou"] = PENCHE(pen * .6); P.R["tete"] = PENCHE(pen * .4); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * ecart, .015, CHEV_Z), A(k * .14, -1, 0), A(k * .16, -1, 0))
    return P
def avant_bras(P, av, ouvre, flex, rentre, pouce, cotes="GD"):
    """Coude fixe : bras avancé de `av`°, écarté de `ouvre`° ; avant-bras plié de `flex`°, dévié de `rentre` vers le milieu. pouce(k, t) → direction du pouce."""
    H = {}
    for c, k in (("G", 1), ("D", -1)):
        if c not in cotes: continue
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

# ---------------------------------------------------------------- Une poignée par main, sangle de cheville, postures
def angle_entre(a, b, t):
    """Direction qui va de a à b en arc de cercle."""
    a, b = u(np.asarray(a, float)), u(np.asarray(b, float)); w = np.arccos(np.clip(a @ b, -1, 1)); return (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / np.sin(w)
def tenir(h, pouce, vers_):
    """Poignée simple dans le poing : prise le long du pouce, anneau tourné vers le câble. Rend (pièce, anneau)."""
    x = u(np.asarray(pouce, float)); z = u(vers_ - h - ((vers_ - h) @ x) * x); R = np.stack([x, np.cross(z, x), z], 1); return (h, R), h + R @ A(0, 0, .138)
def main_en(P, c, h, pole, pouce):
    """Amène le poing en h ; rend (centre de la prise, axe réel du poing)."""
    k = 1 if c == "G" else -1; P.bras_ik(c, h, pole, u(np.asarray(pouce, float))); return P.pos["main" + c] + P.R["main" + c] @ (PRISE * A(k, 1, 1)), u(np.asarray(pouce, float))
def pendant(P, c, av=4, ouvre=11, flex=16):
    k = 1 if c == "G" else -1; cd = P.pos["bras" + c] + L_BRAS * u(A(k * np.tan(rad(ouvre)), -np.tan(rad(av)), -1)); an = rad(av + flex); P.bras(c, cd, u(A(k * .02, -np.sin(an), -np.cos(an))), A(0, -1, 0))
def patte(P, c, phi, psi, ecarte=0.):
    """Jambe libre : cuisse levée de phi° vers l'avant, genou plié de psi°, écartée de `ecarte`°. Rend la place de la sangle."""
    k = 1 if c == "G" else -1; E = rot((0, 1, 0), rad(-k * ecarte)); d1 = E @ A(0, -np.sin(rad(phi)), -np.cos(rad(phi))); d2 = E @ A(0, -np.sin(rad(phi - psi)), -np.cos(rad(phi - psi)))
    pied = rad((phi - psi) * .45)                                    # la cheville rattrape une partie de l'angle
    ch = P.pos["cuisse" + c] + L_CUISSE * d1 + L_TIBIA * d2; P.jambe(c, ch, E @ A(0, -1, 0) if abs(phi) < 60 else E @ A(0, -.3, 1 if phi > 0 else -1), E @ A(0, -np.cos(pied), np.sin(pied)), E @ A(0, np.sin(pied), np.cos(pied))); t = -d2
    return ch + .062 * t, t
def sangler(ch, t, vers_):
    d = vers_ - ch; d = u(d - (d @ t) * t); return ch + .064 * d, {"sangle": (ch, aligne(t))}
def appui_fente(P, av=.22, ar=.20, ecart=.115):
    """Fente courte : un pied devant (gauche), un derrière, talon levé."""
    P.jambe("G", A(ecart, -av, CHEV_Z), A(.10, -1, 0), A(.12, -1, 0)); P.jambe("D", A(-ecart, ar, CHEV_Z + .070), A(-.10, -1, 0), A(-.12, -1, -.42), A(0, -.42, 1))
def buste(pen, han, dos=0., tete=.4):
    """Pose tenue par la hanche ; dos : enroulement supplémentaire du rachis."""
    R = PENCHE(pen); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["lombes"] = PENCHE(pen + dos * .45); P.R["thorax"] = PENCHE(pen + dos); P.R["cou"] = PENCHE((pen + dos) * (.5 + .5 * tete)); P.R["tete"] = PENCHE((pen + dos) * tete); return P.axe()

COL_VV = [(A(1.12, .10, 0), 90, 1.95, 1), (A(-1.12, .10, 0), -90, 1.95, 1)]; COL_VB = [(A(1.05, .42, 0), 90, .24, -1), (A(-1.05, .42, 0), -90, .24, -1)]
def _ecarte(cols, pen, d0, d1, pole0, pole1, p0, p1, r=.602):
    def f(s):
        P = buste(pen, A(0, 0, .912), tete=.3); appui_fente(P); pieces, ans = {}, []
        for i, (c, k) in enumerate((("G", 1), ("D", -1))):
            m = A(k, 1, 1); h, q = main_en(P, c, P.pos["bras" + c] + r * angle_entre(A(*d0) * m, A(*d1) * m, s), lerp(A(*pole0), A(*pole1), s) * m, lerp(A(*p0), A(*p1), s) * m); o, _, z, _ = cols[i]; pieces["poignee-" + c], an = tenir(h, q, o + A(0, 0, z)); ans.append(an)
        return P, ans, pieces
    return f
ecarte_vv = _ecarte(COL_VV, 14, (.95, -.10, .28), (-.205, -.62, -.72), (0, 1, -.35), (1, .5, .25), (0, -.1, 1), (0, -.72, .62))
ecarte_bas = _ecarte(COL_VB, 6, (.62, .22, -.78), (-.215, -.93, .24), (.2, 1, 0), (.8, .1, -.8), (.75, -.6, 0), (.35, -.1, .9))
COL_LAT = [(A(-.98, -.30, 0), -90, .22, -1)]
def elevation(s):
    """La main part devant la cuisse opposée et monte sur le côté."""
    P = debout(2, 0., .135); pendant(P, "D"); h, q = main_en(P, "G", P.pos["brasG"] + .615 * angle_entre(A(-.30, -.36, -.88), A(.96, -.24, .02), s), lerp(A(.8, .6, 0), A(0, .7, -.5), s), A(0, -1, lerp(.25, 0, s))); po, an = tenir(h, q, COL_LAT[0][0] + A(0, 0, .22)); return P, [an], {"poignee-G": po}
G_UN = [(A(.235, -.56, 0), 0, 1.95, 1)]
def triceps_un_bras(s):
    P = debout(8, .03); pendant(P, "D"); H = avant_bras(P, 13, 5, lerp(102, 6, s), .04, lambda k, t: A(-k, 0, 0), "G"); po, an = tenir(*H[1], G_UN[0][0] + A(0, 0, 1.95)); return P, [an], {"poignee-G": po}
G_NUQUE = A(0, .92, .26)
def nuque(s):
    """Dos à la poulie, coudes vers le ciel : les avant-bras se déplient depuis la nuque."""
    P = buste(17, A(0, 0, .912), tete=.7); appui_fente(P); H = {}
    for c, k in (("G", 1), ("D", -1)):
        t1 = u(A(k * .16, -.22, 1)); th = rad(lerp(-112, 6, s)); t2 = u(A(-k * lerp(.30, .06, s), -np.sin(th), np.cos(th))); q = poing(t2, 14); P.bras(c, P.pos["bras" + c] + L_BRAS * t1, t2, q); H[k] = (P.pos["main" + c] + P.R["main" + c] @ (PRISE * A(k, 1, 1)), q)
    P, an, pi = corde(P, H, G_NUQUE, 1); return P, [an], pi
C_KICK = [(A(.10, -.86, 0), 0, .20, -1)]
def tenir_appui(P, o, ang, mains, h=.13):
    R = rot((0, 0, 1), rad(ang))
    for c, x in mains: main_en(P, c, o + R @ A(x, K.APPUI_Y, K.APPUI_Z), A((1 if c == "G" else -1) * .7, .5, -.9), R @ A(-1 if x > 0 else 1, 0, 0))
    return {"appui-colonne": (o, R)}
def kickback(s):
    """Une jambe part en arrière, le bassin ne bouge pas."""
    P = buste(18, A(0, .02, .962), tete=.5); P.jambe("D", A(-.105, .02, CHEV_Z), A(-.08, -1, 0), A(-.10, -1, 0)); ch, t = patte(P, "G", lerp(24, -22, s), lerp(38, 5, s) + 20 * np.sin(np.pi * s)); an, pi = sangler(ch, t, C_KICK[0][0] + A(0, 0, .20)); o = C_KICK[0][0]
    return P, [an], {**pi, **tenir_appui(P, o, 0, (("G", .13), ("D", -.19)))}
G_CRUNCH = A(0, -.86, 1.95)
def crunch(s):
    """À genoux, corde aux oreilles : le rachis s'enroule, la hanche reste immobile."""
    han = A(0, .13, .47); P = buste(16, han); P.R["lombes"] = PENCHE(lerp(17, 40, s)); P.R["thorax"] = PENCHE(lerp(19, 70, s)); P.R["cou"] = PENCHE(lerp(24, 82, s)); P.R["tete"] = PENCHE(lerp(26, 90, s)); P.axe(); H = {}
    for c, k in (("G", 1), ("D", -1)):
        P.jambe(c, A(k * .135, .505, .115), A(0, -1, -.4), A(0, .88, -.47), A(0, -.47, -.88)); R = P.R["tete"]; H[k] = main_en(P, c, P.pos["tete"] + R @ A(k * .135, -.150, .110), A(k * .55, -.7, -.7), R @ A(-k * .10, .35, .93))
    P, an, pi = corde(P, H, G_CRUNCH, 1); return P, [an], pi
COL_PAL = [(A(-1.05, -.40, 0), -90, 1.25, 1)]
def pallof(s):
    P = debout(2, 0., .17); y = lerp(-.235, -.640, s); m = A(0, y, 1.255)
    for c, k in (("G", 1), ("D", -1)): main_en(P, c, m + A(0, 0, -k * .046), A(k * 1., .3, -.75), A(0, 0, 1))
    po, an = tenir(m, A(0, 0, 1), COL_PAL[0][0] + A(0, 0, 1.25)); return P, [an], {"poignee-double": po}
G_PULL = A(0, 1.05, .30)
def pull_through(s):
    """s : 0 debout → 1 hanches reculées, buste à 50°."""
    chev = A(.225, .015, CHEV_Z); g, tib, pen = lerp(170, 138, s), lerp(3, 1, s), lerp(3, 54, s); gen = A(0, chev[1] - L_TIBIA * np.sin(rad(tib)), chev[2] + L_TIBIA * np.cos(rad(tib))); a = 180 - g - tib; dx = chev[0] - REPOS["cuisseG"][0]
    P = buste(pen, gen + L_CUISSE * A(0, np.sin(rad(a)), np.cos(rad(a))) - A(0, 0, dx * dx * .6), tete=.55); H = {}
    for c, k in (("G", 1), ("D", -1)):
        P.jambe(c, chev * A(k, 1, 1), A(k * .30, -1, 0), A(k * .32, -1, 0)); e = P.pos["bras" + c]; h = lerp(A(k * .060, -.185, .800), A(k * .060, .020, .560), s); H[k] = main_en(P, c, h, A(k * 1., .3, 0), poing(u(h - e), lerp(26, 10, s)))
    P, an, pi = corde(P, H, G_PULL, -1); return P, [an], pi
COL_ABD, COL_ADD = [(A(-.86, -.26, 0), -90, .17, -1)], [(A(1.02, -.10, 0), 90, .17, -1)]
def abduction(s):
    P = buste(0, A(-.035, 0, .966)); P.jambe("D", A(-.120, .015, CHEV_Z), A(-.06, -1, 0), A(-.10, -1, 0)); ch, t = patte(P, "G", lerp(9, 2, s), 4, lerp(-3, 40, s)); an, pi = sangler(ch, t, COL_ABD[0][0] + A(0, 0, .17)); pendant(P, "G", ouvre=16)
    return P, [an], {**pi, **tenir_appui(P, COL_ABD[0][0], -90, (("D", -.10),))}
def adduction(s):
    P = buste(0, A(-.035, 0, .966)); P.jambe("D", A(-.120, .015, CHEV_Z), A(-.06, -1, 0), A(-.10, -1, 0)); ch, t = patte(P, "G", lerp(4, 17, s), 4, lerp(32, -13, s)); an, pi = sangler(ch, t, COL_ADD[0][0] + A(0, 0, .17)); pendant(P, "D", ouvre=16)
    return P, [an], {**pi, **tenir_appui(P, COL_ADD[0][0], 90, (("G", -.06),))}
COL_FLEX = [(A(.125, .90, 0), 180, .20, -1)]
def flexion(s):
    P = buste(0, A(0, 0, .966)); P.jambe("D", A(-.120, .015, CHEV_Z), A(-.06, -1, 0), A(-.10, -1, 0)); ch, t = patte(P, "G", lerp(-7, 102, s), lerp(12, 98, s)); an, pi = sangler(ch, t, COL_FLEX[0][0] + A(0, 0, .20)); pendant(P, "G", ouvre=20)
    o = A(-.52, -.12, 0); main_en(P, "D", o + A(0, 0, 1.04), A(-.6, .7, -.6), A(0, -1, 0)); return P, [an], {**pi, "appui-sol": (o, np.eye(3))}
COL_INC, SOL_INC = [(A(.350, 1.20, 0), 180, .085, -1)], A(.350, .34, 0)
def curl_incline(s):
    """Allongé à 40°, bras pendant derrière le corps ; la poulie est au sol, sous l'épaule."""
    P = buste(-40, A(0, 0, .535), tete=.7); P.R["cou"] = PENCHE(-36); P.R["tete"] = PENCHE(-26); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .20, -.42, CHEV_Z), A(k * .22, -1, .9), A(k * .26, -1, 0))
    H = avant_bras(P, -5, 17, lerp(10, 122, s), -.10, lambda k, t: A(k, 0, 0), "G"); g = SOL_INC + A(0, 0, .085); po, an = tenir(*H[1], g); b = g + tangente(A(0, an[1] - g[1], an[2] - g[2]), A(0, 0, 0), K.R_GALET, 1); main_en(P, "D", A(-.165, -.155, .690), A(-1, .3, -.3), A(.9, -.4, 0))
    d = b - an; L = np.linalg.norm(d); return P, an, {"poignee-G": po, "cable-avant": (an, aligne(d / L), L), "poulie-sol": (SOL_INC, np.eye(3))}
def _incline():
    """Deux longueurs de câble : poignée → poulie au sol → colonne derrière le banc."""
    L0 = curl_incline(0)[2]["cable-avant"][2]; o, g, z, _ = COL_INC[0]; R = rot((0, 0, 1), rad(g)); a, b = SOL_INC + A(0, 0, .085 - K.R_GALET), o + A(0, 0, z - K.R_GALET); I = np.eye(3)
    def f(s):
        P, an, pi = curl_incline(s); l = pi["cable-avant"][2] - L0; h = HAUT_PILE + l
        return P, {**pi, "cable-sol": (a, aligne(u(b - a)), np.linalg.norm(b - a)), "machine-colonne": (o, R), "machine-chariot": (o + A(0, 0, z), R), "charge-colonne": (o + A(0, 0, l), R), "cable-arriere": (o + R @ A(0, K.Y_PILE, h), I, K.H_COLONNE - h)}
    return f

# ---------------------------------------------------------------- Barre
def moitie(f, lo, hi, n=34):
    """Zéro d'une fonction monotone, par dichotomie."""
    sl = f(lo) > 0
    for _ in range(n):
        m = (lo + hi) / 2
        if (f(m) > 0) == sl: lo = m
        else: hi = m
    return (lo + hi) / 2
def sur(P, os_, pt): return P.pos[os_] + P.R[os_] @ (np.asarray(pt, float) - REPOS[os_])         # point du corps au repos → sa place dans la pose
NUQUE, CLAVICULE, MENTON, L_TENDU = A(0, .103, 1.490), A(0, -.128, 1.497), A(0, -.176, 1.530), np.hypot((L_BRAS + L_AVB) * .9985 + PRISE @ C.D45, PRISE @ C.O45) - .0005
MILIEU_PIED = -.045
def hausser(P, dz, dy=0.):
    """Épaules vers les oreilles : le squelette n'a pas de clavicule, on déplace l'attache du bras."""
    for c in "GD": P.pos["bras" + c] = P.pos["bras" + c] + P.R["thorax"] @ A(0, dy, dz)
def pieds(P, ecart, ouvre=12., y=.015):
    for c, k in (("G", 1), ("D", -1)): d = A(k * np.tan(rad(ouvre)), -1, 0); P.jambe(c, A(k * ecart, y, CHEV_Z), d, d)
def hanche(g, tib, y=.015, dx=0.):
    """Hanche au-dessus d'un pied fixe : genou ouvert de g°, tibia penché de tib° vers l'avant."""
    a = rad(180 - g - tib); return A(0, y - L_TIBIA * np.sin(rad(tib)) + L_CUISSE * np.sin(a), CHEV_Z + L_TIBIA * np.cos(rad(tib)) + L_CUISSE * np.cos(a) - dx * dx * .6)
def deux_mains(P, b, x, pole, pouce=-1):
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * x, 0, 0), np.asarray(pole, float) * A(k, 1, 1), A(pouce * k, 0, 0))
def sous_charge(han, ecart, ouvre, pt, cible=MILIEU_PIED, tete=.3):
    """Jambes données, buste cherché pour que la barre (point pt du buste) reste à l'aplomb du milieu du pied."""
    f = lambda pen: sur(buste(pen, han, tete=tete), "thorax", pt)[1] - cible; P = buste(moitie(f, -12., 80.), han, tete=tete); pieds(P, ecart, ouvre); return P, sur(P, "thorax", pt)
def _dos(P, b, x=.40): deux_mains(P, b, x, (.35, .5, -1)); return P, {"barre": (b, np.eye(3))}
def _devant(P, b):
    """Squat avant, bras croisés : coudes hauts, poings posés sur la barre devant l'épaule opposée."""
    R = P.R["thorax"]; H = {}
    for c, k in (("G", 1), ("D", -1)):
        h = b + R @ A(-k * .150, -.006, .052); t0 = R @ A(-k * .85, .30, .30); P.bras_ik(c, h, R @ A(k * .5, -1, .30 if k < 0 else -.05), u(np.cross(t0, R @ A(0, -1, .1)) * (1 if k < 0 else -1)))
    return P, {"barre": (b, np.eye(3))}
def squat(s): return _dos(*sous_charge(A(0, lerp(.0, .235, s ** .92), lerp(.950, .500, s)), lerp(.185, .185, s), 20, NUQUE))
def squat_avant(s): return _devant(*sous_charge(A(0, lerp(.0, .180, s ** .92), lerp(.950, .465, s)), .185, 22, CLAVICULE, tete=.1))
def squat_sumo(s): return _dos(*sous_charge(A(0, lerp(.005, .130, s), lerp(.880, .500, s)), .400, 45, NUQUE))
def good_morning(s):
    pen, g = lerp(4, 67, s), lerp(172, 163, s); f = lambda t: sur(buste(pen, hanche(g, t)), "thorax", NUQUE)[1] - MILIEU_PIED; P = buste(pen, hanche(g, moitie(f, -28., 18.)), tete=.6); pieds(P, .135, 9); return _dos(P, sur(P, "thorax", NUQUE))
def mollets_barre(s):
    """Avant-pieds sur une cale de 10 cm : talons sous la cale, puis montée sur la pointe."""
    a = rad(lerp(-17, 30, s)); piv = A(0, lerp(-.110, -.150, s), .100 + .006); R = PENCHE(np.degrees(a)); ch = piv + R @ (A(0, .015, CHEV_Z) - A(0, piv[1], 0)); P = buste(1.5, ch + A(0, -.012, (L_CUISSE + L_TIBIA) * .9985), tete=.5)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, ch + A(k * .125, 0, 0), A(k * .08, -1, 0), R @ A(k * .10, -1, 0), R @ A(0, 0, 1))
    return _dos(P, sur(P, "thorax", NUQUE))
def tirer(han, b, x, ecart, ouvre, pouce=None, tete=.5, dz=0.):
    """Bras tendus jusqu'à la barre : le buste se penche juste ce qu'il faut."""
    def f(pen): e = buste(pen, han).pos["brasG"]; return e[2] - np.sqrt(max(L_TENDU ** 2 - (x - e[0]) ** 2 - (b[1] - e[1]) ** 2, 1e-6)) - b[2] - dz
    pen = moitie(f, -4., 88.) if f(-4.) > 0 else -4.; P = buste(pen, han, tete=tete); pieds(P, ecart, ouvre)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * x, 0, dz), A(k * .5, 1, 0), A(-k, 0, 0) if pouce is None else pouce)
    P.info = dict(penche=round(pen)); return P
def roumain(s): b = A(0, lerp(-.129, -.088, s) - .012 * np.sin(np.pi * s), lerp(.783, .455, s)); return tirer(hanche(lerp(174, 158, s), lerp(1, -4, s)), b, .290, .130, 9), {"barre": (b, np.eye(3))}
def rack_pull(s): b = A(0, lerp(-.112, -.129, s), lerp(.53, .783, s)); return tirer(hanche(lerp(152, 176, s), lerp(7, 1, s)), b, .300, .130, 9), {"barre": (b, np.eye(3))}
def terre_sumo(s): b = A(0, lerp(-.082, -.168, s) - .055 * np.sin(np.pi * s), lerp(R_DISQUE, .752, s)); return tirer(A(0, lerp(.205, .0, s ** 1.5), lerp(.560, .930, s ** .55)), b, .185, .330, 34), {"barre": (b, np.eye(3))}
def terre_hexagonale(s): b = A(0, lerp(-.035, -.030, s), lerp(R_DISQUE, .712, s)); return tirer(hanche(lerp(96, 176, 1 - (1 - s) ** 1.35), lerp(12, 1, s)), b, .310, .130, 9, A(0, -1, 0), dz=.075), {"hexagonale": (b, np.eye(3))}
def bras_longs(P, y, x):
    e = P.pos["brasG"]; return A(0, y, e[2] - np.sqrt(L_TENDU ** 2 - (x - e[0]) ** 2 - (y - e[1]) ** 2))
def droit(pen=1.5): P = buste(pen, hanche(176, 1)); pieds(P, .135, 9); return P
def shrugs(s): P = droit(); hausser(P, .052 * s, .006 * s); b = bras_longs(P, -.131, .300); deux_mains(P, b, .300, (.5, 1, 0)); return P, {"barre": (b, np.eye(3))}
def rowing_menton(s):
    P = droit(); hausser(P, .022 * s); b0 = bras_longs(droit(), -.131, .345); b = A(0, lerp(-.131, -.196, lisse(min(1, s * 1.6))), lerp(b0[2], 1.215, s)); deux_mains(P, b, .345, lerp(A(1, .6, .1), A(1, .10, .55), s)); return P, {"barre": (b, np.eye(3))}
def _rowing(P, pt, x, s, os_="lombes", b0=None):
    b0 = bras_longs(P, P.pos["brasG"][1] + .01, x) if b0 is None else b0; b = lerp(b0, sur(P, os_, pt), s); deux_mains(P, b, x, (.45, .75, .8)); return P, {"barre": (b, np.eye(3))}
def rowing_barre(s): P = buste(47, hanche(156, 4), tete=.55); pieds(P, .135, 9); return _rowing(P, A(0, -.180, 1.13), .300, s)
def rowing_pendlay(s):
    e = buste(80, A(0, .34, 0)).pos["brasG"]; x = .330; P = buste(80, A(0, .34, R_DISQUE + np.sqrt(L_TENDU ** 2 - (x - e[0]) ** 2) - e[2]), tete=.72); pieds(P, .140, 10); return _rowing(P, A(0, -.196, 1.300), x, s, "thorax", A(0, P.pos["brasG"][1], R_DISQUE))
def _presse(P, s, x=.268):
    """De la clavicule à bout de bras : la barre contourne le visage, la tête recule puis repasse dessous."""
    r = 1 - abs(2 * min(1, max(0, s * 1.15)) - 1); P.R["cou"] = PENCHE(-13 * r); P.R["tete"] = PENCHE(-15 * r); P.place("tete"); hausser(P, .024 * lisse(s)); e = P.pos["brasG"]; b0 = sur(P, "thorax", MENTON); haut = e[2] + np.sqrt(L_TENDU ** 2 - (x - e[0]) ** 2) - .004
    b = A(0, np.interp(s, [0, .10, .22, .60, .80, 1], [b0[1], -.186, -.196, -.190, -.105, e[1] + .012]), lerp(b0[2], haut, s)); P.casse = lerp(50, 8, min(1, s * 1.6)); deux_mains(P, b, x, angle_entre((.30, -.45, -1), (.8, -.5, -.3), s)); return P, {"barre": (b, np.eye(3))}
def developpe_militaire(s): return _presse(debout(1), s)
def clean_press(s):
    """0 → 1 : du sol aux hanches ; 1 → 2 : réception aux clavicules ; 2 → 3 : poussée."""
    if s <= 1: return souleve_de_terre(s)
    if s >= 2: return _presse(debout(1), s - 2)
    t = s - 1; f = 1 - abs(2 * t - 1); P = buste(lerp(1.5, 1, t), lerp(hanche(176, 1), A(0, 0, .927), lisse(t)) - A(0, 0, .055 * np.sin(np.pi * t) * t)); pieds(P, .135, 9); hausser(P, .030 * f); c1 = sur(P, "thorax", MENTON); b = A(0, np.interp(t, [0, .15, .75, 1], [-.127, -.188, -.215, c1[1]]), lerp(.783, c1[2], t) + .03 * np.sin(np.pi * t) * t)
    P.casse = 50 * lisse(np.clip((t - .45) / .55, 0, 1)); deux_mains(P, b, lerp(.300, .268, t), angle_entre((.9, .45, .1), (.30, -.45, -1), lisse(np.clip((t - .30) / .70, 0, 1)))); return P, {"barre": (b, np.eye(3))}
def allonge(lean, han, tete=6., legs=((.235, -.335), .30)):
    """Allongé sur un banc : lean = angle du buste depuis la verticale (90 : à plat, plus : tête en bas)."""
    R = PENCHE(-lean); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["lombes"] = PENCHE(-lean + 4); P.R["thorax"] = PENCHE(-lean - 2); P.R["cou"] = PENCHE(-lean + tete * .5); P.R["tete"] = PENCHE(-lean + tete); P.axe()
    if legs:
        (x, dy), o = legs
        for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * x, han[1] + dy, CHEV_Z), A(k * .35, -.45, 1), A(k * o, -1, 0))
    return P
def pousser(P, s, x, pt, pole=(1, .9, -.62), dy=0.):
    """s : 0 bras tendus au-dessus des épaules → 1 barre à la poitrine (point pt du buste)."""
    e = P.pos["brasG"]; haut = A(0, e[1] + dy, e[2] + np.sqrt(L_TENDU ** 2 - (x - e[0]) ** 2 - dy * dy) - .004); bas = sur(P, "thorax", pt); b = A(0, lerp(haut[1], bas[1], s ** .85), lerp(haut[2], bas[2], s)); deux_mains(P, b, x, P.R["thorax"] @ np.asarray(pole, float)); return P, {"barre": (b, np.eye(3))}
def couche_serre(s): P = allonge(90, A(0, -.25, .561)); return pousser(P, s, .225, A(0, -.196, 1.255), (.30, .75, -1), -.015)
def couche_incline(s): return pousser(allonge(55, A(0, 0, .535), 14, ((.24, -.42), .28)), s, .400, A(0, -.198, 1.375))
def couche_decline(s):
    P = allonge(105, A(0, -.25, .620), 8, None)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .135, -.830, .345), A(k * .05, -.4, 1), A(k * .1, -1, -.15))
    return pousser(P, s, .400, A(0, -.196, 1.265))
def _front(P, s, fin):
    """Bras verticaux et fixes, seuls les avant-bras descendent vers le front."""
    H = {}
    for c, k in (("G", 1), ("D", -1)):
        cd = P.pos["bras" + c] + L_BRAS * u(A(-k * .03, .10, 1)); th = rad(lerp(4, fin, s)); t = u(A(-k * .075, np.sin(th), np.cos(th))); q = vers(A(0, t[1], t[2])) @ A(-k * .950, 0, .312); P.bras(c, cd, t, q); H[k] = P.pos["main" + c] + P.R["main" + c] @ (PRISE * A(k, 1, 1))
    b = (H[1] + H[-1]) / 2; return P, {"barre-ez": (b, vers(A(0, t[1], t[2])))}
def front_plat(s): return _front(allonge(90, A(0, -.25, .561)), s, 112)
def front_incline(s): return _front(allonge(60, A(0, 0, .535), 12, ((.24, -.42), .28)), s, 104)
def hip_thrust(s):
    """Omoplates sur le bord du banc : le corps pivote autour de ce point."""
    pen = lerp(-48, -90, s); R = PENCHE(pen); han = A(0, .035, .422) + R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - A(0, .104, 1.33)); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["cou"] = PENCHE(pen + lerp(14, 24, s)); P.R["tete"] = PENCHE(pen + lerp(24, 44, s)); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .165, -.770, CHEV_Z), A(k * .16, -.5, 1), A(k * .2, -1, 0))
    b = sur(P, "bassin", lerp(A(0, -.312, 1.050), A(0, -.188, .985), s)); deux_mains(P, b, .365, (.8, .5, -.4)); return P, {"barre": (b, np.eye(3)), "manchon": (b, np.eye(3))}
def curl_inverse(s):
    P = droit(-1); H = avant_bras(P, 10, 9, lerp(10, 122, s), .0, lambda k, t: A(-k, 0, 0)); b = (H[1][0] + H[-1][0]) / 2; return P, {"barre": (b, np.eye(3))}

# ---------------------------------------------------------------- Haltères
def haltere(P, c):
    """Place de l'haltère dans le poing c."""
    k = 1 if c == "G" else -1; m = A(k, 1, 1); R = P.R["main" + c]; x, z = R @ A(0, -1, 0), R @ (C.D45.astype(float) * m); return P.pos["main" + c] + R @ (PRISE * m), np.stack([x, np.cross(z, x), z], 1)
def avec(P, cotes="GD", **plus): return P, {**{"haltere-" + c: haltere(P, c) for c in cotes}, **{k.replace("_", "-"): v for k, v in plus.items()}}
def pendre(P, cotes="GD", dx=.098, dy=0.):
    """Bras tendus le long du corps, haltères à la verticale des épaules, pouces devant."""
    for c in cotes: k = 1 if c == "G" else -1; P.bras_ik(c, P.pos["bras" + c] + A(k * dx, dy, -np.sqrt((L_TENDU - .003) ** 2 - dx * dx - dy * dy)), A(k * .4, 1, 0), A(0, -1, 0))
    return P
def ouvrir(P, d, pole, pouce, r=.640, cotes="GD"):
    """Bras presque tendus, poing à la distance r de l'épaule dans la direction d."""
    for c in cotes: m = A(1 if c == "G" else -1, 1, 1); P.bras_ik(c, P.pos["bras" + c] + r * u(d) * m, np.asarray(pole, float) * m, u(np.asarray(pouce, float)) * m)
    return P
def lourd(P, m, axe, pole, pouce, x=.056):
    """Un seul haltère à deux mains : la tête du haut repose sur les paumes, de part et d'autre de la poignée ; m est entre les poings."""
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, m + A(k * x, 0, 0), np.asarray(pole, float) * A(k, 1, 1), u(np.asarray(pouce, float)) * A(k, 1, 1))
    z = u(np.asarray(axe, float)); y = A(1, 0, 0); return m - .036 * z, np.stack([z, np.cross(y, z), y], 1)
def orteils(P, c, bout, deg, tourne_=0., pole=None):
    """Pied posé sur l'avant, talon levé de deg° ; bout : appui des orteils au sol."""
    k = 1 if c == "G" else -1; R = rot((0, 0, 1), rad(-k * -tourne_)) @ PENCHE(deg); P.jambe(c, np.asarray(bout, float) + R @ A(0, .128, CHEV_Z - .004) + A(0, 0, .066 * np.sin(rad(max(0, deg)))), A(k * .03, -1, -.35) if pole is None else pole, R @ A(k * .06, -1, 0), R @ A(0, 0, 1))
def pousser_h(P, s, bas, x=.205, pole=(1, .55, -.75)):
    """0 : bras tendus au-dessus des épaules, haltères rapprochés → 1 : haltères de part et d'autre de la poitrine."""
    for c, k in (("G", 1), ("D", -1)):
        m = A(k, 1, 1); e = P.pos["bras" + c]; haut = A(k * x, e[1], e[2] + np.sqrt((L_TENDU - .003) ** 2 - (x - abs(e[0])) ** 2)); b = sur(P, "thorax", A(*bas) * m); h = A(lerp(haut[0], b[0], np.sin(s * np.pi / 2)), lerp(haut[1], b[1], s), lerp(haut[2], b[2], s)); P.bras_ik(c, h, P.R["thorax"] @ (A(*pole) * m), u(A(-k, .28 * s, 0)))
    return avec(P)
BANC_PLAT, SUR_INC = A(0, -.25, .561), ((.24, -.42), .28)
def incline_a(deg, tete=12): return allonge(deg, A(0, 0, .535), tete, SUR_INC)
def h_couche(s): return pousser_h(allonge(90, BANC_PLAT), s, (.395, -.095, 1.315))
def h_incline(s): return pousser_h(incline_a(60), s, (.385, -.105, 1.350))
def h_semi(s): return pousser_h(incline_a(75), s, (.390, -.100, 1.335))
def fauteuil(): return allonge(10, A(0, 0, .535), 6, ((.215, -.42), .28))
def h_assis(s):
    P = fauteuil(); hausser(P, .022 * s)
    for c, k in (("G", 1), ("D", -1)): e = P.pos["bras" + c]; haut = A(k * .200, e[1] - .01, e[2] + L_TENDU - .004); b = e + A(k * .225, -.055, .185); P.bras_ik(c, A(lerp(b[0], haut[0], s ** 1.5), lerp(b[1], haut[1], s), lerp(b[2], haut[2], s)), A(k, -.25, -.7), A(-k, .12 * (1 - s), 0))
    return avec(P)
def arnold(s):
    """Les paumes, tournées vers soi en bas, pivotent de 180° vers l'avant."""
    P = fauteuil(); hausser(P, .022 * s); th = np.pi * lisse(np.clip((s - .05) / .85, 0, 1))
    for c, k in (("G", 1), ("D", -1)):
        e = P.pos["bras" + c]; haut = A(k * .200, e[1] - .01, e[2] + L_TENDU - .004); b = e + A(-k * .035, -.235, .085); f = np.sin(np.pi * s); h = lerp(b, haut, s) + A(k * .150, .015, 0) * f; P.bras_ik(c, h, lerp(A(k * .25, -.35, -1), A(k, -.25, -.5), min(1, s * 1.5)), A(k * np.cos(th), np.sin(th), 0))
    return avec(P)
def sur_banc(s_, g=.09):
    """Genou et main droits sur le banc, dos presque horizontal, pied gauche au sol. Le banc est décalé à droite."""
    P = buste(78, A(0, 0, .925), tete=.75); y = P.pos["brasD"][1]; P.jambe("D", A(-.120, .455, .532), A(0, -1, -.25), A(0, 1, -.10), A(0, -.10, -1)); P.jambe("G", A(.160, .13, CHEV_Z), A(.05, -1, 0), A(.15, -1, 0)); P.bras_ik("D", A(-.175, y - .02, .502), A(-.7, .7, 0), A(.35, -1, 0)); return P, (A(-.130, -.150, 0), np.eye(3))
def rowing_h(s):
    P, b = sur_banc(s); e = P.pos["brasG"]; h0 = e + A(.045, 0, -np.sqrt((L_TENDU - .003) ** 2 - .045 ** 2)); h1 = sur(P, "lombes", A(.290, -.075, 1.115)); P.bras_ik("G", lerp(h0, h1, s) + A(.02, 0, 0) * np.sin(np.pi * s), A(.30, .55, 1), A(0, -1, 0)); return avec(P, "G", banc=b)
def kickback_h(s): P, b = sur_banc(s); avant_bras(P, -72, 23, lerp(82, 3, s), -.19, lambda k, t: poing(t, 0), "G"); return avec(P, "G", banc=b)
def laterales(s): return avec(ouvrir(droit(), angle_entre((.24, -.06, -1), (1, -.14, .03), s), (0, 1, lerp(-.1, .35, s)), (0, -1, 0)))
def frontales(s): d = angle_entre((.17, -.24, -1), (-.02, -1, .02), s); return avec(ouvrir(droit(0), d, (1, .5, -.3), poing(u(A(0, d[1], d[2])), 0)))
def oiseau(s): P = buste(76, hanche(154, 6), tete=.75); pieds(P, .135, 9); return avec(ouvrir(P, angle_entre((-.02, 0, -1), (1, -.06, .10), s), lerp(A(1, .3, .3), A(.1, .35, 1), s), (0, -1, 0)))
def ecarte_h(P, s): R = P.R["thorax"]; return avec(ouvrir(P, angle_entre((-.19, 0, 1), (1, 0, -.02), s), angle_entre((1, 0, .1), (.02, -.1, -1), s), R @ A(0, 0, 1), lerp(.640, .620, s)))
def ecarte_plat(s): return ecarte_h(allonge(90, BANC_PLAT), s)
def ecarte_incline(s): return ecarte_h(incline_a(60), s)
def _sup(k, t): return A(k, 0, 0) + .45 * poing(t, 0)
def _neutre(k, t): return poing(t, 0)
def curl_h(deg, av, ouvre, f1, pouce):
    def f(s): P = allonge(deg, A(0, 0, .535), 16, ((.165, -.42), .14)); avant_bras(P, av, ouvre, lerp(8, f1, s), -.28, pouce); return avec(P)
    return f
def curl_marteau(s): P = droit(-1); avant_bras(P, 7, 18, lerp(9, 124, s), -.11, _neutre); return avec(P)
def marteau_triche(s):
    """0 → 1 : montée lancée par le buste ; 1 → 2 : descente stricte."""
    P = droit(-1 - (12 * np.sin(np.pi * s ** .8) if s < 1 else 0)); avant_bras(P, 7, 18, lerp(9, 124, s if s < 1 else 2 - s), -.11, _neutre); return avec(P)
def curl_alterne(s):
    P = droit(-1)
    for c, x in (("G", s), ("D", 1 - s)): r = lisse(min(1, x * 1.7)); avant_bras(P, 7, 18, lerp(9, 126, x), -.11, lambda k, t: angle_entre(poing(t, 0), (k, .001, 0), r) if r > 0 else poing(t, 0), c)
    return avec(P)
def concentration(s):
    """Coude calé contre l'intérieur de la cuisse gauche, main droite en appui sur le banc."""
    P = buste(46, A(0, .13, .515), 8, tete=.9)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .335, -.315, CHEV_Z), A(k * .75, -1, .5), A(k * .45, -1, 0))
    e = P.pos["brasG"]; cd = e + L_BRAS * u(A(-.16, -.05, -1)); an = rad(lerp(6, 118, s)); t = u(A(-.10 * np.sin(an), -np.sin(an), -np.cos(an))); P.bras("G", cd, t, A(1, -.1, 0)); P.bras_ik("D", A(-.395, .075, .463), A(-.8, .9, 0), A(.55, -.85, 0)); return avec(P, "G", banc_travers=(A(0, .02, 0), np.eye(3)))
def ventral():
    """À plat ventre sur un dossier à 45°, épaules au bord du haut."""
    a = rad(45); o = A(0, 0, .535) + A(0, -np.sin(a), np.cos(a)) * .275 + A(0, np.cos(a), np.sin(a)) * .080; P = buste(45, o, tete=.8)
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .16, .36, .006), 38)
    return P
def elevation_y(s): d = angle_entre((.06, -.12, -1), (.42, -.70, .72), s); return avec(ouvrir(ventral(), d, (1, .3, -.2), poing(u(A(0, d[1], d[2])), 0)))
def spider(s): P = ventral(); avant_bras(P, 2, 7, lerp(8, 124, s), .0, _sup); return avec(P)
def triceps_h(s):
    P = allonge(90, BANC_PLAT); th = rad(lerp(3, 112, s))
    for c, k in (("G", 1), ("D", -1)): t = A(0, np.sin(th), np.cos(th)); P.bras(c, P.pos["bras" + c] + L_BRAS * u(A(-k * .04, .10, 1)), t, A(0, np.cos(th), -np.sin(th)))
    return avec(P)
def nuque_h(s):
    P = droit(0); hausser(P, .02); e = P.pos["brasG"]; cd = L_BRAS * u(A(0, .10, 1)); th = rad(lerp(-1, 118, s)); m = A(0, e[1], e[2]) + cd * A(1, 1, .97) + (L_AVB + .045) * A(0, np.sin(th), np.cos(th))
    h = lourd(P, m, A(0, .30 * np.sin(th), 1), (.55, -.9, lerp(.2, .9, s)), A(0, np.cos(th * .8), -np.sin(th * .8))); return P, {"haltere-lourd": h}
def pull_over(s):
    P = allonge(90, BANC_PLAT); th = rad(lerp(-4, 88, s)); e = P.pos["brasG"]; r = .622; m = A(0, e[1], e[2]) + r * A(0, np.sin(th), np.cos(th)); h = lourd(P, m, A(0, np.sin(th * .55), np.cos(th * .55)), (1, .1, -.1), A(0, np.cos(th), -np.sin(th))); return P, {"haltere-lourd": h}
def gobelet(s):
    P = buste(lerp(1, 17, s), A(0, lerp(.0, .205, s ** .92), lerp(.950, .470, s)), tete=.15); pieds(P, .200, 24); R = P.R["thorax"]; h = lourd(P, sur(P, "thorax", A(0, -.262, 1.345)), R @ A(0, .06, 1), R @ A(.55, .10, -1), R @ A(0, 1, .4)); return P, {"haltere-lourd": h}
def fente(s):
    """Un pied devant, l'autre sur les orteils : le bassin descend à la verticale."""
    P = buste(lerp(2, 3, s), A(0, lerp(.055, .075, s), lerp(.845, .555, s))); P.jambe("G", A(.105, -.355, CHEV_Z), A(.06, -1, 0), A(.05, -1, 0)); orteils(P, "D", A(-.110, .420, .006), lerp(40, 58, s)); return avec(pendre(P))
def bulgare(s):
    P = buste(lerp(6, 14, s), A(0, lerp(.02, .11, s), lerp(.890, .580, s))); P.jambe("G", A(.100, -.285, CHEV_Z), A(.06, -1, 0), A(.05, -1, 0)); P.jambe("D", A(-.115, .600, .492), A(-.05, -1, -.3), A(0, 1, -.12), A(0, -.12, -1)); return avec(pendre(P), banc_travers=(A(0, .53, 0), np.eye(3)))
def fente_arriere(s):
    P = buste(lerp(1.5, 15, s), A(0, lerp(.0, .345, s), lerp(.952, .560, s ** 1.1)), tete=.3); P.jambe("G", A(.115, .015, CHEV_Z), A(.06, -1, 0), A(.08, -1, 0)); orteils(P, "D", A(-.115, lerp(-.113, .745, s), .006 + .075 * np.sin(np.pi * s)), lerp(0, 58, s)); return avec(pendre(P))
def fente_croisee(s):
    P = buste(lerp(1.5, 14, s), A(lerp(0, .045, s), lerp(.0, .235, s), lerp(.952, .605, s)), tete=.3); P.jambe("G", A(.115, .015, CHEV_Z), A(.10, -1, 0), A(.10, -1, 0)); x = lerp(-.115, .330, lisse(s)); orteils(P, "D", A(x, lerp(-.113, .560, 1 - (1 - s) ** 1.6), .006 + .070 * np.sin(np.pi * s)), lerp(0, 56, s), pole=A(lerp(-.10, .15, s), -1, 0)); return avec(pendre(P))
def step_up(s):
    """Pied gauche entier sur le banc ; la jambe droite quitte le sol et pend."""
    P = buste(lerp(20, 3, s), A(lerp(0, .03, s), lerp(.085, -.265, s ** .8), lerp(.895, 1.370, s)), tete=.4); P.jambe("G", A(.110, -.285, .420 + CHEV_Z), A(.05, -1, 0), A(.05, -1, 0)); orteils(P, "D", A(-.115, lerp(.190, -.085, s ** 1.3), lerp(.006, .472, s ** 1.15)), lerp(24, 30, s)); return avec(pendre(P), banc_travers=(A(0, -.440, 0), np.eye(3)))
def sdt_tendues(s):
    pen = lerp(2, 52, s); P = buste(pen, hanche(lerp(176, 168, s), lerp(1, -5, s)), tete=.55); pieds(P, .130, 9); e = P.pos["brasG"]; x, y = .205, lerp(-.192, -.200, s); deux_mains(P, A(0, y, e[2] - np.sqrt((L_TENDU - .003) ** 2 - (x - e[0]) ** 2 - (y - e[1]) ** 2)), x, (.5, 1, 0)); return avec(P)
def unijambiste(s):
    pen = lerp(2, 70, s); P = buste(pen, hanche(lerp(174, 160, s), lerp(1, -1, s)) + A(-.035, 0, 0), tete=.6); P.jambe("G", A(.045, .015, CHEV_Z), A(.04, -1, 0), A(.05, -1, 0)); patte(P, "D", lerp(-3, -70, s), lerp(16, 6, s)); pendre(P, "D", lerp(.110, .060, s)); pendant(P, "G", 6, 14, 10); return avec(P, "D")
def swing(s):
    """0 : debout, bras à l'horizontale → 1 : hanches reculées, charge entre les jambes."""
    chev = A(.225, .015, CHEV_Z); g, tib, pen = lerp(174, 134, s), lerp(1, 3, s), lerp(-1, 54, s); P = buste(pen, hanche(g, tib, dx=.112), tete=.55)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, chev * A(k, 1, 1), A(k * .30, -1, 0), A(k * .32, -1, 0))
    an = rad(lerp(88, -27, s)); d = A(0, -np.sin(an), -np.cos(an)); e = P.pos["brasG"]; m = A(0, e[1], e[2]) + .622 * d; deux_mains(P, m, .036, (1, .3, .1)); x = A(1, 0, 0); return P, {"kettlebell": (m, np.stack([x, np.cross(-d, x), -d], 1))}
def egyptienne(s):
    """Main droite au poteau, corps droit incliné de 25° : le bras gauche part devant les cuisses."""
    a = rad(25); R = rot((0, 1, 0), a); o = A(-.300, .015, CHEV_Z); han = o + .868 * A(np.sin(a), 0, np.cos(a)) + A(0, -.004, 0); P = Pose(han - R @ (A(0, REPOS["cuisseG"][1], REPOS["cuisseG"][2]) - REPOS["bassin"]), R); P.R["tete"] = rot((0, 1, 0), a * .5); P.R["cou"] = rot((0, 1, 0), a * .75); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, o + A(k * .075, 0, 0), A(k * .15, -1, 0), A(k * .10, -1, 0))
    ouvrir(P, angle_entre((-.40, -.42, -.80), (1, -.12, .0), s), (0, 1, lerp(-.1, .35, s)), (lerp(-.35, 0, s), -1, 0), cotes="G"); px = A(-.560, -.02, 0); P.bras_ik("D", px + A(0, 0, 1.30), A(-.2, .5, -1), A(0, 0, 1)); return avec(P, "G", poteau=(px, np.eye(3)))
def hip_thrust_1(s):
    P, _ = hip_thrust(s); a = rad(lerp(24, 3, s)); d = A(-.05, -np.cos(a), np.sin(a)); P.jambe("D", P.pos["cuisseD"] + (L_CUISSE + L_TIBIA) * .994 * u(d), A(0, 0, 1), A(0, -.35, 1), A(0, 1, .35))
    b = sur(P, "bassin", lerp(A(0, -.385, 1.060), A(0, -.224, .995), s)); deux_mains(P, b, .046, (1, .4, .1)); return P, {"haltere-lourd": (b, np.eye(3))}
def marche(s):
    """Un pas (0 → 1) puis l'autre (1 → 2) ; le sol défile sous les pieds."""
    x = s % 1; P = buste(2, A(0, 0, .905 + .022 * np.sin(np.pi * x)), tete=0); av, pas = ("G", "D") if s < 1 else ("D", "G"); k = 1 if av == "G" else -1
    l = max(0, (x - .55) / .45); orteils(P, av, A(k * .105, lerp(-.353, .115, x), .006), 26 * l * l); orteils(P, pas, A(-k * .105, lerp(.115, -.353, lisse(x)), .006 + .055 * np.sin(np.pi * x)), lerp(26, 0, min(1, x * 1.25))); return avec(pendre(P))
def mollets_h(s): return avec(pendre(mollets_barre(s)[0]))
def shrugs_h(s): P = droit(); hausser(P, .052 * s, .006 * s); return avec(pendre(P))

# ---------------------------------------------------------------- Machines
FIXE = (A(0, 0, 0), np.eye(3))
def tige(a, b): a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); return a, aligne((b - a) / L), L
def charge(y, l, x=0., deg=0): R = rot((0, 0, 1), rad(deg)); return {"tour": (A(x, y, 0), R), "tour-levee": (A(x, y, max(0, l)), R)}
def ici(P, *noms, **plus): return P, {**{n: FIXE for n in noms}, **{k.replace("_", "-"): v for k, v in plus.items()}}
def saisir(P, y, z, x=.262, pole=(.6, .8, -.2)):
    """Mains sur les poignées latérales du siège."""
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * x, y, z), np.asarray(pole, float) * A(k, 1, 1), A(0, -1, 0))
def presse(th, lean, z, sled, haut=0., x=.125, ouvre=8, une=False, tete=16):
    a = rad(th); d, n = A(0, -np.cos(a), np.sin(a)), A(0, np.sin(a), np.cos(a)); R = np.stack([A(1, 0, 0), n, d], 1); han = A(0, 0, z); cadre = {45: "cadre-presse", 0: "cadre-presse-0", 90: "cadre-presse-90"}[th]
    def f(s):
        P = allonge(lean, han, tete, None); dx = (0 if une else x) - .113 * (not une); L = lerp(.866, .632, s); t = np.sqrt(L * L - haut * haut - dx * dx)
        for c, k in (("G", 1), ("D", -1)):
            if une and c == "D": P.jambe(c, A(-.200, -.470, CHEV_Z), A(-.4, -.5, 1), A(-.25, -1, 0)); continue
            P.jambe(c, han + A(k * (.060 if une else x), 0, 0) + n * haut + d * t, n + A(k * (.10 if une else 1.9 * x), 0, 0), n + A(k * np.tan(rad(ouvre)), 0, 0), -d)
        saisir(P, *((-.05, z - .075) if th < 80 else (-.06, z)), x=.262 if th < 80 else .285); return ici(P, cadre, **{sled: (han + d * (t + CHEV_Z) + n * .04, R)}, **(charge(.80, .36 * (1 - s)) if th == 0 else {}))
    return f
P45 = lambda **k: presse(45, 45, .50, "sled_45", **k)
def mollets_presse(s):
    """Jambes tendues, avant-pieds en bas du plateau : seule la cheville bouge."""
    a = rad(45); d, n = A(0, -np.cos(a), np.sin(a)), A(0, np.sin(a), np.cos(a)); han = A(0, 0, .50); P = allonge(45, han, 16, None); b = rad(lerp(-25, 33, s)); L = lerp(.125, .165, s); an = -.150 - (L * np.cos(b) - .07 * np.sin(b)); ad = np.sqrt(.884 ** 2 - an * an); q = d * np.cos(b) - n * np.sin(b)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, han + A(k * .115, 0, 0) + n * an + d * ad, n, n * np.cos(b) + d * np.sin(b), -q)
    saisir(P, -.05, .425); return ici(P, "cadre-presse", sled_45=(han + d * (ad + .07 * np.cos(b) + L * np.sin(b) + .006) + n * .04, np.stack([A(1, 0, 0), n, d], 1)))
def hack(s):
    """Le dos glisse sur le rail à 45°, les pieds restent sur le plateau."""
    L = lerp(.881, .608, s); han = K.HACK_F - A(0, -.7071, .7071) * .20 + K.RH * np.sqrt(L * L - .04); P = allonge(45, han, 10, None); P.R["lombes"] = P.R["thorax"] = PENCHE(-45); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, K.HACK_F + A(k * .130, 0, 0), A(k * .28, -.9, .5), A(k * .16, -.866, .5), K.N_HACK); P.bras_ik(c, han + PENCHE(-45) @ A(k * .285, -.13, .535), PENCHE(-45) @ A(k * .7, -.2, -1), PENCHE(-45) @ A(0, 0, 1))
    return ici(P, "cadre-hack", sled_hack=(han, np.eye(3)))
def levier(P, r=.385, dos=False, cotes="GD", x=.250, piece="rouleau"):
    """Boudin contre les tibias (devant) ou derrière les chevilles ; ses bras pivotent dans l'axe des genoux."""
    c = cotes[0]; g, h = P.pos["tibia" + c], P.pos["pied" + c]; t = u((h - g) * A(0, 1, 1)); f = np.cross(t, A(1, 0, 0)) * (-1 if dos else 1); m = g * A(0, 1, 1) + t * r + f * (.098 if dos else .100); D = {piece: (m if len(cotes) > 1 else m + A(g[0], 0, 0), np.eye(3))}
    for c in cotes: k = 1 if c == "G" else -1; D["tige-" + c] = tige(g * A(0, 1, 1) + A(k * x, 0, 0), m + A(k * x, 0, 0))
    return D
def _jambes(psi0, psi1, dos):
    def f(s):
        P = allonge(12, A(0, 0, .60), 6, None)
        for c in "GD": patte(P, c, 89, lerp(psi0, psi1, s), 1)
        saisir(P, -.02, .545, .255); return ici(P, "siege-jambes", **levier(P, dos=dos), **charge(.62, .30 * s), **({"cale-cuisses": (A(0, -.315, .735), np.eye(3))} if dos else {}))
    return f
def leg_curl(s):
    P = buste(89, A(0, 0, .68), tete=.80)
    for c, k in (("G", 1), ("D", -1)): patte(P, c, -86, lerp(4, 116, s), 1); P.bras_ik(c, A(k * .235, -.84, .42), A(k, .1, .2), A(-k, 0, 0))
    return ici(P, "cadre-allonge", **levier(P, dos=True), **charge(-1.25, .30 * s))
def leg_curl_debout(s):
    P = buste(9, A(0, .02, .962), tete=.5); P.jambe("D", A(-.115, .02, CHEV_Z), A(-.08, -1, 0), A(-.10, -1, 0)); patte(P, "G", lerp(9, -2, s), lerp(26, 108, s), 1)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * .20, -.42, 1.16), A(k * .8, .5, -.8), A(-k, 0, 0))
    return ici(P, "cadre-debout", **levier(P, dos=True, cotes="G", x=.255, piece="rouleau-court"))
def pointes(s, tourne_=0., une=False, pen=1.5, x=.125, bas=-17, haut_=30, y=0.):
    """Avant-pieds sur la cale ; tourne_ > 0 : pointes ouvertes. Rend la pose, jambes tendues."""
    a = lerp(bas, haut_, s); py = lerp(-.110, -.150, s); H = {}
    for c, k in (("G", 1), ("D", -1)):
        Rz = rot((0, 0, 1), rad(k * tourne_)); piv = A(k * (.062 if une else x) + k * np.sin(rad(tourne_)) * .125, y - .110 + .125 * (1 - np.cos(rad(tourne_))) * 0, .106); R = Rz @ PENCHE(a); H[c] = (piv + Rz @ A(0, py + .110, 0) + R @ (A(0, .015, CHEV_Z) - A(0, py, 0)), R)
    ch = H["G"][0]; dx = abs(ch[0]) - (.062 if une else .113) if une else abs(ch[0]) - .113; P = buste(pen, A(-.051 if une else 0, ch[1] - .012, ch[2] + np.sqrt(((L_CUISSE + L_TIBIA) * .9985) ** 2 - dx * dx * (not une))), tete=.5)
    for c, k in (("G", 1), ("D", -1)):
        if une and c == "D": patte(P, "D", 4, 62, 2); continue
        q, R = H[c]; P.jambe(c, q, R @ A(0, -1, 0) * A(1, 1, 0), R @ A(0, -1, 0), R @ A(0, 0, 1))
    return P
def mollets_machine(**o):
    def f(s):
        P = pointes(s, **o); d = P.pos["thorax"] - REPOS["thorax"]
        for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, d + A(k * .235, -.360, 1.425), A(k * .7, .1, -1), A(0, 0, 1))
        return ici(P, "cadre-mollets", "cale", epauliere=(d * A(0, 0, 1) + A(d[0], 0, 0), np.eye(3)), **charge(-.80, .10 * s))
    return f
def mollets_smith(s): P, d = mollets_barre(s); return P, {**d, "cale": FIXE, "cadre-smith": (A(0, SMITH_Y, 0), np.eye(3))}
SMITH_Y = float(mollets_barre(.5)[1]["barre"][0][1])
def mollets_assis(s):
    y = -.318; a = rad(lerp(-17, 28, s)); py = lerp(-.110, -.150, s); R = PENCHE(np.degrees(a)); ch = A(0, y + py, .106) + R @ (A(0, .015, CHEV_Z) - A(0, py, 0)); P = allonge(-4, A(0, .06, .595), 0, None)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, ch + A(k * .125, 0, 0), A(0, -.4, 1), R @ A(k * .06, -1, 0), R @ A(0, 0, 1))
    g, h = P.pos["tibiaG"], P.pos["cuisseG"]; m = lerp(g, h, .17) * A(0, 1, 1) + A(0, 0, .130); t = np.arctan2(g[2] - h[2], h[1] - g[1])
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, m + A(k * .270, 0, .052), A(k, .8, -.3), A(-k, 0, 0))
    return ici(P, "tabouret", cale=(A(0, y, 0), np.eye(3)), genouillere=(m, PENCHE(np.degrees(t))), tige_G=tige(A(.28, -.80, .56), m + A(.28, 0, .052)), tige_D=tige(A(-.28, -.80, .56), m + A(-.28, 0, .052)))
def mollets_ane(s):
    P = pointes(s, pen=80); P.R["cou"] = PENCHE(66); P.R["tete"] = PENCHE(56); P.axe()
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * .215, -.560, .60), A(k * .5, .6, 0), A(-k, 0, 0))
    return ici(P, "cale", appui_bas=(A(0, -.560, 0), np.eye(3)), lest_dos=(sur(P, "bassin", A(0, .118, 1.060)), PENCHE(80)))
def bras_croises(P):
    R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, sur(P, "thorax", A(-k * .105, -.222 - (.050 if k < 0 else 0), 1.335 + k * .02)), R @ A(k * .8, -.35, -1), R @ A(-k * .25, 0, 1))
def _lombaire(mains):
    han = A(0, 0, .86); e, f_ = A(0, .7071, -.7071), A(0, -.7071, -.7071)
    def f(s):
        P = buste(lerp(45, 124, s), han, 0, .8)
        for c, k in (("G", 1), ("D", -1)): P.jambe(c, han + A(k * .115, 0, 0) + e * .884, f_, f_ + A(k * .1, 0, 0), -e)
        R = P.R["thorax"]; plus = {}
        if mains == "croises": bras_croises(P)
        elif mains == "nuque":
            for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, P.pos["tete"] + P.R["tete"] @ A(k * .062, .118, .075), R @ A(k, .25, .35), R @ A(k * .15, 0, -1))
        else:
            for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, sur(P, "thorax", A(k * .168, -.228, 1.27)), R @ A(k * .8, .1, -1), R @ A(0, -.1, 1))
            plus = {"lest-disque": (sur(P, "thorax", A(0, -.212, 1.27)), R)}
        return ici(P, "cadre-lombaire", **plus)
    return f
def hyper_inverse(s):
    P = buste(89, A(0, 0, 1.02), tete=.85)
    for c, k in (("G", 1), ("D", -1)): patte(P, c, lerp(3, -88, s), 4, -1); P.bras_ik(c, A(k * .235, -.70, .555), A(k, .3, .3), A(0, -1, 0))
    return ici(P, "cadre-inverse")
Z_POT = 1.62
def pec_deck(s):
    P = fauteuil(); b = rad(lerp(-6, 76, s)); D = {}
    for c, k in (("G", 1), ("D", -1)):
        e = P.pos["bras" + c]; d = A(k * np.cos(b), -np.sin(b), -.06); v = A(-k * np.sin(b), -np.cos(b), 0); cd = e + L_BRAS * u(d); P.bras(c, cd, u(A(0, 0, 1) + .06 * v), -d); m = cd + A(0, 0, .150) + v * .078; D["coussin-bras-" + c] = (m, rot((0, 0, 1), -k * b)); p = m + v * .022; h = A(p[0], p[1], Z_POT); D["tige-2" + c] = tige(p, h); D["tige-" + c] = tige(A(k * .19, 0, Z_POT), h)
    return ici(P, "cadre-pec", "banc-incline-10", **D, **charge(.66, .30 * s))
def face_machine(x=.235):
    P = buste(3, A(0, .02, .535), tete=.2)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * x, -.36, CHEV_Z), A(k * .5, -.5, 1), A(k * .30, -1, 0))
    return P
def pec_inverse(s):
    P = face_machine(); b = rad(lerp(86, -14, s)); D = {}
    for c, k in (("G", 1), ("D", -1)):
        P.bras_ik(c, P.pos["bras" + c] + .642 * A(k * np.cos(b), -np.sin(b), .0), A(k * np.sin(b) + k * .2, .3 * np.cos(b) + .1, -1), A(0, 0, 1)); h, R = haltere(P, c); D["manette-" + c] = (h, R); q = A(h[0], h[1], Z_POT); D["tige-2" + c] = tige(h + A(0, 0, .07), q); D["tige-" + c] = tige(A(k * .19, 0, Z_POT), q)
    return ici(P, "cadre-pec-inverse", **D, **charge(-.80, .30 * s))
def _manettes(P, piv):
    D = {}
    for c, k in (("G", 1), ("D", -1)): h, R = haltere(P, c); x = h + R[:, 0] * -.075; D["manette-" + c] = (h, R); D["tige-" + c] = tige(A(*piv) * A(k, 1, 1), x)
    return D
def convergente(s):
    P = fauteuil()
    for c, k in (("G", 1), ("D", -1)): e = P.pos["bras" + c]; a = sur(P, "thorax", A(k * .375, -.180, 1.300)); b = A(k * .150, e[1] - .640, a[2] + .03); P.bras_ik(c, lerp(a, b, s) + A(k * .025, 0, 0) * np.sin(np.pi * s), A(k, .35, -.35), A(-k, .10, 0))
    return ici(P, "banc-incline-10", "cadre-convergent", **_manettes(P, (.55, -.58, .25)), **charge(.68, .30 * s))
def rowing_assis(s):
    P = face_machine()
    for c, k in (("G", 1), ("D", -1)): e = P.pos["bras" + c]; a, b = e + A(k * .02, -.625, -.13), A(k * .285, -.115, e[2] - .22); P.bras_ik(c, lerp(a, b, s), A(k * .45, .8, -.5), A(0, 0, 1))
    D = {}
    for c, k in (("G", 1), ("D", -1)): h, R = haltere(P, c); D["manette-" + c] = (h, R); D["tige-" + c] = tige(A(k * .34, -.40, .22), h - A(0, 0, .075))
    return ici(P, "appui-poitrine", **D, **charge(-.86, .30 * s))
def _epaules(x0, x1):
    def f(s):
        P = fauteuil(); hausser(P, .022 * s)
        for c, k in (("G", 1), ("D", -1)): e = P.pos["bras" + c]; b = A(k * x0, e[1] - .060, e[2] + .165); t = A(k * x1, e[1] - .030, e[2] + np.sqrt((L_TENDU - .012) ** 2 - (x1 - .19) ** 2)); P.bras_ik(c, lerp(b, t, s), A(k, -.2, -.7), A(-k, 0, 0))
        D = {}
        for c, k in (("G", 1), ("D", -1)): h, R = haltere(P, c); D["manette-" + c] = (h, R); D["tige-" + c] = tige(A(k * .42, .60, 1.38), h + A(k * .078, 0, 0))
        return ici(P, "banc-incline-10", "cadre-epaules", **D, **charge(.78, .30 * s))
    return f
def militaire_guide(s):
    P = fauteuil(); hausser(P, .022 * s); e = P.pos["brasG"]; y = sur(P, "tete", A(0, -.153, 1.64))[1] - .040; b0 = sur(P, "tete", A(0, -.15, 1.590))[2]; x = .300; b = A(0, y, lerp(b0, e[2] + np.sqrt((L_TENDU - .004) ** 2 - (x - e[0]) ** 2 - (y - e[1]) ** 2), s)); deux_mains(P, b, x, (.8, -.35, -.7)); return ici(P, "banc-incline-10", barre=(b, np.eye(3)), cadre_smith=(A(0, y, 0), np.eye(3)))
def laterales_machine(s):
    P = fauteuil(); a = rad(lerp(16, 88, s)); D = {}
    for c, k in (("G", 1), ("D", -1)):
        e = P.pos["bras" + c]; d = A(k * np.sin(a), -.05, -np.cos(a)); o = A(k * np.cos(a), 0, np.sin(a)); P.bras(c, e + L_BRAS * u(d), A(0, -1, 0), -d); m = e + d * .205 + o * .078; D["coussin-lat-" + c] = (m, np.stack([k * o, A(0, 1, 0), np.cross(k * o, A(0, 1, 0))], 1)); q = m + o * .022; D["tige-2" + c] = tige(q, A(q[0], .30, q[2])); D["tige-" + c] = tige(A(k * .19, .30, 1.02), A(q[0], .30, q[2]))
    return ici(P, "banc-incline-10", "cadre-lateral", **D, **charge(.66, .30 * s))
def au_pupitre():
    """Assis, buste penché, arrière des bras sur le coussin."""
    P = buste(24, A(0, .10, .535), tete=.6)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .250, -.24, CHEV_Z), A(k * .55, -.5, 1), A(k * .30, -1, 0))
    return P
def curl_pupitre(s): P = au_pupitre(); H = avant_bras(P, K.PUPITRE_DEG, 0, lerp(12, 119, s), .0, lambda k, t: A(k, 0, 0)); return ici(P, "pupitre", barre=((H[1][0] + H[-1][0]) / 2, np.eye(3)))
def curl_machine(s):
    P = au_pupitre(); avant_bras(P, K.PUPITRE_DEG, 0, lerp(10, 120, s), .0, lambda k, t: A(k, 0, 0)); D = {}
    for c, k in (("G", 1), ("D", -1)): h, R = haltere(P, c); cd = P.pos["avb" + c]; D["manette-" + c] = (h, R); D["tige-" + c] = tige(A(k * .315, cd[1], cd[2]), h + A(k * (.315 - abs(h[0])), 0, 0))
    return ici(P, "pupitre", **D, axe_coude=(A(0, P.pos["avbG"][1], P.pos["avbG"][2]), np.eye(3)), **charge(-.92, .30 * s))
def dips_machine(s):
    """À genoux sur la plateforme : elle monte et descend avec le corps."""
    e0 = lerp(1.16 + .628, 1.16 + .345, s); pen = lerp(3, 14, s); P0 = buste(pen, A(0, 0, 0), tete=.4); han = A(0, .02 + lerp(0, .06, s), e0 - P0.pos["brasG"][2]); P = buste(pen, han, tete=.4)
    for c, k in (("G", 1), ("D", -1)): g = P.pos["cuisse" + c] + L_CUISSE * u(A(0, -.12, -1)); P.jambe(c, g + A(0, L_TIBIA * .985, .035), A(0, -1, -.35), A(0, .92, -.38), A(0, -.38, -.92)); P.bras_ik(c, A(k * .290, -.115, 1.16), A(k * .35, 1, .15), A(0, -1, 0))
    g = P.pos["tibiaG"]; return ici(P, "cadre-dips", agenouilloir=(A(0, 0, g[2] - .058), np.eye(3)), **charge(-.80, .36 * (1 - s)))
def _cuisses(b0, b1, dehors):
    def f(s):
        P = allonge(12, A(0, 0, .535), 6, None); b = rad(lerp(b0, b1, s)); D = {}
        for c, k in (("G", 1), ("D", -1)):
            h = P.pos["cuisse" + c]; d = A(k * np.sin(b), -np.cos(b), 0); o = A(k * np.cos(b), np.sin(b), 0); g = h + L_CUISSE * d; P.jambe(c, g + d * .03 - A(0, 0, L_TIBIA * .996), d + A(0, 0, .6), d); m = g - d * .055 + o * (.092 if dehors else -.086) + A(0, 0, .005); D["coussin-cuisse-" + c] = (m, rot((0, 0, 1), k * b)); q = m - A(0, 0, .055) + o * (.012 if dehors else -.012); p = A(k * .113, 0, .30); D["tige-2" + c] = tige(q, A(q[0], q[1], .30)); D["tige-" + c] = tige(p, A(q[0], q[1], .30))
        saisir(P, -.03, .52); return ici(P, "banc-incline-10", "cadre-cuisses", **D, **charge(.66, .30 * s))
    return f
def hip_thrust_machine(s):
    P, d = hip_thrust(s); b = d["barre"][0] + A(0, -.010, .014); deux_mains(P, b, .330, (.8, .5, -.4)); return ici(P, "banc-travers", "cadre-thrust", rouleau_hanche=(b, np.eye(3)), tige_G=tige(A(.36, .42, .34), b + A(.36, 0, 0)), tige_D=tige(A(-.36, .42, .34), b + A(-.36, 0, 0)))
def kick_machine(s):
    P = buste(48, A(0, 0, .935), tete=.7); P.jambe("D", A(-.110, .0, CHEV_Z + .062), A(-.08, -1, 0), A(-.08, -1, 0)); patte(P, "G", lerp(66, -48, s), lerp(104, 8, s), 1); R = P.R["piedG"]; q = P.pos["piedG"] + R @ A(0, -.050, -CHEV_Z - .002)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * .20, -.72, .92), A(k, .3, -.5), A(-k, 0, 0))
    return ici(P, "cadre-kick", plateau_pied=(q, R), tige_G=tige(A(.300, .30, 1.56), q + R @ A(.19, 0, -.02)))
def crunch_machine(s):
    P = buste(-6, A(0, 0, .535), 0, 1); P.R["lombes"] = PENCHE(lerp(-6, 16, s)); P.R["thorax"] = PENCHE(lerp(-6, 40, s)); P.R["cou"] = PENCHE(lerp(-2, 52, s)); P.R["tete"] = PENCHE(lerp(2, 62, s)); P.axe(); R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .13, -.260, .165), A(k * .1, -.5, 1), A(k * .1, -1, .15), A(0, .15, 1)); P.bras_ik(c, sur(P, "thorax", A(k * .235, -.245, 1.390)), R @ A(k * .8, .2, -1), R @ A(0, 0, 1))
    m = sur(P, "thorax", A(0, -.212, 1.345)); D = {}
    for c, k in (("G", 1), ("D", -1)): h, Rm = haltere(P, c); D["manette-" + c] = (h, Rm); D["tige-" + c] = tige(A(k * .29, .02, .72), m + R @ A(k * .29, 0, 0)); D["tige-2" + c] = tige(m + R @ A(k * .20, 0, 0), m + R @ A(k * .29, 0, 0))
    return ici(P, "dossier-bas", "cadre-crunch", coussin_poitrine=(m, R), **D, **charge(.60, .26 * s))
def rowing_t(s):
    """Barre ancrée derrière soi, disques devant : la charge décrit un arc autour de l'ancrage."""
    P = buste(47, hanche(154, 4), tete=.6); pieds(P, .215, 14); e = P.pos["brasG"]; piv = A(0, 1.50, .06); g = lambda a: piv + 1.80 * A(0, -np.cos(a), np.sin(a)); dx = .092 - e[0]
    a0 = moitie(lambda a: np.linalg.norm(g(a) + A(.092, 0, 0) - e) - (L_TENDU - .004), .05, .9); a = lerp(a0, a0 + rad(10.8), s); R = PENCHE(-np.degrees(a)); b = g(a)
    for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, b + A(k * .092, 0, 0), A(k * .55, .7, .8), R @ A(0, -1, 0))
    return ici(P, t_bar=(piv, R), ancrage=(A(0, 1.50, 0), np.eye(3)))

def _col(g, galet, sens, dur, c1, c2, c3, muscles, piece, cam, plus=()):
    return dict(f=colonne(g, galet[1], galet[2], sens), dur=dur, cles=[(0, 0), (c1, 1), (c2, 1), (c3, 0), (100, 0)], con=(0, c1), muscles=muscles, decor=DECOR_COLONNE + piece + list(plus), camera=cam)
def _cols(f, dur, cles, con, muscles, piece, cam, n=1):
    return dict(f=f, dur=dur, cles=cles, con=con, muscles=muscles, decor=DECOR_COLONNE + [x + "-2" for x in DECOR_COLONNE] * (n - 1) + piece, camera=cam)
def _k(a, b, c): return [(0, 0), (a, 1), (b, 1), (c, 0), (100, 0)]
def _cam(az, haut, y, z, dist, x=0.): return dict(azimut=az, haut=haut, centre=(x, y, z), dist=dist)
def _b(f, dur, cles, con, muscles, decor, cam): return dict(f=f, dur=dur, cles=cles, con=con, muscles=muscles, decor=decor, camera=cam)
OLY = ["barre-olympique"]; Q3 = {"quadriceps": 1, "fessiers": .9, "lombaires": .5}; H3 = {"ischios": 1, "fessiers": .9, "lombaires": .6}
TR = ["tour", "tour-levee"]; TG = ["tige-G", "tige-D"]; TG2 = TG + ["tige-2G", "tige-2D"]; MAN = ["manette-G", "manette-D"]; BI = ["banc-incline-10"]; EP = {"deltoide-ant": 1, "deltoide-lat": .9, "triceps": .7}; DP = {"deltoide-post": 1, "trapezes": .8}
def _presse3d(f, sled, cadre="cadre-presse", plus=(), cam=None): return _b(f, 4, _k(45, 52, 80), (52, 80), {"quadriceps": 1, "fessiers": .9}, [cadre, sled, *plus], cam or _cam(62, .24, -.18, .72, 2.35))
def _mol(cam=None, **o): return _b(mollets_machine(**o), 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, ["cadre-mollets", "epauliere", "cale"] + TR, cam or _cam(136, .14, -.10, 1.0, 2.45))
def _lom(m, plus=()): return _b(_lombaire(m), 4.2 if m == "nuque" else 4, _k(45, 52, 80), (52, 80), {"fessiers": 1, "ischios": .9, "lombaires": .8}, ["cadre-lombaire", *plus], _cam(108, .16, -.04, .74, 2.25))
MACHINES = {
    "presse-a-cuisses": _presse3d(P45(), "sled-45"), "presse-cuisses-pieds-hauts": _presse3d(P45(haut=.125), "sled-45"), "presse-cuisses-pieds-bas": _presse3d(P45(haut=-.120), "sled-45"),
    "presse-cuisses-pieds-ecartes": _presse3d(P45(x=.265, ouvre=26, haut=.03), "sled-45", cam=_cam(112, .62, -.20, .70, 2.35)), "presse-cuisses-pieds-serres": _presse3d(P45(x=.062, ouvre=0), "sled-45", cam=_cam(112, .62, -.20, .70, 2.35)),
    "presse-unilaterale": {**_presse3d(P45(une=True), "sled-45"), "dur": 4.2, "cles": _k(42, 50, 82), "con": (50, 82)},
    "presse-cuisses-horizontale": _presse3d(presse(0, 22, .52, "sled_0", haut=.03), "sled-0", "cadre-presse-0", TR, _cam(66, .20, -.10, .70, 2.35)), "presse-cuisses-verticale": _presse3d(presse(90, 90, .26, "sled_90", haut=.02, tete=8), "sled-90", "cadre-presse-90", cam=_cam(68, .20, .18, .72, 2.40)),
    "mollets-presse": _b(mollets_presse, 3.4, _k(36, 48, 88), (0, 36), {"mollets": 1}, ["cadre-presse", "sled-45"], _cam(76, .20, -.24, .80, 2.30)),
    "hack-squat": _b(hack, 4.4, _k(42, 50, 82), (50, 82), {"quadriceps": 1, "fessiers": .9}, ["cadre-hack", "sled-hack"], _cam(58, .20, .10, .80, 2.50)),
    "leg-extension": _b(_jambes(98, 4, False), 3.6, _k(32, 40, 88), (0, 32), {"quadriceps": 1}, ["siege-jambes", "rouleau"] + TG + TR, _cam(58, .18, -.12, .68, 2.20)),
    "leg-curl-assis": _b(_jambes(6, 106, True), 3.8, _k(34, 42, 90), (0, 34), {"ischios": 1}, ["siege-jambes", "rouleau", "cale-cuisses"] + TG + TR, _cam(72, .06, -.14, .66, 2.20)),
    "leg-curl": _b(leg_curl, 3.6, _k(32, 40, 88), (0, 32), {"ischios": 1, "mollets": .6}, ["cadre-allonge", "rouleau"] + TG + TR, _cam(112, .34, -.04, .62, 2.45)),
    "leg-curl-debout": _b(leg_curl_debout, 3.6, _k(32, 40, 88), (0, 32), {"ischios": 1}, ["cadre-debout", "rouleau-court", "tige-G"], _cam(122, .16, 0, .90, 2.20)),
    "mollets-debout": _mol(), "mollets-debout-machine-unilateral": _mol(une=True), "mollets-debout-pointes-ecartees": _mol(tourne_=32), "mollets-debout-pointes-rentrees": _mol(tourne_=-16, x=.150),
    "mollets-smith": _b(mollets_smith, 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, OLY + ["cale", "cadre-smith"], _cam(142, .14, 0, 1.0, 2.45)),
    "mollets-assis": _b(mollets_assis, 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, ["tabouret", "cale", "genouillere"] + TG, _cam(66, .18, -.16, .62, 2.05)),
    "mollets-ane": _b(mollets_ane, 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, ["cale", "appui-bas", "lest-dos"], _cam(118, .20, -.14, .74, 2.15)),
    "extension-lombaire-banc": _lom("croises"), "extension-lombaire-prisonnier": _lom("nuque"), "extension-lombaire-lestee": _lom("disque", ["lest-disque"]),
    "hyperextension-inversee": _b(hyper_inverse, 4.2, _k(30, 54, 92), (0, 30), {"lombaires": 1, "fessiers": 1, "ischios": .9}, ["cadre-inverse"], _cam(112, .24, .05, .80, 2.40)),
    "pec-deck": _b(pec_deck, 3.6, _k(40, 48, 88), (0, 40), {"pectoraux": 1}, ["cadre-pec"] + BI + ["coussin-bras-G", "coussin-bras-D"] + TG2 + TR, _cam(26, .22, 0, .92, 2.35)),
    "pec-deck-inverse": _b(pec_inverse, 3.8, _k(38, 46, 88), (0, 38), DP, ["cadre-pec-inverse"] + MAN + TG2 + TR, _cam(152, .26, 0, .92, 2.35)),
    "developpe-machine-convergente": _b(convergente, 3.8, _k(40, 48, 88), (0, 40), {"pectoraux": 1, "deltoide-ant": .8}, BI + ["cadre-convergent"] + MAN + TG + TR, _cam(34, .26, -.06, .78, 2.30)),
    "rowing-machine-assis": _b(rowing_assis, 3.6, _k(36, 44, 88), (0, 36), {"trapezes": 1, "deltoide-post": .6}, ["appui-poitrine"] + MAN + TG + TR, _cam(138, .24, -.08, .78, 2.30)),
    "developpe-epaules-machine": _b(_epaules(.405, .405), 3.6, _k(32, 40, 88), (0, 32), EP, BI + ["cadre-epaules"] + MAN + TG + TR, _cam(28, .16, 0, .92, 2.45)),
    "developpe-epaules-convergent": _b(_epaules(.430, .310), 3.6, _k(32, 40, 88), (0, 32), EP, BI + ["cadre-epaules"] + MAN + TG + TR, _cam(20, .16, 0, .92, 2.45)),
    "developpe-militaire-guide": _b(militaire_guide, 3.8, _k(36, 44, 90), (0, 36), EP, BI + OLY + ["cadre-smith"], _cam(40, .16, 0, .98, 2.55)),
    "elevations-laterales-machine": _b(laterales_machine, 3.4, _k(32, 40, 88), (0, 32), {"deltoide-lat": 1}, BI + ["cadre-lateral", "coussin-lat-G", "coussin-lat-D"] + TG2 + TR, _cam(26, .20, 0, .82, 2.25)),
    "curl-pupitre": _b(curl_pupitre, 3.7, _k(32, 40, 88), (0, 32), {"biceps": 1}, ["pupitre", "barre-curl"], _cam(56, .24, -.10, .74, 2.05)),
    "curl-machine": _b(curl_machine, 3.6, _k(32, 40, 88), (0, 32), {"biceps": 1}, ["pupitre", "axe-coude"] + MAN + TG + TR, _cam(64, .22, -.14, .72, 2.15)),
    "dips-machine": _b(dips_machine, 3.6, _k(44, 52, 84), (52, 84), {"triceps": 1, "deltoide-ant": .7}, ["cadre-dips", "agenouilloir"] + TR, _cam(118, .14, -.06, 1.06, 2.60)),
    "abduction-machine": _b(_cuisses(5, 45, True), 3.6, _k(36, 46, 90), (0, 36), {"fessiers": 1}, BI + ["cadre-cuisses", "coussin-cuisse-G", "coussin-cuisse-D"] + TG2 + TR, _cam(26, .36, -.12, .66, 2.15)),
    "adduction-machine": _b(_cuisses(45, 3, False), 3.6, _k(36, 46, 90), (0, 36), {"adducteurs": 1}, BI + ["cadre-cuisses", "coussin-cuisse-G", "coussin-cuisse-D"] + TG2 + TR, _cam(18, .36, -.12, .66, 2.15)),
    "hip-thrust-machine": _b(hip_thrust_machine, 4, _k(36, 46, 90), (0, 36), {"fessiers": 1, "ischios": .8}, ["banc-travers", "cadre-thrust", "rouleau-hanche"] + TG, _cam(66, .24, -.22, .46, 1.95)),
    "kickback-fessier-machine": _b(kick_machine, 4.4, _k(34, 57, 93), (0, 34), {"fessiers": 1, "ischios": .8}, ["cadre-kick", "plateau-pied", "tige-G"], _cam(104, .18, -.06, .82, 2.30)),
    "crunch-machine": _b(crunch_machine, 3.4, _k(32, 40, 88), (0, 32), {"abdos": 1}, ["dossier-bas", "cadre-crunch", "coussin-poitrine"] + MAN + TG2 + TR, _cam(56, .18, -.08, .74, 2.10)),
    "rowing-t-bar": _b(rowing_t, 3.8, _k(34, 42, 88), (0, 34), {"trapezes": 1, "deltoide-post": .8, "biceps": .6}, ["t-bar", "ancrage"], _cam(112, .28, .30, .74, 2.75)),
}
# ---------------------------------------------------------------- Poids du corps
APPUIS = {n: np.array(p) for n, p in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "appuis.json"))).items()}      # contour de chaque os (humain.py)
Z_ = A(0, 0, 1); JAMBE = L_CUISSE + L_TIBIA - .0012; REACH = L_BRAS + L_AVB - .0012; TRONC0 = (REPOS["brasG"] - REPOS["cuisseG"]) * A(0, 1, 1)
def bas(P, *noms): return min((P.pos[o] + (APPUIS[n] - REPOS[o]) @ P.R[o].T)[:, 2].min() for n in noms for o in [n.replace("paume", "main")])
def glisser(P, d):
    for n in P.pos: P.pos[n] = P.pos[n] + d
    return P
def poser(P, *noms, z=0.): return glisser(P, A(0, 0, z - bas(P, *noms)))
def milieu(P, o): return (P.pos[o + "G"] + P.pos[o + "D"]) / 2
def membre(P, c, phi, psi, ec=0., pf=0., R=np.eye(3)):
    """Jambe par ses angles : cuisse levée de phi° vers l'avant (180 : au plafond), genou plié de psi°, écartée de ec°, pointe tendue de pf°. R : repère du corps."""
    k = 1 if c == "G" else -1; B = R @ rot((0, 1, 0), rad(-k * ec)); a, b, p = rad(phi), rad(phi - psi), rad(pf); d = lambda x: A(0, -np.sin(x), -np.cos(x)); f = lambda x: A(0, -np.cos(x), np.sin(x))
    ch = P.pos["cuisse" + c] + B @ (L_CUISSE * d(a) + L_TIBIA * d(b)); P.jambe(c, ch, B @ f(a), B @ (np.cos(p) * f(b) + np.sin(p) * d(b)), B @ (np.sin(p) * f(b) - np.cos(p) * d(b))); return ch
def main_libre(P, c, poignet, doigts, paume, pole):
    """Main ouverte : doigts et paume donnés, poignet amené en place."""
    k = 1 if c == "G" else -1; t = u(np.asarray(doigts, float)); p = np.asarray(paume, float); p = u(p - (p @ t) * t); th = k * np.cross(p, t); m = A(k, 1, 1); e = P.pos["bras" + c]; w = np.asarray(poignet, float)
    d = w - e; L = np.linalg.norm(d); w = e + d * min(1, REACH / L); cd = ik(e, w, L_BRAS, L_AVB, np.asarray(pole, float)); P.bras(c, cd, w - cd, th); P.R["main" + c] = base(t, th) @ base(C.D45.astype(float) * m, A(0, -1, 0)).T
H_PAUME = {}
def main_plate(P, c, x, y, z=0., doigts=(0, -1, 0), pole=(.8, .7, .2), haut=0.):
    """Paume à plat sur une surface horizontale à la hauteur z ; (x, y) : place du poignet, côté gauche ; haut : talon de la main décollé."""
    k = 1 if c == "G" else -1; t = np.asarray(doigts, float) * A(k, 1, 1); m = A(k, 1, 1)
    R = base(u(t), k * np.cross(-Z_, u(t))) @ base(C.D45.astype(float) * m, A(0, -1, 0)).T; h = -((APPUIS["paume" + c] - REPOS["main" + c]) @ R.T)[:, 2].min(); main_libre(P, c, A(k * x, y, z + h + haut), t, -Z_, np.asarray(pole, float) * m)
def bras_droit(P, d, paume=(-1, 0, 0), r=.544, cotes="GD", pole=(.6, .8, -.4)):
    for c in cotes: m = A(1 if c == "G" else -1, 1, 1); d_ = u(np.asarray(d, float)) * m; main_libre(P, c, P.pos["bras" + c] + r * d_, d_, np.asarray(paume, float) * m, np.asarray(pole, float) * m)
def tempes(P):
    """Doigts aux tempes, coudes ouverts."""
    R, T = P.R["tete"], P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): main_libre(P, c, P.pos["tete"] + R @ A(k * .150, -.045, -.030), R @ A(-k * .20, .55, .75), R @ A(-k, -.1, -.1), T @ A(k, .1, .35))
def pen_vers(han, ep): d = ep - han; return np.degrees(np.arctan2(-d[1], d[2]) - np.arctan2(-TRONC0[1], TRONC0[2]))
def chev_pointes(y, z, deg): R = PENCHE(deg); return A(0, y, z) + R @ A(0, .128, CHEV_Z - .004) + A(0, 0, .066 * np.sin(rad(deg)))
def gainee(o, phi, L=None, tete=.90, dos=0.):
    """Corps rigide à plat ventre, levé de phi° autour de o (chevilles ou genoux)."""
    a = rad(phi); return buste(90 - phi, o + (L or JAMBE) * A(0, -np.cos(a), np.sin(a)), dos, tete)
def genoux_sol(P, y, x=.10, lever=0., z=.056):
    """Genoux au sol en y, tibias posés derrière (ou relevés de `lever`°)."""
    a = rad(lever)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * x, y, z) + L_TIBIA * A(0, np.cos(a), np.sin(a) + .02), A(0, -1, -.6), A(0, 1, -.10 + np.sin(a)), A(0, -.10 + np.sin(a), -1))
SOUFFLE = [(0, 0), (50, 1), (100, 0)]
def pompe(pieds=0., mains=0., x=.275, doigts=(-.10, -1, 0), pole=(.75, .8, .25), genoux=False, bas_=.205, dy=0., deg=78, y=.82):
    """Le corps pivote d'un bloc autour des orteils (ou des genoux) ; les mains ne bougent pas."""
    o = A(0, .50, .068) if genoux else chev_pointes(y, pieds + .010, deg); L = L_CUISSE if genoux else JAMBE; ep = lambda phi: milieu(gainee(o, phi, L), "bras"); h = mains + .040
    f0 = moitie(lambda f: ep(f)[2] - h - np.sqrt(REACH ** 2 - (x - .191) ** 2), -10, 70); ym = ep(f0)[1] + dy; z0 = ep(f0)[2]
    def f(s):
        P = gainee(o, moitie(lambda f: ep(f)[2] - lerp(z0, mains + bas_, s), -20, 70), L)
        if genoux: genoux_sol(P, .50, .10, 16, .068)
        else:
            for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .095, y, pieds + .010), deg, pole=A(0, -.2, -1))
        for c in "GD": main_plate(P, c, x, ym, mains, doigts, pole)
        return P, {}
    f.y = ym; return f
def sur_decor(f, **pieces): return lambda s: (lambda P: (P, {k.replace("_", "-"): v for k, v in pieces.items()}))(f(s)[0])
def coudes_sol(P, y, x=.185, z=.050):
    for c, k in (("G", 1), ("D", -1)): P.bras(c, A(k * x, y, z), A(-k * .10, -1, -.018), A(-k, 0, .0))
def planche_coudes(av=0., genoux=False):
    o = A(0, .50, .066) if genoux else chev_pointes(.82, .010, 78); L = L_CUISSE if genoux else JAMBE; ep = lambda phi: milieu(gainee(o, phi, L), "bras"); h = .050 + np.sqrt(L_BRAS ** 2 - av ** 2 - .006 ** 2); f0 = moitie(lambda f: ep(f)[2] - h, -10, 60); y = ep(f0)[1] - av
    def f(s):
        P = gainee(o, f0, L, dos=.5 * s)
        if genoux: genoux_sol(P, .50, .10, 16, .068)
        else:
            for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .095, .82, .010), 78, pole=A(0, -.2, -1))
        coudes_sol(P, y); return P, {}
    return f
def flanc(leve=0.):
    """Gainage latéral : tête vers +x, côté gauche au sol."""
    def f(s):
        a = 90 - 13.5 - .3 * s; R = rot((0, 1, 0), rad(a)); P = Pose(A(0, 0, .5), R); P.R["cou"] = rot((0, 1, 0), rad(a - 5)); P.R["tete"] = rot((0, 1, 0), rad(a - 8)); P.axe(); glisser(P, A(-P.pos["bassin"][0], 0, .050 + L_BRAS - P.pos["brasG"][2])); t = R @ Z_
        for c, k in (("G", 1), ("D", -1)):
            ec = -5.2 if k > 0 else (leve - (0 if leve else 6.5)); d = R @ rot((0, 1, 0), rad(-k * ec)) @ -Z_; P.jambe(c, P.pos["cuisse" + c] + JAMBE * d, A(0, -1, 0), A(0, -1, 0), -d)
        e = P.pos["brasG"]; P.bras("G", A(e[0], e[1], .050), A(.10, -1, -.018), A(-1, 0, 0)); bras_droit(P, (-.10, -.12, -1) if False else R @ A(-.02, -.10, -1) * A(-1, 1, 1), R @ A(1, 0, 0) * A(-1, 1, 1), cotes="D"); return P, {}
    return f
def grimpeur(s):
    """Planche bras tendus : un genou sous la poitrine, puis l'autre."""
    P, _ = PLANCHE_HAUTE(0)
    for c, k in (("G", 1), ("D", -1)): x = s if c == "G" else 1 - s; orteils(P, c, A(k * .085, lerp(.82, .02, x), .010 + .045 * np.sin(np.pi * x) + .035 * x), lerp(78, 58, x), pole=A(k * .10, -.55, -1))
    return P, {}
PLANCHE_HAUTE = pompe(); PLANCHE_HAUTE_2 = pompe(bas_=.52)
def pike(s):
    """V inversé : la tête descend entre et devant les mains."""
    y, w = .56, A(0, -.36, .040); ank = chev_pointes(y, 0, 40); ep = lerp(w + .545 * u(A(0, .44, .90)), A(0, -.30, .335), s); han = ik(ank, ep, JAMBE, np.linalg.norm(TRONC0), Z_); P = buste(pen_vers(han, ep), han, tete=lerp(.95, .86, s))
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .10, y, 0), 40, pole=A(0, -1, -.4)); main_plate(P, c, .270, w[1], 0, (-.10, -1, 0), (.8, .8, .2))
    return P, {}
def poirier(s):
    """Tête en bas, poitrine face au mur : le corps descend d'un bloc, pointes au contact du mur."""
    z = lerp(.040 + REACH - .002, .395, s); f = lambda p: _poirier(p, z, s).pos["piedG"][1] - .150; P = _poirier(moitie(f, 150., 190.), z, s)
    for c in "GD": main_plate(P, c, .275, .0, 0, (-.05, 1, 0), (.8, -.7, .1))
    return P, {"machine-mur": (A(0, .150 + .150 + .45 - .05, 0), np.eye(3))}
def _poirier(p, z, s):
    P = buste(p, A(0, 0, 1), tete=.94); glisser(P, A(0, lerp(.0, -.045, s), z) - milieu(P, "bras"))
    for c in "GD": membre(P, c, -p, 0, 2, 62, PENCHE(0))
    return P
def dips(s):
    P = buste(lerp(10, 33, s), A(0, 0, 1), tete=.35); glisser(P, A(0, lerp(-.03, -.215, s), 1.28 + lerp(L_TENDU - .004, .345, s)) - milieu(P, "bras"))
    for c, k in (("G", 1), ("D", -1)): membre(P, c, lerp(-4, -14, s), 78, 0, 35); P.bras_ik(c, A(k * .290, 0, 1.28), A(k * .55, 1, .35), A(0, -1, 0))
    return ici(P, "paralleles-hautes")
def dips_banc(s):
    """Mains au bord d'un banc derrière soi, talons sur un second banc."""
    an = A(0, -1.02, .42 + .062); zb = .42 + .040; z = lerp(zb + .492, zb + .245, s) - TRONC0[2]; han = A(0, an[1] + np.sqrt(JAMBE ** 2 - (z - an[2]) ** 2), z); P = buste(lerp(2, 5, s), han, tete=.5)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, an + A(k * .09, 0, 0), A(0, 0, 1), A(k * .15, -.25, 1), A(0, 1, .25)); main_plate(P, c, .235, .115, .42, (0, -1, 0), (.25, 1, .15))
    return P, {"banc-travers": (A(0, .0, 0), np.eye(3)), "banc-pieds": (A(0, -1.20, 0), np.eye(3))}
Z_BARRE = 2.24
def suspendu(ep, pen, tete=.4, haus=0., dos=0.): P = buste(pen, A(0, 0, 1), dos, tete); glisser(P, A(0, 0, Z_BARRE) + ep - milieu(P, "bras")); hausser(P, haus); return P
def traction(x=.36, pouce=-1, pen=(3, 15), jambes=(-4, 40), pole0=(1, -.35, -.5), pole1=(1, -.15, -1), haut=-.085, recul=.185):
    def f(s):
        P = suspendu(A(0, lerp(.02, recul, s), lerp(-np.sqrt(L_TENDU ** 2 - (x - .191) ** 2) - .035, haut, s)), lerp(-pen[0], -pen[1], s), .3, .034 * (1 - s))
        for c, k in (("G", 1), ("D", -1)): membre(P, c, jambes[0] - 4 * s, jambes[1], 0, 35); P.bras_ik(c, A(k * x, 0, Z_BARRE), lerp(A(*pole0), A(*pole1), s) * A(k, 1, 1), A(pouce * k, 0, 0))
        return ici(P, "cadre-traction", barre_fixe=(A(0, 0, Z_BARRE), np.eye(3)))
    return f
def traction_lestee(s):
    P, d = TRACTION(s)
    for c in "GD": membre(P, c, 24, 74, 5, 30)
    q = sur(P, "bassin", A(0, .0, 1.045)); return P, {**d, "ceinture": (q, P.R["bassin"]), "lest-disque-pendu": (q + P.R["bassin"] @ A(0, -.162, 0) + A(0, -.012, -.01), np.eye(3))}
TRACTION = traction()
def releve_suspendu(s):
    """Le bassin s'enroule, les jambes tendues dépassent l'horizontale."""
    P = suspendu(A(0, lerp(.02, .075, s), -.640), -2 - 5 * s, .5, .034); a = np.sin(s * np.pi / 2); b = P.pos["thorax"].copy(); P.R["bassin"] = PENCHE(lerp(-2, -38, a)); P.R["lombes"] = PENCHE(lerp(-2, -24, a)); tr = P.pos["thorax"].copy()
    P.pos["bassin"] = tr - P.R["lombes"] @ (REPOS["thorax"] - REPOS["lombes"]) - P.R["bassin"] @ (REPOS["lombes"] - REPOS["bassin"]); P.place("lombes")
    for c, k in (("G", 1), ("D", -1)): P.place("cuisse" + c); membre(P, c, lerp(-3, 104, s), 2, -1, 50); P.bras_ik(c, A(k * .300, 0, Z_BARRE), A(k, -.4, -.5), A(-k, 0, 0))
    return ici(P, "cadre-traction", barre_fixe=(A(0, 0, Z_BARRE), np.eye(3)))
def cles_(s, *k):
    """Passe par une suite de valeurs (s, valeur…), en douceur."""
    for a, b in zip(k, k[1:]):
        if s <= b[0]: t = lisse((s - a[0]) / (b[0] - a[0])); return [lerp(np.asarray(x, float), np.asarray(y, float), t) for x, y in zip(a[1:], b[1:])]
    return [np.asarray(x, float) for x in k[-1][1:]]
def muscle_up(s):
    """Tirage, passage des coudes au-dessus de la barre, puis poussée."""
    ep, pen, pole = cles_(s, (0, (0, .03, -.665), -4, (1, -.35, -.5)), (.40, (0, .250, -.070), -14, (.9, .1, -1)), (.54, (0, .225, .085), 24, (.9, .9, -.5)), (.70, (0, .095, .240), 38, (.75, 1, .1)), (1, (0, .004, L_TENDU - .016), 21, (.6, 1, .1)))
    P = suspendu(ep, float(pen), .35, .034 * max(0, 1 - 3 * s))
    for c, k in (("G", 1), ("D", -1)): membre(P, c, float(cles_(s, (0, -4), (.42, 14), (.62, 8), (1, 6))[0]), float(cles_(s, (0, 34), (.42, 42), (.62, 28), (1, 10))[0]), 0, 40); P.bras_ik(c, A(k * .290, 0, Z_MU), pole * A(k, 1, 1), A(-k, 0, 0))
    return ici(P, "cadre-traction", barre_fixe=(A(0, 0, Z_MU), np.eye(3)))
Z_MU = Z_BARRE
def rowing_inverse(s):
    """Sous une barre basse, talons au sol : la poitrine monte à la barre, le corps reste droit."""
    o = A(0, -.95, .062); zb = .98; P0 = lambda phi: buste(-(90 - phi), o + JAMBE * A(0, np.cos(rad(phi)), np.sin(rad(phi))), tete=.95); zf = lerp(zb - np.sqrt(L_TENDU ** 2 - .11 ** 2 - .02 ** 2), zb - .262, s); phi = moitie(lambda f: milieu(P0(f), "bras")[2] - zf, -10, 60); P = P0(phi); y = .415
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, o + A(k * .10, 0, 0), A(0, 0, 1), A(k * .15, -.10, 1), A(0, 1, .10)); P.bras_ik(c, A(k * .300, y, zb), A(k * .8, -.35, -1), A(-k, 0, 0))
    return P, {"barre-fixe": (A(0, y, zb), np.eye(3)), "cadre-bas": (A(0, y, 0), np.eye(3))}
def l_sit(groupe=False, lest=False):
    def f(s):
        P = buste(4 if not groupe else 1, A(0, 0, 1), tete=.3); glisser(P, A(0, .0, .46 + L_TENDU - .008 + .003 * s) - milieu(P, "bras")); D = {}
        for c, k in (("G", 1), ("D", -1)): ch = membre(P, c, 108 if groupe else 91, 112 if groupe else 1, -2, 42); P.bras_ik(c, A(k * .255, -.030, .46), A(k * .4, 1, 0), A(0, -1, 0))
        if lest: q = ch * A(0, 1, 1); D = {"lest-chevilles": (q + A(0, .055, .066), np.eye(3))}
        return P, {"paralleles-basses": FIXE, **D}
    return f

# --- sur le dos (tête vers +y)
def sur_dos(bassin=-90, lombes=-88, thorax=-91, cou=-88, tete=-86, appui=("bassin", "lombes", "thorax"), y=0.):
    P = Pose(A(0, y, .1), PENCHE(bassin))
    for n, a in (("lombes", lombes), ("thorax", thorax), ("cou", cou), ("tete", tete)): P.R[n] = PENCHE(a)
    return poser(P.axe(), *appui)
def bras_cotes(P, x=.300, y=None, doigts=(.05, -1, 0)):
    for c in "GD": main_plate(P, c, x, P.pos["bras" + c][1] - .505 if y is None else y, 0, doigts, (1, .2, .35))
def pieds_plats(P, y, x=.125, ouvre=.12):
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * x, y, CHEV_Z), A(k * .06, -.5, 1), A(k * ouvre, -1, 0))
def pont(s, grenouille=False):
    a = lerp(0, 27 if not grenouille else 24, s); P = sur_dos(-90 - a, -90 - a * .98, -91 - a * .88, -90 - a * .45, -87, ("thorax", "tete", "bassin") if s < .02 else ("thorax", "tete")); glisser(P, A(0, .30 - P.pos["thorax"][1], 0))
    if grenouille:
        for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .052, -.330, .068), A(k, -.22, .42), A(k * .06, -1, .03), A(k, .06, .12))
    else: pieds_plats(P, -.395, .135)
    bras_cotes(P); return P, {}
def crunch_sol(s):
    P = sur_dos(-90, lerp(-88, -80, s), lerp(-91, -54, s), lerp(-86, -40, s), lerp(-80, -30, s), ("bassin",)); P = glisser(P, A(0, 0, .0)); pieds_plats(P, -.42); tempes(P); return P, {}
def assis_debout(s):
    a = np.array([lerp(-90, -2, s), lerp(-88, 6, s ** .85), lerp(-91, 22, s ** .78), lerp(-84, 26, s ** .75), lerp(-78, 28, s ** .75)]); P = sur_dos(*a, ("bassin",)); y = .10 * s; pieds_plats(P, -.42); tempes(P); return P, {}
def jambes_sol(s):
    P = sur_dos()
    for c in "GD": membre(P, c, lerp(98, 178, s), 3, -1, 30)
    bras_cotes(P, .245); return P, {}
def v_ups(s):
    P = sur_dos(lerp(-90, -34, s), lerp(-88, -26, s), lerp(-91, -15, s), lerp(-86, -4, s), lerp(-82, 2, s), ("bassin", "lombes", "thorax") if s < .01 else ("bassin",)); ch = {c: membre(P, c, lerp(92, 152, s), 2, -1, 45) for c in "GD"}; R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): e = P.pos["bras" + c]; d1 = u(ch[c] + A(k * .06, 0, .05) - e); d0 = u(A(k * .16, 1, .10)); d = angle_entre(d0, d1, s) if s > 0 else d0; d = u(d + A(0, 0, .55) * np.sin(np.pi * s)); main_libre(P, c, e + .543 * d, d, lerp(A(0, 0, 1.), A(-k * .8, 0, -.5), s), A(k, 0, .3))
    return P, {}
def dead_bug(s):
    """Bras gauche et jambe droite s'étendent ensemble, à ras du sol."""
    P = sur_dos(); membre(P, "G", 180, 90, 0, 10); membre(P, "D", lerp(180, 98, s), lerp(90, 4, s), 0, 10); e = P.pos["brasD"]; bras_droit(P, (0, .02, 1), (-1, 0, 0), cotes="D"); d = angle_entre((.0, .02, 1), (.10, 1, .12), s); bras_droit(P, d, (-1, 0, 0), cotes="G"); return P, {}
def creuse(groupe=False):
    def f(s):
        P = sur_dos(-92, -84, -66 + .8 * s, -58 + .8 * s, -50 + .8 * s, ("bassin", "lombes")); R = P.R["thorax"]; bras_droit(P, R @ A(.17, -.12, 1), (-.3, 0, 1) if False else R @ A(-.2, -1, 0))
        for c in "GD": membre(P, c, *((176, 88) if groupe else (103 + .5 * s, 1)), -2, 12 if groupe else 48)
        return P, {}
    return f
def drapeau(s):
    """Épaules sur le banc : tronc et jambes montent d'un seul bloc."""
    a = lerp(4, 82, s); P = Pose(A(0, 0, 1), PENCHE(-90 - a))
    for n, k in (("lombes", .97), ("thorax", .86), ("cou", .42), ("tete", .06)): P.R[n] = PENCHE(-90 - a * k)
    P.axe(); q = sur(P, "thorax", A(0, .120, lerp(1.34, 1.45, s))); glisser(P, A(0, .36, 0) - q * A(0, 1, 0)); poser(P, "thorax", "tete", z=.46)
    for c, k in (("G", 1), ("D", -1)): membre(P, c, 90 + a + 1, 0, -1.5, 45); P.bras_ik(c, A(k * .162, .665, .425), A(k, -.1, .5), A(0, 1, .0))
    return P, {"banc": FIXE}
def crunch_inverse(s):
    P = sur_dos(lerp(-90, -128, s), lerp(-88, -108, s), lerp(-91, -94, s), -88, -86, ("thorax",)); glisser(P, A(0, .30 - P.pos["thorax"][1], 0))
    for c in "GD": membre(P, c, lerp(178, 212, s), lerp(88, 96, s), -1, 15)
    bras_cotes(P, .285); return P, {}
def russe(s):
    """Assis penché en arrière : le tronc tourne, bassin et jambes ne bougent pas."""
    P = Pose(A(0, 0, .1), PENCHE(-34)); an = rad(lerp(-45, 45, s)); T = lambda k, p: PENCHE(p) @ rot((0, 0, 1), an * k); P.R["lombes"] = T(.25, -32); P.R["thorax"] = T(1, -30); P.R["cou"] = T(1, -20); P.R["tete"] = T(1, -12); P.axe(); poser(P, "bassin"); R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .10, -.60, CHEV_Z), A(k * .05, -.5, 1), A(k * .08, -1, 0)); main_libre(P, c, sur(P, "thorax", A(k * .032, -.345, 1.235)), R @ A(-k * .02, -1, .30), R @ A(-k, 0, 0), R @ A(k, .3, -.6))
    return P, {}

# --- à plat ventre, à quatre pattes, à genoux
def superman(s):
    P = Pose(A(0, 0, .2), PENCHE(90 - 4 * s))
    for n, a in (("lombes", 88 - 9 * s), ("thorax", 90 - 20 * s), ("cou", 82 - 24 * s), ("tete", 78 - 24 * s)): P.R[n] = PENCHE(a)
    P.axe(); poser(P, "bassin", "lombes") if s > .5 else poser(P, "bassin", "thorax", "lombes")
    for c in "GD": membre(P, c, lerp(-89, -104, s), 2, 3, 62)
    bras_droit(P, (.22, -1, lerp(-.10, .34, s)), (0, 0, -1)); return P, {}
def quatre(s=0.):
    """À quatre pattes : genoux sous les hanches, mains sous les épaules."""
    han = A(0, .22, .056 + L_CUISSE - .002); P = buste(moitie(lambda p: milieu(buste(p, han), "bras")[2] - .040 - REACH + .012, 40., 95.), han, tete=.86)
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .118, .22 + L_TIBIA, .088), A(0, -1, -.4), A(0, 1, -.12), A(0, -.12, -1)); main_plate(P, c, .205, P.pos["bras" + c][1] - .012, 0, (0, -1, 0), (.3, 1, 0))
    return P
def bird_dog(s): P = quatre(); membre(P, "D", lerp(0, -92, s), lerp(88, 3, s), 0, lerp(84, 25, s)); a = P.pos["mainG"] - P.pos["brasG"]; d = angle_entre(a, (.03, -1, .10), s) if s > 0 else u(a); main_libre(P, "G", P.pos["brasG"] + (.533 - .05 * np.sin(np.pi * s)) * d, lerp(A(0, -1, 0), d, s), lerp(A(0, 0, -1), A(-1, 0, -.1), s), (.3, 1, 0)) if s > 0 else None; return P, {}
def ruade(s): P = quatre(); membre(P, "G", lerp(0, -96, s), lerp(88, 90, s), 0, lerp(84, 8, s)); return P, {}
def borne(s): P = quatre(); membre(P, "G", 0, lerp(89, 98, min(1, 3 * s)), lerp(0, 48, s), lerp(84, 30, s)); return P, {}
def hanche_banc(s):
    """À plat ventre, hanches au bord du banc, genoux pliés à angle droit."""
    P = buste(89, A(0, 0, .6), tete=.86); poser(P, "bassin", "thorax", z=.46)
    for c, k in (("G", 1), ("D", -1)): membre(P, c, lerp(6, -92, s), 90, 13, lerp(35, 5, s)); P.bras_ik(c, A(k * .170, P.pos["bras" + c][1] - .06, .405), A(k, .2, .1), A(0, -1, 0))
    return P, {"banc": (A(0, -.735, 0), np.eye(3))}
def nordique(s):
    a = lerp(1, 70, s); g = A(0, 0, .098); P = buste(a, g + L_CUISSE * A(0, -np.sin(rad(a)), np.cos(rad(a))), tete=.92); R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, A(k * .11, L_TIBIA, .098), A(0, -1, 0), A(0, 1, -.35), A(0, -.35, -1)); main_libre(P, c, sur(P, "thorax", A(k * .165, -.300, 1.255)), R @ A(-k * .12, -.25, 1), R @ A(0, -1, -.25), R @ A(k * .8, .5, -1))
    return P, {"boudin-chevilles": FIXE}
def roulette(s):
    """À genoux : la roue s'éloigne, hanches et épaules s'ouvrent, le dos reste plat."""
    a = rad(lerp(4, 66, s)); g = A(0, .42, .056); han = g + L_CUISSE * A(0, -np.sin(a), np.cos(a)); P = buste(lerp(66, 78, s), han, lerp(9, -1, s), .85); genoux_sol(P, .42, .10); e = P.pos["brasG"]; r = L_TENDU - .010; y = e[1] - np.sqrt(max(0, r * r - (e[2] - .090) ** 2 - .09 ** 2)); b = A(0, y, .090)
    deux_mains(P, b, .108, (.5, .3, 1)); return P, {"barre-roulette": (b, PENCHE(np.degrees((YR - y) / .090) if YR else 0))}
YR = 0.
YR = float(roulette(0)[1]["barre-roulette"][0][1])

# --- debout
def bras_devant(P, deg, x=-.06): a = rad(deg); bras_droit(P, (x, -np.sin(a), -np.cos(a)), (-.25, 0, -1) if deg > 60 else (-1, 0, 0))
def squat_libre(s, prof=.455): P = buste(lerp(1, 27, s), A(0, lerp(.0, .215, s ** .92), lerp(.950, prof, s)), tete=.25); pieds(P, .175, 20); bras_devant(P, lerp(72, 90, s)); return P, {}
def pistolet(s): P = buste(lerp(2, 34, s), A(-.045, lerp(.0, .195, s ** .92), lerp(.952, .400, s)), tete=.2); P.jambe("G", A(.045, .015, CHEV_Z), A(.10, -1, 0), A(.10, -1, 0)); membre(P, "D", lerp(38, 93, s), lerp(14, 3, s), 0, 8); bras_devant(P, lerp(78, 90, s)); return P, {}
def saut(p):
    """p : % du cycle. Descente, extension, vol en parabole, réception."""
    z, y, pen, deg, a = cles_(p, (0, .950, 0, 2, 0, 12), (20, .600, .175, 30, 0, -38), (24, .600, .175, 30, 0, -38), (36, 1.055, -.015, 2, 40, 150), (60, 1.055, -.015, 2, 40, 120), (72, .600, .175, 30, 0, 30), (92, .950, 0, 2, 0, 12), (100, .950, 0, 2, 0, 12)) if not 24 < p < 36 else [lerp(x, y_, ((p - 24) / 12) ** 1.5) for x, y_ in ((.600, 1.055), (.175, -.015), (30, 2), (0, 40), (-38, 150))]
    v = 0; q = float(deg)
    if 36 <= p <= 60: t = (p - 36) / 24; v = .25 * 4 * t * (1 - t); q = 40 + 14 * np.sin(np.pi * t)
    P = buste(float(pen), A(0, float(y), float(z) + v), tete=.3)
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .150, -.113, v), q, 12)
    bras_droit(P, (.16, -np.sin(rad(float(a))), -np.cos(rad(float(a)))), (-1, 0, 0)); return P, {}
def sissy(s):
    """Talons sur une cale, une main au montant : genoux, hanches et épaules restent alignés."""
    a, b = rad(lerp(6, 60, s)), lerp(0, 40, s); ank = A(0, .015, .044 + CHEV_Z + .008); g = ank + L_TIBIA * A(0, -np.sin(a), np.cos(a)); P = buste(-b, g + L_CUISSE * A(0, np.sin(rad(b)), np.cos(rad(b))), tete=.55); R = PENCHE(lerp(15, 30, s))
    for c, k in (("G", 1), ("D", -1)): P.jambe(c, chev_pointes(-.113, 0, lerp(17, 30, s)) + A(k * .115, 0, 0), A(k * .05, -1, 0), R @ A(k * .08, -1, 0), R @ Z_)
    px = A(-.440, -.20, 0); P.bras_ik("D", px + A(0, 0, 1.12), A(-.8, .5, -.8), A(0, 0, 1)); main_libre(P, "G", sur(P, "thorax", A(.075, -.205, 1.30)), P.R["thorax"] @ A(-1, -.12, .25), P.R["thorax"] @ A(-.1, 1, 0), P.R["thorax"] @ A(1, .1, -.7)); return P, {"poteau": (px, np.eye(3)), "cale-talon": FIXE}
def chaise(une=False):
    def f(s):
        P = buste(0, A(0, 0, CHEV_Z + L_TIBIA + .004), dos=.8 * s, tete=.2); P.jambe("G", A(.115, -L_CUISSE, CHEV_Z), A(0, -1, .3), A(.06, -1, 0))
        if une: membre(P, "D", 95 + .6 * s, 3, 0, 8)
        else: P.jambe("D", A(-.115, -L_CUISSE, CHEV_Z), A(0, -1, .3), A(-.06, -1, 0))
        bras_droit(P, (.20, .02, -1)); return P, {"machine-mur-bas": (A(0, .148 + .45, 0), np.eye(3))}
    return f
def etoile(s):
    """Jumping jack : pieds et bras s'écartent ensemble, avec un petit saut."""
    x = lerp(.075, .360, s); v = .055 * np.sin(np.pi * s); th = rad(lerp(9, 166, s)); q = 10 + 30 * np.sin(np.pi * s) ** .8; h = CHEV_Z + .035; P = buste(1, A(0, 0, h + np.sqrt((JAMBE - .012) ** 2 - (x - .113) ** 2) + v), tete=.3); hausser(P, .045 * max(0, s - .4))
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * x, -.108, v), q, 10)
    bras_droit(P, (np.sin(th), -.07, -np.cos(th)), (-np.cos(th), -.9 * max(0, -np.cos(th)), -np.sin(th)), pole=(.2, 1, 0)); return P, {}
def fente_laterale(s):
    x, y = .580 * s, .150 * lisse(s); z = CHEV_Z + np.sqrt((JAMBE - .003) ** 2 - (x - .003) ** 2 - y * y); P = buste(lerp(1.5, 34, s), A(x, y, min(z, .952)), tete=.3); fx = lerp(.115, .880, 1 - (1 - min(1, s * 1.15)) ** 1.5); P.jambe("D", A(-.110, .015, CHEV_Z), A(-.05, -1, 0), A(-.08, -1, 0)); P.jambe("G", A(fx, .015, CHEV_Z + .085 * np.sin(np.pi * min(1, s * 1.15))), A(.28, -1, 0), A(.26, -1, 0)); R = P.R["thorax"]
    for c, k in (("G", 1), ("D", -1)): main_libre(P, c, sur(P, "thorax", A(k * .030, -.290, 1.225)), R @ A(0, -.45, 1), R @ A(-k, 0, 0), R @ A(k, .1, -.8))
    return P, {}
def pas_chasse(s):
    """Demi-squat, élastique aux chevilles : un pied s'écarte, l'autre le rejoint sans relâcher."""
    a, b = lisse(np.clip(s / .5, 0, 1)), lisse(np.clip((s - .5) / .5, 0, 1)); xd, xg = .150 - .34 * b, -.150 - .34 * a; P = buste(20, A((xd + xg) / 2, .125, .800 - .015 * (a - b)), tete=.35); D = {}; R = P.R["thorax"]
    for i, (c, k, x, t) in enumerate((("G", 1, xd, b), ("D", -1, xg, a))): P.jambe(c, A(x, .015, CHEV_Z + .035 * np.sin(np.pi * t)), A(k * .15, -1, 0), A(k * .08, -1, 0)); q = P.pos["pied" + c]; w = P.pos["tibia" + c]; n = u(w - q); D[f"sangle-{i + 1}"] = (q + .062 * n, aligne(n)); main_libre(P, c, sur(P, "thorax", A(k * .030, -.290, 1.225)), R @ A(0, -.45, 1), R @ A(-k, 0, 0), R @ A(k, .1, -.8))
    g, d = D["sangle-1"][0], D["sangle-2"][0]; D["elastique-1"] = tige(d + A(0, -.056, 0), g + A(0, -.056, 0)); D["elastique-2"] = tige(d + A(0, .056, 0), g + A(0, .056, 0)); return P, D
def mollet_seul(s): P = pointes(s, une=True, bas=-22, haut_=32); px = A(-.420, -.30, 0); P.bras_ik("D", px + A(0, 0, 1.20), A(-.8, .5, -1), A(0, 0, 1)); bras_droit(P, (.16, -.05, -1), cotes="G"); return P, {"cale": FIXE, "poteau": (px, np.eye(3))}
def coquillage(s):
    """Sur le flanc gauche, pieds joints : le genou du dessus tourne autour de l'axe hanche-cheville."""
    R = rot((0, 1, 0), rad(90)); P = Pose(A(0, 0, .2), R)
    for n, a in (("lombes", 86), ("thorax", 79), ("cou", 88), ("tete", 95)): P.R[n] = rot((0, 1, 0), rad(a))
    P.axe(); poser(P, "bassin"); membre(P, "G", 48, 92, 0, 15, R); glisser(P, A(0, 0, -min(0, bas(P, "cuisseG", "tibiaG")))); P.pos["brasG"] = P.pos["brasG"] * A(1, 1, 0) + A(0, -.045, .064); membre(P, "G", 48, 92, 0, 15, R); ch = membre(P, "D", 48, 92, -15, 15, R); h = P.pos["cuisseD"]; ax = u(ch - h); g = P.pos["tibiaD"]; m = h + ax * ((g - h) @ ax); a = rad(48 * s); q = R @ A(0, 0, 0)
    v = rot(ax, a) @ (g - m); v = v if v[2] >= (g - m)[2] - 1e-9 else rot(ax, -a) @ (g - m); f = P.R["piedD"]; Rf = rot(ax, (a if (rot(ax, a) @ (g - m))[2] >= (g - m)[2] - 1e-9 else -a) * .55); P.jambe("D", ch, v, Rf @ f @ A(0, -1, 0), Rf @ f @ Z_)
    e = P.pos["brasG"]; t = P.pos["tete"]; main_libre(P, "G", A(t[0] - .02, t[1] - .055, .048), (.15, 1, .05), (0, 0, 1), (0, -1, .16)); main_libre(P, "D", A(P.pos["brasD"][0] - .12, -.330, .040), (.75, -.6, 0), (0, 0, -1), (-.4, -.6, 1)); return P, {}

# --- burpee : une suite de positions
def _poses_burpee():
    haute, basse = PLANCHE_HAUTE(0)[0], PLANCHE_HAUTE(1)[0]; r = []
    for P in (haute, basse): r.append((P.pos["bassin"] * 0 + milieu(P, "cuisse"), milieu(P, "bras")))
    ym = PLANCHE_HAUTE.y; w = A(.275, ym, haute.pos["mainG"][2]); yp = ym + .34                 # pieds ramenés derrière les mains
    debout_ = lambda z, v, toe, deg, bras, r_: (A(0, yp + .113, z + v), A(0, yp + .113 - .03, z + v + .482), A(yp, v, deg), bras, r_)
    sol = (w, (-.10, -1, 0), (0, 0, -1), (.75, .8, .25)); l = lambda P0, d, p: (P0 + A(.191, 0, 0) + .54 * u(A(*d)), d, p, (.4, 1, -.2))
    d0, dt, da, dr = (debout_(*x, None, 0) for x in ((.950, 0, 0, 0), (1.050, 0, 0, 40), (1.050, .24, 0, 52), (.930, 0, 0, 16)))
    pos = lambda q, d, p: (q[0], q[1], q[2], l(q[1], d, p)); acc = (A(0, yp + .250, .430), A(0, ym - .02, .585), A(yp, 0, 26), sol)
    pl = (r[0][0], r[0][1], A(.82, .010, 78), sol); pb = (r[1][0], r[1][1], A(.82, .010, 78), sol)
    return [(0, *pos(d0, (.14, -.05, -1), (-1, 0, 0))), (14, *acc), (24, *pl), (36, *pb), (46, *pb), (58, *pl), (68, *acc), (78, *pos(dt, (.14, -.75, .9), (-1, 0, 0))), (85, *pos(da, (.12, -.10, 1), (-1, 0, 0))), (92, *pos(dr, (.16, -.75, .2), (-1, 0, 0))), (100, *pos(d0, (.14, -.05, -1), (-1, 0, 0)))]
def burpee(p):
    K_ = [(a, h, e, t, *b) for a, h, e, t, b in POSES_BURPEE]; han, ep, toe, w, doigts, paume, pole = cles_(p, *K_); P = buste(pen_vers(han, ep), han, tete=float(np.interp(p, (0, 14, 24, 58, 68, 78), (.3, .6, .9, .9, .6, .2)))); v = .10 * (np.sin(np.pi * np.clip((p - 14) / 10, 0, 1)) + np.sin(np.pi * np.clip((p - 58) / 10, 0, 1)))
    for c, k in (("G", 1), ("D", -1)): m = A(k, 1, 1); orteils(P, c, A(k * .11, toe[0], toe[1] + v), float(toe[2]), pole=A(k * .12, -1, -.5)); main_libre(P, c, w * m, doigts * m, paume * m, pole * m)
    return P, {}
POSES_BURPEE = _poses_burpee()

# ---------------------------------------------------------------- Street workout
MASSES = [("tete", "tete", 0, 6.9), ("thorax", "bassin", .5, 43.5)] + [x for c in "GD" for x in (("bras" + c, "avb" + c, .5, 2.7), ("avb" + c, "main" + c, .45, 1.6), ("main" + c, "main" + c, 0, .6), ("cuisse" + c, "tibia" + c, .42, 14.2), ("tibia" + c, "pied" + c, .44, 4.3), ("pied" + c, "pied" + c, 0, 1.4))]
def gravite(P):
    """Centre de gravité (parts de De Leva) : une figure tenue l'a à l'aplomb des mains."""
    return sum(m * lerp(P.pos[a], P.pos[b], k) for a, b, k, m in MASSES) / sum(m for *_, m in MASSES)
def bascule(P, R, pivot):
    """Tourne tout le corps d'un bloc."""
    for n in P.pos: P.pos[n] = pivot + R @ (P.pos[n] - pivot)
    for n in P.R: P.R[n] = R @ P.R[n]
    return P
def equilibre(P, bras, tours=9):
    """Glisse le corps jusqu'à ce que son centre de gravité soit à y = 0 ; `bras` repose les mains à chaque fois."""
    for _ in range(tours): bras(P); glisser(P, A(0, -gravite(P)[1], 0))
    bras(P); return P
def lever(pen, jambes, x=.235, pole=(1, 0, .2), pf=55, tete=.95, hau=.012):
    """Corps à l'horizontale sous la barre, bras tendus. pen -90 : ventre au ciel (front lever) ; 90 : ventre au sol (back lever). jambes : (hanche fléchie, genou plié) à gauche, puis à droite."""
    def f(s):
        P = buste(pen + (.5 if pen < 0 else -.5) * s, A(0, 0, 1), 0, tete); R = P.R["bassin"]
        for c, j in zip("GD", jambes): membre(P, c, j[0], j[1], -2.2, pf if j[1] < 60 else 25, R)
        def tenir(P):
            e = milieu(P, "bras"); glisser(P, A(0, 0, Z_BARRE - np.sqrt(max(.01, (L_TENDU - .003) ** 2 - (x - .191) ** 2 - e[1] ** 2)) - e[2]))
            for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * x, 0, Z_BARRE), A(*pole) * A(k, 1, 1), A(-k, 0, 0))
        return ici(equilibre(P, tenir), "cadre-traction", barre_fixe=(A(0, 0, Z_BARRE), np.eye(3)))
    return f
def planche_mains(jambes, ec=-2.2, pf=55, x=.225, pen=90, doigts=(.45, -1, 0)):
    """Porté par les mains à plat, épaules loin devant elles, pieds décollés."""
    def f(s):
        P = buste(pen - .5 * s, A(0, 0, 1), 0, .82); R = P.R["bassin"]
        for c in "GD": membre(P, c, *jambes, ec, pf, R)
        def tenir(P):
            e = milieu(P, "bras"); glisser(P, A(0, 0, .040 + np.sqrt(max(.01, (REACH - .002) ** 2 - (x - .191) ** 2 - e[1] ** 2)) - e[2]))
            for c in "GD": main_plate(P, c, x, 0, 0, doigts, (.35, 1, .1))
        return equilibre(P, tenir), {}
    return f
def appui_planche(av=.20, x=.235):
    """Position de pompe, épaules avancées loin devant les mains."""
    o = chev_pointes(.82, .010, 62); ep = lambda phi: milieu(gainee(o, phi), "bras"); f0 = moitie(lambda f: ep(f)[2] - .040 - np.sqrt((REACH - .002) ** 2 - (x - .191) ** 2 - av ** 2), -10, 70); y = ep(f0)[1] + av
    def f(s):
        P = gainee(o, f0, dos=.6 * s)
        for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .070, .82, .010), 62, pole=A(0, -.2, -1)); main_plate(P, c, x, y, 0, (.30, -1, 0), (.4, 1, .1))
        return P, {}
    return f
def equilibre_libre(s):
    """Sur les mains, corps droit à la verticale."""
    P = buste(180 - .4 * s, A(0, 0, 1), 0, .97); R = P.R["bassin"]
    for c in "GD": membre(P, c, 0, 0, -2, 62, R)
    def tenir(P):
        e = milieu(P, "bras"); glisser(P, A(0, 0, .040 + np.sqrt((REACH - .002) ** 2 - .035 ** 2 - e[1] ** 2) - e[2]))
        for c in "GD": main_plate(P, c, .226, 0, 0, (.10, 1, 0), (.8, -.7, .1))
    return equilibre(P, tenir), {}
def v_sit(s):
    """Le bassin avance entre les bras, les jambes montent en diagonale."""
    P = buste(-20 - .5 * s, A(0, 0, 1), 0, .1); y = -.030
    for c in "GD": membre(P, c, 146 + .5 * s, 1, -2, 50)
    def tenir(P):
        e = milieu(P, "bras"); glisser(P, A(0, 0, .46 + np.sqrt((L_TENDU - .006) ** 2 - .064 ** 2 - e[1] ** 2) - e[2]))
        for c, k in (("G", 1), ("D", -1)): P.bras_ik(c, A(k * .255, 0, .46), A(k * .4, 1, 0), A(0, -1, 0))
    return glisser(equilibre(P, tenir), A(0, 0, 0)), {"paralleles-basses": (A(0, 0, 0), np.eye(3))}
X_POTEAU = -.400
def drapeau_poteau(jambes, pf=55):
    """À l'horizontale le long d'un poteau, face au spectateur : le bras du haut tire, celui du bas pousse."""
    def f(s):
        R = rot((0, 1, 0), rad(-90 + .6 * s)); P = Pose(A(0, 0, 1.30), R); P.R["cou"] = rot((0, 1, 0), rad(-84)); P.R["tete"] = rot((0, 1, 0), rad(-78)); P.axe(); e = milieu(P, "bras"); glisser(P, A(0, 0, 1.36) - e)
        for c in "GD": membre(P, c, *jambes, -2.2, pf, R)
        for c, k in (("G", 1), ("D", -1)): b = P.pos["bras" + c]; h = np.sqrt((L_TENDU - .004) ** 2 - (X_POTEAU - b[0]) ** 2 - (-.055 - b[1]) ** 2); P.bras_ik(c, A(X_POTEAU, -.055, b[2] + k * h), A(.3, 1, -k * .2), A(0, 0, -k))
        return P, {"poteau-haut": (A(X_POTEAU, -.055, 0), np.eye(3))}
    return f
Z_CAISSE = .46
def negative(p):
    """p : % du cycle. Descente lente, puis les pieds repoussent une caisse pour remonter."""
    s = 1 if p <= 6 else lerp(1, 0, lisse((p - 6) / 66)) if p < 72 else 0 if p < 79 else lerp(0, 1, lisse((p - 79) / 16)) if p < 95 else 1
    P, d = TRACTION(s); w = lisse(np.clip((p - 72) / 7, 0, 1)) * (1 - lisse(np.clip((p - 83) / 9, 0, 1)))
    if w > 0:
        for c, k in (("G", 1), ("D", -1)):
            a = P.pos["pied" + c].copy(); t = A(k * .095, -.215, Z_CAISSE + CHEV_Z); g = P.R["pied" + c] @ A(0, -1, 0); n = P.R["pied" + c] @ Z_; P.jambe(c, lerp(a, t, w) + A(0, 0, .07 * np.sin(np.pi * w)), A(k * .1, -1, .1), lerp(g, A(k * .1, -1, -.12), w), lerp(n, A(0, -.12, 1), w))
    return P, {**d, "caisse": FIXE}
EXPLOSIVE = traction(pen=(3, 20), jambes=(-6, 46), haut=.105, recul=.245, pole1=(1, .1, -1))
SUSPENSION = traction(jambes=(-1, 5), pen=(2, 15))
def en_miroir(P):
    """Échange gauche et droite."""
    M_ = np.diag([-1., 1, 1]); autre = lambda n: n[:-1] + ("D" if n[-1] == "G" else "G") if n[-1] in "GD" else n; pos, R = dict(P.pos), dict(P.R)
    for n in pos: P.pos[n] = M_ @ pos[autre(n)]
    for n in R: P.R[n] = M_ @ R[autre(n)] @ M_
    return P
def traction_archer(s):
    """Prise très large : on monte vers une main, l'autre bras reste tendu."""
    a = abs(s); X = .500; dx, y, l = .205 * a, .02 + .135 * a, L_TENDU - .004 - .024 * a; z = np.sqrt(l ** 2 - (X - .191 + dx) ** 2 - y ** 2)
    P = suspendu(A(dx, y, -z), lerp(-3, -11, a), .3, .0); bascule(P, rot((0, 1, 0), rad(-5 * a)), milieu(P, "bras")); e = P.pos["brasD"]; q = A(-X, 0, Z_BARRE) - e; glisser(P, q - u(q) * l)
    for c, k in (("G", 1), ("D", -1)): membre(P, c, -4 - 4 * a, 40, 0, 35); P.bras_ik(c, A(k * X, 0, Z_BARRE), A(k, -.3, -.6 - .4 * a), A(-k, 0, 0))
    return ici(P if s >= 0 else en_miroir(P), "cadre-traction", barre_fixe=(A(0, 0, Z_BARRE), np.eye(3)))
def traction_un_bras(s):
    """Une seule main : le corps se range sous elle, l'autre bras reste le long du corps."""
    P = suspendu(A(0, 0, -.6), lerp(-3, -13, s), .3); bascule(P, rot((0, 1, 0), rad(lerp(11, 7, s))) @ rot((0, 0, 1), rad(lerp(0, 14, s))), milieu(P, "bras")); e = P.pos["brasG"]; glisser(P, A(lerp(-.015, -.060, s), lerp(.02, .190, np.sin(s * np.pi / 2)), Z_BARRE + lerp(-(L_TENDU - .003), -.105, s)) - e); R = P.R["bassin"]
    for c in "GD": membre(P, c, lerp(4, 8, s), lerp(36, 48, s), -1, 35, R)
    P.bras_ik("G", A(0, 0, Z_BARRE), lerp(A(1, -.35, -.5), A(1, -.35, -1), s), A(-1, 0, 0)); T = P.R["thorax"]; main_libre(P, "D", P.pos["brasD"] + T @ A(-.16, -.02, -.52), T @ A(-.10, -.12, -1), T @ A(1, 0, 0), T @ A(-.5, 1, 0)); return ici(P, "cadre-traction", barre_fixe=(A(0, 0, Z_BARRE), np.eye(3)))
def pompe_claquee(p):
    """p : % du cycle. Descente, poussée, vol : les mains claquent sous la poitrine puis amortissent."""
    s = 0. if p <= 4 or p >= 96 else lisse((p - 4) / 34) if p < 38 else 1. if p < 42 else 1 - ((p - 42) / 12) ** 1.7 if p < 54 else -.46 * 4 * (p - 54) / 20 * (1 - (p - 54) / 20) if p < 74 else .40 * (1 - (1 - (p - 74) / 10) ** 2) if p < 84 else .40 * (1 - lisse((p - 84) / 12))
    P, _ = PLANCHE_HAUTE(max(s, -.46)); v = np.sin(np.pi * np.clip((p - 54) / 20, 0, 1)) ** .8 if 54 < p < 74 else 0
    if v > 0:
        e = milieu(P, "bras")
        for c, k in (("G", 1), ("D", -1)): w = A(k * .275, PLANCHE_HAUTE.y, PLANCHE_HAUTE(0)[0].pos["mainG"][2]); main_libre(P, c, lerp(w, A(k * .026, e[1] + .02, e[2] - .345), v) + A(0, 0, .02 * v), lerp(A(-k * .10, -1, 0), A(0, -.85, -.35), v), lerp(A(0, 0, -1), A(-k, 0, 0), v), A(k * .75, .8, .25))
    return P, {}
def pompe_archer(s):
    """Mains très écartées : les épaules glissent vers une main, l'autre bras reste tendu."""
    a = abs(s); X = .585; dx = .1390 * lisse(a) if a < 1 else .1390; o = chev_pointes(.82, .010, 76); L = REACH - .003; h = .040 + np.sqrt(L * L - (X - .191 + dx) ** 2); f0 = moitie(lambda f: milieu(gainee(o, f), "bras")[2] - h, -20, 70); P = gainee(o, f0); e = milieu(P, "bras"); r = o[1] - e[1]
    bascule(P, rot((0, 0, 1), np.arcsin(dx / r)), A(0, o[1], 0)); y = ARCHER_Y or e[1]
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .150, .82, .010), 76, pole=A(0, -.2, -1)); main_plate(P, c, X, y, 0, (.75, -1, 0), (.3, .8, .9 if k > 0 else .2))
    return (P if s >= 0 else en_miroir(P)), {}
ARCHER_Y = 0.; ARCHER_Y = float(pompe_archer(0)[0].pos["mainG"][1])
def pompe_un_bras(s):
    """Pieds écartés, une main sous la poitrine, l'autre dans le dos."""
    X = .115; o = chev_pointes(.80, .010, 76); ep = lambda f: milieu(gainee(o, f), "bras"); z0 = .040 + np.sqrt((REACH - .002) ** 2 - (X - .191) ** 2); y = ep(moitie(lambda f: ep(f)[2] - z0, -10, 70))[1]; P = gainee(o, moitie(lambda f: ep(f)[2] - lerp(z0, .205, s), -20, 70))
    for c, k in (("G", 1), ("D", -1)): orteils(P, c, A(k * .270, .80, .010), 76, tourne_=0, pole=A(0, -.2, -1))
    main_plate(P, "G", X, y + .01, 0, (-.05, -1, 0), (.55, 1, .35)); T = P.R["thorax"]; main_libre(P, "D", sur(P, "lombes", A(-.010, .150, REPOS["lombes"][2] + .02)), T @ A(1, .05, .10), T @ A(0, 1, 0), T @ A(-1, .9, -.2)); return P, {}

def _s(f, dur, a, b, c, con, muscles, cam, decor=(), mains=1): return {**_b(f, dur, _k(a, b, c), con, muscles, list(decor), cam), "mains": mains}
def _t(f, muscles, cam, decor=(), mains=1): return {**_b(f, 4, SOUFFLE, None, muscles, list(decor), cam), "mains": mains}         # position tenue : seul le souffle
PEC = {"pectoraux": 1, "deltoide-ant": .7, "triceps": .7}; GAI = {"abdos": 1, "fessiers": .8}; TRA = {"dorsaux": 1, "biceps": .8}; ABQ = {"abdos": 1, "quadriceps": .6}; QF = {"quadriceps": 1, "fessiers": .9}; LS = {"abdos": 1, "quadriceps": .6, "triceps": .7}
VENTRE, DOS_, TIRE = _cam(62, .26, .02, .30, 2.35), _cam(66, .34, .0, .28, 2.35), _cam(148, .10, .10, 1.32, 3.05); BT = ["barre-fixe", "cadre-traction"]
POIDS_DU_CORPS = {
    "pompes": _s(pompe(), 3.4, 44, 52, 80, (52, 80), PEC, VENTRE), "pompes-diamant": _s(pompe(x=.052, doigts=(-.62, -1, 0), pole=(.55, 1, .3), dy=.045, bas_=.225), 3.4, 44, 52, 84, (52, 84), {"triceps": 1, "pectoraux": .8}, VENTRE),
    "pompes-declinees": _s(sur_decor(pompe(pieds=.42, deg=74), banc_travers=(A(0, .74, 0), np.eye(3))), 3.6, 44, 52, 84, (52, 84), {**PEC, "deltoide-ant": .9}, _cam(58, .26, .06, .36, 2.45), ["banc-travers"]),
    "pompes-inclinees": _s(sur_decor(INCL := pompe(mains=.42, deg=52, bas_=.235), banc_travers=(A(0, INCL.y - .175, 0), np.eye(3))), 3.4, 44, 52, 80, (52, 80), PEC, _cam(62, .22, .16, .52, 2.45), ["banc-travers"]),
    "pompes-genoux": _s(pompe(genoux=True, bas_=.242), 3.4, 44, 52, 80, (52, 80), PEC, _cam(62, .26, .12, .28, 2.20)), "pompes-pike": _s(pike, 3.8, 45, 52, 80, (52, 80), {"deltoide-ant": 1, "triceps": .8, "trapezes": .5}, _cam(66, .20, .10, .46, 2.30)),
    "handstand-pushup": _s(poirier, 3.6, 44, 52, 84, (52, 84), {"deltoide-ant": 1, "deltoide-lat": .9, "triceps": .8}, _cam(52, .10, .06, .98, 2.85), ["machine-mur"]),
    "dips-pectoraux": _s(dips, 3.8, 46, 54, 82, (54, 82), {"pectoraux": 1, "triceps": .9}, _cam(48, .12, -.02, 1.08, 2.65), ["paralleles-hautes"], 0), "dips-banc": _s(dips_banc, 4, 45, 52, 80, (52, 80), {"triceps": 1, "deltoide-ant": .7}, _cam(118, .24, -.42, .52, 2.45), ["banc-travers", "banc-pieds"]),
    "planche": _t(planche_coudes(), GAI, VENTRE), "planche-genoux": _t(planche_coudes(genoux=True), GAI, _cam(62, .26, .12, .24, 2.15)), "planche-long-levier": _t(planche_coudes(av=.165), {**GAI, "dorsaux": .7}, _cam(62, .26, -.10, .28, 2.60)),
    "gainage-lateral": _t(flanc(), {"obliques": 1, "fessiers": .7}, _cam(-14, .26, 0, .34, 2.40)), "gainage-lateral-jambe": _t(flanc(32), {"obliques": 1, "fessiers": .8}, _cam(-14, .22, 0, .42, 2.45)),
    "mountain-climbers": {**_s(grimpeur, 2.6, 45, 55, 100, (0, 45), {"abdos": 1, "obliques": .8, "quadriceps": .5}, VENTRE)},
    "burpees": {**_b(burpee, 5, [(0, 0), (100, 100)], (46, 92), {"pectoraux": 1, "abdos": .8, "quadriceps": 1}, [], _cam(64, .14, .10, .98, 3.45)), "mains": 1, "direct": 1},
    "squat-jump": {**_b(saut, 5, [(0, 0), (100, 100)], (24, 36), {"quadriceps": 1, "fessiers": .9, "mollets": .8}, [], _cam(58, .12, .0, 1.05, 3.05)), "mains": 1, "direct": 1},
    "tractions": _s(TRACTION, 4.2, 32, 40, 88, (0, 32), TRA, TIRE, BT, 0), "tractions-supination": _s(traction(.200, 1, (3, 22), pole0=(.3, -1, -.3), pole1=(.35, -1, -.8), recul=.215), 4, 34, 42, 86, (0, 34), {"dorsaux": 1, "biceps": .95}, TIRE, BT, 0),
    "tractions-lestees": _s(traction_lestee, 4.6, 28, 36, 92, (0, 28), TRA, _cam(40, .08, .06, 1.32, 3.05), BT + ["ceinture", "lest-disque-pendu"], 0), "releve-jambes-suspendu": _s(releve_suspendu, 3.8, 32, 40, 88, (0, 32), {"abdos": 1, "obliques": .8, "quadriceps": .5}, _cam(52, .08, -.10, 1.32, 3.05), BT, 0),
    "muscle-up": _s(muscle_up, 4.6, 49, 58, 96, (0, 49), {"dorsaux": 1, "triceps": .9}, _cam(118, .08, .04, 1.58, 3.65), ["barre-fixe", "cadre-traction"], 0),
    "rowing-inverse": _s(rowing_inverse, 3.8, 34, 42, 88, (0, 34), {"dorsaux": 1, "trapezes": .9, "deltoide-post": .8}, _cam(122, .20, -.02, .52, 2.55), ["barre-fixe", "cadre-bas"], 0),
    "l-sit-jambes-tendues": _t(l_sit(), LS, _cam(52, .20, -.26, .72, 2.45), ["paralleles-basses"], 0), "l-sit-leste": _t(l_sit(lest=True), {"abdos": 1, "triceps": .7}, _cam(52, .20, -.26, .72, 2.45), ["paralleles-basses", "lest-chevilles"], 0), "l-sit-groupe": _t(l_sit(True), {"abdos": 1, "triceps": .7}, _cam(52, .18, -.10, .70, 2.25), ["paralleles-basses"], 0),
    "pont-fessier": _s(pont, 3.8, 32, 40, 88, (0, 32), {"fessiers": 1, "ischios": .8}, _cam(70, .20, .02, .26, 2.10)), "frog-pumps": _s(lambda s: pont(s, True), 3.2, 36, 46, 90, (0, 36), {"fessiers": 1}, _cam(48, .36, .06, .22, 2.05)),
    "crunch": _s(crunch_sol, 3.4, 32, 40, 88, (0, 32), {"abdos": 1, "obliques": .6}, _cam(66, .26, .04, .26, 2.10)), "sit-ups": _s(assis_debout, 3.8, 36, 46, 90, (0, 36), {"abdos": 1, "quadriceps": .5}, _cam(68, .20, .06, .40, 2.35)),
    "crunch-inverse": _s(crunch_inverse, 3.4, 32, 40, 88, (0, 32), {"abdos": 1}, _cam(68, .22, .12, .34, 2.20)), "releve-jambes-sol": _s(jambes_sol, 3.6, 34, 44, 88, (0, 34), {"abdos": 1, "quadriceps": .5}, _cam(66, .22, -.04, .44, 2.60)), "v-ups": _s(v_ups, 3.6, 34, 44, 88, (0, 34), ABQ, _cam(66, .22, .0, .42, 2.75)),
    "dead-bug": _s(dead_bug, 4.4, 40, 50, 92, (0, 40), {"abdos": 1}, _cam(58, .34, .02, .32, 2.60)), "hollow-hold": _t(creuse(), {"abdos": 1}, _cam(66, .20, .02, .22, 2.70)), "hollow-hold-groupe": _t(creuse(True), ABQ, _cam(66, .22, .16, .30, 2.40)),
    "dragon-flag": _s(drapeau, 4.6, 28, 36, 92, (0, 28), {"abdos": 1}, _cam(66, .16, .02, .92, 2.90), ["banc"], 0), "russian-twist": {**_s(russe, 4, 45, 55, 100, (0, 45), {"obliques": 1, "abdos": .8}, _cam(34, .42, -.12, .38, 2.20))},
    "superman": _s(superman, 3.6, 32, 40, 88, (0, 32), {"lombaires": 1, "fessiers": .9, "ischios": .8}, _cam(68, .24, .0, .16, 2.60)), "bird-dog": _s(bird_dog, 5, 28, 68, 92, (0, 28), {"lombaires": 1, "fessiers": .9}, _cam(74, .22, .08, .42, 2.60)),
    "donkey-kicks": _s(ruade, 3.2, 34, 50, 86, (0, 34), {"fessiers": 1}, _cam(108, .20, .10, .42, 2.20)), "fire-hydrant": _s(borne, 3.6, 32, 46, 88, (0, 32), {"fessiers": 1}, _cam(142, .24, .10, .36, 2.05)),
    "clamshell": _s(coquillage, 3.6, 34, 44, 88, (0, 34), {"fessiers": 1}, _cam(-128, .40, -.08, .20, 2.10, .02)), "extension-hanche-banc": _s(hanche_banc, 3.6, 34, 48, 88, (0, 34), {"fessiers": 1, "ischios": .8}, _cam(112, .26, -.10, .52, 2.40), ["banc"], 0),
    "nordic-curl": _s(nordique, 5, 50, 58, 88, (0, 50), {"ischios": 1}, _cam(108, .16, -.16, .52, 2.50), ["boudin-chevilles"]), "roulette-abdos": _s(roulette, 4.4, 50, 58, 90, (58, 90), {"abdos": 1, "dorsaux": .7}, _cam(66, .20, -.02, .30, 2.45), ["barre-roulette"], 0),
    "squat-poids-du-corps": _s(squat_libre, 4, 45, 52, 80, (52, 80), QF, _cam(54, .14, -.06, .86, 2.45)), "pistol-squat": _s(pistolet, 4, 45, 52, 80, (52, 80), QF, _cam(-54, .14, -.12, .86, 2.45)), "sissy-squat": _s(sissy, 4.6, 42, 50, 82, (50, 82), {"quadriceps": 1}, _cam(72, .14, -.02, .98, 2.80), ["poteau", "cale-talon"], 0),
    "wall-sit": _t(chaise(), {"quadriceps": 1}, _cam(58, .14, -.16, .66, 2.35), ["machine-mur-bas"]), "wall-sit-une-jambe": _t(chaise(True), {"quadriceps": 1}, _cam(-58, .14, -.22, .66, 2.45), ["machine-mur-bas"]),
    "jumping-jacks": {**_s(etoile, 2, 40, 50, 90, (0, 40), {"deltoide-lat": 1}, _cam(18, .12, 0, 1.06, 3.05))}, "fentes-laterales": _s(fente_laterale, 4, 42, 50, 84, (50, 84), {"quadriceps": 1, "adducteurs": .9, "fessiers": .8}, _cam(14, .14, 0, .82, 2.70, .32)),
    "marche-laterale-elastique": _s(pas_chasse, 5, 48, 52, 100, (0, 48), {"fessiers": 1}, _cam(152, .14, 0, .78, 2.50, -.17), ["sangle-1", "sangle-2", "elastique-1", "elastique-2"]), "mollets-unijambiste": _s(mollet_seul, 3.6, 34, 52, 90, (0, 34), {"mollets": 1}, _cam(156, .12, -.06, .98, 2.75, -.12), ["cale", "poteau"], 0),
}
FLV, BLV = {"dorsaux": 1, "abdos": .8, "triceps": .5}, {"dorsaux": 1, "deltoide-ant": .8, "biceps": .7}; PLM = {"deltoide-ant": 1, "triceps": .7, "abdos": .6}; EQU = {"deltoide-ant": 1, "deltoide-lat": .8, "trapezes": .7, "abdos": .5}; DRA = {"obliques": 1, "deltoide-lat": .8, "dorsaux": .7}
C_LEV, C_PLM, C_FACE = _cam(66, .10, -.26, 1.72, 3.05), _cam(62, .18, .30, .42, 2.75), _cam(168, .08, .08, 1.40, 3.20)
def _p(f, dur, con, muscles, cam, decor=(), mains=0): return {**_b(f, dur, [(0, 0), (100, 100)], con, muscles, list(decor), cam), "mains": mains, "direct": 1}
STREET = {
    "suspension-barre": _t(lambda s: SUSPENSION(.012 * s), {"avant-bras": 1, "dorsaux": .7}, TIRE, BT, 0),
    "tractions-negatives": _p(negative, 6, (6, 72), TRA, _cam(140, .10, .02, 1.36, 3.25), BT + ["caisse"]),
    "tractions-explosives": {**_b(EXPLOSIVE, 3.2, [(0, 0), (6, 0), (24, 1), (30, 1), (78, 0), (100, 0)], (6, 24), {**TRA, "trapezes": .6}, BT, _cam(140, .10, .08, 1.46, 3.35)), "mains": 0},
    "tractions-archer": {**_b(traction_archer, 7, [(0, 0), (5, 0), (22, 1), (27, 1), (48, 0), (53, 0), (70, -1), (75, -1), (96, 0), (100, 0)], (5, 22), {**TRA, "avant-bras": .5}, BT, C_FACE), "mains": 0},
    "traction-un-bras": {**_b(traction_un_bras, 4.6, [(0, 0), (6, 0), (36, 1), (42, 1), (86, 0), (100, 0)], (6, 36), {"dorsaux": 1, "biceps": .9, "avant-bras": .6, "obliques": .5}, BT, _cam(150, .08, .08, 1.38, 3.15)), "mains": 0},
    "front-lever-groupe": _t(lever(-90, [(112, 126)] * 2), FLV, C_LEV, BT, 0), "front-lever-avance": _t(lever(-90, [(90, 108)] * 2), FLV, C_LEV, BT, 0),
    "front-lever-une-jambe": _t(lever(-90, [(0, 0), (100, 124)]), {**FLV, "fessiers": .6}, C_LEV, BT, 0), "front-lever": _t(lever(-90, [(0, 0)] * 2), {**FLV, "fessiers": .6}, C_LEV, BT, 0),
    "back-lever-groupe": _t(lever(90, [(110, 126)] * 2, tete=.80), BLV, _cam(66, .10, .26, 1.72, 3.05), BT, 0), "back-lever": _t(lever(90, [(0, 0)] * 2, tete=.80), {**BLV, "lombaires": .7}, _cam(66, .10, .26, 1.72, 3.05), BT, 0),
    "appui-planche": _t(appui_planche(), {"deltoide-ant": 1, "triceps": .7, "abdos": .6}, _cam(62, .22, .02, .32, 2.50)), "planche-tendue-groupee": _t(planche_mains((112, 126)), PLM, C_PLM), "planche-tendue-ecartee": _t(planche_mains((0, 0), ec=34), {**PLM, "lombaires": .6}, C_PLM), "planche-tendue": _t(planche_mains((0, 0)), {**PLM, "fessiers": .6}, C_PLM),
    "equilibre-mur": _t(lambda s: poirier(.004 * s), EQU, _cam(52, .10, .06, .98, 2.85), ["machine-mur"]), "equilibre": _t(equilibre_libre, EQU, _cam(52, .10, .0, .98, 2.85)),
    "pompes-claquees": _p(pompe_claquee, 3, (42, 56), PEC, _cam(58, .22, .02, .34, 2.45), mains=1), "pompes-archer": {**_b(pompe_archer, 7, [(0, 0), (5, 0), (24, 1), (28, 1), (46, 0), (53, 0), (72, -1), (76, -1), (94, 0), (100, 0)], (28, 46), PEC, [], _cam(24, .34, -.10, .26, 2.45)), "mains": 1},
    "pompes-un-bras": _s(pompe_un_bras, 4, 48, 53, 80, (53, 80), {**PEC, "obliques": .5}, _cam(58, .30, .02, .30, 2.45)),
    "v-sit": _t(v_sit, LS, _cam(60, .16, -.30, .92, 2.65), ["paralleles-basses"], 0),
    "drapeau-groupe": _t(drapeau_poteau((104, 122), 25), DRA, _cam(-12, .08, 0, 1.30, 3.10, .22), ["poteau-haut"], 0), "drapeau": _t(drapeau_poteau((0, 0)), {**DRA, "fessiers": .6}, _cam(-12, .08, 0, 1.30, 3.30, .38), ["poteau-haut"], 0),
}
HAL = ["haltere-G", "haltere-D"]; JF = {"quadriceps": 1, "fessiers": .9}; PDT = {"pectoraux": 1, "deltoide-ant": .7, "triceps": .7}; LOU = ["haltere-lourd"]; BRF = {"biceps": 1, "avant-bras": .8}
EXERCICES = {
    "developpe-incline-halteres": _b(h_incline, 3.8, _k(46, 54, 82), (54, 82), {**PDT, "deltoide-ant": .9}, HAL + ["banc-incline-60"], _cam(-30, .42, .10, .78, 2.20)),
    "developpe-couche-halteres": _b(h_couche, 4, _k(48, 56, 84), (56, 84), PDT, HAL + ["banc"], dict(azimut=-28, haut=.58, centre=(0, .02, .66), dist=2.2)),
    "developpe-semi-incline-halteres": _b(h_semi, 3.8, _k(46, 54, 82), (54, 82), PDT, HAL + ["banc-incline-75"], _cam(-30, .46, .10, .72, 2.20)),
    "developpe-halteres-assis": _b(h_assis, 3.9, _k(34, 42, 88), (0, 34), {"deltoide-ant": 1, "deltoide-lat": .9, "triceps": .7}, HAL + ["banc-incline-10"], _cam(34, .20, -.05, .90, 2.25)),
    "developpe-arnold": _b(arnold, 4, _k(38, 48, 90), (0, 38), {"deltoide-ant": 1, "deltoide-lat": .9, "deltoide-post": .5}, HAL + ["banc-incline-10"], _cam(24, .20, -.05, .90, 2.25)),
    "rowing-haltere": _b(rowing_h, 3.8, _k(34, 42, 88), (0, 34), {"dorsaux": 1, "deltoide-post": .8, "biceps": .6}, ["haltere-G", "banc"], _cam(118, .34, -.10, .62, 1.95)),
    "kickback-triceps": _b(kickback_h, 3.4, _k(30, 48, 88), (0, 30), {"triceps": 1}, ["haltere-G", "banc"], _cam(96, .26, -.06, .64, 1.95)),
    "elevations-laterales": _b(laterales, 3.6, _k(30, 38, 86), (0, 30), {"deltoide-lat": 1}, HAL, _cam(24, .16, 0, .93, 2.15)),
    "elevations-frontales": _b(frontales, 3.4, _k(30, 38, 88), (0, 30), {"deltoide-ant": 1, "pectoraux": .4}, HAL, _cam(52, .16, -.12, .93, 2.15)),
    "oiseau-halteres": _b(oiseau, 3.6, _k(36, 50, 88), (0, 36), {"deltoide-post": 1, "trapezes": .8}, HAL, _cam(148, .38, -.10, .80, 2.10)),
    "elevation-laterale-egyptienne": _b(egyptienne, 3.8, _k(32, 42, 88), (0, 32), {"deltoide-lat": 1}, ["haltere-G", "poteau"], _cam(14, .12, 0, .98, 2.40)),
    "elevation-y-incline-halteres": _b(elevation_y, 3.6, _k(36, 48, 88), (0, 36), {"trapezes": 1, "deltoide-post": .8}, HAL + ["banc-ventral"], _cam(132, .30, -.08, .84, 2.20)),
    "ecarte-halteres": _b(ecarte_plat, 4, _k(45, 52, 82), (52, 82), {"pectoraux": 1}, HAL + ["banc"], dict(azimut=-20, haut=.58, centre=(0, .02, .66), dist=2.25)),
    "ecarte-incline-halteres": _b(ecarte_incline, 4, _k(45, 52, 82), (52, 82), {"pectoraux": 1}, HAL + ["banc-incline-60"], _cam(-22, .42, .10, .78, 2.25)),
    "pull-over": _b(pull_over, 4, _k(46, 54, 86), (54, 86), {"dorsaux": 1, "pectoraux": .8}, LOU + ["banc"], _cam(72, .30, .16, .64, 2.10)),
    "curl-incline": _b(curl_h(40, -5, 25, 122, _sup), 3.8, _k(32, 40, 88), (0, 32), {"biceps": 1}, HAL + ["banc-incline"], _cam(44, .22, .02, .74, 2.05)),
    "curl-incline-marteau": _b(curl_h(40, -5, 25, 122, _neutre), 3.8, _k(32, 40, 88), (0, 32), BRF, HAL + ["banc-incline"], _cam(44, .22, .02, .74, 2.05)),
    "curl-incline-bas": _b(curl_h(60, 0, 22, 120, _sup), 3.8, _k(32, 40, 88), (0, 32), {"biceps": 1}, HAL + ["banc-incline-60"], _cam(50, .28, .10, .66, 2.05)),
    "curl-marteau": _b(curl_marteau, 3.5, _k(32, 40, 88), (0, 32), BRF, HAL, _cam(42, .16, 0, .93, 2.05)),
    "curl-marteau-triche": _b(marteau_triche, 5, [(0, 0), (22, 1), (34, 1), (92, 2), (100, 2)], (0, 22), BRF, HAL, _cam(56, .16, 0, .93, 2.05)),
    "curl-halteres-alterne": _b(curl_alterne, 4.2, _k(40, 50, 90), (0, 40), {"biceps": 1, "avant-bras": .4}, HAL, _cam(40, .16, 0, .93, 2.05)),
    "curl-concentration": _b(concentration, 4, _k(32, 40, 90), (0, 32), {"biceps": 1}, ["haltere-G", "banc-travers"], _cam(26, .22, -.06, .56, 1.85)),
    "curl-spider": _b(spider, 3.8, _k(32, 40, 90), (0, 32), {"biceps": 1}, HAL + ["banc-ventral"], _cam(62, .22, -.06, .80, 2.10)),
    "extension-nuque-haltere": _b(nuque_h, 3.7, _k(45, 52, 80), (52, 80), {"triceps": 1}, LOU, _cam(118, .14, .02, 1.08, 2.35)),
    "extension-triceps-allongee-halteres": _b(triceps_h, 3.8, _k(45, 52, 80), (52, 80), {"triceps": 1}, HAL + ["banc"], _cam(66, .34, .06, .68, 1.95)),
    "fentes-marchees": _b(fente, 4.2, _k(45, 52, 80), (52, 80), JF, HAL, _cam(58, .16, .04, .80, 2.05)),
    "fentes-bulgares": _b(bulgare, 4.2, _k(45, 52, 80), (52, 80), JF, HAL + ["banc-travers"], _cam(58, .20, .12, .80, 2.15)),
    "fentes-arriere": _b(fente_arriere, 4.4, _k(45, 52, 80), (52, 80), JF, HAL, _cam(60, .16, .20, .84, 2.15)),
    "fente-croisee": _b(fente_croisee, 4.2, _k(40, 48, 86), (0, 40), {"fessiers": 1, "quadriceps": .9}, HAL, _cam(28, .16, .12, .84, 2.15)),
    "step-ups": _b(step_up, 4.6, _k(42, 50, 82), (0, 42), JF, HAL + ["banc-travers"], _cam(62, .16, -.12, 1.00, 2.60)),
    "squat-gobelet": _b(gobelet, 4.2, _k(45, 52, 80), (52, 80), {"quadriceps": 1, "fessiers": .9, "trapezes": .3}, LOU, _cam(44, .16, .02, .84, 2.05)),
    "souleve-terre-jambes-tendues": _b(sdt_tendues, 4.4, _k(42, 50, 82), (50, 82), H3, HAL, _cam(124, .20, .02, .84, 2.10)),
    "souleve-terre-unijambiste": _b(unijambiste, 4.6, _k(42, 52, 84), (52, 84), {"ischios": 1, "fessiers": .9}, ["haltere-D"], _cam(-112, .20, .12, .80, 2.25)),
    "kettlebell-swing": _b(swing, 3.6, _k(40, 48, 84), (48, 84), {"fessiers": 1, "ischios": .9, "lombaires": .6}, ["kettlebell"], _cam(104, .16, -.10, .86, 2.25)),
    "hip-thrust-unilateral": _b(hip_thrust_1, 4.2, _k(36, 46, 90), (0, 36), {"fessiers": 1, "ischios": .8}, LOU + ["banc-travers"], _cam(-66, .22, -.30, .44, 2.05)),
    "shrugs-halteres": _b(shrugs_h, 3, _k(32, 40, 88), (0, 32), {"trapezes": 1}, HAL, _cam(152, .16, 0, .94, 2.05)),
    "farmer-walk": _b(marche, 4, [(0, 0), (50, 1), (100, 2)], None, {"trapezes": 1, "avant-bras": .9}, HAL, _cam(40, .14, 0, .92, 2.10)),
    "mollets-debout-halteres": _b(mollets_h, 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, HAL + ["cale"], _cam(142, .14, 0, .94, 2.20)),
    "squat-barre": _b(squat, 4.4, _k(45, 52, 80), (52, 80), Q3, OLY, _cam(48, .16, .05, .88, 2.10)),
    "front-squat": _b(squat_avant, 4.6, _k(42, 50, 82), (50, 82), Q3, OLY, _cam(44, .16, .03, .88, 2.10)),
    "squat-sumo": _b(squat_sumo, 4.4, _k(42, 50, 82), (50, 82), {"quadriceps": 1, "adducteurs": .9}, OLY, _cam(16, .14, .03, .88, 2.10)),
    "good-morning": _b(good_morning, 4.4, _k(42, 50, 82), (50, 82), H3, OLY, _cam(124, .20, .0, .86, 2.15)),
    "mollets-debout-barre": _b(mollets_barre, 3.4, _k(32, 40, 88), (0, 32), {"mollets": 1}, OLY + ["cale"], _cam(142, .14, 0, .94, 2.25)),
    "souleve-terre-roumain": _b(roumain, 4.2, _k(45, 52, 80), (52, 80), H3, OLY, _cam(126, .22, .02, .84, 2.15)),
    "rack-pull": _b(rack_pull, 3.6, _k(34, 42, 88), (0, 34), {"fessiers": 1, "trapezes": .8, "lombaires": .8}, OLY + ["securites"], _cam(138, .22, .02, .86, 2.20)),
    "souleve-terre-sumo": _b(terre_sumo, 4.4, _k(36, 46, 90), (0, 36), H3, OLY, _cam(140, .22, .02, .84, 2.15)),
    "souleve-de-terre-barre-hexagonale": _b(terre_hexagonale, 4.2, _k(36, 46, 90), (0, 36), {"quadriceps": 1, "fessiers": .9, "lombaires": .6}, ["hexagonale"], _cam(56, .26, 0, .84, 2.20)),
    "shrugs-barre": _b(shrugs, 3.2, _k(30, 48, 88), (0, 30), {"trapezes": 1}, OLY, _cam(152, .16, -.02, .94, 2.15)),
    "rowing-menton": _b(rowing_menton, 3.4, _k(30, 38, 88), (0, 30), {"deltoide-lat": 1, "trapezes": .8}, OLY, _cam(24, .18, -.04, .94, 2.15)),
    "rowing-barre": _b(rowing_barre, 3.8, _k(34, 42, 88), (0, 34), {"dorsaux": 1, "deltoide-post": .8, "biceps": .6}, OLY, _cam(124, .30, -.12, .84, 2.10)),
    "rowing-pendlay": _b(rowing_pendlay, 3.4, [(0, 0), (18, 1), (26, 1), (60, 0), (100, 0)], (0, 18), {"dorsaux": 1, "biceps": .6}, OLY, _cam(122, .32, -.10, .62, 2.05)),
    "developpe-militaire": _b(developpe_militaire, 3.9, _k(36, 44, 90), (0, 36), {"deltoide-ant": 1, "deltoide-lat": .9, "trapezes": .5, "triceps": .8}, OLY, _cam(38, .12, -.04, 1.10, 2.55)),
    "clean-and-press": _b(clean_press, 8, [(0, 0), (15, 1), (27, 2), (33, 2), (50, 3), (58, 3), (72, 2), (76, 2), (84, 1), (95, 0), (100, 0)], (0, 50), {"quadriceps": .8, "fessiers": .8, "lombaires": .6, "trapezes": .8, "deltoide-ant": 1, "triceps": .7}, OLY, _cam(46, .14, -.02, 1.08, 2.60)),
    "developpe-couche-prise-serree": _b(couche_serre, 3.8, _k(44, 52, 84), (52, 84), {"triceps": 1, "pectoraux": .9}, ["banc"] + OLY, dict(azimut=-24, haut=.62, centre=(-.03, .02, .70), dist=2.3)),
    "developpe-incline-barre": _b(couche_incline, 3.8, _k(46, 54, 82), (54, 82), {"pectoraux": 1, "deltoide-ant": .9, "triceps": .6}, ["banc-incline-55"] + OLY, _cam(-30, .42, .10, .78, 2.30)),
    "developpe-decline-barre": _b(couche_decline, 3.8, _k(45, 52, 80), (52, 80), {"pectoraux": 1, "triceps": .7}, ["banc-decline"] + OLY, _cam(-34, .56, -.05, .68, 2.35)),
    "barre-au-front": _b(front_plat, 3.8, _k(45, 52, 80), (52, 80), {"triceps": 1}, ["banc", "barre-ez"], _cam(66, .34, .06, .72, 2.05)),
    "barre-au-front-incline": _b(front_incline, 3.8, _k(45, 52, 80), (52, 80), {"triceps": 1}, ["banc-incline-60", "barre-ez"], _cam(62, .30, .16, .80, 2.10)),
    "hip-thrust": _b(hip_thrust, 4, _k(32, 40, 88), (0, 32), {"fessiers": 1, "ischios": .8}, OLY + ["banc-travers", "manchon"], _cam(62, .26, -.22, .52, 1.95)),
    "curl-inverse": _b(curl_inverse, 3.6, _k(32, 40, 88), (0, 32), {"avant-bras": 1, "biceps": .5}, ["barre-curl"], _cam(42, .16, 0, .93, 2.10)),
    "ecarte-poulie-vis-a-vis": _cols(colonnes(ecarte_vv, COL_VV), 4, _k(35, 45, 90), (0, 35), {"pectoraux": 1, "deltoide-ant": .6}, ["poignee-G", "poignee-D"], _cam(-16, .14, 0, 1.04, 2.74), 2),
    "ecarte-poulie-basse": _cols(colonnes(ecarte_bas, COL_VB), 4, _k(38, 46, 90), (0, 38), {"pectoraux": 1, "deltoide-ant": .8}, ["poignee-G", "poignee-D"], _cam(-20, .14, .05, 1.04, 2.72), 2),
    "elevations-laterales-poulie": _cols(colonnes(elevation, COL_LAT), 3.8, _k(32, 40, 88), (0, 32), {"deltoide-lat": 1}, ["poignee-G"], _cam(14, .14, -.05, 1.02, 2.4, -.22)),
    "extension-un-bras-poulie": _cols(colonnes(triceps_un_bras, G_UN), 3.6, _k(34, 46, 90), (0, 34), {"triceps": 1}, ["poignee-G"], _cam(108, .14, -.30, 1.04, 2.26)),
    "extension-corde-nuque-poulie": _cols(colonnes(nuque, [(G_NUQUE * A(1, 1, 0), 180, G_NUQUE[2], -1)]), 3.8, _k(34, 42, 90), (0, 34), {"triceps": 1}, CORDE, _cam(68, .14, .26, 1.06, 2.40)),
    "curl-poulie-incline": _cols(_incline(), 3.8, _k(32, 40, 88), (0, 32), {"biceps": 1}, ["poignee-G", "banc-incline", "poulie-sol", "cable-sol"], _cam(58, .20, .34, .86, 2.40, .1)),
    "kickback-fessier-poulie": _cols(colonnes(kickback, C_KICK), 3.8, _k(42, 52, 84), (0, 42), {"fessiers": 1}, ["sangle", "appui-colonne"], _cam(118, .14, -.26, 1.04, 2.34)),
    "crunch-poulie": _cols(colonnes(crunch, [(G_CRUNCH * A(1, 1, 0), 0, G_CRUNCH[2], 1)]), 3.6, _k(36, 46, 88), (0, 36), {"abdos": 1}, CORDE, _cam(82, .12, -.24, 1.02, 2.30)),
    "pallof-press": _cols(colonnes(pallof, COL_PAL), 5, _k(30, 70, 94), (0, 30), {"obliques": 1}, ["poignee-double"], _cam(28, .18, -.12, 1.04, 2.40, -.30)),
    "pull-through-poulie": _cols(colonnes(pull_through, [(G_PULL * A(1, 1, 0), 180, G_PULL[2], -1)]), 4, _k(42, 52, 84), (52, 84), {"fessiers": 1, "ischios": 1, "lombaires": .7}, CORDE, _cam(62, .16, .30, 1.0, 2.40)),
    "abduction-hanche-poulie": _cols(colonnes(abduction, COL_ABD), 3.8, _k(42, 52, 84), (0, 42), {"fessiers": 1}, ["sangle", "appui-colonne"], _cam(152, .14, 0, 1.02, 2.36, -.12)),
    "adduction-hanche-poulie": _cols(colonnes(adduction, COL_ADD), 4, _k(38, 46, 88), (0, 38), {"adducteurs": 1}, ["sangle", "appui-colonne"], _cam(-14, .14, 0, 1.02, 2.40, .28)),
    "flexion-hanche-poulie": _cols(colonnes(flexion, COL_FLEX), 4.2, _k(42, 50, 82), (0, 42), {"quadriceps": 1}, ["sangle", "appui-sol"], _cam(56, .14, .20, 1.02, 2.36)),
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
EXERCICES |= MACHINES | POIDS_DU_CORPS | STREET
def nom_decor(E, k):
    """Nom complet d'une pièce mobile : exact, sinon par son début (« barre »)."""
    return k if k in E["decor"] else next(z for z in E["decor"] if z.startswith(k))
def avancement(ex, pct):
    k = EXERCICES[ex]["cles"]
    if EXERCICES[ex].get("direct"): return pct                       # le geste compte lui-même en % du cycle
    for (a, x), (b, y) in zip(k, k[1:]):
        if pct <= b: return lerp(x, y, lisse((pct - a) / (b - a)))
    return k[-1][1]
def intensite(ex, pct):
    """Éclat du muscle : doux au retour, fort quand il tire (même courbe que le schéma 2D)."""
    if not EXERCICES[ex]["con"]: return .85                       # position tenue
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
