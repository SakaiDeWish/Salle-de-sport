"""GymCoach — peau du mannequin, façon planche d'anatomie : corps blanc, muscles dessinés au crayon, fibres visibles.

Tout est calculé à partir de l'atlas (corps.py), point par point de la texture : traits entre deux muscles, ombre douce
le long des bords, fibres qui suivent l'axe de chaque muscle et se resserrent aux tendons, creux du modelé.

usage : python peau.py <corps.npz> [taille]
écrit dans 3d/ :  peau.webp    encre (gris) : ce qui assombrit la peau
                  zones.png    R = numéro du muscle, V = ventre du muscle (0 au tendon), B = ton (blanc : peau, noir : short, gris : cheveux)
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import corps as C
SORTIE = os.path.join(ICI, "..", "..", "3d")
PRIMS = [(z, pr) for z, k, pr in C.F if z > 0]
marche = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
RNG = np.random.RandomState(7); TABLE = RNG.rand(256, 256).astype(np.float32)

def bruit(x, y):
    """Bruit lissé à deux dimensions, entre 0 et 1."""
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); a, b = x - i, y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); T = lambda p, q: TABLE[p & 255, q & 255]
    return (T(i, j) * (1 - a) + T(i + 1, j) * a) * (1 - b) + (T(i, j + 1) * (1 - a) + T(i + 1, j + 1) * a) * b

def trame(uv, N):
    """Pour chaque point de la texture : le triangle qui le couvre et ses coordonnées dedans."""
    P = np.stack([uv[..., 0] * N - .5, (1 - uv[..., 1]) * N - .5], -1).astype(np.float64); lo = np.ceil(P.min(1) - .01).astype(int); hi = np.floor(P.max(1) + .01).astype(int); t = hi - lo + 1; tri = np.full((N, N), -1, np.int32); bar = np.zeros((N, N, 3), np.float32)
    D = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1]); bon = (np.abs(D) > 1e-9) & (t > 0).all(1); cote = t.max(1)
    for m in np.unique(cote[bon]):
        ix = np.where(bon & (cote == m))[0]; gx, gy = np.meshgrid(np.arange(m), np.arange(m)); g = np.stack([gx.ravel(), gy.ravel()], 1)
        for k in np.array_split(ix, max(1, len(ix) * m * m // 4000000 + 1)):
            q = lo[k][:, None] + g[None]; d = q - P[k, 0][:, None]; e1, e2 = P[k, 1] - P[k, 0], P[k, 2] - P[k, 0]
            b1 = (d[..., 0] * e2[:, None, 1] - d[..., 1] * e2[:, None, 0]) / D[k][:, None]; b2 = (d[..., 1] * e1[:, None, 0] - d[..., 0] * e1[:, None, 1]) / D[k][:, None]
            ok = (b1 >= -.02) & (b2 >= -.02) & (b1 + b2 <= 1.02) & (q >= 0).all(2) & (q < N).all(2); a, b = np.where(ok); x, y = q[a, b].T
            tri[y, x] = k[a]; bar[y, x] = np.stack([1 - b1[a, b] - b2[a, b], b1[a, b], b2[a, b]], 1)
    return tri, bar

def dessiner(d, N):
    tri, bar = trame(d["uvf"], N); y, x = np.where(tri >= 0); f = d["f"][tri[y, x]]; b = bar[y, x]; M = len(y)
    encre = np.ones(M, np.float32); zone = np.zeros(M, np.uint8); ventre = np.zeros(M, np.float32); ton = np.ones(M, np.float32)
    creux = d["creux"] / np.array([.00030, .0014, .0075])                          # normalisés : 1 = pli marqué
    for k in np.array_split(np.arange(M), M // 250000 + 1):
        I = lambda a: np.einsum("ij,ij...->i...", b[k], a[f[k]])
        E = I(d["dist"]); p = I(d["atlas"]); p[:, 0] = np.abs(p[:, 0]); c = I(creux); libre = marche(.35, .9, I(d["libre"])); v = I(d["v"]); sh = I(d["short"])
        o = np.argpartition(E, 1, 1)[:, :2]; ea = np.take_along_axis(E, o, 1); inv = ea[:, 0] > ea[:, 1]; o[inv] = o[inv][:, ::-1]; ea = np.sort(ea, 1); bord = ea[:, 1] - ea[:, 0]
        # fibres : méridiens de chaque fuseau, donc resserrés aux deux bouts comme de vrais muscles
        fib = np.ones(len(k), np.float32); ven = np.zeros(len(k), np.float32); z = np.zeros(len(k), np.uint8)
        for i, (zi, pr) in enumerate(PRIMS):
            m = o[:, 0] == i
            if not m.any(): continue
            z[m] = zi
            if pr[0] == "c": ven[m] = 1; continue
            q = (p[m] - pr[1]); t, w, n = (q @ ax / r for ax, r in zip(pr[2], pr[3])); rond = abs(pr[2][0][0]) == 1 and abs(pr[2][1][1]) == 1       # « boule » : pas d'axe propre
            if rond: t, w = (q[:, 2] / pr[3][2], q[:, 0] / pr[3][0])
            phi = np.arctan2(w, np.abs(n) + .25); larg = pr[3][1] if not rond else pr[3][0]; pas = larg / .0042                       # un faisceau tous les 4 mm environ
            a = bruit(phi * pas + 17 * i, t * 1.6 + 5 * i); a2 = bruit(phi * pas * 2.3 + 31 * i, t * 2.6 + 9 * i)
            fib[m] = 1 - .15 * marche(.45, .98, a) - .06 * marche(.5, .95, a2); ven[m] = 1 - marche(.62, 1.02, np.abs(t))
        nu = o[:, 0] == len(PRIMS); force = libre * (1 - .75 * nu)
        plein = .22 + .78 * ven                                                    # les traits s'effacent vers les tendons
        trait = 1 - .26 * np.exp(-(bord / .0019) ** 2) * libre * np.where(nu | (o[:, 1] == len(PRIMS)), .40, 1) * plein
        ombre = 1 - .24 * np.exp(-bord / .0095) * libre * np.where(nu, .30, 1) * plein
        c = c * (1 + 2.4 * (1 - libre))[:, None]                         # visage, mains, pieds : seul le modelé dessine
        plis = (1 - .34 * marche(.2, 2.2, c[:, 0])) * (1 - .36 * marche(.15, 1.9, c[:, 1])) * (1 - .30 * marche(.1, 1.5, c[:, 2]))
        plis = 1 - (1 - plis) * (1 - .58 * libre)                            # le corps a déjà ses traits : creux adoucis
        e = trait * ombre * (1 - (1 - fib) * force) * plis
        # short noir moulant, avec un ourlet ; cheveux ras
        T = marche(-.0006, .0006, -sh); ourlet = np.exp(-((sh - .009) / .0012) ** 2) * (sh > 0)
        tete = d["_tete"]; h = v - tete; ligne = .083 - .062 * marche(-.075, .01, h[:, 1]) - .085 * marche(.01, .075, h[:, 1]) + .006 * (bruit(v[:, 0] * 180, v[:, 1] * 180) - .5); cote = marche(.045, .062, np.abs(h[:, 0])) * marche(-.045, -.02, h[:, 1])
        grain_ = bruit(v[:, 0] * 900 + v[:, 1] * 500, v[:, 2] * 700 + v[:, 1] * 300)
        ch = marche(-.012, .016, h[:, 2] - ligne + .012 * cote + .010 * (grain_ - .5)) * (h[:, 2] > -.10); grain = .75 + .5 * bruit(v[:, 0] * 700, v[:, 2] * 500 + v[:, 1] * 420)
        if d["_yeux"] is not None:                                           # sourcils : un arc léger au-dessus de chaque œil
            y0 = d["_yeux"]; sx = (np.abs(v[:, 0]) - y0[0]) / .021; arc = y0[2] + .0185 + .003 * (1 - sx ** 2) - .002 * sx; brun = np.exp(-((v[:, 2] - arc) / (.0032 * (1.15 - .35 * np.clip(sx, -1, 1)))) ** 2) * marche(1.15, .75, np.abs(sx)) * (v[:, 1] < y0[1] + .02)
            ch = np.maximum(ch, brun * (.62 + .3 * grain_))
        ton[k] = np.where(sh > -.0006, T, 1 - ch * (.70 - .22 * grain)); e = np.where(sh > 0, (.80 + .20 * e) * (1 + .9 * ourlet), e)
        encre[k] = e; zone[k] = z; ventre[k] = ven
    def image(val, fond, t=np.float32):
        im = np.full((N, N), fond, t); im[y, x] = val; return im
    vide = tri < 0; i = nd.distance_transform_edt(vide, return_distances=False, return_indices=True); deborde = lambda im: im[tuple(i)]     # les bords débordent : pas de couture visible
    return deborde(image(encre, 1)), deborde(image(zone, 0, np.uint8)), deborde(image(ventre, 0)), deborde(image(ton, 1))

def tete(d):
    """Centre du crâne, d'après les sommets du haut du corps."""
    v = d["v"]; h = v[v[:, 2] > v[:, 2].max() - .14]; return np.array([0, (h[:, 1].min() + h[:, 1].max()) / 2, v[:, 2].max() - .10])

