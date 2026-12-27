"""Matériel : barres, disques, banc. Chaque pièce = (sommets, normales, faces, matière)."""
import numpy as np
MATIERES = ["acier", "caoutchouc", "accent", "sellerie", "chassis"]

def tour(profil, x0=0., n=46, matiere="acier"):
    """Solide de révolution autour de x ; profil = [(x, rayon)…]. Arêtes vives : chaque facette a ses sommets."""
    a = np.linspace(0, 2 * np.pi, n + 1); cs = np.stack([np.zeros_like(a), np.cos(a), np.sin(a)], 1)
    V, N, F = [], [], []; k = 0
    for (xa, ra), (xb, rb) in zip(profil, profil[1:]):
        d = np.array([xb - xa, rb - ra]); L = np.linalg.norm(d)
        if L < 1e-9: continue
        nx, nr = -d[1] / L, d[0] / L
        for x, r in ((xa, ra), (xb, rb)):
            p = cs * r; p[:, 0] = x + x0; m = cs * nr; m[:, 0] = nx; V.append(p); N.append(m)
        i = np.arange(n); A, B = k + i, k + i + n + 1
        F.append(np.stack([A, B, B + 1], 1)); F.append(np.stack([A, B + 1, A + 1], 1)); k += 2 * (n + 1)
    V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F)
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); inv = (g * N[F[:, 0]]).sum(1) < 0
    F[inv] = F[inv][:, ::-1]; return V, N, F, matiere

def bloc(c, h, r, matiere, n=7):
    """Boîte aux arêtes arrondies : centre, demi-tailles, rayon."""
    c, h = np.array(c, float), np.array(h, float); V, N, F = [], [], []; k = 0
    s = np.sort(np.concatenate([[-1, 1], np.linspace(-1, -.999, 2), np.linspace(.999, 1, 2)]))
    def grille(hh):
        q = np.sin(np.linspace(0, np.pi / 2, n)) ; bord = (hh - r) + r * np.tan(np.linspace(0, np.pi / 4, n)); return np.concatenate([-bord[::-1], bord])
    for ax in range(3):
        o1, o2 = [i for i in range(3) if i != ax]; g1, g2 = grille(h[o1]), grille(h[o2]); m = len(g1)
        for sg in (-1, 1):
            p = np.zeros((m, m, 3)); p[..., ax] = sg * h[ax]; p[..., o1] = g1[:, None]; p[..., o2] = g2[None]
            coeur = np.clip(p, -(h - r), h - r); d = p - coeur; nn = d / np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-9)
            V.append((coeur + r * nn + c).reshape(-1, 3)); N.append(nn.reshape(-1, 3))
            i, j = np.meshgrid(np.arange(m - 1), np.arange(m - 1), indexing="ij"); A = (k + i * m + j).ravel()
            F.append(np.stack([A, A + m, A + m + 1], 1)); F.append(np.stack([A, A + m + 1, A + 1], 1)); k += m * m
    V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F)
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); inv = (g * N[F[:, 0]]).sum(1) < 0
    F[inv] = F[inv][:, ::-1]; return V, N, F, matiere

def tube(points, r, matiere="acier", n=20):
    """Tube rond le long d'une ligne brisée (barre coudée), bouts fermés."""
    P = np.array(points, float); d = np.diff(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    T = np.concatenate([d[:1], d[:-1] + d[1:], d[-1:]]); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * np.pi, n + 1)
    ref = np.eye(3)[int(np.argmin(np.abs(T).max(0)))]; V, N, F = [], [], []; k = 0
    for i, (p, t) in enumerate(zip(P, T)):
        e1 = ref - (ref @ t) * t; e1 /= np.linalg.norm(e1); m = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(t, e1); V.append(p + r * m); N.append(m)
        if i: j = np.arange(n); A, B = k - n - 1 + j, k + j; F += [np.stack([A, A + 1, B + 1], 1), np.stack([A, B + 1, B], 1)]
        k += n + 1
    for i, s in ((0, -1), (-1, 1)):
        V.append(np.concatenate([V[i if i == 0 else len(P) - 1], P[i][None]])); N.append(np.tile(s * T[i], (n + 2, 1))); j = np.arange(n); F.append(np.stack([k + j, k + j + 1, np.full(n, k + n + 1)], 1)); k += n + 2
    V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F)
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); inv = (g * N[F[:, 0]]).sum(1) < 0
    F[inv] = F[inv][:, ::-1]; return V, N, F, matiere

def place(piece, c):
    V, N, F, m = piece; return V + np.array(c, float), N, F, m

def tourne(piece, axe, deg, c=(0, 0, 0)):
    """Pièce tournée autour de x, y ou z, puis posée en c."""
    V, N, F, m = piece; a = np.radians(deg); i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axe]; R = np.eye(3); R[i, i] = R[j, j] = np.cos(a); R[i, j] = -np.sin(a); R[j, i] = np.sin(a)
    return V @ R.T + np.array(c, float), N @ R.T, F, m

def miroir(piece):
    V, N, F, m = piece; s = np.array([-1, 1, 1]); return V * s, N * s, F[:, ::-1], m

def disque(R, e, x):
    """Disque : jante épaisse, voile creusé, moyeu, et un liseré à la couleur de l'app."""
    b = .006
    corps = tour([(0, .026), (0, .055), (.004, .060), (.008, .064), (.008, R - .040), (.003, R - .034), (0, R - .028), (0, R - b), (b, R), (e - b, R), (e, R - b),
                  (e, R - .028), (e - .003, R - .034), (e - .008, R - .040), (e - .008, .064), (e - .004, .060), (e, .055), (e, .026)], x, matiere="caoutchouc")
    liseres = [tour([(xx, R - .024), (xx, R - .013)], x, matiere="accent") for xx in (-.0006, e + .0006)]
    V, N, F, m = liseres[0]; liseres[0] = (V, np.tile([-1., 0, 0], (len(V), 1)), F if (np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])[0] < 0) else F[:, ::-1], m)
    V, N, F, m = liseres[1]; liseres[1] = (V, np.tile([1., 0, 0], (len(V), 1)), F if (np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])[0] > 0) else F[:, ::-1], m)
    return [corps] + liseres

def barre(demi, bout, rs, disques):
    """demi : demi-longueur du corps de barre ; bout : longueur du manchon ; disques : [(rayon, épaisseur)…]."""
    P = [tour([(-demi, .0135), (demi, .0135)], n=28)]
    cote = [tour([(0, .013), (0, .036), (.004, .038), (.018, .038), (.022, .036), (.022, rs), (bout - .003, rs), (bout, rs - .003), (bout, 0)], demi, n=40)]
    x = demi + .022
    for R, e in disques: cote += disque(R, e, x + .001); x += e + .002
    cote.append(tour([(0, rs), (0, rs + .012), (.003, rs + .015), (.022, rs + .015), (.025, rs + .012), (.025, rs)], x + .001, n=40, matiere="acier"))
    return P + cote + [miroir(p) for p in cote]

# Poulie haute. Repères partagés avec mouvements.py : le câble descend de (0, Y_POULIE, Z_POULIE) ; la pile de charge est en Y_COLONNE.
Y_POULIE, Z_POULIE, Y_COLONNE, R_POULIE = -.15, 2.02, -.95, .055
Z_ASSISE, Y_BOUDIN, Z_BOUDIN, R_BOUDIN = .474, -.27, .712, .055
Z_PILE, E_PLAQUE, N_PLAQUES, N_LEVEES = .12, .030, 15, 6
def galet(y):
    g = tour([(-.014, 0), (-.014, R_POULIE + .006), (-.010, R_POULIE + .006), (-.005, R_POULIE - .003), (.005, R_POULIE - .003), (.010, R_POULIE + .006), (.014, R_POULIE + .006), (.014, 0)], n=36, matiere="caoutchouc")
    return [place(g, (0, y, Z_POULIE))] + [bloc((x, y, Z_POULIE + .035), (.004, .022, .060), .003, "chassis", 3) for x in (-.020, .020)] + [place(tour([(-.027, 0), (-.027, .010), (.027, .010), (.027, 0)], n=16), (0, y, Z_POULIE))]
