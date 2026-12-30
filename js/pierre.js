/* Cisele — la pierre taillée.
   Remplace la sphère en dégradés (.op-gem) par une vraie pierre en 3D. Sa forme vient de js/taille.js (les plans des
   facettes, aux angles des vraies tailles). Ici, la lumière y entre pour de bon : à chaque point, le rayon se casse en
   passant la surface, rebondit de facette en facette tant que l'angle est trop rasant pour sortir, perd un peu de
   couleur en chemin et ressort vers le studio. C'est ce trajet qui fait scintiller, pas un effet posé dessus.
   Un seul contexte WebGL sert toutes les pierres de la page ; chacune reçoit une copie sur son propre canvas 2D.
   Sans WebGL, la sphère CSS reste en place, rien ne casse.
   Les couleurs viennent des variables --gem-1/2/3 et --gem-core du thème, la matière de --gem-matiere, la forme de
   --gem-forme. La teinte choisie dans l'Atelier les remplace toutes. */
(function () {
  const VERT = `
attribute vec3 a_pos; attribute vec3 a_nrm; attribute vec3 a_etat;
uniform mat3 u_rot; uniform float u_scale; uniform float u_haut;
varying vec3 v_n; varying vec3 v_o; varying vec3 v_etat;
void main() { v_o = a_pos; v_n = a_nrm; v_etat = a_etat; vec3 p = u_rot * a_pos; gl_Position = vec4(p.x * u_scale, (p.y + u_haut) * u_scale, -p.z * 0.4, 1.0); }`;

  /* Le nombre de plans et de rebonds est inscrit dans le programme : le téléphone déroule les boucles d'avance. */
  const PLANS = 96, REBONDS = 6;
  const TETE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`, COMMUN = `
uniform mat3 u_rot; uniform vec4 u_pl[${PLANS}]; uniform int u_np; uniform float u_pix;
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3; uniform vec3 u_core; uniform vec3 u_fond;
uniform vec3 u_light; uniform float u_time; uniform float u_fin; uniform float u_vit; uniform float u_mat;

float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bruit(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

/* Une boîte à lumière : un rectangle aux bords doux, vu dans la direction c. */
float boite(vec3 d, vec3 c, vec3 u, vec2 t, float doux) {
  float k = dot(d, c); if (k < 0.05) return 0.0;
  vec2 w = vec2(dot(d, u), dot(d, cross(c, u))) / k, q = abs(w) - t;
  return smoothstep(doux, -doux, max(q.x, q.y)) * (0.52 + 0.48 * dot(w / t, vec2(0.6, 0.8)));   // jamais uniforme : une facette plate garde un dégradé
}
/* Le studio : une pièce sombre, quatre boîtes à lumière et la
   lampe qui suit le doigt, large et douce : un point net se recopiait en pastille blanche sur chaque facette. Le contraste entre le noir et les boîtes fait vivre les facettes. */
vec3 studio(vec3 d) {
  vec3 c = mix(u_core * 0.10, mix(u_c2, u_core, 0.4) * 0.42, d.y * 0.5 + 0.5) + u_fond * (0.66 + 0.34 * d.y);
  c += vec3(1.0, 0.98, 0.95) * boite(d, vec3(-0.451, 0.744, 0.493), vec3(0.855, 0.519, 0.0), vec2(0.46, 0.26), 0.12) * 3.4;
  c += mix(u_c1, vec3(1.0), 0.55) * boite(d, vec3(0.922, 0.184, 0.341), vec3(0.0, 0.880, -0.475), vec2(0.75, 0.13), 0.07) * 3.0;
  c += mix(u_c2, vec3(1.0), 0.35) * boite(d, vec3(0.224, 0.391, -0.893), vec3(0.970, 0.0, 0.243), vec2(0.80, 0.12), 0.07) * 2.8;
  c += mix(u_c3, vec3(1.0), 0.15) * boite(d, vec3(-0.788, -0.394, 0.473), vec3(0.0, 0.768, 0.640), vec2(0.42, 0.18), 0.08) * 2.0;
  float l = max(dot(d, u_light), 0.0);
  return c + vec3(1.0, 0.98, 0.94) * (pow(l, 6.0) * 0.45 + pow(l, 30.0) * 0.55);
}

/* Les petites lampes : seule la lumière qui ressort de la pierre les voit, c'est le scintillement. En reflet sur une facette, elles faisaient des pastilles blanches. */
float lampes(vec3 d) {
  vec2 q = vec2(sin(atan(d.z, d.x) * 4.5) * sqrt(1.0 - d.y * d.y) * 0.22, d.y - 0.56 - 0.05 * sin(atan(d.z, d.x) * 3.0));
  return smoothstep(0.0050, 0.0002, dot(q, q)) * 3.6;
}

/* Du feu au bleu : 0 rouge orangé, 0.25 or, 0.45 vert, 0.65 turquoise, 0.9 bleu. */
vec3 spectre(float h) { h = clamp(h, 0.0, 1.0); return vec3(smoothstep(0.48, 0.10, h), 0.10 + 0.90 * smoothstep(0.0, 0.40, h) * smoothstep(1.05, 0.62, h), 0.03 + 0.97 * smoothstep(0.38, 0.74, h)); }
/* Le chatoiement de la labradorite : des plages de fines lamelles, chacune dans son sens. Une plage ne s'allume
   que si la lumière la prend sous le bon angle, et sa couleur dépend de cet angle : elles s'éveillent quand la pierre tourne. */
vec3 jeu(vec3 p, vec3 d, vec3 l, float large) {
  vec3 s = vec3(0.0), demi = normalize(l - d);
  for (int k = 0; k < 2; k++) {
    float e = float(k); vec3 q = (p + d * (0.05 + 0.34 * e)) * (2.0 + 1.1 * e) + 11.0 * e; q += 1.3 * (vec3(bruit(q * 0.9), bruit(q * 0.9 + 9.0), bruit(q * 0.9 + 21.0)) - 0.5);
    vec3 i = floor(q), f = fract(q), id = vec3(0.0), centre = vec3(0.0); float m = 9.0, m2 = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z)), c = g + h33(i + g) - f; float dd = dot(c, c);
      if (dd < m) { m2 = m; m = dd; id = i + g; centre = c; } else if (dd < m2) m2 = dd;
    }
    vec3 h = h33(id + 71.0), n = normalize(h33(id + 7.0) - 0.5), n2 = normalize(n + 0.45 * centre);          // la plage est bombée : sa couleur glisse d'un bord à l'autre
    float a = abs(dot(n2, demi));
    float feu = smoothstep(0.42, 1.0, a) * smoothstep(0.0, 0.62, sqrt(m2) - sqrt(m)) * (0.35 + 0.9 * h.x * h.x);   // elle s'éteint en douceur vers ses bords : des bords nets faisaient un vitrail
    float ton = h.y < 0.78 ? 0.46 + 0.34 * h.z : 0.10 + 0.16 * h.z;                                            // surtout vert et bleu, une plage sur cinq tire vers le feu
    ton = mix(ton, h.z, large);
    s += mix(spectre(ton + 0.6 * (a - 0.85)), vec3(0.55), 0.10) * feu * 1.35 / (1.0 + 0.5 * e);
  }
  return s;
}

