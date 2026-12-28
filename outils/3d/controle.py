"""Contrôle des gestes : la prise est dans les poings, rien ne traverse le corps, les semelles sont au sol, les coudes ne s'inversent pas.
usage : python controle.py corps.npz [exercice…]     (une ligne par exercice ; « ! » devant chaque mesure hors tolérance)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, corps as C, mouvements as M, materiel as K
d = np.load(sys.argv[1]); q = int(d["nc"]); v, n, W = (d[k][:q] for k in ("v", "n", "W")); I = C.NOMS_OS.index
BRAS = W[:, [I(a + c) for a in ("main", "torsion", "avb", "bras") for c in "GD"]].sum(1) > .3; PIED = W[:, [I("piedG"), I("piedD")]].max(1) > .9; DOS = W[:, [I("thorax"), I("lombes")]].sum(1) > .5
TENU = ("barre", "triangle", "embout", "anneau", "poignee", "cable-avant", "brin", "hexagonale", "haltere", "kettlebell"); n_mal = 0
def points(nom, memo={}):
    """Sommets de la pièce, plus des points tous les 2 cm le long des grandes arêtes (une barre droite n'a de sommets qu'aux bouts)."""
    if nom not in memo:
        L = []
        for V, _, F, _ in K.DECORS[nom]:
            a, b = V[F[:, [0, 1, 2]].ravel()], V[F[:, [1, 2, 0]].ravel()]; l = np.linalg.norm(b - a, axis=1); L.append(V); g = l > .03; a, b, l = a[g], b[g], l[g]
            for x, y, z in zip(a, b, l): L.append(x + (y - x) * np.linspace(0, 1, int(z / .02) + 1)[1:-1, None])
        P = np.unique(np.concatenate(L).round(3), axis=0); memo[nom] = P[np.abs(P[:, 0]) < .45]
    return memo[nom]
for ex in sys.argv[2:] or M.EXERCICES:
    E = M.EXERCICES[ex]; prise = jeu = 0; jeu = 9; sol = []; coude = []; ou = ""; avant = None; saut = 0
    for s in np.linspace(0, max(x for _, x in E["cles"]), 11 if E["cles"][1][1] == max(x for _, x in E["cles"]) else 31):
        P, dec = E["f"](s); vo, no = M.deforme(P, v, n, W); H = [P.pos["main" + c] + P.R["main" + c] @ (M.PRISE * M.A(k, 1, 1)) for c, k in (("G", 1), ("D", -1))]
        noms = {k: M.nom_decor(E, k) for k in dec}
        for k, x in dec.items():
            if not k.startswith(TENU): continue
            if k.startswith("embout"): prise = max(prise, np.linalg.norm(H[0 if k[-1] == "G" else 1] - x[0]))
            elif k.startswith("poignee-") and k != "poignee-double": prise = max(prise, np.linalg.norm(H[0 if k[-1] == "G" else 1] - x[0]))
            elif k.startswith(("barre", "triangle")) and ex != "front-squat":                                        # distance du poing à l'axe tenu
                for h, sg in list(zip(H, (1, -1)))[:1 if ex == "traction-un-bras" else 2]: l = x[1].T @ (h - x[0]); prise = max(prise, np.hypot(l[1], l[2]) if k != "triangle" else np.hypot(l[0] - sg * .072, l[2]))
            if k == "hexagonale": prise = max([prise] + [np.hypot(h[0] - sg * .310 - x[0][0], h[2] - .075 - x[0][2]) for h, sg in zip(H, (1, -1))])
            o = noms[k]; p = points(o) @ x[1].T + x[0]; b = vo[~BRAS]; m = no[~BRAS]
            if len(x) > 2: p = x[0] + x[1][:, 2] * np.arange(0, x[2], .015)[:, None]                 # câble ou brin : étiré
            b_ = (b > p.min(0) - .12).all(1) & (b < p.max(0) + .12).all(1); b, m = b[b_], m[b_]
            if not len(b): continue
            for t in range(0, len(p), 400):
                D = p[t:t + 400, None] - b[None]; r = np.linalg.norm(D, axis=2); j = r.argmin(1); i = np.arange(len(j)); g = r[i, j] * np.sign((D[i, j] * m[j]).sum(1)); g = np.where(r[i, j] < .12, g, 9)
                if g.min() < jeu: jeu = g.min(); ou = f"{k} s={s:.1f}"
        sol.append(vo[PIED, 2].min()); a = P.pos; coude.append(180 - np.degrees(np.arccos(np.clip(M.u(a["avbG"] - a["brasG"]) @ M.u(a["mainG"] - a["avbG"]), -1, 1))))
        if avant is not None: saut = max(saut, np.abs(a["avbG"] - avant).max())
        avant = a["avbG"].copy()
    if "banc-incline" in E["decor"]:
        a = np.radians(40); q_ = vo[DOS] - M.A(0, 0, .535); h = q_ @ M.A(0, np.cos(a), -np.sin(a)); ou += f" ; dos au dossier {(.102 - h.max()) * 1000:.0f} mm"
    mal = [prise > .012, jeu < -.004, min(sol) < -.004, saut > (.26 if ex == "pompes-claquees" else .16)]; n_mal += sum(mal); f = lambda b, t: ("! " if b else "") + t
    print(f"{ex:30s}", f(mal[0], f"prise {prise * 1000:.0f} mm"), "|", f(mal[1], f"jeu {jeu * 1000:.0f} mm ({ou})" if jeu < 1 else "jeu > 120 mm"), "|", f(mal[2], f"semelle {min(sol) * 1000:.0f} mm"), "|", f"coude {min(coude):.0f}-{max(coude):.0f}°", "|", f(mal[3], f"plus grand pas du coude {saut * 1000:.0f} mm"))
sys.exit(1 if n_mal else 0)