def plaque(i, y=Y_COLONNE): return bloc((0, y, Z_PILE + (i + .5) * E_PLAQUE), (.130, .050, E_PLAQUE / 2 - .002), .004, "caoutchouc", 2)
def poulie_haute():
    ya, yb = Y_POULIE - R_POULIE, Y_COLONNE + R_POULIE; zh = Z_POULIE + .110; P = galet(ya) + galet(yb)
    P += [bloc((x, Y_COLONNE, zh / 2), (.028, .038, zh / 2), .008, "chassis", 3) for x in (-.190, .190)]
    P += [bloc((0, Y_COLONNE, zh), (.218, .038, .030), .008, "chassis", 3), bloc((0, (Y_COLONNE + Y_POULIE + .03) / 2, zh), (.028, (Y_POULIE + .03 - Y_COLONNE) / 2, .030), .008, "chassis", 3)]
    P += [bloc((0, Y_COLONNE, .030), (.300, .038, .030), .010, "chassis", 3), bloc((0, -.42, .028), (.030, .53, .026), .010, "chassis", 3), bloc((0, .10, .030), (.230, .036, .030), .010, "chassis", 3)]
    P += [tube([(x, Y_COLONNE, .05), (x, Y_COLONNE, zh)], .009, n=14) for x in (-.095, .095)] + [plaque(i) for i in range(N_PLAQUES - N_LEVEES)]
    P += [tube([(0, ya, Z_POULIE + R_POULIE), (0, yb, Z_POULIE + R_POULIE)], .0035, "caoutchouc", 8)]
    P += [bloc((0, .03, Z_ASSISE - .035), (.165, .165, .035), .024, "sellerie", 5), bloc((0, .03, Z_ASSISE - .080), (.10, .10, .010), .006, "chassis", 3), bloc((0, .03, (Z_ASSISE - .08) / 2), (.030, .030, (Z_ASSISE - .08) / 2), .008, "chassis", 3)]
    P += [bloc((0, Y_BOUDIN - .065, Z_BOUDIN / 2), (.022, .028, Z_BOUDIN / 2 + .02), .008, "chassis", 3), bloc((0, Y_BOUDIN - .03, Z_BOUDIN), (.022, .050, .022), .006, "chassis", 3), tube([(-.285, Y_BOUDIN, Z_BOUDIN), (.285, Y_BOUDIN, Z_BOUDIN)], .012, n=16)]
    for x in (-.165, .165): P += [place(tour([(-.105, .012), (-.105, R_BOUDIN - .012), (-.093, R_BOUDIN), (.093, R_BOUDIN), (.105, R_BOUDIN - .012), (.105, .012)], n=32, matiere="sellerie"), (x, Y_BOUDIN, Z_BOUDIN))]
    return P
def barre_tirage():
    """Barre longue, bouts coudés vers le bas ; l'origine est l'axe de la barre, l'anneau est au-dessus."""
    c = [(.47, 0, 0)] + [(.47 + .05 * np.sin(a), 0, -.05 * (1 - np.cos(a))) for a in np.linspace(.12, .6, 5)]; f = (c[-1][0] + .115 * np.cos(.6), 0, c[-1][2] - .115 * np.sin(.6))
    d = [(0, 0, 0)] + c + [f]; g = [(-x, y, z) for x, y, z in d[::-1]]
    poignee = tube([c[-1], f], .0165, "caoutchouc"); return [tube(g[:-1] + d, .0135), poignee, miroir(poignee), bloc((0, 0, .022), (.012, .008, .028), .004, "acier", 4), tube([(0, 0, .040), (0, 0, .075)], .008, n=12)]
# Colonne à poulie réglable : origine au sol, sous l'axe du galet ; mouvements.py la place à la bonne distance et règle la hauteur du chariot.
Y_PILE, H_COLONNE, R_GALET = -.24, 2.10, .045
def tige_pile(y): return tube([(0, y, Z_PILE + N_PLAQUES * E_PLAQUE), (0, y, Z_PILE + N_PLAQUES * E_PLAQUE + .05)], .010, n=10)
def colonne():
    P = [bloc((x, Y_PILE, H_COLONNE / 2), (.026, .034, H_COLONNE / 2), .008, "chassis", 3) for x in (-.180, .180)] + [bloc((0, -.115, H_COLONNE / 2), (.024, .024, H_COLONNE / 2), .006, "chassis", 3)]
    P += [bloc((0, Y_PILE + .05, H_COLONNE), (.206, .100, .028), .010, "chassis", 3), bloc((0, Y_PILE, .030), (.330, .036, .030), .010, "chassis", 3)] + [bloc((x, -.10, .028), (.030, .24, .027), .010, "chassis", 3) for x in (-.300, .300)]
    return P + [bloc((0, -.17, .028), (.024, .080, .024), .006, "chassis", 3)] + [tube([(x, Y_PILE, .05), (x, Y_PILE, H_COLONNE)], .009, n=12) for x in (-.095, .095)] + [plaque(i, Y_PILE) for i in range(N_PLAQUES - N_LEVEES)]
def chariot():
    g = tour([(-.012, 0), (-.012, R_GALET + .006), (-.004, R_GALET - .003), (.004, R_GALET - .003), (.012, R_GALET + .006), (.012, 0)], n=30, matiere="caoutchouc")
    return [g, bloc((0, -.115, 0), (.036, .036, .065), .008, "caoutchouc", 3)] + [bloc((x, -.045, 0), (.004, .060, .020), .003, "acier", 3) for x in (-.019, .019)]
def barre_poulie():
    """Barre droite courte, anneau au-dessus."""
    g = tube([(.135, 0, 0), (.262, 0, 0)], .0160, "caoutchouc", 16); return [tube([(-.265, 0, 0), (.265, 0, 0)], .0135), g, miroir(g), bloc((0, 0, .022), (.012, .008, .028), .004, "acier", 3), tube([(0, 0, .040), (0, 0, .075)], .008, n=10)]
def triangle():
    """Poignée triangle : deux prises parallèles à y, réunies à l'anneau (z = .150)."""
    P = []
    for x in (-.072, .072): P += [tube([(0, 0, .135), (x * .8, -.070, .030), (x, -.076, 0), (x, .076, 0), (x * .8, .070, .030), (0, 0, .135)], .009, n=12), tube([(x, -.060, 0), (x, .060, 0)], .0145, "caoutchouc", 16)]
    return P + [tube([(0, 0, .120), (0, 0, .155)], .012, n=12)]
EMBOUT = [tube([(0, 0, -.075), (0, 0, .055)], .0125, "sellerie", 14), place(bloc((0, 0, 0), (.021, .021, .016), .015, "caoutchouc", 5), (0, 0, -.075))]       # bout de corde tenu dans le poing ; z va vers l'anneau
def banc_tirage():
    """Banc du tirage horizontal : assise, rail, cale-pieds inclinés."""
    P = [bloc((0, .08, .365), (.165, .245, .035), .024, "sellerie", 5), bloc((0, .08, .320), (.10, .20, .010), .006, "chassis", 3), bloc((0, .10, .165), (.030, .030, .150), .008, "chassis", 3), bloc((0, .10, .028), (.220, .034, .027), .010, "chassis", 3), bloc((0, -.52, .150), (.028, .62, .026), .008, "chassis", 3), bloc((0, -1.05, .080), (.026, .026, .080), .006, "chassis", 3)]
    for x in (-.155, .155):
        V, N, F, m = bloc((0, 0, 0), (.070, .010, .135), .008, "caoutchouc", 3); c, s = np.cos(.42), np.sin(.42); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); P.append((V @ R.T + np.array([x, Y_CALE, Z_CALE]), N @ R.T, F, m))
    return P + [tube([(-.20, Y_CALE - .02, Z_CALE - .045), (.20, Y_CALE - .02, Z_CALE - .045)], .014, n=12), bloc((0, Y_CALE - .02, (Z_CALE - .045 + .15) / 2), (.022, .022, (Z_CALE - .045 - .15) / 2 + .01), .006, "chassis", 3)]
