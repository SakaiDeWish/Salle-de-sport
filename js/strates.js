/* =========================================================
   Carat — la pierre ouverte en tranches : une tranche = un mois (année du Suivi, js/suivi.js)
   Même lumière et mêmes formes que la pierre de l'accueil (js/pierre.js). Ici elle est coupée par des plans, chaque
   coupe est refermée par une face d'agate, et chaque tranche bouge seule. WebGL seul, sans bibliothèque.
   ========================================================= */
const Strates = (() => {
  const VERT = `
attribute vec3 a_pos; attribute vec3 a_nrm; attribute vec3 a_bord; attribute float a_face;
uniform mat3 u_rot; uniform vec4 u_vue; uniform vec3 u_dec; uniform vec3 u_ecran; uniform float u_poli; uniform vec3 u_taille;
varying vec3 v_n; varying vec3 v_bord; varying vec3 v_p; varying vec3 v_o; varying float v_face;
void main() {
  /* Un mois creux reste cabossé : le contour rentre plus ou moins, jamais la hauteur (les tranches s'empilent). */
  float creux = fract(sin(dot(a_pos, vec3(12.99, 78.23, 37.72))) * 43758.5);
  float brut = (1.0 - u_poli) * (1.0 - u_poli);
  vec3 o = vec3(a_pos.xz * (1.0 - 0.15 * creux * brut), a_pos.y).xzy;
  v_o = o; v_n = u_rot * a_nrm; v_bord = a_bord; v_face = a_face;
  vec3 p = u_rot * ((o + u_dec) * u_taille) + u_ecran; v_p = u_rot * o;
  gl_Position = vec4(p.x * u_vue.x + u_vue.z, p.y * u_vue.y + u_vue.w, -p.z * 0.12, 1.0);
}`;
  const FRAG = `
precision highp float;
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3; uniform vec3 u_core; uniform vec3 u_light;
uniform float u_time; uniform float u_poli; uniform float u_vif; uniform float u_graine; uniform float u_fin; uniform vec3 u_plans; uniform int u_npts; uniform vec4 u_pts[24];
varying vec3 v_n; varying vec3 v_bord; varying vec3 v_p; varying vec3 v_o; varying float v_face;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 4375.85); }
float bruit(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 studio(vec3 d) {
  vec3 base = mix(u_core * 0.22, mix(u_c2, u_core, 0.5) * 0.5, d.y * 0.5 + 0.5);
  float a = atan(d.z, d.x);
  vec3 c = base;
  c += u_c1 * (pow(max(cos(a * 3.0 + 0.6), 0.0), 4.0) * 1.9 + smoothstep(0.25, 0.95, d.y) * 1.3);
  c += u_c2 * (pow(max(cos(a * 2.0 - 1.9), 0.0), 6.0) * 1.8 + smoothstep(-0.1, -0.95, d.y) * 0.9);
  c += u_c3 * pow(max(dot(d, normalize(vec3(-0.6, 0.15, 0.78))), 0.0), 7.0) * 1.8;
  float l = max(dot(d, u_light), 0.0);
  return c + vec3(1.0, 0.98, 0.94) * (pow(l, 12.0) * 1.1 + pow(l, 140.0) * 3.0);
}
void main() {
  vec3 n = normalize(v_n), v = normalize(vec3(v_p.xy, v_p.z) - vec3(0.0, 0.0, 2.6));
  if (dot(n, -v) < 0.0) n = -n;
  float fres = pow(1.0 - clamp(dot(n, -v), 0.0, 1.0), 3.0) * 0.8 + 0.12;
  vec3 refl = studio(reflect(v, n));
  float f = floor(v_face + 0.5), bord = min(v_bord.x, min(v_bord.y, v_bord.z)), coupe = step(899.5, f);
  vec3 col;
  if (coupe > 0.5) {
    /* Face coupée : une tranche d'agate. Les bandes suivent le contour, de largeurs inégales ; au milieu, du quartz clair. */
    float g = u_graine * 13.7, q = bord * 3.4 + 0.30 * bruit(v_o * 4.0 + g) + 0.10 * bruit(v_o * 13.0) + g;
    float large = bruit(vec3(q * 3.0, 0.5, 0.5)), fine = bruit(vec3(q * 13.0, 7.5, 0.5)), ambre = bruit(vec3(q * 2.1, 21.5, 0.5));
    col = mix(u_core * 0.55 + u_c2 * 0.10, u_c1 * 0.62 + u_c2 * 0.10, smoothstep(0.25, 0.72, large));
    col = mix(col, vec3(0.66, 0.90, 0.84), smoothstep(0.60, 0.80, fine) * 0.42);
    col = mix(col, u_c3 * 0.92, smoothstep(0.70, 0.84, ambre) * 0.62);
    float druse = bruit(v_o * 34.0 + g), coeur = smoothstep(0.30, 0.62, bord + 0.10 * bruit(v_o * 7.0 + g));
    col = mix(col, vec3(0.50, 0.74, 0.72) * (0.55 + 0.75 * druse), coeur * 0.55);
    col *= mix(0.42, 1.0, smoothstep(0.0, 0.045, bord));
    vec3 terne = vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(0.66, 0.72, 0.72);
    col = mix(terne, col, 0.2 + 0.8 * u_poli);
    vec2 cote = length(v_o.xz) > 0.001 ? normalize(v_p.xz) : vec2(0.0);
    col *= 0.66 + 0.5 * max(dot(n, u_light), 0.0) + 0.16 * dot(cote, vec2(0.7, -0.7)) * smoothstep(0.1, 0.6, length(v_o.xz));
    col += refl * fres * 0.62;
    for (int i = 0; i < 24; i++) {
      if (i >= u_npts) break;
      vec4 s = u_pts[i]; vec2 e = v_o.xz - s.xy; float k = dot(e, e);
      vec3 t = s.w > 0.5 ? vec3(1.0, 0.62, 0.16) : vec3(0.80, 1.0, 0.94);
      float eclat = exp(-k * u_fin * 1500.0), halo = exp(-k * u_fin * 170.0);
      col = mix(col, col * 0.45, s.z * halo * 0.9); col += s.z * (t * halo * 0.55 + mix(t, vec3(1.0), 0.45) * eclat * 1.9);
    }
  } else {
    vec3 ondule = vec3(bruit(v_o * 2.6 + f), bruit(v_o * 2.6 + f + 9.0), bruit(v_o * 2.6 + f + 21.0)) - 0.5;
    vec3 n2 = normalize(vec3(sin(f * 2.399), -0.7 - 0.3 * hash(f), cos(f * 2.399)) + 0.75 * ondule), fond = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      vec3 e = studio(reflect(refract(v, n, 1.0 / (1.62 - float(i) * 0.035)), n2));
      if (i == 0) fond.r = e.r; else if (i == 1) fond.g = e.g; else fond.b = e.b;
    }
    vec3 teinte = mix(vec3(1.0), mix(u_c1, u_c2, hash(f + 7.0)) * 1.3 + 0.12, 0.55);
    col = fond * teinte * (0.62 + 0.6 * hash(f + 3.0)) * (1.0 - fres) + refl * fres;
    if (u_poli < 0.999) {
      float tour = hash(f + 11.0), fait = smoothstep(tour - 0.10, tour + 0.10, u_poli * 1.2 - 0.10);
      vec3 q = v_o * 5.0, nb = normalize(n + 1.3 * (vec3(bruit(q), bruit(q + 17.0), bruit(q + 31.0)) - 0.5));
      float grain = 0.65 * bruit(v_o * 9.0) + 0.35 * bruit(v_o * 26.0), jour = 0.30 + 0.95 * max(dot(nb, u_light), 0.0);
      float veine = pow(1.0 - abs(2.0 * bruit(v_o * 3.1 + 5.0) - 1.0), 9.0);
      vec3 roche = mix(vec3(0.40, 0.40, 0.40), mix(u_c2, u_core, 0.6), 0.30) * jour * (0.6 + 0.8 * grain);
      roche += mix(u_c1, u_c2, 0.3) * veine * (0.22 + 0.5 * u_poli);
      col = mix(roche, col, fait);
    }
  }
  float pres = min(abs(v_o.y - u_plans.x), abs(v_o.y - u_plans.y));          // fermée, la pierre ne montre pas ses coupes
  col += mix(u_c1, vec3(1.0), 0.6) * (1.0 - smoothstep(0.0, 0.014, bord)) * mix(0.16, 0.42, u_poli) * mix(smoothstep(0.004, 0.03, pres), 1.0, u_plans.z);
  col = col * u_vif; col = col / (1.0 + col * 0.22);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  /* ---------- Les formes : celles de la pierre de l'accueil ---------- */
  const vec = (a, b) => b.map((x, i) => x - a[i]), croix = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], norme = v => Math.hypot(...v);
  /* Un triangle : p = 3 points, vis = l'arête en face de chaque point se voit-elle, f = numéro de facette. */
  function brillant() {
    const G = Array.from({ length: 16 }, (_, j) => [Math.cos(j * Math.PI / 8), 0, Math.sin(j * Math.PI / 8)]), T = Array.from({ length: 8 }, (_, i) => [Math.cos((i + .5) * Math.PI / 4) * .58, .42, Math.sin((i + .5) * Math.PI / 4) * .58]), A = [0, -1, 0], C = [0, .42, 0], out = [];
    for (let i = 0; i < 8; i++) { const g1 = G[(2 * i + 1) % 16], g2 = G[(2 * i + 2) % 16], t2 = T[(i + 1) % 8]; out.push([T[i], g1, g2], [T[i], g2, t2], [t2, g2, G[(2 * i + 3) % 16]], [C, T[i], t2]); }
    for (let j = 0; j < 16; j++) out.push([A, G[(j + 1) % 16], G[j]]);
    return out.map((p, f) => ({ p, vis: [true, true, true], f }));
  }
  function anneaux(contour, profil) {
    const A = profil.map(([s, y]) => s ? contour.map(([x, z]) => [x * s, y, z * s]) : [[0, y, 0]]), out = []; let f = 0;
    const ferme = r => { r.forEach((_, i) => out.push({ p: [[0, r[0][1], 0], r[i], r[(i + 1) % r.length]], vis: [true, false, false], f })); f++; };
    if (A[0].length > 1) ferme(A[0]);
    for (let k = 0; k + 1 < A.length; k++) for (let i = 0; i < contour.length; i++, f++) {
      const a = A[k], b = A[k + 1], j = (i + 1) % contour.length;
      if (a.length === 1) out.push({ p: [a[0], b[i], b[j]], vis: [true, true, true], f });
      else if (b.length === 1) out.push({ p: [a[i], a[j], b[0]], vis: [true, true, true], f });
      else out.push({ p: [a[i], a[j], b[j]], vis: [true, false, true], f }, { p: [a[i], b[j], b[i]], vis: [true, true, false], f });
    }
    if (A[A.length - 1].length > 1) ferme(A[A.length - 1]);
    return out;
  }
  /* `n` = --gem-forme (0 : brillant). Les autres tailles viennent de window.plansPierre, centrées et ramenées à la carrure du brillant. */
  function facettes(n) {
    const plan = (window.plansPierre || [])[n], tris = plan ? anneaux(...plan) : brillant(); if (!plan) return tris;
    const tous = tris.flatMap(t => t.p), bord = (i, f) => f(...tous.map(p => p[i])), c = [0, 1, 2].map(i => (bord(i, Math.min) + bord(i, Math.max)) / 2);
    const k = 1.04 / Math.max(...tous.map(p => Math.hypot(...p.map((v, i) => v - c[i]))));
    return tris.map(t => ({ ...t, p: t.p.map(p => p.map((v, i) => (v - c[i]) * k)) }));
  }
  /* Chaque triangle en quatre : un mois creux a besoin de points pour se cabosser. */
  const milieu = (a, b) => a.map((x, i) => (x + b[i]) / 2);
  const divise = L => L.flatMap(({ p: [a, b, c], vis: [va, vb, vc], f }) => { const ab = milieu(a, b), bc = milieu(b, c), ca = milieu(c, a); return [{ p: [a, ab, ca], vis: [false, vb, vc], f }, { p: [ab, b, bc], vis: [va, false, vc], f }, { p: [ca, bc, c], vis: [va, vb, false], f }, { p: [ab, bc, ca], vis: [false, false, false], f }]; });

  /* ---------- La coupe : garder ce qui est entre deux hauteurs, puis refermer ---------- */
  function garde(poly, sens, h) {
    const out = [];
    poly.forEach((A, i) => {
      const B = poly[(i + 1) % poly.length], da = sens * (A.p[1] - h), db = sens * (B.p[1] - h);
      const la = () => { const t = da / (da - db), q = A.p.map((x, k) => x + (B.p[k] - x) * t); q[1] = h; return q; };
      if (da >= 0) { out.push(A); if (db < 0) out.push({ p: la(), e: true }); } else if (db >= 0) out.push({ p: la(), e: A.e });
    });
    return out;
  }
  function tranche(tris, bas, haut) {
    const out = [], coupe = { [bas]: [], [haut]: [] }; let rayon = .02;
    const tri = (P, vis, n, f) => {                                   // a_bord : distance vraie à chaque arête visible
      const L = [0, 1, 2].map(i => { if (!vis[i]) return 9; const b = P[(i + 1) % 3], c = P[(i + 2) % 3], l = norme(vec(b, c)); return l < 1e-7 ? 9 : norme(croix(vec(b, c), vec(b, P[i]))) / l; });
      P.forEach((p, k) => out.push(...p, ...n, ...[0, 1, 2].map(i => vis[i] ? (i === k ? L[i] : 0) : 9), f));
    };
    for (const { p, vis, f } of tris) {
      const h0 = Math.min(p[0][1], p[1][1], p[2][1]), h1 = Math.max(p[0][1], p[1][1], p[2][1]); if (h1 < bas || h0 > haut) continue;
      let poly = [{ p: p[0], e: vis[2] }, { p: p[1], e: vis[0] }, { p: p[2], e: vis[1] }];
      if (h0 < bas) poly = garde(poly, 1, bas); if (h1 > haut) poly = garde(poly, -1, haut); if (poly.length < 3) continue;
      let n = croix(vec(p[0], p[1]), vec(p[0], p[2])); const l = norme(n) || 1, m = [0, 1, 2].map(i => (p[0][i] + p[1][i] + p[2][i]) / 3); m[1] += .25;
      n = n.map(x => x / l * (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 : 1));
      poly.forEach(q => { rayon = Math.max(rayon, Math.hypot(q.p[0], q.p[2])); for (const h of [bas, haut]) if (Math.abs(q.p[1] - h) < 1e-9) coupe[h].push(q.p); });
      for (let i = 1; i + 1 < poly.length; i++) tri([poly[0].p, poly[i].p, poly[i + 1].p], [poly[i].e, i + 1 === poly.length - 1 && poly[i + 1].e, i === 1 && poly[0].e], n, f);
    }
    for (const [h, s] of [[haut, 1], [bas, -1]]) {
      const vus = new Map(); coupe[h].forEach(p => vus.set(p.map(x => x.toFixed(4)).join(), p));
      const r = [...vus.values()].sort((a, b) => Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0])); if (r.length < 3) continue;
      const y = h - s * .002, a = p => [p[0], y, p[2]]; r.forEach((p, i) => tri([[0, y, 0], a(p), a(r[(i + 1) % r.length])], [true, false, false], [0, s, 0], s > 0 ? 900 : 901));
    }
    return { d: new Float32Array(out), rayon, dessus: Math.min(...(coupe[haut].length ? coupe[haut] : [[.02, 0, 0]]).map(p => Math.hypot(p[0], p[2]))) };
  }

  const rotation = (ax, ay) => { const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay); return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]); };
  const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Pose la pierre dans `canvas`. `mois`, du plus ancien au plus récent : [{ v (épaisseur voulue), poli (0 à 1), seances: [{ jour, part (0 à 1), record }] }].
      `palette` : window.palettePierre(el) ; `libre` : premier mois que l'on peut toucher ; `choix` / `ouverte` : l'état de départ, posé sans mouvement.
      auChoix(i, ouverte), auFerme() (un mois réservé), auCadre({ ouvert, detail, lieux, w, h }) à chaque image, auPerdu() si le téléphone reprend la carte graphique.
      Rend null sans WebGL. */
  function monter(canvas, { mois, palette, libre = 0, choix = -1, ouverte = false, auChoix = () => {}, auFerme = () => {}, auCadre = () => {}, auPerdu = () => {} }) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
    const sh = (t, x) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    const U = {}; for (const k of ["u_rot", "u_vue", "u_dec", "u_ecran", "u_poli", "u_taille", "u_c1", "u_c2", "u_c3", "u_core", "u_light", "u_time", "u_vif", "u_npts", "u_pts", "u_graine", "u_fin", "u_plans"]) U[k] = gl.getUniformLocation(pr, k);
    const attr = [["a_pos", 3, 0], ["a_nrm", 3, 12], ["a_bord", 3, 24], ["a_face", 1, 36]].map(([n, t, o]) => { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); return [l, t, o]; });
    const N = mois.length, tampons = mois.map(() => gl.createBuffer());

    /* ---------- La taille : l'épaisseur de chaque tranche suit la mesure choisie ---------- */
    let P = palette, tris = [], bas = -1, haut = 1, T = [];
    const epais = L => { const top = Math.max(1e-9, ...L); return L.map(v => .45 + 1.15 * v / top); };   // un mois vide garde une tranche mince
    let poids = epais(mois.map(m => m.v)), vise = poids.slice(), taille = false;
    function forme() { const brut = facettes(P.forme); tris = brut.length > 60 ? divise(brut) : divise(divise(brut)); const ys = tris.flatMap(t => t.p.map(p => p[1])); bas = Math.min(...ys); haut = Math.max(...ys) - 1e-4; }
    function coupe() {
      const tot = poids.reduce((a, b) => a + b, 0); let y = bas;
      T = mois.map((m, i) => {
        const y1 = i === N - 1 ? haut : y + (haut - bas) * poids[i] / tot, t = tranche(tris, y, y1); gl.bindBuffer(gl.ARRAY_BUFFER, tampons[i]); gl.bufferData(gl.ARRAY_BUFFER, t.d, gl.DYNAMIC_DRAW);
        const pts = new Float32Array(96); m.seances.slice(-24).forEach((x, k) => { const a = (x.jour - 1) / 31 * 2 * Math.PI - Math.PI / 2, r = t.dessus * (.42 + .40 * x.part); pts.set([Math.cos(a) * r, Math.sin(a) * r, .55 + .45 * x.part, x.record ? 1 : 0], k * 4); });
        const o = { n: t.d.length / 10, milieu: (y + y1) / 2, bas: y, haut: y1, rayon: t.rayon, pts, npts: Math.min(24, m.seances.length), poli: m.poli }; y = y1; return o;
      });
    }
    forme(); coupe();

    /* Ressort par valeur : la cible change, la valeur la rejoint avec un léger dépassement. */
    const R = (x = 0) => ({ x, v: 0, c: x }), avance = (r, dt, k = 150, a = 19) => { if (calme()) { r.x += (r.c - r.x) * Math.min(1, dt * 14); r.v = 0; return; } const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { r.v += (k * (r.c - r.x) - a * r.v) * h; r.x += r.v * h; } };
    let ouvert = ouverte || choix >= 0; if (choix >= N || choix < libre) choix = -1;
    const o0 = ouvert ? 1 : 0, d0 = choix >= 0 ? 1 : 0, ouv = mois.map(() => R(o0)), sort = mois.map((_, i) => R(i === choix ? 1 : 0)), vif = mois.map((_, i) => R(!d0 ? 1 : i === choix ? 1.1 : .55)), ecart = mois.map((_, i) => R(d0 ? Math.sign(i - choix) : 0)), cadre = R(o0), loupe = R(d0);
    let ay = .5, va = 0, t0 = performance.now(), fini = false, raf = 0, larg = 0, hauteur = 0, W = 0, H = 0, visible = true, lieux = [];
    const vises = () => {
      ouv.forEach((r, i) => { const att = ouvert ? Math.abs(i - (N - 1) / 2) * 28 : (N - 1 - i) * 10; clearTimeout(r.m); r.m = setTimeout(() => { r.c = ouvert ? 1 : 0; }, calme() ? 0 : att); });
      cadre.c = ouvert ? 1 : 0; loupe.c = ouvert && choix >= 0 ? 1 : 0;
      sort.forEach((r, i) => { r.c = ouvert && i === choix ? 1 : 0; }); vif.forEach((r, i) => { r.c = !ouvert || choix < 0 ? 1 : i === choix ? 1.1 : .55; });
      ecart.forEach((r, i) => { r.c = ouvert && choix >= 0 ? Math.sign(i - choix) : 0; });
    };
    function image(now) {
      if (fini) return; raf = requestAnimationFrame(image); const dt = Math.min(.05, Math.max(0, (now - t0) / 1000)); t0 = now;
      if (document.hidden || !visible) return;
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1);
      if (w !== larg || h !== hauteur) { larg = w; hauteur = h; W = canvas.width = Math.round(w * d); H = canvas.height = Math.round(h * d); }
      if (taille) {                                                                       // une autre mesure : chaque tranche s'épaissit ou s'amincit sur place
        let reste = 0; const k = calme() ? 1 : 1 - Math.exp(-dt * 10); poids = poids.map((p, i) => { reste = Math.max(reste, Math.abs(vise[i] - p)); return p + (vise[i] - p) * k; });
        if (reste < .006) { poids = vise.slice(); taille = false; } coupe();
      }
      [ouv, sort, vif, ecart].forEach(L => L.forEach(r => avance(r, dt))); avance(cadre, dt, 90, 17); avance(loupe, dt, 90, 17);
      if (!doigt) { va += ((calme() ? .05 : .22) - va) * Math.min(1, dt * 1.6); ay += va * dt; }
      const o = Math.max(0, cadre.x), z1 = Math.max(0, loupe.x), mel = (a, b, c) => { const x = a + (b - a) * o; return x + (c - x) * z1; };
      const S1 = Math.min(w * .215, h * .18), S2 = S1 * .56, S = mel(Math.min(w * .40, h * .36), S1, S2), cx = w * mel(.5, .33, .155), tilt = .42 + .06 * o;
      /* La pile remplit la hauteur ; avec peu de mois, les tranches ne s'éloignent pas plus que ça. */
      const pas = N < 2 ? 0 : Math.min(.62, Math.max(.05, (h * (.84 - .10 * z1) / S / Math.cos(tilt) - (haut - bas) - .3) / (N - 1))), cy = h * .5 + (haut + bas) / 2 * S * Math.cos(tilt);
      const G = Math.min(w * .285, h * .235);                                             // rayon de la tranche sortie, en pixels
      gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(U.u_c1, P.c1); gl.uniform3fv(U.u_c2, P.c2); gl.uniform3fv(U.u_c3, P.c3); gl.uniform3fv(U.u_core, P.core); gl.uniform3f(U.u_light, -.42, .62, .66); gl.uniform1f(U.u_time, now / 1000);
      lieux = [];
      T.forEach((s, i) => {
        const dy = (i - (N - 1) / 2) * pas * ouv[i].x + ecart[i].x * .16, q = sort[i].x, tl = tilt + (1.12 - tilt) * q, ay2 = ay + q * .6, y = (s.milieu + dy) * Math.cos(tilt), z = (s.milieu + dy) * Math.sin(tilt);
        /* La tranche choisie quitte la pile, s'avance et se tourne vers toi. */
        const large = 1 + (Math.pow(Math.max(1, .82 / s.rayon), .72) - 1) * ouv[i].x, ep = 1 + (Math.min(large, 1.3) - 1);   // en s'ouvrant, les petites tranches s'élargissent
        const X = q * (w * .635 - cx) / S, Y = y + q * ((cy - h * .30) / S - y), k = G / S / s.rayon, tx = large + (k - large) * q, ty = ep + (Math.min(k, 1.7) - ep) * q;
        gl.uniformMatrix3fv(U.u_rot, false, rotation(tl, ay2)); gl.uniform4f(U.u_vue, 2 * S / w, 2 * S / h, 2 * cx / w - 1, 1 - 2 * cy / h);
        gl.uniform3f(U.u_dec, 0, -s.milieu, 0); gl.uniform3f(U.u_ecran, X, Y, z * (1 - q) + q * 5); gl.uniform3f(U.u_taille, tx, ty, tx); gl.uniform1f(U.u_graine, i); gl.uniform1f(U.u_fin, tx * tx * S * S / (G * G));
        gl.uniform1f(U.u_poli, s.poli); gl.uniform3f(U.u_plans, i ? s.bas : -9, i < N - 1 ? s.haut : 9, Math.min(1, Math.max(0, ouv[i].x) * 3)); gl.uniform1f(U.u_vif, vif[i].x); gl.uniform1i(U.u_npts, q > .05 ? s.npts : 0); if (q > .05) { const p = s.pts.slice(); for (let j = 2; j < 96; j += 4) p[j] *= q; gl.uniform4fv(U.u_pts, p); }
        gl.bindBuffer(gl.ARRAY_BUFFER, tampons[i]); attr.forEach(([l, t, of]) => gl.vertexAttribPointer(l, t, gl.FLOAT, false, 40, of)); gl.drawArrays(gl.TRIANGLES, 0, s.n);
        lieux.push({ y: cy - y * S, bord: cx + s.rayon * large * S, x: cx + X * S, yy: cy - Y * S, r: s.rayon * tx * S });
      });
      auCadre({ ouvert: o, detail: z1, lieux, w, h });
    }

    /* Le doigt : tourner à l'horizontale (la page défile à la verticale), toucher ouvre ou choisit, deux doigts écartent ou referment. */
    let doigt = null, ecartDoigts = 0; const doigts = new Map();
    const xy = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, entre = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const pose = e => { doigts.set(e.pointerId, xy(e)); doigt = { x: e.clientX, y: e.clientY, d: 0 }; if (doigts.size === 2) ecartDoigts = entre(); };
    const bouge = e => {
      if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, xy(e));
      if (doigts.size === 2) { const l = entre(); if (doigt) doigt.d = 99; if (l > ecartDoigts * 1.18) api.ouvrir(true); else if (l < ecartDoigts * .82) api.ouvrir(false); return; }
      if (!doigt) return; const dx = e.clientX - doigt.x; doigt.d += Math.abs(dx) + Math.abs(e.clientY - doigt.y); doigt.x = e.clientX; doigt.y = e.clientY; ay += dx * .010; va = dx * .4;
    };
    const leve = e => {
      const p = doigts.get(e.pointerId), d = doigt; doigts.delete(e.pointerId); if (!doigts.size) doigt = null;
      if (e.type !== "pointerup" || !d || d.d > 9 || !p) return;
      if (!ouvert) return N > 1 ? api.ouvrir(true) : api.choisir(0); const i = sous(p); if (i >= 0 && i < libre) return auFerme(); api.choisir(i === choix ? -1 : i);
    };
    /* La tranche sortie, sinon la plus proche en hauteur. */
    const sous = ([x, y]) => { if (choix >= 0) { const l = lieux[choix]; if (Math.hypot(x - l.x, y - l.yy) < l.r * .8) return choix; } let m = -1, best = 26; lieux.forEach((l, i) => { const k = Math.abs(l.y - y); if (x < l.bord + 90 && k < best) { best = k; m = i; } }); return m; };
    const perdu = e => { e.preventDefault(); if (!fini) { api.detruire(); auPerdu(); } };
    for (const [n, f] of [["pointerdown", pose], ["pointermove", bouge], ["pointerup", leve], ["pointercancel", leve], ["pointerleave", e => doigts.has(e.pointerId) && leve(e)], ["webglcontextlost", perdu]]) canvas.addEventListener(n, f);
    const io = new IntersectionObserver(l => { visible = l[l.length - 1].isIntersecting; }); io.observe(canvas);
    const api = {
      ouvrir(v = !ouvert) { if (v === ouvert) return; ouvert = v; if (!v) choix = -1; vises(); auChoix(choix, ouvert); },
      choisir(i) { if (i >= 0 && i < libre || i >= N) return; ouvert = true; choix = i; vises(); auChoix(choix, ouvert); },
      mesure(L) { vise = epais(L); taille = true; },
      couleurs(p) { const autre = p.forme !== P.forme; P = p; if (autre) { forme(); coupe(); } },
      etat: () => ({ ouvert, choix, n: N, lieux }),
      detruire() { if (fini) return; fini = true; cancelAnimationFrame(raf); io.disconnect(); ouv.forEach(r => clearTimeout(r.m)); gl.getExtension("WEBGL_lose_context")?.loseContext(); }
    };
    raf = requestAnimationFrame(image); return api;
  }
  return { monter, facettes };
})();
