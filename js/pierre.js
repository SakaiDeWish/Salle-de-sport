/* Carat — la pierre taillée.
   Remplace la sphère en dégradés (.op-gem) par un vrai modèle 3D : une pierre à facettes
   (table, couronne, pavillon), éclairée par un studio de boîtes à lumière, avec reflet,
   réfraction, dispersion des couleurs et éclats qui passent d'une facette à l'autre.
   Un seul contexte WebGL sert toutes les pierres de la page ; chacune reçoit une copie sur son
   propre canvas 2D. Sans WebGL, la sphère CSS reste en place, rien ne casse.
   Les couleurs viennent des variables --gem-1/2/3 et --gem-core du thème. La teinte de l'Atelier
   et la flottaison passent par le filtre CSS de l'élément, inchangé. */
(function () {
  const VERT = `
attribute vec3 a_pos; attribute vec3 a_nrm; attribute vec3 a_bar; attribute float a_face;
uniform mat3 u_rot; uniform float u_scale; uniform highp float u_poli;
varying vec3 v_n; varying vec3 v_bar; varying float v_face; varying vec3 v_p; varying vec3 v_o;
void main() {
  /* Brute, la pierre est cabossée : chaque sommet rentre plus ou moins. Polie (1), la taille est exacte. */
  float creux = fract(sin(dot(a_pos, vec3(12.99, 78.23, 37.72))) * 43758.5);
  vec3 o = a_pos * (1.0 - 0.22 * creux * (1.0 - u_poli) * (1.0 - u_poli));
  vec3 p = u_rot * o; v_o = o;
  v_n = u_rot * a_nrm; v_bar = a_bar; v_face = a_face; v_p = p;
  gl_Position = vec4(p.xy * u_scale, -p.z * 0.4, 1.0);
}`;

  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3; uniform vec3 u_core;
uniform vec3 u_light; uniform float u_time; uniform float u_charge; uniform float u_fin; uniform float u_vit; uniform highp float u_poli;
varying vec3 v_n; varying vec3 v_bar; varying float v_face; varying vec3 v_p; varying vec3 v_o;

float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }

/* Grain de la roche, pour les facettes pas encore polies. */
float h3(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.5, 71.7))) * 4375.85); }
float bruit(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

/* Le studio : une base sombre teintée par le cœur de la pierre, trois boîtes à lumière
   colorées et la lampe qui suit le doigt. */
vec3 studio(vec3 d) {
  vec3 base = mix(u_core * 0.22, mix(u_c2, u_core, 0.5) * 0.5, d.y * 0.5 + 0.5);
  float a = atan(d.z, d.x);
  float bandes = pow(max(cos(a * 3.0 + 0.6), 0.0), 4.0);
  float bandes2 = pow(max(cos(a * 2.0 - 1.9), 0.0), 6.0);
  float haut = smoothstep(0.25, 0.95, d.y);
  float bas = smoothstep(-0.1, -0.95, d.y);
  vec3 c = base;
  c += u_c1 * (bandes * 1.9 + haut * 1.3);
  c += u_c2 * (bandes2 * 1.8 + bas * 0.9);
  c += u_c3 * pow(max(dot(d, normalize(vec3(-0.6, 0.15, 0.78))), 0.0), 7.0) * 1.8;
  float l = max(dot(d, u_light), 0.0);
  c += vec3(1.0, 0.98, 0.94) * (pow(l, 12.0) * 1.1 + pow(l, 140.0) * 3.0);
  return c;
}

void main() {
  vec3 n = normalize(v_n);
  vec3 v = normalize(v_p - vec3(0.0, 0.0, 2.6));   // l'œil est tout proche : chaque facette se nuance
  if (dot(n, -v) < 0.0) n = -n;
  float fres = pow(1.0 - clamp(dot(n, -v), 0.0, 1.0), 3.0) * 0.8 + 0.12;

  /* Réflexion sur la facette. */
  vec3 refl = studio(reflect(v, n));

  /* Réfraction par canal : l'indice change un peu avec la couleur, d'où le feu de la pierre.
     La lumière rebondit ensuite sur une facette intérieure propre à chaque facette. */
  float f = floor(v_face + 0.5);   // l'interpolation bruite l'indice : on le ramène à l'entier
  /* Finitions (0 poli, 1 prisme, 2 braise, 3 givre) : à 0, la pierre est exactement celle d'avant. */
  float prisme = step(0.5, u_fin) - step(1.5, u_fin);
  float braise = step(1.5, u_fin) - step(2.5, u_fin);
  float givre = step(2.5, u_fin);
  float tf = u_time * u_vit;
  vec3 n2 = normalize(vec3(sin(f * 2.399), -0.7 - 0.3 * hash(f), cos(f * 2.399)));
  vec3 fond = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float ior = 1.62 + float(i) * -(0.035 + 0.075 * prisme);
    vec3 t = refract(v, n, 1.0 / ior);
    t = reflect(t, n2);
    vec3 e = studio(t);
    if (i == 0) fond.r = e.r; else if (i == 1) fond.g = e.g; else fond.b = e.b;
  }
  vec3 teinte = mix(vec3(1.0), mix(u_c1, u_c2, hash(f + 7.0)) * 1.3 + 0.12, 0.55);
  vec3 col = fond * teinte * (0.8 + 0.6 * hash(f + 3.0)) * (1.0 - fres) + refl * fres;

  /* Arêtes : un filet de lumière entre deux facettes. */
  float arete = 1.0 - smoothstep(0.0, 0.045, min(v_bar.x, min(v_bar.y, v_bar.z)));
  col += mix(u_c1, vec3(1.0), 0.6) * arete * 0.32;

  /* Éclats : une facette scintille quand elle regarde la lampe, un instant. */
  float tw = pow(max(sin(u_time * 1.7 + f * 5.1), 0.0), 18.0);
  col += vec3(1.0) * tw * 0.35 * smoothstep(0.55, 1.0, dot(reflect(v, n), u_light));

  /* Prisme : le feu s'étale en arcs-en-ciel, les arêtes changent de teinte facette par facette. */
  vec3 arc = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + f * 0.137 + tf * 0.04));
  col = mix(col, col * (0.7 + 0.6 * arc), 0.55 * prisme);
  col += arc * arete * 0.6 * prisme;
  /* Braise : le cœur palpite, une onde lente passe d'une facette à l'autre. */
  float pouls = 0.5 + 0.5 * sin(tf * 1.3 - f * 0.55);
  vec3 brasier = mix(u_c1 * 0.55 + u_c3 * 0.3, vec3(1.0, 0.45, 0.10), 0.88);
  float lum = dot(col, vec3(0.30, 0.59, 0.11));
  float chaud = smoothstep(0.35, 0.95, pouls) * (0.55 + 0.45 * hash(f + 1.0));
  col = mix(col, brasier * (0.55 + 1.6 * lum), 0.9 * chaud * braise);
  /* Givre : la pierre se voile de blanc froid et des paillettes s'allument. */
  col = mix(col, col * 0.62 + vec3(0.30, 0.36, 0.42), 0.4 * givre);
  float g1 = pow(max(sin(tf * 2.1 + f * 7.7), 0.0), 5.0), g2 = pow(max(sin(tf * 1.3 + f * 3.1), 0.0), 7.0);
  col += vec3(0.85, 0.95, 1.0) * (g1 * 0.7 + g2 * 0.55) * givre;

  /* Polissage : chaque facette a son tour. Avant, c'est de la roche mate où la couleur affleure en veines. */
  if (u_poli < 0.999) {
    float tour = hash(f + 11.0), fait = smoothstep(tour - 0.10, tour + 0.10, u_poli * 1.2 - 0.10);
    vec3 q = v_o * 5.0;
    vec3 nb = normalize(n + 1.3 * (vec3(bruit(q), bruit(q + 17.0), bruit(q + 31.0)) - 0.5));
    float grain = 0.65 * bruit(v_o * 9.0) + 0.35 * bruit(v_o * 26.0);
    float jour = 0.30 + 0.95 * max(dot(nb, u_light), 0.0);
    float veine = pow(1.0 - abs(2.0 * bruit(v_o * 3.1 + 5.0) - 1.0), 9.0);
    vec3 roche = mix(vec3(0.34, 0.33, 0.33), mix(u_c2, u_core, 0.6), 0.32) * jour * (0.55 + 0.75 * grain);
    roche += mix(u_c1, u_c2, 0.3) * veine * (0.22 + 0.5 * u_poli);
    col = mix(roche, col, fait);
  }

  /* L'objectif de la semaine allume la pierre. */
  col *= mix(0.56, 1.0, u_charge);
  col = col / (1.0 + col * 0.22);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  /* ---------- Le maillage : table à 8 côtés, couronne, pavillon ---------- */
  function maillage() {
    const T_Y = 0.42, T_R = 0.58, G_R = 1, APEX = -1, CY = (T_Y + APEX) / 2;
    const G = [], T = [];
    for (let j = 0; j < 16; j++) { const a = j * Math.PI / 8; G.push([Math.cos(a) * G_R, 0, Math.sin(a) * G_R]); }
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; T.push([Math.cos(a) * T_R, T_Y, Math.sin(a) * T_R]); }
    const C = [0, T_Y, 0], A = [0, APEX, 0], tris = [];
    for (let i = 0; i < 8; i++) {
      const g0 = G[(2 * i) % 16], g1 = G[(2 * i + 1) % 16], g2 = G[(2 * i + 2) % 16];
      tris.push([T[i], g1, g2], [T[i], g2, T[(i + 1) % 8]], [T[(i + 1) % 8], g2, G[(2 * i + 3) % 16]]);
      tris.push([C, T[i], T[(i + 1) % 8]]);
    }
    for (let j = 0; j < 16; j++) tris.push([A, G[(j + 1) % 16], G[j]]);
    const out = [], bar = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    tris.forEach((t, k) => {
      const u = t[1].map((x, i) => x - t[0][i]), w = t[2].map((x, i) => x - t[0][i]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
      const ctr = [0, 1, 2].map(i => (t[0][i] + t[1][i] + t[2][i]) / 3 - [0, -0.2, 0][i]);
      if (n[0] * ctr[0] + n[1] * ctr[1] + n[2] * ctr[2] < 0) n = n.map(x => -x);
      t.forEach((p, i) => out.push(p[0], p[1] - CY, p[2], n[0], n[1], n[2], bar[i][0], bar[i][1], bar[i][2], k));
    });
    return new Float32Array(out);
  }

  /* ---------- Les autres tailles : une pile d'anneaux, tous copies du même contour ----------
     contour = polygone convexe [x, z] ; profil = [échelle, hauteur] de haut en bas.
     Échelle 0 = pointe, sinon le dernier anneau est fermé par une face plane. */
  function taille(contour, profil) {
    const A = profil.map(([s, y]) => s ? contour.map(([x, z]) => [x * s, y, z * s]) : [[0, y, 0]]);
    const tris = []; let id = 0;
    const plat = [[1, 1, 1], [0, 1, 1], [0, 1, 1]], pointe = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const bande = (a, b) => {
      const N = contour.length;
      if (a.length === 1 || b.length === 1) {
        for (let i = 0; i < N; i++) tris.push([a.length === 1 ? [a[0], b[i], b[(i + 1) % N]] : [a[i], a[(i + 1) % N], b[0]], pointe, id++]);
        return;
      }
      for (let i = 0; i < N; i++, id++) {
        const q = [a[i], a[(i + 1) % N], b[(i + 1) % N], b[i]];
        tris.push([[q[0], q[1], q[2]], [[1, 1, 0], [0, 1, 0], [0, 1, 1]], id], [[q[0], q[2], q[3]], [[1, 1, 0], [0, 1, 1], [0, 1, 0]], id]);   // la diagonale ne se voit pas
      }
    };
    const fermeture = r => { for (let i = 0; i < r.length; i++) tris.push([[[0, r[0][1], 0], r[i], r[(i + 1) % r.length]], plat, id]); id++; };
    if (A[0].length > 1) fermeture(A[0]);
    for (let k = 0; k + 1 < A.length; k++) bande(A[k], A[k + 1]);
    const bas = A[A.length - 1]; if (bas.length > 1) fermeture(bas);
    /* On centre la pierre et on la ramène au rayon 1, comme la brillant. */
    const tous = tris.flatMap(t => t[0]), lo = [0, 1, 2].map(i => Math.min(...tous.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...tous.map(p => p[i])));
    const c = lo.map((v, i) => (v + hi[i]) / 2), k = 1 / Math.max(...tous.map(p => Math.hypot(...p.map((v, i) => v - c[i]))));
    const out = [];
    tris.forEach(([v, b, f]) => {
      const P = v.map(p => p.map((x, i) => (x - c[i]) * k)), u = P[1].map((x, i) => x - P[0][i]), w = P[2].map((x, i) => x - P[0][i]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...n) || 1, m = P[0].map((x, i) => (x + P[1][i] + P[2][i]) / 3);
      n = n.map(x => (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -x : x) / l);
      P.forEach((p, i) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], b[i][0], b[i][1], b[i][2], f));
    });
    return new Float32Array(out);
  }
  const ronde = (N, rx, rz) => Array.from({ length: N }, (_, i) => [Math.cos(i * 2 * Math.PI / N) * rx, Math.sin(i * 2 * Math.PI / N) * rz]);
  const BRILLANT = [[0.56, 0.42], [0.82, 0.25], [1, 0], [1, -0.07], [0.55, -0.55], [0, -1]];
  /* Triangle aux coins coupés : deux points par côté. */
  const TRILLION = [0, 1, 2].flatMap(i => { const a = [Math.cos(Math.PI / 2 + i * 2.0944), Math.sin(Math.PI / 2 + i * 2.0944)], b = [Math.cos(Math.PI / 2 + (i + 1) * 2.0944), Math.sin(Math.PI / 2 + (i + 1) * 2.0944)]; return [0.2, 0.8].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); });
  /* Les douze tailles, dans l'ordre de --gem-forme : brillant, ovale, navette, poire, émeraude, cristal, trillion, coussin, princesse, hexagone, rose, écusson. */
  const PLANS = [
    null,
    [ronde(16, 1, 0.74), BRILLANT],
    [[0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((k, i) => { const x = Math.cos(k * Math.PI / 6); return [x, (i < 7 ? 1 : -1) * 0.62 * (1 - Math.abs(x) ** 1.6)]; }),
      [[0.5, 0.36], [0.8, 0.2], [1, 0], [1, -0.06], [0.5, -0.5], [0, -0.9]]],
    [Array.from({ length: 16 }, (_, i) => { const t = i * Math.PI / 8; return [Math.cos(t) * 0.9, Math.sin(t) * Math.sin(t / 2) ** 1.5 * 1.15]; }), BRILLANT],
    [[[1, -0.44], [1, 0.44], [0.7, 0.74], [-0.7, 0.74], [-1, 0.44], [-1, -0.44], [-0.7, -0.74], [0.7, -0.74]],
      [[0.6, 0.4], [0.78, 0.28], [0.92, 0.14], [1, 0], [1, -0.06], [0.84, -0.3], [0.64, -0.55], [0.42, -0.78], [0.3, -0.9]]],
    [ronde(6, 0.62, 0.62), [[0.3, 0.98], [1, 0.5], [1, -0.5], [0.3, -0.98]]],
    [TRILLION, BRILLANT],
    [Array.from({ length: 20 }, (_, i) => { const t = i * Math.PI / 10, c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** 0.57, Math.sign(s) * Math.abs(s) ** 0.57 * 0.92]; }), BRILLANT],
    /* Princesse : carré aux coins à peine coupés, pavillon profond. */
    [[[1, 0.86], [0.86, 1], [-0.86, 1], [-1, 0.86], [-1, -0.86], [-0.86, -1], [0.86, -1], [1, -0.86]],
      [[0.6, 0.42], [0.84, 0.28], [1, 0.06], [1, -0.05], [0.62, -0.5], [0.3, -0.82], [0, -1]]],
    /* Hexagone : couronne en gradins, comme une taille d'escalier. */
    [ronde(6, 1, 1), [[0.56, 0.4], [0.78, 0.27], [1, 0.1], [1, -0.04], [0.8, -0.28], [0.58, -0.54], [0.36, -0.78], [0.16, -0.94]]],
    /* Rose : un dôme de facettes triangulaires sur un dessous plat. */
    [ronde(10, 1, 1), [[0, 0.7], [0.4, 0.5], [0.76, 0.22], [1, -0.06], [1, -0.34]]],
    /* Écusson : cinq côtés, la pointe en bas. */
    [[[0.18, -1], [0.9, -0.25], [0.62, 0.9], [-0.62, 0.9], [-0.9, -0.25], [-0.18, -1]], BRILLANT]
  ];
  const FORMES = PLANS.map(p => () => p ? taille(...p) : maillage());
  window.plansPierre = PLANS;                          // la pierre ouverte du Suivi (js/strates.js) taille les mêmes formes

  /* ---------- Le moteur : un contexte pour toutes les pierres ---------- */
  const TAILLE = 512;
  let R = undefined;               // undefined : pas encore tenté, null : indisponible
  function moteur() {
    if (R !== undefined) return R;
    R = null;
    try {
      const cv = document.createElement("canvas"); cv.width = cv.height = TAILLE;
      const gl = cv.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
      if (!gl) return R;
      const compile = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const pr = gl.createProgram();
      gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const formes = FORMES.map(f => { const d = f(), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return { b, n: d.length / 10 }; });
      const attr = [["a_pos", 3, 0], ["a_nrm", 3, 12], ["a_bar", 3, 24], ["a_face", 1, 36]].map(([nom, n, off]) => { const loc = gl.getAttribLocation(pr, nom); gl.enableVertexAttribArray(loc); return [loc, n, off]; });
      const lie = i => { const f = formes[i] || formes[0]; gl.bindBuffer(gl.ARRAY_BUFFER, f.b); attr.forEach(([loc, n, off]) => gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 40, off)); return f.n; };
      const U = {}; ["u_rot", "u_scale", "u_c1", "u_c2", "u_c3", "u_core", "u_light", "u_time", "u_charge", "u_fin", "u_vit", "u_poli"].forEach(k => { U[k] = gl.getUniformLocation(pr, k); });
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      cv.addEventListener("webglcontextlost", e => { e.preventDefault(); R = null; });
      R = { gl, cv, U, lie };
    } catch (e) { R = null; }
    return R;
  }

  function couleur(txt, defaut) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((txt || "").trim());
    if (!m) return defaut;
    let h = m[1]; if (h.length === 3) h = h.replace(/./g, "$&$&");
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  function palette(el) {
    const cs = getComputedStyle(el), v = k => cs.getPropertyValue(k);
    return {
      c1: couleur(v("--gem-1"), [0.18, 0.77, 0.64]), c2: couleur(v("--gem-2"), [0.16, 0.44, 0.82]),
      c3: couleur(v("--gem-3"), [0.91, 0.65, 0.3]), core: couleur(v("--gem-core"), [0.08, 0.25, 0.24]), forme: parseInt(v("--gem-forme"), 10) || 0, fin: parseInt(v("--gem-finition"), 10) || 0
    };
  }

  /* ---------- Une pierre par élément .op-gem ---------- */
  const pierres = new Set();
  window.palettePierre = palette;
  window.relitPierres = () => { pierres.forEach(p => { p.pal = palette(p.el); }); document.dispatchEvent(new Event("pierre-couleurs")); };   // appelé quand une teinte change
  window.pierre3dOk = () => !!moteur();   // l'Atelier ne propose les finitions que si on peut les voir
  const calme = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nombre = (el, k, defaut) => { const x = parseFloat(el.style.getPropertyValue(k)); return Number.isFinite(x) ? x : defaut; };

  function ajoute(el) {
    if (el.__pierre || !moteur()) return;
    const cv = document.createElement("canvas");
    cv.className = "pierre"; cv.setAttribute("aria-hidden", "true");
    el.prepend(cv); el.classList.add("pierre-3d");
    const p = { el, cv, ctx: cv.getContext("2d"), pal: palette(el), lx: -0.4, ly: 0.5, phase: Math.random() * 6.28 };
    el.__pierre = p; pierres.add(p);
    p.w = 0; p.vu = true; p.fait = 0;
    tailles.observe(el); visibles.observe(el);
  }
  /* Taille et présence à l'écran viennent du navigateur : les demander à chaque image forçait un calcul de mise en page. */
  const tailles = new ResizeObserver(l => l.forEach(x => { const p = x.target.__pierre; if (p) p.w = x.target.clientWidth; }));
  const visibles = new IntersectionObserver(l => l.forEach(x => { const p = x.target.__pierre; if (p) p.vu = x.isIntersecting; }), { rootMargin: "40px" });

  const rotation = (ax, ay) => {            // inclinaison vers le spectateur (ax) puis tour sur l'axe (ay)
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
    return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);   // colonnes
  };

  function dessine(p, t) {
    const r = moteur(); if (!r) return;
    const { el, cv, w } = p;
    if (!w || !p.vu) return;
    /* Au repos elle tourne lentement : 30 images par seconde. Sous le doigt ou pendant le polissage : toutes. */
    if (t - p.fait < 0.03 && !el.classList.contains("touche") && (p.poli === undefined || p.poli === nombre(el, "--poli", 1))) return;
    p.fait = t;
    const s = Math.min(TAILLE, Math.round(w * Math.min(window.devicePixelRatio || 1, 2)));
    if (cv.width !== s || cv.height !== s) cv.width = cv.height = s;   // un canvas neuf fait 300x150 : la largeur seule ne suffit pas
    const { gl, U } = r;
    /* La lampe suit le reflet que le doigt déplace (--gx, --gy) : elle glisse vers sa cible, sans saut. */
    const gx = nombre(el, "--gx", 30), gy = nombre(el, "--gy", 24);
    p.lx += ((gx - 50) / 50 - p.lx) * 0.12; p.ly += ((50 - gy) / 50 - p.ly) * 0.12;
    const L = [p.lx, p.ly, 0.62], ll = Math.hypot(...L);
    const vit = calme() ? 0.07 : 0.28;
    const tilt = nombre(el, "--rx", 0) * Math.PI / 180 * 0.4;
    gl.viewport(0, 0, s, s); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(U.u_rot, false, rotation(0.42 + tilt, t * vit + p.phase));
    gl.uniform1f(U.u_scale, 0.94);
    gl.uniform3fv(U.u_c1, p.pal.c1); gl.uniform3fv(U.u_c2, p.pal.c2); gl.uniform3fv(U.u_c3, p.pal.c3); gl.uniform3fv(U.u_core, p.pal.core);
    gl.uniform3f(U.u_light, L[0] / ll, L[1] / ll, L[2] / ll);
    gl.uniform1f(U.u_time, t);
    gl.uniform1f(U.u_fin, p.pal.fin); gl.uniform1f(U.u_vit, calme() ? 0.35 : 1);   // mouvement réduit : les finitions battent plus lentement
    gl.uniform1f(U.u_charge, el.classList.contains("op-gem-hero") ? nombre(el, "--charge", 0.5) : 1);
    /* --poli : éclat à atteindre (1 par défaut) ; --poli-de : d'où partir, pour voir la pierre se polir. */
    const but = nombre(el, "--poli", 1);
    if (p.poli === undefined) { p.poli = nombre(el, "--poli-de", but); p.depuis = t + nombre(el, "--poli-attente", 0.9); }
    if (t > p.depuis || p.poli === but) p.poli += Math.sign(but - p.poli) * Math.min(Math.abs(but - p.poli), Math.max(0.0015, Math.abs(but - p.poli) * 0.025));
    gl.uniform1f(U.u_poli, p.poli);
    gl.drawArrays(gl.TRIANGLES, 0, r.lie(p.pal.forme));
    p.ctx.clearRect(0, 0, s, s);
    p.ctx.drawImage(r.cv, 0, TAILLE - s, s, s, 0, 0, s, s);
  }

  function boucle(ms) {
    if (!document.hidden) {
      pierres.forEach(p => {
        if (!p.el.isConnected) { pierres.delete(p); tailles.unobserve(p.el); visibles.unobserve(p.el); delete p.el.__pierre; return; }
        dessine(p, ms / 1000);
      });
    }
    requestAnimationFrame(boucle);
  }

  function balaye(racine) {
    if (!racine.querySelectorAll) return;
    if (racine.matches && racine.matches(".op-gem")) ajoute(racine);
    racine.querySelectorAll(".op-gem").forEach(ajoute);
  }

  function demarre() {
    if (!moteur()) return;
    balaye(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(balaye))).observe(document.body, { childList: true, subtree: true });
    /* Changement de thème : on relit les couleurs. */
    new MutationObserver(() => window.relitPierres())
      .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    requestAnimationFrame(boucle);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarre); else demarre();
})();