Y_CALE, Z_CALE = -.905, .435
def poignee(l=.062):
    """Poignée simple : la prise est l'axe x, l'anneau est en z = .135."""
    g = [tube([(-l, 0, 0), (l, 0, 0)], .0155, "caoutchouc", 16)]
    return g + [tube([(s * (l + .004), 0, -.004), (s * (l + .006), 0, .045), (0, 0, .130)], .0065, "sellerie", 10) for s in (-1, 1)] + [tube([(0, 0, .118), (0, 0, .140)], .010, n=10)]
# Sangle de cheville : z suit le tibia
SANGLE = [tourne(tour([(-.030, .046), (-.030, .056), (-.024, .060), (.024, .060), (.030, .056), (.030, .046)], n=32, matiere="sellerie"), "y", -90), tourne(tour([(-.006, .0605), (.006, .0605)], n=32, matiere="acier"), "y", -90)]
APPUI_Y, APPUI_Z = .24, 1.10
APPUI = [tube([(-.20, APPUI_Y, APPUI_Z), (.20, APPUI_Y, APPUI_Z)], .0150, "caoutchouc", 16)] + [tube([(x, APPUI_Y, APPUI_Z), (x * .3, -.10, APPUI_Z - .06)], .011, "chassis", 12) for x in (-.13, .13)] + [bloc((0, -.115, APPUI_Z - .06), (.045, .040, .040), .008, "chassis", 3)]        # barre d'appui fixée à la colonne
PIED_APPUI = [bloc((0, 0, .012), (.17, .17, .012), .008, "chassis", 3), tube([(0, 0, .02), (0, 0, 1.03)], .020, "chassis", 16), tube([(0, -.13, 1.04), (0, .13, 1.04)], .0155, "caoutchouc", 16)]                                    # support posé au sol, poignée le long de y
def banc_incline(deg=40):
    """Dossier incliné de `deg` degrés depuis la verticale ; la hanche du mannequin est en (0, 0, .535)."""
    a = np.radians(deg); s, c = np.sin(a), np.cos(a); m = np.array([0, .40 * s + .137 * c, .535 + .40 * c - .137 * s]); d = m + np.array([0, .055 * c, -.055 * s])
    P = [tourne(bloc((0, 0, 0), (.140, .035, .40), .024, "sellerie", 5), "x", -deg, m), tourne(bloc((0, .045, 0), (.09, .010, .33), .006, "chassis", 3), "x", -deg, m), bloc((0, -.07, .405), (.150, .170, .035), .024, "sellerie", 5), bloc((0, -.05, .360), (.09, .13, .010), .006, "chassis", 3)]
    L = max(.54, d[1] + .10); return P + [bloc((0, .02, .19), (.026, .026, .17), .008, "chassis", 3), tube([(0, d[1] - .06, .05), d], .022, "chassis", 14), bloc((0, (L - .24) / 2, .045), (.026, (L + .24) / 2, .024), .008, "chassis", 3)] + [bloc((0, y, .026), (.20, .030, .025), .010, "chassis", 3) for y in (-.24, L)]
def banc_ventral(deg=45):
    """Dossier sans assise, tourné vers l'avant : on s'y allonge sur le ventre."""
    P = banc_incline(deg); return [tourne(p, "z", 180) for p in P[:2] + P[4:]]
def haltere(g=.066, R=.058, e=.058):
    """Haltère le long de x : poignée de demi-longueur g, deux têtes de rayon R et d'épaisseur e."""
    t = [tour([(0, .012), (0, R - .012), (.010, R), (e - .010, R), (e, R - .012), (e, .024)], g, n=36, matiere="caoutchouc"), tour([(e - .001, .024), (e + .003, .021), (e + .003, 0)], g, n=24), tour([(0, .013), (0, .024), (-.006, .021), (-.006, .013)][::-1], g, n=24)]
    return [tour([(-g, .0135), (-g * .6, .0145), (0, .0160), (g * .6, .0145), (g, .0135)], n=20)] + t + [miroir(p) for p in t]
def kettlebell(R=.092):
    """Poignée le long de x à l'origine, boule dessous."""
    a = np.linspace(-np.pi / 2, np.pi / 2, 15); boule = tourne(tour([(R * np.sin(t), R * np.cos(t)) for t in a], n=36, matiere="caoutchouc"), "y", 90, (0, 0, -.165)); z = -.118
    return [boule, tube([(-.074, 0, z), (-.082, 0, -.060), (-.076, 0, -.018), (-.058, 0, 0), (.058, 0, 0), (.076, 0, -.018), (.082, 0, -.060), (.074, 0, z)], .0155, n=16)]
POTEAU = [tube([(0, 0, .04), (0, 0, 2.02)], .024, "chassis", 20), bloc((0, 0, .022), (.20, .24, .022), .010, "chassis", 3)]
POTEAU_HAUT = [tube([(0, 0, .04), (0, 0, 2.36)], .024, "chassis", 20), bloc((0, 0, .022), (.24, .24, .022), .010, "chassis", 3)]
CAISSE = [bloc((0, -.300, .230), (.260, .185, .230), .014, "chassis", 3)]
HALTERE = haltere()
def banc_decline(deg=15):
    """Banc décliné : la tête (+y) est plus basse que le bassin ; boudins pour les chevilles. Hanche en (0, -.25, .620)."""
    a = np.radians(deg); u_ = np.array([0, np.cos(a), -np.sin(a)]); n_ = np.array([0, np.sin(a), np.cos(a)]); m = np.array([0, -.25, .620]) + .27 * u_ - .137 * n_; g = -deg
    P = [tourne(bloc((0, 0, 0), (.145, .60, .035), .024, "sellerie", 5), "x", g, m), tourne(bloc((0, 0, -.047), (.09, .52, .012), .006, "chassis", 3), "x", g, m)]
    for t, y in ((-.45, 0), (.45, 0)): q = m + t * u_ - .06 * n_; P += [bloc((0, q[1], q[2] / 2), (.026, .026, q[2] / 2), .008, "chassis", 3), bloc((0, q[1], .026), (.22, .030, .025), .010, "chassis", 3)]
    q = m - .45 * u_; P += [bloc((0, q[1] + .45, .06), (.022, .45, .022), .008, "chassis", 3), bloc((0, -.85, .24), (.022, .30, .020), .006, "chassis", 3)]
    return P + [tube([(-.24, -.895, .375), (.24, -.895, .375)], .012, n=12), bloc((0, -.895, .30), (.018, .018, .09), .005, "chassis", 3)] + [place(tour([(-.085, .012), (-.085, .036), (-.077, .045), (.077, .045), (.085, .036), (.085, .012)], n=28, matiere="sellerie"), (x, -.895, .375)) for x in (-.135, .135)]
def barre_ez():
    """Barre EZ : prises inclinées, centrées en x = ±.155."""
    d = [(.050, 0, 0), (.100, 0, .018), (.210, 0, -.018), (.260, 0, 0), (.430, 0, 0)]; p = [(-x, y, z) for x, y, z in d[::-1]] + d; return [tube(p, .0130)] + barre(.43, .15, .025, [(.140, .032)])[1:]