def yeux(d):
    """Centre de l'œil gauche : les globes sont les seuls points rangés dans le coin vide de la texture."""
    i = np.unique(d["cf"][(d["cuv"] < .002).all((1, 2))]); g = d["v"][i]; g = g[g[:, 0] > 0]; return g.mean(0) if len(g) else None

if __name__ == "__main__":
    d = dict(np.load(sys.argv[1])); d["_tete"] = tete(d); d["_yeux"] = yeux(d); print("œil", d["_yeux"]); N = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
    encre, zone, ventre, ton = dessiner(d, N); os.makedirs(SORTIE, exist_ok=True)
    encre[:N // 128, :] = np.where(np.arange(N) < N // 128, .97, encre[:N // 128, :]); encre[-(N // 128):, :N // 128] = .97; ton[-(N // 128):, :N // 128] = 1; zone[-(N // 128):, :N // 128] = 0      # coin des yeux
    Image.fromarray(np.uint8(np.clip(encre, 0, 1) * 255 + .5)).convert("RGB").save(os.path.join(SORTIE, "peau.webp"), quality=80, method=6)
    p = N // 2; q = lambda a: np.uint8(np.round(np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).resize((p, p), 4)) / 17) * 17)
    Image.fromarray(np.stack([zone[::2, ::2], q(ventre), q(ton)], 2)).save(os.path.join(SORTIE, "zones.png"), optimize=True)
    for n in ("peau.webp", "zones.png"): print(n, os.path.getsize(os.path.join(SORTIE, n)) // 1024, "Ko")