/* La couleur (linéaire) de la pierre en un point : p et ng dans son repère, bord : distance à l'arête, eclat : 0 brut, 0.45 mat, 1 poli, f : numéro de facette. */
vec3 pierre(vec3 p, vec3 ng, float bord, float eclat, float f) {
  vec3 n = ng, dir = normalize(u_rot * p - vec3(0.0, 0.0, 3.4)) * u_rot, lum = u_light * u_rot;   // vecteur * matrice : retour dans le repère de la pierre
  /* Matières : 0 cristal, 1 labradorite, 2 onyx, 3 émeraude et son jardin, 4 diamant. */
  float labra = step(0.5, u_mat) - step(1.5, u_mat), onyx = step(1.5, u_mat) - step(2.5, u_mat), jardin = step(2.5, u_mat) - step(3.5, u_mat), clair = step(3.5, u_mat);
  /* Finitions : 0 poli, 1 prisme, 2 braise, 3 givre. */
  float prisme = step(0.5, u_fin) - step(1.5, u_fin), braise = step(1.5, u_fin) - step(2.5, u_fin), givre = step(2.5, u_fin), tf = u_time * u_vit;

  /* Une facette fraîchement coupée est encore mate : un satiné lisse. Pas de grain au hasard, il scintillait comme du sable. */
  float mate = 1.0 - smoothstep(0.45, 1.0, eclat);
  n = normalize(n + (vec3(bruit(p * 9.0), bruit(p * 9.0 + 13.0), bruit(p * 9.0 + 29.0)) - 0.5) * 0.10 * givre);
  if (dot(n, dir) > -0.02) n = normalize(n - dir * (dot(n, dir) + 0.03));

  float ior = mix(mix(2.05, 1.62, labra), 2.35, clair), r0 = pow((ior - 1.0) / (ior + 1.0), 2.0);
  float fres = r0 * 0.8 + 0.30 * pow(1.0 - clamp(-dot(n, dir), 0.0, 1.0), 5.0);   // retenu de côté : la table rasante restait grise de reflet
  /* Le reflet reste dans sa facette, à peine bombée : trop bombée, il coulait d'une facette à l'autre comme un film plastique. */
  vec3 nr = normalize(n + 0.10 * (p - n * dot(p, n))), refl = studio(u_rot * reflect(dir, nr)) * 0.34;

  /* La teinte change un peu du haut vers le bas de la pierre, comme dans les vraies. */
  vec3 teinte = mix(u_c2, u_c1, smoothstep(-0.55, 0.35, p.y + 0.25 * p.x)), mange = -log(clamp(teinte / pow(max(teinte.r, max(teinte.g, teinte.b)), 0.72), 0.04, 0.97)) * mix(mix(mix(0.56, 0.36, jardin), 0.30, labra), 0.10, clair);
  /* La couleur la plus vive de la teinte traverse presque sans perte : la pierre est colorée, pas assombrie. */
  float jourFond = dot(u_fond, vec3(0.3333));                               // thème clair : la pierre est posée sur du papier, elle boit plus de lumière
  refl *= mix(vec3(1.0), teinte / max(teinte.r, max(teinte.g, teinte.b)), 0.45 + 0.45 * min(1.0, jourFond));
  vec3 col = vec3(0.0);
  if (onyx < 0.5) {
    vec3 o = p, d = refract(dir, n, 1.0 / ior), T = (1.0 - fres) * exp(-mange * 1.5 * jourFond); float feu = 0.030 + 0.110 * prisme + 0.022 * clair;
    for (int b = 0; b < ${REBONDS}; b++) {
      float t = 9.0; vec3 pn = vec3(0.0, 1.0, 0.0);
      for (int i = 0; i < ${PLANS}; i++) { if (i >= u_np) break; vec4 q = u_pl[i]; float k = dot(q.xyz, d); if (k > 1e-4) { k = (q.w - dot(q.xyz, o)) / k; if (k < t) { t = k; pn = q.xyz; } } }
      t = max(t, 0.0); vec3 mi = o + d * t * 0.5; o += d * t; T *= exp(-mange * t);
      /* Jardin : les givres d'une émeraude, des voiles clairs qui flottent dedans. */
      if (jardin > 0.5) { float g = smoothstep(0.60, 0.92, bruit(mi * vec3(5.0, 9.0, 5.0) + 3.0)) * (0.4 + 0.6 * bruit(mi * 23.0)); col += T * teinte * g * 0.55; T *= 1.0 - 0.35 * g; }
      col += mix(vec3(dot(T, vec3(0.3333))), T, 0.25) * braise * (1.0 + 0.3 * labra) * vec3(2.3, 0.42, 0.05) * exp(-dot(mi, mi) * 10.0) * t * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(tf * 1.3 - dot(mi, mi) * 5.0), 2.0));
      float poli = length(pn) - 1.0; pn /= poli + 1.0;                        // la longueur du plan porte l'éclat de sa facette
      if (poli < 0.3) { col += T * teinte * (0.10 + 0.30 * max(dot(-pn, lum), 0.0) + 0.16 * bruit(o * 9.0)); T *= 0.35; }
      float c = dot(d, pn), s2 = ior * ior * (1.0 - c * c), F = 1.0;
      if (s2 < 1.0) {
        F = r0 + (1.0 - r0) * pow(1.0 - sqrt(1.0 - s2), 5.0);
        for (int k = 0; k < 3; k++) {                                            // rouge, vert, bleu sortent chacun sous leur angle
          vec3 r = refract(d, -pn, ior * (1.0 + feu * (float(k) - 1.0))); if (dot(r, r) < 0.5) r = refract(d, -pn, ior);
          col += T * (1.0 - F) * vec3(k == 0, k == 1, k == 2) * (studio(u_rot * r) + lampes(u_rot * r));
        }
      }
      T *= F; if (max(T.r, max(T.g, T.b)) < 0.02) break;
      d = reflect(d, pn);
    }
    col *= mix(vec3(1.0), teinte / max(teinte.r, max(teinte.g, teinte.b)), min(1.0, 1.25 * jourFond));
    col += T * teinte * 0.35;                                                 // ce qui tourne encore dedans
    if (labra > 0.5) { vec3 dd = refract(dir, n, 1.0 / ior); float lait = bruit(p * 2.6 + dd * 0.6); col = col * 0.62 + mix(u_core, u_c2, 0.30 + 0.4 * lait) * (0.05 + 0.16 * max(dot(n, lum), 0.0)) + jeu(p, dd, lum, prisme) * (1.0 + 0.5 * prisme); }
  } else {
    /* Onyx : opaque. Un noir profond, des bandes blanches bien droites, et tout le reste est du reflet. */
    float y = dot(p, vec3(0.34, 0.90, 0.26)) + 0.035 * bruit(p * 2.2) + 0.008 * bruit(p * 14.0);
    float bande = smoothstep(0.050, 0.040, abs(y - 0.13)) + 0.75 * smoothstep(0.014, 0.008, abs(y - 0.24)) + 0.5 * smoothstep(0.009, 0.004, abs(y + 0.02)) + 0.30 * smoothstep(0.022, 0.012, abs(y + 0.34));
    vec3 corps = mix(u_core * 0.35 + vec3(0.002), u_c1 * (0.55 + 0.25 * bruit(p * vec3(6.0, 26.0, 6.0))), clamp(bande, 0.0, 1.0));
    col = corps * (0.16 + 0.95 * max(dot(n, lum), 0.0)); fres = 0.055 + 0.945 * pow(1.0 - clamp(-dot(n, dir), 0.0, 1.0), 5.0); refl *= 1.15;
  }
  /* Prisme : une fine pellicule irise la surface. Mate, la facette ne renvoie qu'une lueur diffuse. */
  refl *= mix(vec3(1.0), 0.8 + 2.0 * spectre(dot(n, dir) * 1.6 + f * 0.071 + tf * 0.03), prisme * 0.9);
  vec3 poudre = mix(teinte, vec3(1.0), 0.22) * (0.10 + 0.42 * max(dot(n, lum), 0.0));
  col = mix(col + refl * fres, col * 0.50 + poudre * 0.62, mate * 0.74);
  col *= 0.62 + 0.70 * max(dot(n, lum), 0.0);                                // chaque facette prend le jour selon son orientation : le relief se lit sans reflet blanc

  /* L'arête : un fil de lumière d'un pixel, là où deux facettes se rejoignent. */
  col += mix(teinte, vec3(1.0), 0.6) * (1.0 - smoothstep(0.35 * u_pix, 1.5 * u_pix, bord)) * (0.01 + 0.05 * max(dot(n, lum), 0.0)) * eclat * (1.0 - 0.6 * onyx);

  /* Givre : un voile blanc qui part des arêtes, et des paillettes. */
  float voile = givre * clamp(0.10 + 0.55 * smoothstep(0.16, 0.0, bord + 0.10 * bruit(p * 14.0)) + 0.25 * bruit(p * 5.0), 0.0, 1.0);
  col = mix(col, vec3(0.50, 0.64, 0.76) * (0.35 + 0.75 * max(dot(n, lum), 0.0)), voile);
  col += givre * vec3(0.9, 0.97, 1.0) * step(0.985, h3(floor(p * 110.0) + 5.0)) * pow(max(sin(tf * 2.1 + 40.0 * h3(floor(p * 110.0))), 0.0), 6.0) * 2.2;

  /* La peau du bloc : de la roche, où la couleur affleure en veines. Elle disparaît à mesure que les facettes l'entament. */
  if (eclat < 0.44) {
    vec3 q = p * 5.0, nb = normalize(ng + 1.1 * (vec3(bruit(q), bruit(q + 17.0), bruit(q + 31.0)) - 0.5) + 0.6 * (vec3(bruit(q * 4.0), bruit(q * 4.0 + 7.0), bruit(q * 4.0 + 13.0)) - 0.5));
    float grain = 0.6 * bruit(p * 11.0) + 0.4 * bruit(p * 34.0), jour = 0.10 + 0.95 * max(dot(nb, lum), 0.0) + 0.16 * max(dot(nb, vec3(0.7, 0.2, -0.3) ), 0.0);
    float veine = pow(1.0 - abs(2.0 * bruit(p * 2.6 + 5.0) - 1.0), 7.0);
    vec3 roche = mix(vec3(0.105, 0.098, 0.092), teinte * 0.34, 0.30 + 0.35 * bruit(p * 1.9)) * (0.45 + 0.9 * grain) * jour;
    roche += teinte * veine * (0.05 + 0.55 * jour);
    col = mix(roche, col, smoothstep(0.02, 0.44, eclat));
  }

  return col;
}
/* De la lumière à l'écran : les blancs s'écrasent en douceur, comme sur une pellicule. */
vec3 ecran(vec3 c) { return pow(clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0), vec3(0.4545)); }
`, FRAG = TETE + COMMUN + `
uniform float u_charge; varying vec3 v_n; varying vec3 v_o; varying vec3 v_etat;
void main() {
  vec3 col = pierre(v_o, normalize(v_n), v_etat.x, clamp(v_etat.y, 0.0, 1.0), floor(v_etat.z + 0.5));
  /* L'objectif de la semaine allume la pierre. */
  col *= mix(0.72, 1.18, u_charge);
  gl_FragColor = vec4(ecran(col), 1.0);
}`;

  /* ---------- Des facettes aux triangles ---------- */
  /* Un éventail depuis le milieu de chaque facette : la distance à l'arête s'en déduit d'elle-même. Les plans du rondiste
     dessinent le contour mais ne servent pas au trajet de la lumière : trop fins pour y changer quelque chose. */
  /* D'où on regarde chaque taille (radians au-dessus de l'horizon, dans l'ordre de js/taille.js) : assez pour voir la table, assez
     peu pour garder la silhouette et la pointe. Trop haut, toutes les pierres se ressemblaient et paraissaient écrasées. */
  const VUES = [.27, .28, .32, .30, .35, .14, .29, .27, .25, .33, .28, .29, .35, .28, .30, .38];
  function maille(forme, poli) {
    const P = Taille.etat(forme, poli), S = Taille.solide(P), out = []; let R2 = 1; S.forEach(x => x.p.forEach(p => { R2 = Math.max(R2, p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); })); const k = 1 / Math.sqrt(R2);
    for (const { i, n, p } of S) {
      const m = [0, 1, 2].map(j => p.reduce((a, q) => a + q[j], 0) / p.length), e = P[i].eclat;
      p.forEach((a, j) => { const b = p[(j + 1) % p.length], u = b.map((x, q) => x - a[q]), l = Math.hypot(...u), w = m.map((x, q) => x - a[q]), s = (w[0] * u[0] + w[1] * u[1] + w[2] * u[2]) / l, h = Math.sqrt(Math.max(0, w[0] * w[0] + w[1] * w[1] + w[2] * w[2] - s * s));
        for (const [q, x] of [[m, h], [a, 0], [b, 0]]) out.push(q[0] * k, q[1] * k, q[2] * k, n[0], n[1], n[2], x * k, e, i); });
    }
    const L = P.filter(x => !x.rond).slice(0, PLANS).map(x => ({ ...x, d: x.d * k }));
    /* Le milieu de ce qu'on voit, quel que soit le tour de la pierre : elle reste au centre de son cadre, sans tanguer. */
    const vue = VUES[forme] === undefined ? VUES[0] : VUES[forme], c = Math.cos(vue), q = Math.sin(vue); let h = -9, b = 9; S.forEach(x => x.p.forEach(p => { const r = Math.hypot(p[0], p[2]) * q; h = Math.max(h, p[1] * c + r); b = Math.min(b, p[1] * c - r); }));
    return { d: new Float32Array(out), n: out.length / 9, pl: plansDe(L), np: L.length, vue, haut: -(h + b) / 2 * k };
  }

  /* ---------- Le moteur : un contexte pour toutes les pierres ---------- */
  const TAILLE = 720;
  /* Finesse du dessin. On vise un peu plus fin que l'écran (les facettes n'ont plus d'escaliers) ; si le téléphone ne suit
     pas, on descend par paliers et on y reste : une pierre fluide vaut mieux qu'une pierre fine qui saccade. */
  const FIN = 1.35;
  let finesse = FIN, depart = FIN, lentes = 0, bonnes = 0, reprises = 0, avant = 0;
  function mesure(ms) {
    if (window.lumierePierre.fine) return;
    const dt = avant ? ms - avant : 0; avant = ms; if (dt > 1500) return;
    if (dt > 42) { lentes += dt > 90 ? 3 : 1; bonnes = 0; } else { lentes = Math.max(0, lentes - 0.25); if (dt < 22) bonnes++; }
    if (lentes > 7 && finesse > 0.3) { finesse *= 0.72; lentes = 0; }
    else if (bonnes > 500 * Math.pow(2, reprises) && finesse < 1) { bonnes = 0; reprises++; finesse = Math.max(finesse, Math.min(finesse / 0.72, etalonne(R))); }   // un ralentissement passager ne condamne pas la pierre au flou : on remesure, de plus en plus rarement
  }
  let R = undefined, R0 = 0;       // R undefined : pas encore tenté, null : indisponible ; R0 : le combientième contexte
  /* La lumière demande un gros programme. Le préparer d'un coup figeait la page à l'ouverture : la carte graphique s'en
     charge pendant que la page vit, et la pierre n'apparaît qu'une fois prête. À chaque image, `pret()` dit où on en est ;
     il lève une erreur si le programme est refusé. `branche(pr, tampon)` règle les attributs, une fois. */
  function programme(gl, vert, frag, branche) {
    const pr = gl.createProgram(), par = gl.getExtension("KHR_parallel_shader_compile"); let etat = 0, borne = null, essai = null;
    const sh = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].map(([type, src]) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); return x; });
    gl.linkProgram(pr);
    return function pret() {
      if (etat === 2) return true;
      if (gl.isContextLost()) return false;
      if (etat === 0) {
        if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(sh.map(x => gl.getShaderInfoLog(x)).join(" ") + gl.getProgramInfoLog(pr));
        gl.useProgram(pr); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
        /* Un premier dessin, jamais montré : c'est lui qui fait construire le programme pour de bon. */
        essai = gl.createBuffer(); branche(pr, essai);
        borne = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; gl.flush(); etat = 1; return false;
      }
      if (borne && gl.clientWaitSync(borne, 0, 0) === gl.TIMEOUT_EXPIRED) return false;
      if (borne) gl.deleteSync(borne);
      gl.deleteBuffer(essai); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); etat = 2; return true;
    };
  }
  const toile = cv => { const o = { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false }; return cv.getContext("webgl2", o) || cv.getContext("webgl", o); };
  function moteur() {
    if (R !== undefined) return R;
    R = null;
    try {
      const cv = document.createElement("canvas"); cv.width = cv.height = TAILLE;
      const gl = toile(cv); if (!gl) return R;
      const r = { gl, cv, U: {}, n: (R0 += 1), va: false };
      /* Une vraie pierre en petit : elle rode le programme, puis donne la vitesse du téléphone. */
      r.essai = c => { const { U } = r, m = maille(0, 1); gl.bufferData(gl.ARRAY_BUFFER, m.d, gl.STATIC_DRAW); gl.uniformMatrix3fv(U.u_rot, false, rotation(0.46, 0.3)); gl.uniform1f(U.u_scale, 0.94); gl.uniform1f(U.u_haut, 0); gl.uniform1f(U.u_pix, 0.02); gl.uniform4fv(U.u_pl, m.pl); gl.uniform1i(U.u_np, m.np); gl.uniform3f(U.u_light, -0.42, 0.62, 0.66); gl.uniform1f(U.u_charge, 1); teinte(gl, U, palette(document.documentElement)); gl.viewport(0, 0, c, c); r.nb = m.n; gl.drawArrays(gl.TRIANGLES, 0, m.n); };
      r.pret = programme(gl, VERT, FRAG, (pr, b) => {
        const attr = [["a_pos", 3, 0], ["a_nrm", 3, 12], ["a_etat", 3, 24]].map(([nom, n, off]) => { const loc = gl.getAttribLocation(pr, nom); gl.enableVertexAttribArray(loc); return [loc, n, off]; });
        r.lie = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); attr.forEach(([loc, n, off]) => gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 36, off)); };
        ["u_rot", "u_scale", "u_haut", "u_pl", "u_np", "u_pix", "u_c1", "u_c2", "u_c3", "u_core", "u_fond", "u_light", "u_time", "u_charge", "u_fin", "u_vit", "u_mat"].forEach(k => { r.U[k] = gl.getUniformLocation(pr, k); });
        r.lie(b); r.essai(ESSAI);
      });
      cv.addEventListener("webglcontextlost", e => { e.preventDefault(); R = null; });
      cv.addEventListener("webglcontextrestored", () => { R = undefined; });
      R = r;
    } catch (e) { R = null; }
    return R;
  }
  /* Le moteur s'il peut dessiner, sinon null : à redemander à l'image suivante. */
  function pret() {
    const r = moteur(); if (!r || r.va) return r;
    try { r.va = r.pret(); } catch (e) { renonce(e.message); }
    if (r.va) finesse = etalonne(r);
    return r.va ? r : null;
  }
  /* Combien de temps coûte une petite pierre ? On en déduit la finesse de départ, au lieu de saccader pour la trouver.
     `window.PIERRE_FINE` la force au maximum (captures d’écran). */
  const ESSAI = 128, BUDGET = 11;
  function etalonne(r) {
    const { gl } = r, px = new Uint8Array(4), b = gl.createBuffer(); r.lie(b); r.essai(ESSAI);
    const tour = plein => { const t = performance.now(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (plein) gl.drawArrays(gl.TRIANGLES, 0, r.nb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    tour(true); const vide = tour(false), ms = Math.max(0.2, Math.min(tour(true), tour(true)) - vide);   // l'aller-retour vers la carte graphique ne compte pas
    gl.deleteBuffer(b); depart = Math.min(FIN, Math.max(0.3, ESSAI * Math.sqrt(BUDGET / ms) / 380));
    return window.lumierePierre.fine ? FIN : depart;
  }
  /* Le programme est refusé : la sphère CSS revient, rien ne casse. */
  function renonce(mot) { console.error("Pierre 3D, webgl : " + mot); R = null; pierres.forEach(p => { p.cv.remove(); p.el.classList.remove("pierre-3d"); delete p.el.__pierre; tailles.unobserve(p.el); visibles.unobserve(p.el); }); pierres.clear(); }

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
      c3: couleur(v("--gem-3"), [0.91, 0.65, 0.3]), core: couleur(v("--gem-core"), [0.08, 0.25, 0.24]), fond: couleur(v("--bg"), [0.03, 0.04, 0.04]),
      forme: parseInt(v("--gem-forme"), 10) || 0, fin: parseInt(v("--gem-finition"), 10) || 0, matiere: parseInt(v("--gem-matiere"), 10) || 0
    };
  }

  /* Couleurs, matière et finition, envoyées au programme en lumière linéaire. */
  function teinte(gl, U, pal) {
    for (const [k, c] of [["u_c1", pal.c1], ["u_c2", pal.c2], ["u_c3", pal.c3], ["u_core", pal.core], ["u_fond", pal.fond]]) gl.uniform3fv(U[k], c.map(x => Math.pow(x, 2.2)));
    gl.uniform1f(U.u_mat, pal.matiere); gl.uniform1f(U.u_fin, pal.fin); gl.uniform1f(U.u_vit, calme() ? 0.35 : 1);   // mouvement réduit : les finitions battent plus lentement
  }
  const plansDe = L => { const pl = new Float32Array(PLANS * 4); L.forEach((x, i) => { const f = 1 + x.eclat; pl.set([x.n[0] * f, x.n[1] * f, x.n[2] * f, x.d * f], i * 4); }); return pl; };
  /* La même lumière pour la pierre ouverte du Suivi (js/strates.js). */
  window.lumierePierre = { fine: !!window.PIERRE_FINE, depart: () => window.lumierePierre.fine ? FIN : depart, finesse: () => finesse, toile, programme, TETE, COMMUN, uniformes: ["u_rot", "u_pl", "u_np", "u_pix", "u_c1", "u_c2", "u_c3", "u_core", "u_fond", "u_light", "u_time", "u_fin", "u_vit", "u_mat"], teinte, plansDe, PLANS };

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

  /* La grande pierre, sous une fenêtre ouverte, attend sans rien coûter. On regarde deux fois par seconde ce que le doigt
     toucherait à sa place ; la première image se dessine toujours. */
  function cachee(p, t) {
    if (!p.montree || !p.el.classList.contains("op-gem-hero")) return false;
    if (t > (p.regard || 0)) { p.regard = t + 0.45; const q = p.el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, e = y > 0 && y < innerHeight ? document.elementFromPoint(x, y) : null; p.sous = !!e && !e.contains(p.el) && !p.el.contains(e) && !e.closest(".view"); }
    return p.sous;
  }
  function dessine(p, t) {
    const { el, cv, w } = p;
    if (!w || !p.vu || p.montree && typeof enVoyage === "function" && enVoyage() || cachee(p, t)) return;
    const r = pret(); if (!r) return;
    /* Au repos elle tourne lentement : 30 images par seconde. Sous le doigt ou pendant le polissage : toutes. */
    if (t - p.fait < 0.03 && !el.classList.contains("touche") && (p.poli === undefined || p.poli === nombre(el, "--poli", 1))) return;
    p.fait = t;
    const s = Math.min(TAILLE, Math.round(w * Math.min(window.devicePixelRatio || 1, 2) * finesse));
    if (cv.width !== s || cv.height !== s) cv.width = cv.height = s;   // un canvas neuf fait 300x150 : la largeur seule ne suffit pas
    const { gl, U } = r;
    /* La lampe suit le reflet que le doigt déplace (--gx, --gy) : elle glisse vers sa cible, sans saut. */
    const gx = nombre(el, "--gx", 30), gy = nombre(el, "--gy", 24);
    p.lx += ((gx - 50) / 50 - p.lx) * 0.12; p.ly += ((50 - gy) / 50 - p.ly) * 0.12;
    const L = [p.lx, p.ly, 0.62], ll = Math.hypot(...L);
    const vit = calme() ? 0.07 : 0.28, but = nombre(el, "--poli", 1), pal = p.pal;
    const tilt = nombre(el, "--rx", 0) * Math.PI / 180 * 0.4;
    /* --poli : éclat à atteindre (1 par défaut) ; --poli-de : d'où partir, pour voir la pierre se tailler. */
    if (p.poli === undefined) { p.poli = nombre(el, "--poli-de", but); p.depuis = t + nombre(el, "--poli-attente", 0.9); }
    if (t > p.depuis || p.poli === but) p.poli += Math.sign(but - p.poli) * Math.min(Math.abs(but - p.poli), Math.max(0.0015, Math.abs(but - p.poli) * 0.025));
    const cle = r.n + "|" + pal.forme + "|" + Math.round(p.poli * 400);
    if (p.cle !== cle) { p.cle = cle; p.m = maille(pal.forme, p.poli); if (p.ctxn !== r.n) { p.ctxn = r.n; p.buf = gl.createBuffer(); } gl.bindBuffer(gl.ARRAY_BUFFER, p.buf); gl.bufferData(gl.ARRAY_BUFFER, p.m.d, gl.DYNAMIC_DRAW); }
    gl.viewport(0, 0, s, s); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(U.u_rot, false, rotation(p.m.vue + tilt, t * vit + p.phase)); gl.uniform1f(U.u_haut, p.m.haut);
    gl.uniform1f(U.u_scale, 0.94); gl.uniform1f(U.u_pix, 2 / (s * 0.94));
    gl.uniform4fv(U.u_pl, p.m.pl); gl.uniform1i(U.u_np, p.m.np); teinte(gl, U, pal);
    gl.uniform3f(U.u_light, L[0] / ll, L[1] / ll, L[2] / ll);
    gl.uniform1f(U.u_time, t);
    gl.uniform1f(U.u_charge, el.classList.contains("op-gem-hero") ? nombre(el, "--charge", 0.5) : 1);
    r.lie(p.buf); gl.drawArrays(gl.TRIANGLES, 0, p.m.n);
    p.ctx.clearRect(0, 0, s, s);
    p.ctx.drawImage(r.cv, 0, TAILLE - s, s, s, 0, 0, s, s);
    if (!p.montree) { p.montree = true; if (cv.animate) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }); }
  }

  function boucle(ms) {
    if (!document.hidden) {
      if (R && R.va && [...pierres].some(p => p.vu && p.w)) mesure(ms); else avant = 0;
      pierres.forEach(p => {
        if (!p.el.isConnected) { pierres.delete(p); tailles.unobserve(p.el); visibles.unobserve(p.el); delete p.el.__pierre; if (p.buf && R && p.ctxn === R.n) R.gl.deleteBuffer(p.buf); return; }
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