def barre_hexagonale():
    """Cadre hexagonal autour du corps ; prises hautes le long de y, en x = ±.310, z = +.075."""
    c = [(.62, 0, 0), (.34, .36, 0), (-.34, .36, 0), (-.62, 0, 0), (-.34, -.36, 0), (.34, -.36, 0), (.62, 0, 0)]; P = [tube(c, .0165, n=16)]; m = barre(.62, .30, .025, [(.225, .045), (.170, .032)])[1:]
    for x in (-.310, .310): P += [tube([(x, -.355, 0), (x, .355, 0)], .0140, n=14), tube([(x, -.105, 0), (x, -.090, .055), (x, -.072, .075), (x, .072, .075), (x, .090, .055), (x, .105, 0)], .0130, n=14), tube([(x, -.066, .075), (x, .066, .075)], .0155, "caoutchouc", 14)]
    return P + m
def securites(z):
    """Deux chandelles basses : la barre repose dessus à la hauteur z (axe)."""
    P = []
    for x in (-.54, .54): P += [bloc((x, 0, z - .0135 - .020), (.024, .34, .020), .006, "chassis", 3), bloc((x, 0, .026), (.032, .40, .025), .010, "chassis", 3)] + [bloc((x, y, (z - .05) / 2), (.024, .024, (z - .05) / 2), .008, "chassis", 3) for y in (-.28, .28)]
    return P
CALE = [bloc((0, -.170, .050), (.30, .085, .050), .010, "caoutchouc", 4)]
BANC_TRAVERS = [bloc((0, .150, .385), (.60, .150, .035), .024, "sellerie"), bloc((0, .150, .340), (.54, .10, .012), .008, "chassis", 3)] + [bloc((x, .150, .17), (.026, .026, .16), .008, "chassis", 3) for x in (-.45, .45)] + [bloc((x, .150, .022), (.030, .20, .021), .010, "chassis", 3) for x in (-.45, .45)]
MANCHON = [tour([(-.20, .0135), (-.20, .038), (-.194, .044), (.194, .044), (.20, .038), (.20, .0135)], n=32, matiere="sellerie")]
POULIE_SOL = [bloc((0, 0, .010), (.055, .085, .010), .005, "chassis", 3), place(tour([(-.012, 0), (-.012, R_GALET + .006), (-.004, R_GALET - .003), (.004, R_GALET - .003), (.012, R_GALET + .006), (.012, 0)], n=30, matiere="caoutchouc"), (0, 0, .085))] + [bloc((x, 0, .055), (.004, .018, .045), .003, "acier", 3) for x in (-.019, .019)]
CABLE = tube([(0, 0, 0), (0, 0, 1)], .0035, "caoutchouc", 8)          # un mètre de câble : étiré à la bonne longueur par le mouvement

# ---------------------------------------------------------------- Machines guidées
def poutre(*pts, r=.024): return tube(pts, r, "chassis", 14)
def coussin(c, h, deg=0, axe="x"): return tourne(bloc((0, 0, 0), h, min(.024, min(h) * .8), "sellerie", 5), axe, deg, c)
def rouleau(l=.21, r=.046): return tour([(-l, .012), (-l, r - .010), (-l + .010, r), (l - .010, r), (l, r - .010), (l, .012)], n=30, matiere="sellerie")
def pieds_sol(*ys, x=.26, x0=0.): return [bloc((x0, y, .024), (x, .028, .023), .008, "chassis", 3) for y in ys]
def sol(y0, y1, x=0.): return bloc((x, (y0 + y1) / 2, .024), (.026, abs(y1 - y0) / 2, .023), .008, "chassis", 3)
def dossier(deg, z, y=0., long=1.):
    """Dossier incliné seul : la hanche du mannequin est en (0, y, z)."""
    a = np.radians(deg); m = np.array([0, y + .40 * np.sin(a) + .137 * np.cos(a), z + .40 * np.cos(a) - .137 * np.sin(a)]); return [coussin(m, (.150, .035, .40 * long), -deg)], m + np.array([0, .04 * np.cos(a), -.04 * np.sin(a)])
H_TOUR = 1.50
TOUR = [bloc((x, 0, H_TOUR / 2), (.022, .040, H_TOUR / 2), .008, "chassis", 3) for x in (-.175, .175)] + [bloc((0, 0, H_TOUR), (.197, .044, .026), .008, "chassis", 3), bloc((0, 0, .030), (.22, .13, .029), .010, "chassis", 3)] + [tube([(x, 0, .05), (x, 0, H_TOUR)], .009, n=12) for x in (-.095, .095)] + [plaque(i, 0) for i in range(N_PLAQUES - N_LEVEES)]
TOUR_LEVEE = [plaque(i, 0) for i in range(N_PLAQUES - N_LEVEES, N_PLAQUES)] + [tube([(0, 0, Z_PILE + N_PLAQUES * E_PLAQUE), (0, 0, Z_PILE + N_PLAQUES * E_PLAQUE + .16)], .010, n=10)]
TIGE = [tube([(0, 0, 0), (0, 0, 1)], .019, "chassis", 14)]
MANETTE = [tube([(-.068, 0, 0), (.068, 0, 0)], .0165, "caoutchouc", 16), tube([(-.082, 0, 0), (-.066, 0, 0)], .020, n=14), tube([(.066, 0, 0), (.082, 0, 0)], .020, n=14)]
def reperes(th, z):
    """Repère d'une presse : d = axe du rail, n = vers le haut du plateau ; q(x, n, d) part de la hanche (0, 0, z)."""
    a = np.radians(th); d, n = np.array([0, -np.cos(a), np.sin(a)]), np.array([0, np.sin(a), np.cos(a)]); return lambda x, nn, dd: tuple(np.array([x, 0, z]) + n * nn + d * dd)
def cadre_presse(th, lean, z):
    q = reperes(th, z); P, m = dossier(lean, z); P = list(P)
    if lean < 80: P += [coussin((0, -.055, z - .128), (.160, .155, .035), 12), poutre((0, -.02, .05), (0, -.02, z - .16)), poutre((0, m[1] - .02, .05), tuple(m))]
    else: P += [coussin((0, -.02, z - .137), (.160, .13, .035))] + [bloc((0, y, (z - .17) / 2), (.10, .05, (z - .17) / 2), .008, "chassis", 3) for y in (-.05, .62)]
    if th > 80:
        for x in (-.42, .42): P += [poutre((x, 0, .03), (x, 0, 1.62)), bloc((x, .10, .024), (.028, .42, .023), .008, "chassis", 3)]
        return P + [poutre((-.42, 0, 1.62), (.42, 0, 1.62)), sol(-.10, .66)] + pieds_sol(-.10, x=.42) + [tube([(x, -.14, z), (x, .02, z)], .0165, "caoutchouc", 14) for x in (-.285, .285)] + [poutre((x, -.10, .04), (x, -.10, z), r=.014) for x in (-.285, .285)]
    for x in (-.35, .35):
        a, b = q(x, -.20, .30), q(x, -.20, 1.20); P += [tube([a, b], .018, n=16), poutre((x, a[1], .04), a), poutre((x, b[1], .04), b), sol(b[1], m[1], x)]
    yb = q(0, -.20, 1.20)[1]; P += pieds_sol(yb, m[1], -.02, x=.35) + ([poutre(q(-.35, -.20, 1.20), q(.35, -.20, 1.20))] if th else [])
    return P + [tube([(x, -.13, z - .075), (x, .03, z - .075)], .0165, "caoutchouc", 14) for x in (-.262, .262)] + [poutre((x, -.05, z - .075), (x, -.05, z - .20), (x * .4, -.05, z - .20), r=.012) for x in (-.262, .262)]
