/* =========================================================
   Ciselé — ton année en étapes, la scène 3D : la caméra part de ta pierre vue de dehors, entre dedans, s'arrête devant chaque
   chiffre (un cristal par séance autour), puis ressort : la pierre entière, tes séances allumées dedans.
   js/bilan.js commande : il dit à chaque image où en est la caméra. Chargée à l'ouverture, après le moteur (window.TROIS).
   ========================================================= */
window.monterBilan = (() => {

const LUMIERE = `
uniform vec3 u_c1, u_c2, u_c3, u_core;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 studio(vec3 d) {
  vec3 L = normalize(vec3(-0.42, 0.62, 0.66)); float a = atan(d.z, d.x);
  vec3 c = mix(u_core * 0.22, mix(u_c2, u_core, 0.5) * 0.5, d.y * 0.5 + 0.5);
  c += u_c1 * (pow(max(cos(a * 3.0 + 0.6), 0.0), 4.0) * 1.9 + smoothstep(0.25, 0.95, d.y) * 1.3);
  c += u_c2 * (pow(max(cos(a * 2.0 - 1.9), 0.0), 6.0) * 1.8 + smoothstep(-0.1, -0.95, d.y) * 0.9);
  c += u_c3 * pow(max(dot(d, normalize(vec3(-0.6, 0.15, 0.78))), 0.0), 7.0) * 1.8;
  float l = max(dot(d, L), 0.0); return c + vec3(1.0, 0.98, 0.94) * (pow(l, 12.0) * 1.1 + pow(l, 140.0) * 3.0);
}`;
const LONG = 66;
let T = null, g0 = 5; const alea = () => (g0 = g0 * 16807 % 2147483647) / 2147483647;
const chemin = (s, v = new T.Vector3()) => v.set(Math.sin(s * 8.5) * 2.2, Math.sin(s * 6.3 + .9) * 2.4, 6 - s * LONG);

/* Courbe qui passe par chaque point sans jamais repartir en arrière (Fritsch et Carlson). */
function monotone(X, Y) {
  const n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => { x = Math.min(X[n - 1], Math.max(X[0], x)); let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t; return Y[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + Y[i + 1] * (-2 * t3 + 3 * t2) + h * m[i + 1] * (t3 - t2); };
}

/* mois : [{ nom, seances: [{ record }] }] ; arrets : [{ cle, texte, large, s }] le long du chemin (sans texte : un arrêt vide) ; sortie : la
   caméra peut ressortir ; couleurs : c1, c2, c3 et cœur (0 à 1) ; faces : la pierre de l'utilisateur (Strates.facettes).
   Rend { rendre(u, vitesse, maintenant, dt), cache(k, oui), image(l, h, k), detruire() } ; u : 0 dehors, 1 à n devant chaque chiffre, n + 1 dehors. */
return async function monterBilan(canvas, { mois, arrets, sortie = true, couleurs, faces, auPerdu = () => {} }) {
  T = window.TROIS; g0 = 5; await document.fonts.load("200px Anton").catch(() => {});
  const rendu = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); rendu.toneMapping = T.NoToneMapping; rendu.outputColorSpace = "srgb-linear";
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(70, 1, .05, 700); scene.background = new T.Color(0x070909);
  const C = couleurs.map(c => new T.Vector3(...c));
  const com = { u_c1: { value: C[0] }, u_c2: { value: C[1] }, u_c3: { value: C[2] }, u_core: { value: C[3] }, u_time: { value: 0 }, u_brume: { value: 1 }, u_fond: { value: new T.Vector3(.027, .036, .036) } };

  /* ---------- Un cristal : prisme à six pans, pointe taillée, arêtes claires ---------- */
  function cristal() {
    const P = [], B = [], F = []; let f = 0; const c = (i, r, y) => [Math.cos(i * Math.PI / 3) * r, y, Math.sin(i * Math.PI / 3) * r];
    const tri = (a, b, d, vis, f) => { const L = (p, q, r) => { const u = new T.Vector3(...q).sub(new T.Vector3(...p)), w = new T.Vector3(...r).sub(new T.Vector3(...p)); return u.cross(w).length(); }; const S2 = L(a, b, d), l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), H = [S2 / l(b, d), S2 / l(d, a), S2 / l(a, b)]; [a, b, d].forEach((p, k) => { P.push(...p); B.push(...[0, 1, 2].map(i => vis[i] ? (i === k ? H[i] : 0) : 9)); F.push(f); }); };
    for (let i = 0; i < 6; i++, f++) { const a = c(i, .30, 0), b = c(i + 1, .30, 0), a2 = c(i, .27, .72), b2 = c(i + 1, .27, .72); tri(a, a2, b2, [true, false, true], f); tri(a, b2, b, [true, false, false], f); }
    for (let i = 0; i < 6; i++, f++) tri(c(i, .27, .72), [.03, 1.08, .02], c(i + 1, .27, .72), [true, true, true], f);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("a_bord", new T.BufferAttribute(new Float32Array(B), 3)); g.setAttribute("a_face", new T.BufferAttribute(new Float32Array(F), 1)); g.computeVertexNormals(); return g;
  }
  const matCristal = new T.ShaderMaterial({ uniforms: com, side: T.DoubleSide,
    vertexShader: `attribute vec3 a_bord; attribute float a_face; attribute vec4 a_inst; varying vec3 v_w, v_n, v_b; varying float v_f, v_y; varying vec4 v_i; uniform float u_time;
      void main() { vec4 w = instanceMatrix * vec4(position, 1.0); v_w = w.xyz; v_n = normalize(mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))); v_b = a_bord; v_f = a_face; v_i = a_inst; v_y = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; ${LUMIERE} uniform float u_time, u_brume; uniform vec3 u_fond; varying vec3 v_w, v_n, v_b; varying float v_f, v_y; varying vec4 v_i;
      void main() {
        vec3 n = normalize(v_n), d = v_w - cameraPosition; float dist = length(d); vec3 v = d / dist; if (dot(n, v) > 0.0) n = -n;
        float gr = floor(v_i.x * 997.0 + 0.5) / 997.0, g = floor(v_f + 0.5) + floor(gr * 370.0), fres = pow(1.0 - clamp(dot(n, -v), 0.0, 1.0), 3.0) * 0.8 + 0.10; vec3 n2 = normalize(vec3(sin(g * 2.399), -0.4 - 0.6 * hash(g), cos(g * 2.399)));
        vec3 e = studio(reflect(refract(v, n, 0.64), n2)), r = studio(reflect(v, n));
        vec3 teinte = mix(vec3(1.0), mix(u_c1, u_c2, hash(floor(gr * 90.0))) * 1.3 + 0.12, 0.55), col = e * teinte * (0.55 + 0.6 * hash(g + 3.0)) * (1.0 - fres) + r * fres;
        float feu = v_i.y, or_ = v_i.z; col *= mix(0.16, 1.0, feu);
        vec3 lueur = mix(mix(u_c1, u_c2, hash(floor(gr * 50.0) + 3.0)), vec3(1.0, 0.70, 0.26), or_);
        col = mix(col, dot(col, vec3(0.3, 0.5, 0.2)) * vec3(1.55, 1.02, 0.40) + vec3(0.26, 0.14, 0.02), or_);
        col += lueur * feu * (0.10 + 0.55 * smoothstep(0.35, 1.08, v_y)) * (0.75 + 0.25 * sin(u_time * 1.4 + v_i.x * 40.0));
        float b = min(v_b.x, min(v_b.y, v_b.z)); col += mix(lueur, vec3(1.0), 0.55) * (1.0 - smoothstep(0.0, 0.016, b)) * mix(0.10, 0.55, feu);
        col *= mix(0.25, 1.0, smoothstep(0.0, 0.5, v_y)); col = col / (1.0 + col * 0.25);
        float k = 1.0 - exp(-pow(dist * 0.052, 2.0)); col = mix(col, u_fond, k * u_brume); gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }` });
  const toutes = mois.flatMap((m, i) => m.seances.map((x, k) => ({ ...x, s: .055 + .90 * (i + (k + .5) / m.seances.length) / mois.length }))), PETITS = 1150, N = toutes.length + PETITS;
  const geo = cristal(), inst = new Float32Array(N * 4), grotte = new T.InstancedMesh(geo, matCristal, N), Mx = new T.Matrix4(), q = new T.Quaternion(), haut = new T.Vector3(0, 1, 0), p = new T.Vector3(), ax = new T.Vector3(), e = new T.Vector3();
  const plante = (i, s, a, r, l, w, feu, or_) => { chemin(s, p); ax.set(Math.cos(a), Math.sin(a), 0); e.copy(p).addScaledVector(ax, r); ax.negate(); ax.x += (alea() - .5) * .7; ax.y += (alea() - .5) * .7; ax.z += (alea() - .35) * .9; ax.normalize(); q.setFromUnitVectors(haut, ax); Mx.compose(e, q, new T.Vector3(w, l, w)); grotte.setMatrixAt(i, Mx); inst.set([alea(), feu, or_, 0], i * 4); };
  toutes.forEach((x, i) => plante(i, x.s, i * 2.399, 2.75 + alea() * .35, x.record ? 1.75 : 1.05 + alea() * .55, x.record ? 1.25 : .78 + alea() * .4, 1, x.record ? 1 : 0));
  for (let i = 0; i < PETITS; i++) plante(toutes.length + i, -.05 + 1.27 * i / PETITS, i * 2.399 + alea(), 3.0 + alea() * .9, .9 + alea() * 1.3, .9 + alea() * 1.1, 0, 0);
  geo.setAttribute("a_inst", new T.InstancedBufferAttribute(inst, 4)); grotte.frustumCulled = false; scene.add(grotte);

  /* ---------- Les chiffres : taillés dans la même matière ---------- */
  const matTexte = map => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...com, u_map: { value: map }, u_op: { value: 0 }, u_r: { value: 1 } },
    vertexShader: "varying vec2 v_u; varying vec3 v_w; void main() { v_u = uv; vec4 w = modelMatrix * vec4(position, 1.0); v_w = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `precision highp float; ${LUMIERE} uniform sampler2D u_map; uniform float u_op, u_r, u_time; varying vec2 v_u; varying vec3 v_w;
      void main() {
        float a = texture2D(u_map, v_u).r; if (a < 0.02) discard; vec3 v = normalize(v_w - cameraPosition);
        /* Des facettes : un pavage de triangles, chacun avec sa propre inclinaison. */
        vec2 q = vec2(v_u.x * u_r, v_u.y) * 3.2; q = vec2(q.x - q.y * 0.5, q.y * 0.92); vec2 c = floor(q), f = fract(q); float t = step(1.0, f.x + f.y), id = c.x * 7.0 + c.y * 31.0 + t * 3.0;
        vec3 n = normalize(vec3(hash(id) - 0.5, hash(id + 5.0) - 0.5, 1.5)); vec3 g = studio(reflect(refract(v, n, 0.66), normalize(vec3(sin(id), -0.8, cos(id)))));
        float bd = min(min(f.x, f.y), abs(1.0 - f.x - f.y)); vec3 col = mix(vec3(0.93, 0.98, 0.97), g * 0.55 + vec3(0.42, 0.62, 0.60), 0.50); col += (1.0 - smoothstep(0.0, 0.035, bd)) * 0.16;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), smoothstep(0.35, 0.65, a) * u_op);
      }` });
  const plaques = arrets.map(({ texte, s, large = 2.35 }, i) => { if (!texte) return null;
    const c = document.createElement("canvas"), x = c.getContext("2d"), H = 360; x.font = `${H}px Anton`; const w = Math.ceil(x.measureText(texte).width) + 40; c.width = w; c.height = Math.round(H * 1.16); x.font = `${H}px Anton`; x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; x.textAlign = "center"; x.fillText(texte, w / 2, H * .99);
    const map = new T.CanvasTexture(c); map.anisotropy = 8; const r = c.width / c.height, L = Math.min(large, 1.75 * r), o = new T.Mesh(new T.PlaneGeometry(L, L / r), matTexte(map)); o.material.uniforms.u_r.value = r;
    chemin(s, o.position); const av = chemin(s - 5 / LONG); o.lookAt(av); o.renderOrder = 5; scene.add(o); return { o, i, vu: 1, but: 1 };
  });

  /* ---------- La pierre qui contenait tout ---------- */
  const pierre = (() => {
    /* a_bord : la distance à chaque vraie arête ; 9 pour celles qui coupent une même facette. */
    const P = [], B = [], I = [], nom = (f, p, q) => f + "|" + [p, q].map(v => v.map(x => x.toFixed(3)).join()).sort().join("|"), vues = new Map(); faces.forEach(({ p, f }) => [0, 1, 2].forEach(i => { const k = nom(f, p[(i + 1) % 3], p[(i + 2) % 3]); vues.set(k, (vues.get(k) || 0) + 1); }));
    faces.forEach(({ p, f }) => { let q = p; { const u = p[1].map((x, i) => x - p[0][i]), w = p[2].map((x, i) => x - p[0][i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = [0, 1, 2].map(i => p[0][i] + p[1][i] + p[2][i]); m[1] += .75; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) q = [p[0], p[2], p[1]]; }
      const V = q.map(x => new T.Vector3(...x)), S2 = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])).length(); if (S2 < 1e-6) return; const H = [0, 1, 2].map(i => vues.get(nom(f, q[(i + 1) % 3], q[(i + 2) % 3])) > 1 ? 9 : S2 / V[(i + 1) % 3].distanceTo(V[(i + 2) % 3]));
      V.forEach((v, k) => { P.push(v.x, v.y, v.z); B.push(...[0, 1, 2].map(i => H[i] === 9 ? 9 : i === k ? H[i] : 0)); I.push(f); }); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("a_bord", new T.BufferAttribute(new Float32Array(B), 3)); g.setAttribute("a_face", new T.BufferAttribute(new Float32Array(I), 1)); g.computeVertexNormals();
    const m = new T.ShaderMaterial({ transparent: true, uniforms: { ...com, u_op: { value: 0 } },
      vertexShader: "attribute vec3 a_bord; attribute float a_face; varying vec3 v_w, v_n, v_b, v_o; varying float v_f; void main() { v_o = position; vec4 w = modelMatrix * vec4(position, 1.0); v_w = w.xyz; v_n = normalize(mat3(modelMatrix) * normal); v_b = a_bord; v_f = a_face; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `precision highp float; ${LUMIERE} uniform float u_op; varying vec3 v_w, v_n, v_b, v_o; varying float v_f;
        void main() {
          vec3 n = normalize(v_n), v = normalize(v_w - cameraPosition); float f = floor(v_f + 0.5), fres = pow(1.0 - clamp(dot(n, -v), 0.0, 1.0), 3.0) * 0.8 + 0.12; vec3 oo = v_o * 2.6; vec3 ond = 0.5 * vec3(sin(oo.y * 3.1 + oo.x * 2.0 + f), sin(oo.z * 2.7 + oo.y * 2.2 + f * 2.0), sin(oo.x * 3.3 + oo.z * 1.7 + f * 3.0)); vec3 n2 = normalize(vec3(sin(f * 2.399), -0.7 - 0.3 * hash(f), cos(f * 2.399)) + 0.42 * ond), e;
          for (int i = 0; i < 3; i++) { vec3 s = studio(reflect(refract(v, n, 1.0 / (1.62 - float(i) * 0.035)), n2)); if (i == 0) e.r = s.r; else if (i == 1) e.g = s.g; else e.b = s.b; }
          vec3 col = e * (mix(vec3(1.0), mix(u_c1, u_c2, hash(f + 7.0)) * 1.3 + 0.12, 0.55)) * (0.62 + 0.6 * hash(f + 3.0)) * (1.0 - fres) + studio(reflect(v, n)) * fres;
          float b = min(v_b.x, min(v_b.y, v_b.z)); col += (1.0 - smoothstep(0.0, 0.016, b)) * 0.42; col = col / (1.0 + col * 0.22); gl_FragColor = vec4(clamp(col, 0.0, 1.0), u_op);
        }` });
    const o = new T.Mesh(g, m), axe = new T.Group(); axe.add(o); axe.position.set(0, 12, 6 - LONG / 2); o.scale.setScalar(58); axe.rotation.x = .30; axe.visible = false; scene.add(axe); return { axe, o, m };
  })();
  /* Vue de dehors : une lumière par séance, de janvier à décembre, à sa vraie place dans la pierre. */
  const veine = (() => { const n = toutes.length, P = new Float32Array(n * 3), O = new Float32Array(n * 2); toutes.forEach((x, i) => { chemin(x.s, p); const a = i * 2.399; P.set([p.x + Math.cos(a) * 1.9, p.y + Math.sin(a) * 3.4, p.z], i * 3); O.set([x.record ? 1 : 0, i / n], i * 2); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("a_or", new T.BufferAttribute(O, 2));
    const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { u_op: { value: 0 }, u_dpr: { value: 1 }, u_time: com.u_time },
      vertexShader: "attribute vec2 a_or; uniform float u_dpr, u_op, u_time; varying float v_or, v_a; void main() { v_or = a_or.x; v_a = smoothstep(a_or.y, a_or.y + 0.15, u_op * 1.15) * (0.8 + 0.2 * sin(u_time * 2.0 + a_or.y * 90.0)); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_PointSize = u_dpr * mix(8.0, 15.0, v_or); }",
      fragmentShader: "precision highp float; varying float v_or, v_a; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, k = exp(-d * d * 14.0) + 0.35 * exp(-d * d * 3.5) * (1.0 - d); if (d > 1.0) discard; gl_FragColor = vec4(mix(vec3(0.72, 1.0, 0.92), vec3(1.0, 0.72, 0.28), v_or) * k * v_a, 1.0); }" });
    const o = new T.Points(g, m); o.renderOrder = 20; o.frustumCulled = false; o.visible = false; scene.add(o); return o; })();
  /* Poussière dans la lumière. */
  const poudre = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xa8f0dc, size: .022, transparent: true, opacity: .55, depthWrite: false })); { const n = 620, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { chemin(-.1 + 1.15 * alea(), p); a.set([p.x + (alea() - .5) * 4, p.y + (alea() - .5) * 4, p.z], i * 3); } poudre.geometry.setAttribute("position", new T.BufferAttribute(a, 3)); scene.add(poudre); }

  /* ---------- Les arrêts ---------- */
  const n = arrets.length, S = arrets.map(a => a.s - 4.75 / LONG), avance = n > 1 ? monotone(S.map((_, i) => i + 1), S) : () => S[0], C0 = C.map(c => c.clone()), OR = new T.Vector3(1, .66, .22), BLANC = new T.Vector3(.86, .95, 1);
  /* Chaque étape a sa lumière, prise dans les couleurs de la pierre : le bleu pour les tonnes, l'or pour les records. */
  const mele = (a, b, x, k = 1) => a.clone().lerp(b, x).multiplyScalar(k), DEHORS = [C0[0], C0[1]], TONS = { seances: DEHORS, tonnes: [mele(C0[0], C0[1], .85, 1.1), mele(C0[1], C0[1], 0, 1.25)], mois: [mele(C0[0], C0[0], 0, 1.3), mele(C0[1], C0[0], .75)], progres: [mele(C0[0], OR, .92, 1.05), mele(C0[1], OR, .55, .9)], serie: [mele(C0[0], BLANC, .55), mele(C0[1], BLANC, .25)], heures: [mele(C0[0], C0[1], .85, 1.1), C0[1]] };
  const ton = i => TONS[arrets[i].cle] || DEHORS;
  let larg = 0, hauteur = 0, fini = false, dernier = null; const cadre = { l: 1, h: 1 }, oeil = new T.Vector3(), vis = new T.Vector3(), dehors = new T.Vector3(), cible = new T.Vector3();
  const lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function poser(u, vit, temps) {
    const fin = u > n, w = Math.min(1, Math.max(0, u < 1 ? 1 - u : sortie ? u - n : 0)), d = Math.min(n, Math.max(1, u)), s = avance(d);        // w : 0 dedans, 1 dehors
    const rec = lisse(0, .52, w), sor = lisse(.36, 1, w), s2 = s + (-.10 - s) * rec;       // pour sortir : on recule jusqu'à l'entrée, puis on quitte la pierre
    chemin(s2, oeil); chemin(s2 + .075, vis);
    const flotte = 1 - lisse(0, .3, w); oeil.x += Math.sin(temps * .43) * .13 * flotte; oeil.y += Math.sin(temps * .31 + 1) * .09 * flotte;     // à l'arrêt, la caméra respire
    const recul = Math.max(150 / cam.aspect, 215) / (2 * Math.tan(24 * Math.PI / 180)), tour = (fin ? 1.32 : -.42) * lisse(.50, 1, w); dehors.set(Math.sin(tour) * recul, 30, 6 - LONG / 2 + Math.cos(tour) * recul); cible.copy(pierre.axe.position); cible.y -= 8;
    const haut2 = oeil.y + (dehors.y - oeil.y) * sor * sor; oeil.lerp(dehors, sor * sor * (1.6 - .6 * sor)); oeil.y = haut2; vis.lerp(cible, sor); cam.position.copy(oeil); cam.lookAt(vis);
    cam.fov = 70 + Math.min(16, Math.abs(vit) * 6) * (1 - sor) - 22 * sor; cam.setViewOffset(cadre.l, cadre.h, 0, cadre.h * (.075 + .055 * sor), cadre.l, cadre.h);        // l'image monte : les mots ont le bas de l'écran
    com.u_brume.value = 1 - lisse(.30, .7, w); pierre.axe.visible = w > .3; pierre.m.uniforms.u_op.value = .93 * lisse(.50, .86, w); poudre.material.opacity = .55 * (1 - sor); veine.visible = fin && w > .6; veine.material.uniforms.u_op.value = lisse(.62, 1, w); veine.material.uniforms.u_dpr.value = rendu.getPixelRatio(); grotte.visible = w < .93;
    const i = Math.min(n - 1, Math.floor(d) - 1), x = lisse(.15, .85, d - 1 - i), A = ton(i), B = ton(Math.min(n - 1, i + 1)); [0, 1].forEach(j => C[j].copy(A[j]).lerp(B[j], x).lerp(DEHORS[j], sor)); com.u_fond.value.set(.018, .024, .025).addScaledVector(C[0], .045);
    for (const p of plaques) { if (!p) continue; const { o } = p, d = o.position.distanceTo(cam.position), devant = o.position.z < cam.position.z; o.material.uniforms.u_op.value = p.vu * (devant ? lisse(.35, 1.7, d) * (1 - lisse(6.6, 10.5, d)) * (1 - lisse(0, .12, w)) : 0); o.visible = o.material.uniforms.u_op.value > .004; o.scale.setScalar(.82 + .18 * p.vu); }
  }
  const prend = (l, h) => { cadre.l = l; cadre.h = h; cam.aspect = l / h; };
  function rendre(u, vit, now, dt) {
    dernier = [u, vit, now];
    if (fini) return; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (w !== larg || h !== hauteur) { larg = w; hauteur = h; rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(w, h, false); prend(w, h); }
    com.u_time.value = now / 1000; pierre.o.rotation.y += dt * .25; for (const p of plaques) if (p) p.vu += (p.but - p.vu) * (1 - Math.exp(-dt * 7));
    poser(u, vit, now / 1000); rendu.render(scene, cam);
  }
  /* Une étape, à la taille voulue : c'est elle qu'on partage. */
  function image(l, h, u) {
    const c = document.createElement("canvas"), avant = plaques.map(p => p?.vu); c.width = l; c.height = h; rendu.setPixelRatio(1); rendu.setSize(l, h, false); prend(l, h); plaques.forEach(p => { if (p) p.vu = 1; }); poser(u, 0, com.u_time.value); veine.material.uniforms.u_dpr.value = l / 390; rendu.render(scene, cam);
    c.getContext("2d").drawImage(canvas, 0, 0); plaques.forEach((p, i) => { if (p) p.vu = avant[i]; }); larg = 0; if (dernier) rendre(...dernier, 0); return c;        // l'écran retrouve tout de suite sa vue
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!fini) { vue.detruire(); auPerdu(); } });
  const vue = { rendre, image, cache(k, oui) { const p = plaques[k - 1]; if (p) { p.but = oui ? 0 : 1; if (oui) p.vu = 0; } }, detruire() { if (fini) return; fini = true; rendu.dispose(); rendu.forceContextLoss(); } };
  return vue;
};
})();
