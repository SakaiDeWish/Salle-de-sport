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
SORTIE = os.environ.get("SORTIE3D") or os.path.join(ICI, "..", "..", "3d")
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

def dessiner(d, N, lisse=False):
    """`lisse` : corps sculpté sans traits ni fibres, seulement le modelé."""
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
            fib[m] = 1 - (.03 if rond else .13) * marche(.45, .98, a) - (0 if rond else .05) * marche(.5, .95, a2); ven[m] = 1 - marche(.62, 1.02, np.abs(t))
        ZP = np.array([a for a, _ in PRIMS] + [0]); meme = (ZP[o[:, 0]] == ZP[o[:, 1]]) & (ZP[o[:, 0]] != C.Z["abdos"])       # deux faisceaux du même muscle : trait plus discret
        nu = o[:, 0] == len(PRIMS); force = libre * (1 - .75 * nu)
        plein = .22 + .78 * ven                                                    # les traits s'effacent vers les tendons
        trait = 1 - .20 * np.exp(-(bord / .0024) ** 2) * libre * np.where(nu | (o[:, 1] == len(PRIMS)), .40, 1) * plein
        ombre = 1 - .22 * np.exp(-bord / .0110) * libre * np.where(nu, .30, 1) * plein
        c = c * (1 + np.array([1.5, 1.1, .3]) * (1 - libre)[:, None]) * np.where(v[:, 2] < .14, .35, 1)[:, None]                         # visage, mains, pieds : seul le modelé dessine
        plis = (1 - .34 * marche(.2, 2.2, c[:, 0])) * (1 - .36 * marche(.15, 1.9, c[:, 1])) * (1 - .30 * marche(.1, 1.5, c[:, 2]))
        plis = 1 - (1 - plis) * (1 - .58 * libre)                            # le corps a déjà ses traits : creux adoucis
        trait, ombre = (1 - (1 - w) * np.where(meme, .35, 1) for w in (trait, ombre))
        net = float(d["nettete"]); trait, ombre, plis = (1 - (1 - w) * (.25 + .75 * net) for w in (trait, ombre, plis)); force = force * (.4 + .6 * net)     # corps enrobé : dessin plus léger
        e = trait * ombre * (1 - (1 - fib) * force) * plis
        if lisse: e = (1 - .06 * np.exp(-(bord / .0065) ** 2) * libre * np.where(nu, .2, 1) * plein * np.where(meme, .2, 1)) * (1 - .7 * (1 - plis))
        # short noir moulant, avec un ourlet ; cheveux ras
        T = marche(-.0006, .0006, -sh); ourlet = np.exp(-((sh - .009) / .0012) ** 2) * (sh > 0)
        t, fonce = visage(v, d["yeux"], bool(d["sans"])); fonce = fonce * (not lisse); e = e * (1 - fonce)
        ton[k] = np.where(sh > -.0006, T, t); e = np.where(sh > 0, (.80 + .20 * e) * (1 + .9 * ourlet), e)
        encre[k] = e; zone[k] = z; ventre[k] = ven
    def image(val, fond, t=np.float32):
        im = np.full((N, N), fond, t); im[y, x] = val; return im
    vide = tri < 0; i = nd.distance_transform_edt(vide, return_distances=False, return_indices=True); deborde = lambda im: im[tuple(i)]     # les bords débordent : pas de couture visible
    return deborde(image(encre, 1)), deborde(image(zone, 0, np.uint8)), deborde(image(ventre, 0)), deborde(image(ton, 1))