def chariot_presse(th):
    """Repère local : x, n (haut du plateau), d ; les pieds poussent la face z = 0."""
    P = [bloc((0, 0, .018), (.340 if th < 80 else .30, .265, .018), .008, "chassis", 3), bloc((0, 0, -.001), (.325 if th < 80 else .285, .250, .002), .001, "caoutchouc", 3)]; x0 = .35 if th < 80 else .42; y0 = -.24 if th < 80 else -.04
    for x in (-x0, x0): P += [tube([(x, y0, -.05), (x, y0, .13)], .032, "chassis", 18), poutre((x * .8, y0 + .04, .04), (x, y0, .04))]
    if th == 0: return P + [poutre((-.2, -.18, .036), (-.2, -.18, .10), (.2, -.18, .10), (.2, -.18, .036), r=.014)]
    c = [tube([(.20, .02, .09), (.62, .02, .09)], .020, n=16)] + [place(p, (0, .02, .09)) for p in disque(.200, .042, .43) + disque(.150, .032, .476)]; return P + c + [miroir(p) for p in c] + [poutre((x, .02, .03), (x, .02, .09), r=.018) for x in (-.24, .24)]
def cadre_hack(bas, haut_, pied, normale):
    """bas, haut_ : hanche en fin et en début de descente ; pied : milieu du plateau, normale : vers la semelle."""
    u_, nf = np.array([0, .7071, .7071]), np.array([0, -.7071, .7071]); P = []
    for x in (-.33, .33):
        a, b = bas + u_ * -.12 - nf * .20 + [x, 0, 0], haut_ + u_ * .62 - nf * .20 + [x, 0, 0]; P += [tube([a, b], .018, n=16), poutre((x, b[1], .04), b), poutre((x, a[1], .04), a), sol(pied[1] - .10, b[1], x)]
    P += pieds_sol(a[1], b[1], pied[1] - .10, x=.33) + [poutre((-.33, *b[1:]), (.33, *b[1:]))]; g = np.degrees(np.arctan2(-normale[1], normale[2])); return P + [tourne(bloc((0, 0, -.018), (.33, .24, .018), .008, "chassis", 3), "x", g, pied), tourne(bloc((0, 0, .000), (.31, .22, .002), .001, "caoutchouc", 3), "x", g, pied), poutre((0, pied[1] - .08, .04), (0, pied[1] - .08, pied[2] - .05)), poutre((0, pied[1] + .10, .04), (0, pied[1] + .10, pied[2] - .02))]
def chariot_hack():
    """Origine à la hanche, buste à 45°."""
    P, _ = dossier(45, 0.); a = np.radians(45); R = lambda p: np.array([p[0], p[1] * np.cos(a) + p[2] * np.sin(a), -p[1] * np.sin(a) + p[2] * np.cos(a)]); P = list(P)
    for x in (-1, 1):
        P += [coussin(R((x * .135, -.03, .612)), (.050, .10, .030), -45), poutre(R((x * .135, .07, .640)), R((x * .135, .20, .640)), R((x * .10, .20, .50)), r=.016), poutre(R((x * .175, -.10, .62)), R((x * .285, -.13, .60)), r=.013), tube([R((x * .285, -.13, .605)), R((x * .285, -.13, .465))], .0165, "caoutchouc", 14)]
        c = R((0, .20, .28)); P += [tube([R((x * .33, .20, y0)) for y0 in (.02, .16)], .032, "chassis", 18), poutre(R((-.33, .20, .09)), R((.33, .20, .09)), r=.018), tube([c + [x * .10, 0, 0], c + [x * .60, 0, 0]], .020, n=16)]
        d = [place(p, c) for p in disque(.180, .042, .42) + disque(.150, .032, .466)]; P += d if x > 0 else [miroir(p) for p in d]
    return P
def siege_jambes(z):
    """Siège long : la hanche est en (0, 0, z), le genou au bord."""
    P, m = dossier(12, z, long=.85); P = list(P); return P + [coussin((0, -.175, z - .130), (.170, .235, .035)), bloc((0, -.17, z - .175), (.10, .20, .012), .006, "chassis", 3), poutre((0, -.22, .04), (0, -.22, z - .17)), poutre((0, .24, .04), (0, .24, z - .02), tuple(m)), poutre((0, -.10, z - .185), (0, .24, z - .185)), sol(-.24, .60)] + pieds_sol(-.24, .34, x=.27) + \
        [tube([(x, -.09, z - .055), (x, .05, z - .055)], .0165, "caoutchouc", 14) for x in (-.255, .255)] + [poutre((x, -.02, z - .055), (x, -.02, z - .185), (0, -.02, z - .185), r=.012) for x in (-.255, .255)] + [poutre((-.250, -.425, z), (-.250, -.425, z - .185), (.250, -.425, z - .185), (.250, -.425, z), r=.016), poutre((0, -.425, z - .185), (0, -.10, z - .185))]
def cadre_allonge(z):
    """Banc de leg curl : ventre sur le coussin, genoux juste après le bord. Hanche en (0, 0, z)."""
    h = z - .165; return [coussin((0, -.25, h - .035), (.170, .40, .035)), coussin((0, .245, h - .058), (.170, .115, .035), 9), poutre((0, -.56, h - .08), (0, .30, h - .09)), poutre((0, -.42, .04), (0, -.42, h - .08)), poutre((0, .24, .04), (0, .24, h - .09)), sol(-.80, .60)] + pieds_sol(-.42, .55, x=.28) + \
        [poutre((-.25, .432, z - .04), (-.25, .432, h - .10), (.25, .432, h - .10), (.25, .432, z - .04), r=.016), poutre((0, .30, h - .10), (0, .432, h - .10)), poutre((0, -.56, h - .08), (0, -.84, .40), r=.020), tube([(-.30, -.84, .42), (.30, -.84, .42)], .0165, "caoutchouc", 14)]
def cadre_debout():
    """Leg curl debout : coussin de cuisse et poignées devant."""
    return [coussin((0, -.195, .74), (.20, .035, .13)), poutre((0, -.23, .74), (0, -.42, .74)), poutre((0, -.42, .04), (0, -.42, 1.16)), tube([(-.27, -.42, 1.16), (.27, -.42, 1.16)], .0165, "caoutchouc", 14), sol(-.62, .10, 0), poutre((.29, .03, .04), (.29, .03, .51)), sol(-.42, .10, .29)] + pieds_sol(-.42, .10, x=.31)
def cadre_mollets():
    return [poutre((x, -.60, .04), (x, -.60, 2.10)) for x in (-.14, .14)] + [poutre((-.14, -.60, 2.10), (.14, -.60, 2.10)), sol(-.80, .12)] + pieds_sol(-.60, x=.32)
def epauliere():
    """Coordonnées du mannequin debout : coussins sur les épaules, bras vers la colonne placée devant, poignées dessous."""
    P = [bloc((0, -.60, 1.62), (.175, .030, .060), .008, "chassis", 3)]
    for x in (-1, 1): P += [tourne(bloc((0, 0, 0), (.052, .105, .028), .022, "sellerie", 5), "y", x * 22, (x * .150, .0, 1.572)), poutre((x * .150, .10, 1.625), (x * .150, -.60, 1.625), r=.016), poutre((x * .150, .0, 1.625), (x * .150, .0, 1.595), r=.014), poutre((x * .150, -.36, 1.625), (x * .235, -.36, 1.50), r=.013), tube([(x * .235, -.36, 1.505), (x * .235, -.36, 1.345)], .0165, "caoutchouc", 14)]
    return P
