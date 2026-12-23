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

DECORS = {
    "machine-poulie-haute": poulie_haute(), "barre-tirage": barre_tirage(), "cable-avant": [CABLE], "cable-arriere": [CABLE],
    "machine-colonne": colonne(), "machine-chariot": chariot(), "charge-colonne": [plaque(i, Y_PILE) for i in range(N_PLAQUES - N_LEVEES, N_PLAQUES)] + [tige_pile(Y_PILE)],
    "barre-poulie": barre_poulie(), "triangle": triangle(), "brin-G": [tube([(0, 0, 0), (0, 0, 1)], .0125, "sellerie", 14)], "brin-D": [tube([(0, 0, 0), (0, 0, 1)], .0125, "sellerie", 14)], "embout-G": EMBOUT, "embout-D": EMBOUT,
    "anneau": [bloc((0, 0, 0), (.016, .010, .016), .008, "acier", 4)], "banc-tirage": banc_tirage(),
    "poignee-G": poignee(), "poignee-D": poignee(), "poignee-double": poignee(.100), "sangle": SANGLE, "appui-colonne": APPUI, "appui-sol": PIED_APPUI, "banc-incline": banc_incline(), "poulie-sol": POULIE_SOL, "cable-sol": [CABLE],
    "haltere-G": HALTERE, "haltere-D": HALTERE, "haltere-lourd": haltere(.080, .072, .062), "kettlebell": kettlebell(), "poteau": POTEAU, "banc-incline-10": banc_incline(10), "banc-incline-75": banc_incline(75), "banc-ventral": banc_ventral(),
    "banc-incline-55": banc_incline(55), "banc-incline-60": banc_incline(60), "banc-decline": banc_decline(), "barre-ez": barre_ez(), "hexagonale": barre_hexagonale(), "securites": securites(.53), "cale": CALE, "banc-travers": BANC_TRAVERS, "manchon": MANCHON,
    "charge-poulie-haute": [plaque(i) for i in range(N_PLAQUES - N_LEVEES, N_PLAQUES)] + [tube([(0, Y_COLONNE, Z_PILE + N_PLAQUES * E_PLAQUE), (0, Y_COLONNE, Z_PILE + N_PLAQUES * E_PLAQUE + .05)], .010, n=14)],
    "barre-olympique": barre(.655, .30, .025, [(.225, .045), (.170, .032)]),
    "barre-curl": barre(.44, .15, .025, [(.140, .032)]),
    "banc": [bloc((0, .10, .425), (.145, .62, .035), .024, "sellerie"), bloc((0, .10, .378), (.10, .56, .012), .008, "chassis")]
            + [bloc((0, y, .20), (.026, .026, .18), .008, "chassis", 4) for y in (-.36, .56)]
            + [bloc((0, y, .022), (.24, .030, .022), .010, "chassis", 4) for y in (-.36, .56)] + [bloc((0, .10, .10), (.022, .46, .022), .008, "chassis", 4)],
}
for _n in ("machine-colonne", "machine-chariot", "charge-colonne", "cable-avant", "cable-arriere"): DECORS[_n + "-2"] = DECORS[_n]      # deuxième colonne : même géométrie, autre place
