/* =========================================================
   Cisele — la taille des pierres : la géométrie, sans rien dessiner
   Une pierre taillée est ce qui reste d'un bloc après chaque passage sur la meule : chaque facette est un plan qui
   garde tout ce qui est derrière lui. On la décrit donc par ses plans, avec les angles des vraies tailles, et la forme
   s'en déduit. Les mêmes plans servent au dessin : js/pierre.js y fait rebondir la lumière.
   Un plan = { n : direction (unitaire), d : distance au centre, tour : son moment dans la taille (0 à 1) }.
   ========================================================= */
const Taille = (() => {
  const { PI, cos, sin, tan, hypot, sign, abs, max, min } = Math, rad = x => x * PI / 180;
  const alea = k => { const x = sin(k * 91.345) * 47453.5453; return x - Math.floor(x); };
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const plan = (n, p, tour) => { const l = hypot(...n) || 1, u = n.map(x => x / l); return { n: u, d: pt(u, p), tour }; };

  /* ---------- Le contour vu de dessus : un point et sa normale, quand t fait le tour (0 à 2π) ---------- */
  const courbe = f => t => { const e = 1e-3, p = f(t), a = f(t - e), b = f(t + e), n = [b[1] - a[1], a[0] - b[0]], l = hypot(...n) || 1; return { p, n: [n[0] / l, n[1] / l] }; };
  const ovale = (a, b) => t => { const n = [cos(t) / a, sin(t) / b], l = hypot(...n); return { p: [a * cos(t), b * sin(t)], n: [n[0] / l, n[1] / l] }; };
  const coussin = (e, b) => courbe(t => { const c = cos(t), s = sin(t); return [sign(c) * abs(c) ** e, sign(s) * abs(s) ** e * b]; });
  /* Deux arcs de cercle qui se croisent en pointe. */
  const navette = b => { const R = (1 + b * b) / (2 * b), m = Math.asin(1 / R); return t => { const h = sin(t) >= 0 ? 1 : -1, k = cos(t) * m; return { p: [R * sin(k), h * (R * cos(k) - (R - b))], n: [sin(k), h * cos(k)] }; }; };
  const poire = courbe(t => { const s = sin(t / 2); return [cos(t) * .96, sin(t) * abs(s) ** 1.15 * .74]; });
  const bombe = (cotes, creux) => courbe(t => { const r = 1 / (1 + creux - creux * cos(cotes * t)); return [r * cos(t), r * sin(t)]; });

  /* ---------- Les familles de taille ---------- */
  /* Brillant : table, étoiles, grandes facettes, demi-facettes au-dessus et au-dessous du rondiste. Angles d'une taille
     idéale (couronne 34,5°, culasse 40,75°) ; les demi-facettes sont un peu plus raides, c'est ce qui les fait apparaître. */
  function brillant(bord, { N = 8, large = 1, table = .57, rondiste = 32, haut = 1, fond = 1 } = {}) {
    const g = .018, H = tan(rad(34.5)) * large * haut, yt = g + H * (1 - table), B = tan(rad(40.75)) * large * fond, L = [plan([0, 1, 0], [0, yt, 0], .06)], pas = 2 * PI / N;
    /* Le plan qui contient la tangente au rondiste et un point de l'axe. */
    const face = (t, y0, axe, tour) => { const { p, n } = bord(t), s = p[0] * n[0] + p[1] * n[1], dy = axe - y0; L.push(plan([n[0] * abs(dy), sign(dy) * s, n[1] * abs(dy)], [p[0], y0, p[1]], tour)); };
    for (let i = 0; i < N; i++) {
      const t = i * pas, k = i / N;
      face(t, g, g + H, .16 + .22 * ((i * 3) % N) / N); face(t, -g, -g - B, .20 + .24 * ((i * 5) % N) / N);
      const e = bord(t + pas / 2), a = rad(21.5), q = table * cos(pas / 2);
      L.push(plan([e.n[0] * sin(a), cos(a), e.n[1] * sin(a)], [e.p[0] * q, yt, e.p[1] * q], .60 + .10 * k));
      for (const s of [.25, .75]) { face(t + s * pas, g, g + H * 1.235, .40 + .12 * ((i * 2 + s) % N) / N); face(t + s * pas, -g, -g - B * 1.019, .46 + .14 * ((i * 3 + s) % N) / N); }
    }
    for (let i = 0; i < rondiste; i++) { const { p, n } = bord((i + .5) * 2 * PI / rondiste); L.push({ ...plan([n[0], 0, n[1]], [p[0], 0, p[1]], .10 + .10 * (i % 4) / 4), rond: true }); }
    return L;
  }
  /* Taille à degrés : des marches parallèles aux côtés. cotes = [direction en degrés, distance] ; profil = [retrait, hauteur] du haut vers le bas. */
  function degres(cotes, profil) {
    const L = [plan([0, 1, 0], [0, profil[0][1], 0], .06), plan([0, -1, 0], [0, profil[profil.length - 1][1], 0], .5)];
    cotes.forEach(([a, D], i) => { const c = cos(rad(a)), s = sin(rad(a));
      for (let k = 0; k + 1 < profil.length; k++) { const [r0, y0] = profil[k], [r1, y1] = profil[k + 1], dr = r0 - r1, dy = y0 - y1; L.push(plan([c * dy, dr, s * dy], [c * (D - r0), y0, s * (D - r0)], .12 + .5 * abs(k - 2) / profil.length + .1 * ((i * 3) % cotes.length) / cotes.length)); } });
    return L;
  }
  /* Princesse : carrée, chevrons en V sous le rondiste. */
  function princesse() {
    const D = .74, L = [plan([0, 1, 0], [0, .24, 0], .06)];
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2, v = (az, pente, r, y, tour) => L.push(plan([cos(az) * sin(pente), cos(pente) * (y < 0 ? -1 : 1), sin(az) * sin(pente)], [cos(a) * r, y, sin(a) * r], tour));
      v(a, rad(47), D, .02, .16 + i * .02); v(a, rad(27), D * .86, .128, .40 + i * .02);
      L.push(plan([cos(a), 0, sin(a)], [cos(a) * D, 0, sin(a) * D], .10)); L.push(plan([cos(a + PI / 4), 0, sin(a + PI / 4)], [cos(a + PI / 4) * D * 1.36, 0, sin(a + PI / 4) * D * 1.36], .14));
      for (const s of [-1, 1]) { v(a + s * rad(9), rad(63), D, -.02, .24 + i * .03); v(a + s * rad(20), rad(53), D * .80, -.32, .44 + i * .03); v(a + s * rad(30), rad(47), D * .52, -.65, .56 + i * .03);
        L.push(plan([cos(a + PI / 4 + s * rad(14)) * sin(rad(38)), cos(rad(38)), sin(a + PI / 4 + s * rad(14)) * sin(rad(38))], [cos(a + PI / 4) * D * 1.30, .03, sin(a + PI / 4) * D * 1.30], .5)); }
    }
    return L;
  }
  /* Rose : un dôme de triangles sur un dessous plat, la taille des bijoux anciens. */
  function rose() {
    const L = [plan([0, -1, 0], [0, -.20, 0], .06)], dome = (az, pol, tour) => { const n = [sin(pol) * cos(az), cos(pol), sin(pol) * sin(az)], r = [1, .66, 1], l = hypot(n[0] * r[0], n[1] * r[1], n[2] * r[2]); L.push({ n, d: l, tour }); };
    for (let i = 0; i < 6; i++) dome(i * PI / 3, rad(17), .2 + i * .02);
    for (let i = 0; i < 12; i++) { dome((i + .5) * PI / 6, rad(40), .36 + i * .012); dome(i * PI / 6, rad(60), .5 + i * .01); }
    for (let i = 0; i < 24; i++) L.push({ ...plan([cos((i + .5) * PI / 12), 0, sin((i + .5) * PI / 12)], [cos((i + .5) * PI / 12), 0, sin((i + .5) * PI / 12)], .12), rond: true });
    return L;
  }
  /* Cristal : la pierre telle qu'elle pousse, un prisme à six pans inégaux et deux pointes. */
  function cristal() {
    const L = [], R = [.50, .46, .53, .47, .51, .45];
    R.forEach((r, i) => { const a = i * PI / 3; L.push(plan([cos(a), 0, sin(a)], [cos(a) * r, 0, sin(a) * r], .14 + i * .03));
      for (const s of [1, -1]) { const p = rad(s > 0 ? [40, 34, 44, 37, 41, 35][i] : 38), h = s > 0 ? [.52, .44, .56, .47, .50, .42][i] : .50; L.push(plan([cos(a) * cos(p), s * sin(p), sin(a) * cos(p)], [cos(a) * r, s * h, sin(a) * r], .3 + i * .04 + (s > 0 ? .1 : 0))); } });
    return L;
  }

  /* Damier : un dôme quadrillé de petites facettes carrées sur un contour coussin, la taille des citrines. */
  function damier() {
    const bord = coussin(.70, .90), L = brillant(bord, { large: .95 }).filter(x => x.n[1] < .02), R = 2.05, h = .30;                // la culasse et le rondiste d'un brillant
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (abs(i) + abs(j) > 4) continue; const x = i * .27, z = j * .27, n = [x, Math.sqrt(R * R - x * x - z * z), z]; L.push({ ...plan(n, [x, h - R + n[1], z], .10 + .45 * alea(i * 7 + j + 40)) }); }
    for (let i = 0; i < 16; i++) { const { p, n } = bord((i + .5) * PI / 8); L.push(plan([n[0] * sin(rad(48)), cos(rad(48)), n[1] * sin(rad(48))], [p[0], .018, p[1]], .3 + .02 * (i % 5))); }
    return L;
  }

  /* Dans l'ordre de --gem-forme, les douze tailles de l'Atelier : brillant, ovale, navette, poire, émeraude, cristal, trillion,
     coussin, princesse, hexagone, rose, écusson ; puis celles des thèmes : carrée à degrés (Émeraude), coussin carré (Saphir),
     damier (Citrine), chevalière (Onyx). Labradorite garde le brillant. */
  const cotes = (n, D) => Array.from({ length: n }, (_, i) => [i * 360 / n, D]);
  const TAILLES = [
    () => brillant(ovale(1, 1)),
    () => brillant(ovale(1, .76), { large: .87, haut: .96 }),
    () => brillant(navette(.52), { large: .66, table: .55 }),
    () => brillant(poire, { large: .80 }),
    () => degres([[0, .98], [180, .98], [90, .70], [270, .70], [45, .99], [135, .99], [225, .99], [315, .99]], [[.30, .25], [.20, .205], [.10, .135], [0, .03], [0, -.03], [.11, -.24], [.25, -.42], [.42, -.56], [.64, -.66]]),
    cristal,
    () => brillant(bombe(3, .16), { N: 9, large: .82, table: .55, rondiste: 36 }),
    () => brillant(coussin(.66, .92), { large: .92 }),
    princesse,
    () => degres(cotes(6, .88), [[.36, .29], [.24, .24], [.12, .155], [0, .03], [0, -.03], [.16, -.26], [.36, -.48], [.58, -.66], [.80, -.78]]),
    rose,
    () => brillant(courbe(t => { const y = -sin(t), l = (1 - .5 * ((1 - y) / 2) ** 1.6 - .06 * y) * .88; const c = cos(t); return [sign(c) * abs(c) ** .72 * l, sign(sin(t)) * abs(sin(t)) ** .86]; }), { large: .84, table: .56 }),
    () => degres(cotes(8, 1).map(([a], i) => [a, i % 2 ? 1.02 : .86]), [[.42, .30], [.29, .26], [.15, .175], [0, .03], [0, -.03], [.13, -.26], [.30, -.48], [.50, -.65], [.74, -.77]]),
    () => brillant(coussin(.58, 1), { large: .95, table: .54 }),
    damier,
    () => degres([[0, .94], [180, .94], [90, .74], [270, .74], [45, 1.02], [135, 1.02], [225, 1.02], [315, 1.02]], [[.20, .24], [.10, .20], [0, .08], [0, -.08], [.16, -.26], [.40, -.38]])
  ];

  /* ---------- Des plans au solide ---------- */
  const eps = 1e-6;
  /* Garde le côté intérieur d'un polygone. */
  function coupe(poly, n, d) {
    const out = []; let avant = poly[poly.length - 1], da = pt(n, avant) - d;
    for (const p of poly) { const dp = pt(n, p) - d; if ((dp <= 0) !== (da <= 0)) { const k = da / (da - dp); out.push([avant[0] + (p[0] - avant[0]) * k, avant[1] + (p[1] - avant[1]) * k, avant[2] + (p[2] - avant[2]) * k]); } if (dp <= 0) out.push(p); avant = p; da = dp; }
    return out;
  }
  /* Chaque plan devient un grand carré, que tous les autres plans recoupent. Rend les facettes qui existent : { i, n, p }. */
  function solide(plans) {
    const out = [];
    plans.forEach(({ n, d }, i) => {
      const u = abs(n[1]) < .9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]], l = hypot(...u), a = u.map(x => x / l * 4), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], c = n.map(x => x * d);
      let q = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => c.map((v, k) => v + a[k] * x + b[k] * y));
      for (let j = 0; j < plans.length && q.length > 2; j++) if (j !== i) { const m = plans[j]; if (pt(m.n, n) > 1 - eps && (m.d < d - eps || abs(m.d - d) <= eps && j < i)) { q = []; break; } q = coupe(q, m.n, m.d); }
      q = q.filter((p, k) => { const s = q[(k + 1) % q.length]; return hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) > 1e-4; });
      if (q.length > 2) out.push({ i, n, p: q });
    });
    return out;
  }
  const portee = (pts, n) => { let m = -9; for (const p of pts) m = max(m, pt(p, n)); return m; };

  /* La taille finie, centrée et ramenée au rayon 1. */
  const finies = [];
  function finie(forme) {
    const f = TAILLES[forme] ? forme : 0; if (finies[f]) return finies[f];
    let P = TAILLES[f](); const pts = solide(P).flatMap(x => x.p), lo = [0, 1, 2].map(k => min(...pts.map(p => p[k]))), hi = [0, 1, 2].map(k => max(...pts.map(p => p[k]))), c = lo.map((x, k) => (x + hi[k]) / 2);
    const e = 1 / max(...pts.map(p => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
    P = P.map(x => ({ ...x, d: (x.d - pt(x.n, c)) * e }));
    return finies[f] = { plans: P, pts: pts.map(p => p.map((x, k) => (x - c[k]) * e)) };
  }

  /* Le bloc brut autour de la pierre finie : des pans irréguliers, toujours les mêmes, qui la contiennent tout juste. */
  function bloc(pts) {
    const N = 17;
    return Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996 + .9 * alea(i + 3), n = [cos(a) * r + .30 * (alea(i + 21) - .5), y + .30 * (alea(i + 41) - .5), sin(a) * r + .30 * (alea(i + 61) - .5)], l = hypot(...n), u = n.map(x => x / l); return { n: u, d: portee(pts, u) + .015 + .07 * alea(i + 81) }; });
  }
  const blocs = [], doux = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* La pierre à un moment de sa taille. poli 0 : le bloc. Puis chaque plan descend à son tour et entame le bloc ; une facette
     fraîchement coupée est mate, elle se polit ensuite. À 1, il ne reste que la taille finie. `eclat` : 0 brut, .45 mat, 1 poli. */
  function etat(forme, poli) {
    const F = finie(forme); if (poli >= .999) return F.plans.map(x => ({ n: x.n, d: x.d, rond: x.rond, eclat: 1 }));
    const B = blocs[forme] || (blocs[forme] = bloc(F.pts)), k = 1 / (1 + .10 * (1 - poli));                     // le bloc est plus gros : on recule d'un rien pour qu'il tienne
    const cut = F.plans.map((x, i) => { const coupee = doux(x.tour - .05, x.tour + .02, poli), polie = doux(.30 + .60 * alea(i + 7), .40 + .60 * alea(i + 7), poli); return { n: x.n, d: (x.d + .30 * (1 - coupee)) * k, rond: x.rond, eclat: coupee * (.45 + .55 * polie) }; });
    return cut.concat(B.map(x => ({ n: x.n, d: (x.d + .22 * doux(.25, .95, poli)) * k, eclat: 0 })));
  }

  /* Pour la pierre ouverte du Suivi et le bilan : la taille finie en triangles. vis : l'arête en face de chaque point se voit-elle ; f : numéro de facette. */
  function triangles(forme) {
    return solide(finie(forme).plans).flatMap(({ p }, f) => Array.from({ length: p.length - 2 }, (_, i) => ({ p: [p[0], p[i + 1], p[i + 2]], vis: [true, i === p.length - 3, i === 0], f })));
  }
  return { etat, solide, triangles, nombre: TAILLES.length };
})();