def cadre_smith(y):
    P = []
    for x in (-.585, .585): P += [bloc((x, y + .075, 1.06), (.028, .034, 1.06), .008, "chassis", 3), tube([(x, y, .05), (x, y, 2.06)], .012, n=14), bloc((x, y + .03, 2.06), (.020, .060, .020), .006, "chassis", 3), bloc((x, y, .024), (.030, .42, .023), .008, "chassis", 3), bloc((x, y + .03, .066), (.020, .060, .020), .006, "chassis", 3)]
    return P + [bloc((0, y + .075, 2.10), (.61, .030, .026), .008, "chassis", 3)]
def cadre_lombaire(z):
    """Banc à 45° : cuisses calées, chevilles sous les boudins. Hanche en (0, 0, z)."""
    e, f = np.array([0, .7071, -.7071]), np.array([0, -.7071, -.7071]); h = np.array([0, 0, z]); c = h + e * .175 + f * .162; ch = h + e * .885; P = []
    for x in (-.095, .095): P += [place(coussin((0, 0, 0), (.080, .115, .040), -45), c + [x, 0, 0])]
    m = c + f * .055; s = ch - e * -.082 + f * .06; P += [poutre((-.12, *m[1:]), (.12, *m[1:])), poutre(m, m + e * .55), poutre(m, (0, m[1], .04)), poutre(m + e * .55, (0, (m + e * .55)[1], .04)), sol(-.42, .85)] + pieds_sol(-.42, .85, x=.28)
    P += [place(tourne(bloc((0, 0, 0), (.21, .150, .012), .005, "chassis", 3), "x", 45), s)]; r = ch - e * .075 - f * .098; P += [place(rouleau(.20, .044), r), tube([(-.225, *r[1:]), (.225, *r[1:])], .011, n=12)]
    for x in (-.225, .225): P += [poutre((x, *r[1:]), (x, *(r + f * .20)[1:]), (0, *(r + f * .20)[1:]), r=.013), poutre((x * .55, *m[1:]), (x * 1.05, *(m + f * .02 - e * .10)[1:]), r=.013)]
    return P
def cadre_inverse(z):
    """Banc haut : ventre à plat, hanches au bord. Hanche en (0, 0, z)."""
    h = z - .165; P = [coussin((0, -.40, h - .035), (.170, .275, .035)), bloc((0, -.40, h - .082), (.13, .24, .012), .006, "chassis", 3)]
    for y in (-.62, -.24): P += [poutre((-.24, y, .04), (-.12, y, h - .09)), poutre((.24, y, .04), (.12, y, h - .09))]
    return P + [poutre((x, -.62, h - .30), (x, -.74, h - .30), r=.014) for x in (-.235, .235)] + [tube([(x, -.78, h - .30), (x, -.64, h - .30)], .0165, "caoutchouc", 14) for x in (-.235, .235)] + [poutre((-.235, -.62, h - .30), (.235, -.62, h - .30), r=.014)] + [bloc((x, -.43, .024), (.026, .28, .023), .008, "chassis", 3) for x in (-.24, .24)]
def portique(y, z=1.66):
    """Colonne et potence au-dessus des épaules : les deux bras de la machine y pivotent."""
    return [poutre((0, y, .04), (0, y, z), (0, 0, z)), poutre((-.21, 0, z), (.21, 0, z))] + [tube([(x, 0, z - .05), (x, 0, z + .04)], .028, "chassis", 18) for x in (-.19, .19)]
CADRE_PEC = portique(.44) + [sol(.30, .62)] + pieds_sol(.44, x=.25)
def appui_poitrine(z=.535):
    """Siège et coussin de poitrine, face à la machine."""
    return [coussin((0, .015, z - .130), (.150, .150, .035)), poutre((0, .02, .04), (0, .02, z - .16)), coussin((0, -.232, z + .40), (.130, .035, .19)), poutre((0, -.27, z + .40), (0, -.44, z + .40)), sol(-.60, .20)] + pieds_sol(.18, x=.22)
CADRE_CONV = [poutre((0, .24, .10), (0, -.58, .10)), poutre((-.55, -.58, .24), (-.55, -.58, .10), (.55, -.58, .10), (.55, -.58, .24))] + [tube([(x - .03, -.58, .25), (x + .03, -.58, .25)], .030, "chassis", 18) for x in (-.55, .55)] + pieds_sol(-.58, x=.58)
CADRE_ROW = [poutre((0, -.44, .04), (0, -.44, .96)), poutre((-.34, -.40, .22), (.34, -.40, .22))] + pieds_sol(-.44, x=.36)
CADRE_EPAULES = [poutre((x, .60, .04), (x, .60, 1.45)) for x in (-.42, .42)] + [poutre((-.42, .60, 1.45), (.42, .60, 1.45)), sol(.05, .62)] + pieds_sol(.60, x=.45)
CADRE_LAT = [poutre((0, .36, .04), (0, .36, 1.02)), poutre((-.19, .36, 1.02), (.19, .36, 1.02))] + [tube([(x, .28, 1.02), (x, .40, 1.02)], .028, "chassis", 18) for x in (-.19, .19)] + pieds_sol(.36, x=.24)
def pupitre(coude, deg):
    """Pupitre : la face du coussin suit l'arrière des bras ; coude = (y, z), deg = pente du bras depuis la verticale."""
    a = np.radians(deg); t, b = np.array([0, -np.sin(a), -np.cos(a)]), np.array([0, np.cos(a), -np.sin(a)]); c = np.array([0, *coude]) - t * .010 + b * .086; m = c + b * .04
    return [coussin(c, (.290, .035, .125), -deg), poutre(m, (0, m[1], .04)), coussin((0, .03, .405), (.150, .150, .035)), poutre((0, .03, .04), (0, .03, .37)), sol(m[1] - .12, .30)] + pieds_sol(m[1], .22, x=.26)
def cadre_dips():
    P = []
    for x in (-.29, .29): P += [tube([(x, -.30, 1.16), (x, .02, 1.16)], .0165, "caoutchouc", 16), poutre((x, .0, 1.16), (x, -.50, 1.16)), poutre((x, -.50, 1.16), (x, -.50, .04)), bloc((x, -.16, .024), (.026, .50, .023), .008, "chassis", 3)]
    return P + [poutre((-.29, -.50, 1.16), (.29, -.50, 1.16))] + pieds_sol(-.50, .34, x=.31) + [poutre((x, -.44, .04), (x, -.44, 1.40), r=.016) for x in (-.08, .08)]
AGENOUILLOIR = [coussin((0, .16, -.030), (.210, .260, .030)), bloc((0, .10, -.070), (.19, .30, .010), .005, "chassis", 3), poutre((0, .10, -.085), (0, -.44, -.085)), bloc((0, -.44, -.085), (.12, .035, .05), .008, "chassis", 3)]
CADRE_CUISSES = [poutre((0, .02, .10), (0, -.40, .10))] + pieds_sol(-.40, x=.24) + [tube([(x, -.10, .52), (x, .04, .52)], .0165, "caoutchouc", 14) for x in (-.262, .262)] + [poutre((x, -.02, .52), (x, .05, .33), (0, .05, .33), r=.012) for x in (-.262, .262)]
def cadre_kick(poitrine, deg, mains):
    """poitrine : milieu du coussin ; mains : (y, z) de la barre tenue."""
    y0 = mains[0] - .16; return [coussin(poitrine, (.150, .035, .17), deg), poutre(poitrine, (0, y0, poitrine[2] - .08)), poutre((0, y0, .04), (0, y0, 1.56)), tube([(-.26, *mains), (.26, *mains)], .0165, "caoutchouc", 14), poutre((0, *mains), (0, y0, mains[1])), poutre((0, y0, 1.56), (.300, y0, 1.56), (.300, .30, 1.56)), tube([(.27, .30, 1.56), (.33, .30, 1.56)], .030, "chassis", 18), sol(y0 - .10, .42), bloc((-.11, .0, .052), (.10, .20, .010), .005, "chassis", 3)] + pieds_sol(y0, .38, x=.30)
