"""Matériel : barres, disques, banc. Chaque pièce = (sommets, normales, faces, matière)."""
import numpy as np
MATIERES = ["acier", "caoutchouc", "accent", "sellerie", "chassis"]

def tour(profil, x0=0., n=60, matiere="acier"):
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

DECORS = {
    "barre-olympique": barre(.655, .30, .025, [(.225, .045), (.170, .032)]),
    "barre-curl": barre(.44, .15, .025, [(.140, .032)]),
    "banc": [bloc((0, .10, .425), (.145, .62, .035), .024, "sellerie"), bloc((0, .10, .378), (.10, .56, .012), .008, "chassis")]
            + [bloc((0, y, .20), (.026, .026, .18), .008, "chassis", 4) for y in (-.36, .56)]
            + [bloc((0, y, .022), (.24, .030, .022), .010, "chassis", 4) for y in (-.36, .56)] + [bloc((0, .10, .10), (.022, .46, .022), .008, "chassis", 4)],
}