# Naissance des cheveux vue de profil : (recul depuis l'œil, hauteur au-dessus de l'œil), du front à la nuque
CHEVEUX = np.array([(-.06, .066), (.008, .066), (.024, .060), (.036, .046), (.046, .030), (.053, .010), (.058, -.012), (.070, -.014), (.078, .008), (.092, .015), (.108, .010), (.118, -.012), (.128, -.036), (.150, -.050), (.26, -.054)])
def visage(v, oe, sans=False):
    """Tête et cou : cheveux ras, sourcils, lèvres, muscles du cou. Rend le ton et ce qui assombrit."""
    x, y, z = np.abs(v[:, 0]), v[:, 1] - oe[1], v[:, 2] - oe[2]; haut = z > -.08; t = np.ones(len(v), np.float32); fonce = np.zeros(len(v), np.float32)
    g = bruit(v[:, 0] * 2600 + v[:, 1] * 900, v[:, 2] * 1100 + v[:, 1] * 700); q = np.stack([y, z], 1); d = np.full(len(v), 9.)
    for a, b in zip(CHEVEUX, CHEVEUX[1:]):
        h = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - h[:, None] * (b - a), axis=1))
    d = np.where(z > np.interp(y, CHEVEUX[:, 0], CHEVEUX[:, 1]), d, -d) + .007 * marche(.050, .0, x) * (y < .05) - .003 + .004 * (g - .5)
    oreille = marche(.0755, .079, x) * (y > .055) * (y < .125) * (z < .03)                          # l'oreille reste nue
    ch = marche(-.005, .008, d) * (.45 + .55 * marche(0, .030, d)) * (1 - oreille) * haut * (not sans); t = t - ch * (.54 + .07 * (g - .5))
    if not sans:
        # sourcils : presque droits, épais côté nez, sommet aux deux tiers
        s = (x - .0125) / .041; arc = .0168 + .0030 * np.sin(np.clip(s, 0, 1) ** 1.25 * np.pi * .80); ep = .0040 * (1.10 - .50 * np.clip(s, 0, 1))
        t = t - .40 * np.exp(-((z - arc) / ep) ** 2) * marche(-.06, .12, s) * marche(1.04, .80, s) * (y < .035) * (.82 + .36 * g)
        # joue : un creux doux sous la pommette, vers le coin de la bouche
        a, b = np.array([.067, -.036]), np.array([.045, -.074]); r = np.stack([x, z], 1); h = np.clip(((r - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); fonce = np.maximum(fonce, .085 * np.exp(-(np.linalg.norm(r - a - h[:, None] * (b - a), axis=1) / .0115) ** 2) * (1 - .6 * h) * marche(.065, .045, y))
        # lèvres, à peine teintées
        l = np.where(z > -.0735, (z + .0735) / .0075, (z + .0735) / .0095); t = t - .13 * marche(1.05, .55, np.hypot(x / .0255, l)) * (y < .01)
    # cou : le muscle qui va de l'oreille au sternum, par ses deux bords
    a, b = np.array([.066, -.062]), np.array([.011, -.172]); u = (b - a) / np.linalg.norm(b - a); r = np.stack([x, z], 1) - a; h = (r @ u) / np.linalg.norm(b - a); c = r @ np.array([-u[1], u[0]]); larg = .0125 - .005 * np.clip(h, 0, 1)
    bout = marche(-.02, .22, h) * marche(1.04, .86, h) * marche(.105, .07, y) * marche(-.002, -.014, z - np.interp(y, [.035, .085], [-.122, -.068]))   # jamais sur la mâchoire
    fonce = np.maximum(fonce, bout * (.20 * np.exp(-((np.abs(c) - larg) / .0016) ** 2) + .13 * np.exp(-np.abs(np.abs(c) - larg) / .006)))
    return np.clip(t, 0, 1), fonce

def oeil(n):
    """Vignette de l'œil : blanc légèrement grisé, iris clair, pupille douce, ombre de la paupière ; pas de reflet, pour un regard neutre."""
    x, y = np.meshgrid(np.arange(n), np.arange(n)); x = (x + .5) / n * 2 - 1; y = (y + .5) / n * 2 - 1; r = np.hypot(x, y); b = 2.2 / n; m = lambda R: np.clip((R - r) / b + .5, 0, 1)
    e = np.full((n, n), .93); e = e * (1 - m(.47)) + m(.47) * (.62 - .14 * marche(.30, .47, r)); e = e * (1 - m(.21)) + .34 * m(.21); return e * (1 - .35 * marche(-.05, -.60, y))

if __name__ == "__main__":
    d = dict(np.load(sys.argv[1])); N = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
    encre, zone, ventre, ton = dessiner(d, N); os.makedirs(SORTIE, exist_ok=True); n = N // 32
    encre[-n:, :n] = 1 if d["sans"] else oeil(n); ton[-n:, :n] = 1; zone[-n:, :n] = 0
    Image.fromarray(np.uint8(np.clip(encre, 0, 1) * 255 + .5)).convert("RGB").save(os.path.join(SORTIE, "peau.webp"), quality=80, method=6)
    p = N // 2; q = lambda a: np.uint8(np.round(np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255)).resize((p, p), 4)) / 17) * 17)
    Image.fromarray(np.stack([zone[::2, ::2], q(ventre), q(ton)], 2)).save(os.path.join(SORTIE, "zones.png"), optimize=True)
    lis = dessiner(d, N // 2, True)[0]; Image.fromarray(np.uint8(np.clip(lis, 0, 1) * 255 + .5)).convert("RGB").save(os.path.join(SORTIE, "peau-lisse.webp"), quality=84, method=6)
    for n in ("peau.webp", "peau-lisse.webp", "zones.png"): print(n, os.path.getsize(os.path.join(SORTIE, n)) // 1024, "Ko")