PLATEAU_PIED = [bloc((0, 0, -.010), (.075, .150, .010), .006, "chassis", 3), poutre((0, 0, -.02), (.19, 0, -.02), r=.016)]
CADRE_CRUNCH = [poutre((-.29, .02, .72), (-.29, .02, .33), (.29, .02, .33), (.29, .02, .72)), poutre((0, -.42, .05), (0, .02, .33)), place(rouleau(.20, .044), (0, -.335, .165)), poutre((0, -.42, .05), (0, -.42, .165), (0, -.335, .165), r=.016)] + pieds_sol(-.42, x=.22)
CADRE_THRUST = [poutre((x, .42, .04), (x, .42, .34)) for x in (-.36, .36)] + [bloc((x, -.12, .024), (.026, .58, .023), .008, "chassis", 3) for x in (-.36, .36)] + pieds_sol(-.66, .42, x=.38) + [bloc((0, -.80, .012), (.30, .20, .011), .006, "chassis", 3)]
def t_bar():
    """Barre ancrée au sol : pivot à l'origine, la barre part vers -y ; poignées en U à 1,80 m."""
    c = [tube([(0, 0, 0), (0, -2.20, 0)], .0145, n=16)]; q = lambda p: tourne(p, "z", -90); return c + [q(p) for p in disque(.170, .045, 2.02) + disque(.170, .045, 2.068) + disque(.140, .032, 2.116)] + [tube([(-.092, -1.70, 0), (-.092, -1.86, 0), (-.05, -1.885, -.022), (.05, -1.885, -.022), (.092, -1.86, 0), (.092, -1.70, 0)], .0115, n=12)] + [tube([(x, -1.855, 0), (x, -1.745, 0)], .0160, "caoutchouc", 14) for x in (-.092, .092)]
ANCRAGE = [bloc((0, .02, .020), (.16, .16, .019), .008, "chassis", 3), tube([(-.05, 0, .06), (.05, 0, .06)], .030, "chassis", 18), bloc((0, 0, .045), (.05, .03, .03), .006, "chassis", 3)]
BARRE_GENOUX = [coussin((0, 0, 0), (.235, .058, .034)), tube([(-.40, 0, .052), (.40, 0, .052)], .014, n=16), poutre((-.12, 0, .03), (-.12, 0, .052), r=.012), poutre((.12, 0, .03), (.12, 0, .052), r=.012)] + [place(p, (0, 0, .052)) for d_ in (disque(.125, .032, .315),) for p in d_ + [miroir(z) for z in d_]]
TABOURET = [coussin((0, .02, .465), (.170, .165, .035)), poutre((0, .02, .04), (0, .02, .44)), sol(-.80, .12)] + pieds_sol(.10, x=.22) + [poutre((-.28, -.80, .04), (-.28, -.80, .56), (.28, -.80, .56), (.28, -.80, .04))] + pieds_sol(-.80, x=.30)
BARRE_APPUI = [tube([(-.34, 0, .60), (.34, 0, .60)], .0165, "caoutchouc", 16)] + [poutre((x, 0, .60), (x, 0, .04)) for x in (-.34, .34)] + [bloc((x, 0, .024), (.026, .22, .023), .008, "chassis", 3) for x in (-.34, .34)]
LEST_DOS = [bloc((0, .026, 0), (.125, .026, .085), .020, "sellerie", 5)] + [place(tourne(p, "z", 90), (0, .054, 0)) for p in disque(.170, .045, 0) + [z for z in disque(.150, .032, .047)]]
LEST_DISQUE = [tourne(p, "z", 90, (0, -.018, 0)) for p in disque(.160, .036, 0)]
RH = np.array([0, .7071, .7071]); PIED_HACK, N_HACK = np.array([0, -.50, .20]), np.array([0, .5, .866])
HACK_F = PIED_HACK + N_HACK * .078; HACK = [HACK_F - np.array([0, -.7071, .7071]) * .20 + RH * a for a in (.858, .570)]      # hanche debout, puis en bas
PUPITRE_COUDE, PUPITRE_DEG = (-.302, .790), 52
# ---------- Poids du corps ----------
def barres_paralleles(z, x=.290, y=.50):
    """Deux barres le long du corps, chacune sur ses deux montants."""
    return [p for k in (-1, 1) for p in [tube([(k * x, -y, z), (k * x, y, z)], .0190, n=18)] + [poutre((k * x, j * (y - .07), .04), (k * x, j * (y - .07), z), r=.021) for j in (-1, 1)] + [bloc((k * x, 0, .024), (.026, y, .023), .008, "chassis", 3)]] + [bloc((0, j * (y - .07), .024), (x, .028, .023), .008, "chassis", 3) for j in (-1, 1)]
def cadre_barre(z, x=.62):
    return [poutre((k * x, 0, .04), (k * x, 0, z)) for k in (-1, 1)] + [bloc((k * x, 0, .024), (.028, .42, .023), .008, "chassis", 3) for k in (-1, 1)] + [bloc((k * x, 0, z), (.030, .030, .036), .008, "chassis", 3) for k in (-1, 1)]
BARRE_FIXE = [tube([(-.62, 0, 0), (.62, 0, 0)], .0150, n=20)]
MUR, MUR_BAS = ([bloc((0, .050 - .50, h), (.62, .050, h), .010, "chassis", 3)] for h in (1.10, .74))                # origine reculée de 50 cm : la visionneuse l'efface quand il passe devant
CEINTURE = [tube([(.170 * np.cos(a), -.036 + .124 * np.sin(a), .010 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 33)], .0125, "sellerie", 12)]
LEST = [tube([(0, 0, 0), (0, 0, -.30)], .0055, "acier", 10), tube([(-.036, 0, -.44), (.036, 0, -.44)], .012, "acier", 14)] + [place(p, (0, 0, -.44)) for p in disque(.150, .036, 0)] + [tube([(.0, 0, -.30), (.030, 0, -.36), (.030, 0, -.44)], .0055, "acier", 10), tube([(.0, 0, -.30), (-.030, 0, -.36), (-.030, 0, -.44)], .0055, "acier", 10)]
SAC = [bloc((0, 0, 0), (.150, .048, .032), .028, "sellerie", 6)]
BOUDIN_CHEVILLES = [coussin((0, 0, .022), (.230, .110, .020)), place(rouleau(.21, .040), (0, .400, .172)), tube([(-.25, .400, .172), (.25, .400, .172)], .012, n=14)] + [poutre((k * .25, .400, .172), (k * .25, .400, .03), r=.018) for k in (-1, 1)] + [bloc((k * .25, .24, .018), (.024, .27, .017), .006, "chassis", 3) for k in (-1, 1)]
ROULETTE = [tour([(-.021, .030), (-.021, .078), (-.014, .090), (.014, .090), (.021, .078), (.021, .030)], n=44, matiere="caoutchouc"), tour([(-.024, .010), (-.024, .040), (.024, .040), (.024, .010)], n=30, matiere="chassis"), tube([(-.165, 0, 0), (.165, 0, 0)], .0130, "acier", 14)] + [tube([(k * .055, 0, 0), (k * .165, 0, 0)], .0165, "sellerie", 16) for k in (-1, 1)]
CALE_TALON = [bloc((0, .035, .022), (.240, .055, .022), .008, "caoutchouc", 4)]
ELASTIQUE = [tube([(0, 0, 0), (0, 0, 1)], .0075, "accent", 10)]

DECORS = {
    "axe-coude": [tube([(-.335, 0, 0), (-.295, 0, 0)], .030, "chassis", 18), tube([(.295, 0, 0), (.335, 0, 0)], .030, "chassis", 18), poutre((-.315, 0, 0), (-.315, .16, -.16), (.315, .16, -.16), (.315, 0, 0), r=.016)], "dossier-bas": [coussin((0, -.055, .405), (.160, .155, .035)), coussin((0, .185, .74), (.150, .035, .14)), poutre((0, .22, .74), (0, .30, .74), (0, .30, .04)), poutre((0, -.02, .04), (0, -.02, .37)), sol(-.42, .36)] + pieds_sol(.30, x=.24),
    "tour": TOUR, "tour-levee": TOUR_LEVEE, "tige-G": TIGE, "tige-D": TIGE, "tige-2G": TIGE, "tige-2D": TIGE, "manette-G": MANETTE, "manette-D": MANETTE, "rouleau": [rouleau(.215), tube([(-.25, 0, 0), (.25, 0, 0)], .012, n=12)], "rouleau-court": [rouleau(.085), tube([(-.10, 0, 0), (.145, 0, 0)], .012, n=12)], "rouleau-hanche": [rouleau(.21, .058), tube([(-.46, 0, 0), (.46, 0, 0)], .0135, n=16)], "cale-cuisses": [rouleau(.215, .050), tube([(-.25, 0, 0), (.25, 0, 0)], .012, n=12)],
    "coussin-bras-G": [coussin((0, 0, 0), (.060, .024, .115))], "coussin-bras-D": [coussin((0, 0, 0), (.060, .024, .115))], "coussin-lat-G": [coussin((0, 0, 0), (.024, .058, .075))], "coussin-lat-D": [coussin((0, 0, 0), (.024, .058, .075))], "coussin-cuisse-G": [coussin((0, 0, 0), (.020, .085, .060))], "coussin-cuisse-D": [coussin((0, 0, 0), (.020, .085, .060))], "coussin-poitrine": [coussin((0, 0, 0), (.225, .034, .055))],
    "cadre-presse": cadre_presse(45, 45, .50), "cadre-presse-0": cadre_presse(0, 22, .52), "cadre-presse-90": cadre_presse(90, 90, .26), "sled-45": chariot_presse(45), "sled-0": chariot_presse(0), "sled-90": chariot_presse(90), "cadre-hack": cadre_hack(HACK[1], HACK[0], PIED_HACK, N_HACK), "sled-hack": chariot_hack(),
    "siege-jambes": siege_jambes(.60), "cadre-allonge": cadre_allonge(.68), "cadre-debout": cadre_debout(), "cadre-mollets": cadre_mollets(), "epauliere": epauliere(), "cadre-smith": cadre_smith(0), "cadre-lombaire": cadre_lombaire(.86), "cadre-inverse": cadre_inverse(1.02), "cadre-pec": CADRE_PEC, "cadre-pec-inverse": [tourne(p, "z", 180) for p in portique(.44)] + appui_poitrine() + pieds_sol(-.44, x=.25), "appui-poitrine": appui_poitrine() + CADRE_ROW, "cadre-convergent": CADRE_CONV, "cadre-epaules": CADRE_EPAULES, "cadre-lateral": CADRE_LAT,
    "pupitre": pupitre(PUPITRE_COUDE, PUPITRE_DEG), "cadre-dips": cadre_dips(), "agenouilloir": AGENOUILLOIR, "cadre-cuisses": CADRE_CUISSES, "cadre-kick": cadre_kick((0, -.47, 1.04), 48, (-.72, .92)), "plateau-pied": PLATEAU_PIED, "cadre-crunch": CADRE_CRUNCH, "cadre-thrust": CADRE_THRUST, "t-bar": t_bar(), "ancrage": ANCRAGE, "genouillere": BARRE_GENOUX, "tabouret": TABOURET, "appui-bas": BARRE_APPUI, "lest-dos": LEST_DOS, "lest-disque": LEST_DISQUE,
    "paralleles-hautes": barres_paralleles(1.28), "paralleles-basses": barres_paralleles(.46, .255, .36), "barre-fixe": BARRE_FIXE, "cadre-traction": cadre_barre(2.24), "cadre-bas": cadre_barre(.98), "machine-mur": MUR, "machine-mur-bas": MUR_BAS, "ceinture": CEINTURE, "lest-disque-pendu": LEST, "lest-chevilles": SAC,
    "boudin-chevilles": BOUDIN_CHEVILLES, "barre-roulette": ROULETTE, "cale-talon": CALE_TALON, "elastique-1": ELASTIQUE, "elastique-2": ELASTIQUE, "sangle-1": SANGLE, "sangle-2": SANGLE, "banc-pieds": BANC_TRAVERS,
    "machine-poulie-haute": poulie_haute(), "barre-tirage": barre_tirage(), "cable-avant": [CABLE], "cable-arriere": [CABLE],
    "machine-colonne": colonne(), "machine-chariot": chariot(), "charge-colonne": [plaque(i, Y_PILE) for i in range(N_PLAQUES - N_LEVEES, N_PLAQUES)] + [tige_pile(Y_PILE)],
    "barre-poulie": barre_poulie(), "triangle": triangle(), "brin-G": [tube([(0, 0, 0), (0, 0, 1)], .0125, "sellerie", 14)], "brin-D": [tube([(0, 0, 0), (0, 0, 1)], .0125, "sellerie", 14)], "embout-G": EMBOUT, "embout-D": EMBOUT,
    "anneau": [bloc((0, 0, 0), (.016, .010, .016), .008, "acier", 4)], "banc-tirage": banc_tirage(),
    "poignee-G": poignee(), "poignee-D": poignee(), "poignee-double": poignee(.100), "sangle": SANGLE, "appui-colonne": APPUI, "appui-sol": PIED_APPUI, "banc-incline": banc_incline(), "poulie-sol": POULIE_SOL, "cable-sol": [CABLE],
    "haltere-G": HALTERE, "haltere-D": HALTERE, "haltere-lourd": haltere(.080, .072, .062), "kettlebell": kettlebell(), "poteau": POTEAU, "poteau-haut": POTEAU_HAUT, "caisse": CAISSE, "banc-incline-10": banc_incline(10), "banc-incline-75": banc_incline(75), "banc-ventral": banc_ventral(),
    "banc-incline-55": banc_incline(55), "banc-incline-60": banc_incline(60), "banc-decline": banc_decline(), "barre-ez": barre_ez(), "hexagonale": barre_hexagonale(), "securites": securites(.53), "cale": CALE, "banc-travers": BANC_TRAVERS, "manchon": MANCHON,
    "charge-poulie-haute": [plaque(i) for i in range(N_PLAQUES - N_LEVEES, N_PLAQUES)] + [tube([(0, Y_COLONNE, Z_PILE + N_PLAQUES * E_PLAQUE), (0, Y_COLONNE, Z_PILE + N_PLAQUES * E_PLAQUE + .05)], .010, n=14)],
    "barre-olympique": barre(.655, .30, .025, [(.225, .045), (.170, .032)]),
    "barre-curl": barre(.44, .15, .025, [(.140, .032)]),
    "banc": [bloc((0, .10, .425), (.145, .62, .035), .024, "sellerie"), bloc((0, .10, .378), (.10, .56, .012), .008, "chassis")]
            + [bloc((0, y, .20), (.026, .026, .18), .008, "chassis", 4) for y in (-.36, .56)]
            + [bloc((0, y, .022), (.24, .030, .022), .010, "chassis", 4) for y in (-.36, .56)] + [bloc((0, .10, .10), (.022, .46, .022), .008, "chassis", 4)],
}
for _n in ("machine-colonne", "machine-chariot", "charge-colonne", "cable-avant", "cable-arriere"): DECORS[_n + "-2"] = DECORS[_n]      # deuxième colonne : même géométrie, autre place
