/* =========================================================
   Carat — ta salle, en 3D : un décor en coupe où chaque objet est une donnée (js/salle.js la remplit).
   Les barres, la poulie et le râtelier portent les records, l'ardoise ceux qui se font sans charge, la plante pousse avec la
   série, une ampoule par séance de la semaine. Murs, sol, fenêtre, néon, banc, plante et coin libre se changent en les touchant.
   Chargée à la première ouverture de l'onglet « Salle », après le moteur (js/vue3d-moteur.js : window.TROIS).
   ========================================================= */
window.monterSalle = (() => {
const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Rayon et épaisseur de chaque disque, en mètres ; sa couleur est celle des compétitions (js/pave.js). */
const DISQUES = { kg: { 25: [.225, .062], 20: [.225, .054], 15: [.2, .046], 10: [.17, .038], 5: [.125, .032], 2.5: [.10, .024], 1.25: [.085, .018] }, lb: { 45: [.225, .056], 35: [.2, .048], 25: [.17, .042], 10: [.125, .032], 5: [.10, .024], 2.5: [.085, .018] } };
function toile(T, w, h, peint) { const c = document.createElement("canvas"); c.width = w; c.height = h; peint(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
let graine = 11; const alea = () => (graine = graine * 16807 % 2147483647) / 2147483647;

/* ---------- Les sols et la vue de la fenêtre : peints sur une toile, à la taille voulue (le vrai sol, ou sa vignette) ---------- */
const grain = (x, w, h, n, C, t = 2.4) => { for (let i = 0; i < n; i++) { x.fillStyle = C[Math.floor(alea() ** 1.5 * C.length)]; const s = 1 + alea() * t; x.fillRect(alea() * w, alea() * h, s, s); } };
const planches = (x, w, h, rangs, base, joint = "rgba(30,14,4,.55)") => { const H = h / rangs; for (let i = 0; i < rangs; i++) { let X = -w * (i % 2 ? .3 : .02) - alea() * w * .1; while (X < w) { const l = w * (.42 + alea() * .2), c = (alea() - .5) * 22; x.fillStyle = `rgb(${base.map(v => Math.round(v + c)).join()})`; x.fillRect(X, i * H, l, H); for (let k = 0; k < 9; k++) { const y = (i + alea()) * H; x.strokeStyle = `rgba(60,30,10,${.05 + alea() * .1})`; x.lineWidth = 1; x.beginPath(); x.moveTo(X, y); x.bezierCurveTo(X + l * .3, y + 4 * alea(), X + l * .6, y - 4 * alea(), X + l, y); x.stroke(); } x.fillStyle = joint; x.fillRect(X + l - 1.5, i * H, 1.5, H); X += l; } x.fillStyle = joint; x.fillRect(0, i * H, w, 1.5); } };
/* [fois où le motif se répète, en long et en large, rugosité, peinture] */
const SOLS = {
  gomme: [6.4, 5.6, .93, (x, w, h) => { x.fillStyle = "#1a2422"; x.fillRect(0, 0, w, h); grain(x, w, h, 5200 * w * h / 262144, ["#2b3b38", "#0f1716", "#3f6f66", "#5a6d8f", "#24312f"]); x.strokeStyle = "#0b1211"; x.lineWidth = 5; x.strokeRect(0, 0, w, h); }],
  parquet: [2.6, 2.3, .5, (x, w, h) => planches(x, w, h, 8, [176, 128, 82])],
  gazon: [3.2, 2.8, 1, (x, w, h) => { x.fillStyle = "#2c7a43"; x.fillRect(0, 0, w, h); for (let i = 0; i < 5200 * w * h / 262144; i++) { x.strokeStyle = ["#3d9a57", "#1f6133", "#49a862", "#267040"][Math.floor(alea() * 4)]; x.lineWidth = 1.4; const a = alea() * w, b = alea() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (alea() - .5) * 5, b - 3 - alea() * 6); x.stroke(); } }],
  tatami: [3.2, 2.8, .95, (x, w, h) => { const b = (X, Y, W, H, droit) => { x.fillStyle = "#b3b58a"; x.fillRect(X, Y, W, H); x.strokeStyle = "rgba(90,96,52,.28)"; x.lineWidth = 1; for (let k = 3; k < (droit ? H : W); k += 5) { x.beginPath(); droit ? (x.moveTo(X, Y + k), x.lineTo(X + W, Y + k)) : (x.moveTo(X + k, Y), x.lineTo(X + k, Y + H)); x.stroke(); } x.fillStyle = "#2c3a2b"; const e = w * .022; droit ? (x.fillRect(X, Y, e, H), x.fillRect(X + W - e, Y, e, H)) : (x.fillRect(X, Y, W, e), x.fillRect(X, Y + H - e, W, e)); }; b(0, 0, w / 2, h, true); b(w / 2, 0, w / 2, h / 2, false); b(w / 2, h / 2, w / 2, h / 2, false); }],
  beton: [2, 1.75, .38, (x, w, h) => { x.fillStyle = "#737b7c"; x.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const a = alea() * w, b = alea() * h, r = w * (.06 + alea() * .2), g = x.createRadialGradient(a, b, 0, a, b, r), v = alea() > .5 ? "255,255,255" : "20,28,30"; g.addColorStop(0, `rgba(${v},.07)`); g.addColorStop(1, `rgba(${v},0)`); x.fillStyle = g; x.fillRect(0, 0, w, h); } grain(x, w, h, 900 * w * h / 262144, ["#8a9293", "#5f6768"], 1.2); x.strokeStyle = "rgba(20,26,28,.7)"; x.lineWidth = 3; x.strokeRect(0, 0, w, h); }],
  damier: [3.2, 2.8, .16, (x, w, h) => { [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => { const noir = (i + j) % 2; x.save(); x.beginPath(); x.rect(i * w / 2, j * h / 2, w / 2, h / 2); x.clip(); x.fillStyle = noir ? "#15181c" : "#e6e6e2"; x.fillRect(0, 0, w, h); for (let k = 0; k < 7; k++) { x.strokeStyle = noir ? "rgba(255,255,255,.13)" : "rgba(60,66,76,.16)"; x.lineWidth = .8 + alea() * 1.6; let a = i * w / 2 + alea() * w / 2, b = j * h / 2; x.beginPath(); x.moveTo(a, b); while (b < (j + 1) * h / 2) { a += (alea() - .5) * w * .12; b += h * .06; x.lineTo(a, b); } x.stroke(); } x.restore(); }); }]
};
/* Les murs peints : [mètres couverts en long, en haut, peinture]. La fresque prend les couleurs de la pierre et se lève dans l'angle. */
const MURAUX = {
  brique: [1, .56, (x, w, h) => { x.fillStyle = "#574640"; x.fillRect(0, 0, w, h); const H = h / 4; for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const k = (Math.abs(Math.sin((j * 7 + (i + 3) % 3) * 12.9898) * 43758.5453) % 1 - .5) * 34; x.fillStyle = `rgb(${[150, 80, 62].map(v => Math.round(v + k)).join()})`; x.fillRect((i + (j % 2 ? .5 : 0)) * w / 3 + w * .008, j * H + h * .014, w / 3 - w * .016, H - h * .028); } grain(x, w, h, 1500 * w * h / 147456, ["#a9614c", "#7c4132", "#6b5a53"], 1.6); }],
  fresque: [8, 2.55, (x, w, h, C) => { const m = w / 8, y = h - .96 * m; x.fillStyle = C.mur; x.fillRect(0, 0, w, h); for (const [r, c] of [[1.56, C.c3], [1.24, C.c2], [.92, C.c1], [.56, C.mur]]) for (const a of [0, w]) { x.fillStyle = c; x.beginPath(); x.arc(a, y, r * m, 0, 7); x.fill(); } }]
};
/* Le ciel est celui de l'heure qu'il est (aube, jour, crepuscule, nuit) ; le paysage est celui qu'on a choisi. */
const CIELS3D = { aube: ["#4a5a9a", "#e08f86", "#ffd9a8"], jour: ["#3a86cf", "#8fcaf0", "#dcf1fb"], crepuscule: ["#2a2459", "#a5518c", "#ff9a62"], nuit: ["#0a1230", "#2a3a78", "#6a5fae"] };
function paysage(x, w, h, nom, phase) {
  if (nom === "aurore") phase = "nuit"; const C = CIELS3D[phase], sombre = { aube: .62, jour: 1, crepuscule: .5, nuit: .3 }[phase], g = x.createLinearGradient(0, 0, 0, h), ton = (r, v, b) => `rgb(${[r, v, b].map((c, i) => Math.round(c * sombre + [10, 14, 34][i] * (1 - sombre))).join()})`;
  const c = nom === "aurore" ? ["#050b1c", "#0b1f35", "#123a48"] : C; g.addColorStop(0, c[0]); g.addColorStop(.65, c[1]); g.addColorStop(1, c[2]); x.fillStyle = g; x.fillRect(0, 0, w, h); graine = 23;
  if (phase === "nuit" || phase === "crepuscule") { x.fillStyle = "#dfe8ff"; for (let i = 0; i < (phase === "nuit" ? 52 : 14); i++) { const s = (.6 + alea() * 1.5) * w / 256; x.globalAlpha = .35 + alea() * .6; x.fillRect(alea() * w, alea() * h * .6, s, s); } x.globalAlpha = 1; }
  if (nom === "aurore") { x.globalCompositeOperation = "lighter"; for (const [a, b, t] of [["120,255,180", .20, 0], ["90,220,255", .30, 2], ["220,120,255", .12, 4]]) for (let X = 0; X < w; X += 1) { const y = h * (b + .10 * Math.sin(X / w * 7 + t) + .05 * Math.sin(X / w * 17 + t)), H = h * (.30 + .12 * Math.sin(X / w * 11 + t * 2)), d = x.createLinearGradient(0, y, 0, y + H); d.addColorStop(0, `rgba(${a},0)`); d.addColorStop(.25, `rgba(${a},.34)`); d.addColorStop(1, `rgba(${a},0)`); x.fillStyle = d; x.fillRect(X, y, 1, H); } x.globalCompositeOperation = "source-over"; }
  const ax = w * .73, ay = h * (phase === "nuit" || phase === "jour" ? .28 : .56); if (nom !== "aurore") { x.fillStyle = phase === "nuit" ? "#e6edff" : phase === "jour" ? "#fff7d6" : "#ffe2a6"; x.beginPath(); x.arc(ax, ay, h * (phase === "nuit" ? .08 : .09), 0, 7); x.fill(); }
  const crete = (base, haut, pas, r, neige) => { const P = []; for (let X = -pas; X <= w + pas; X += pas) P.push([X + (alea() - .5) * pas * .5, base - alea() * haut]); x.fillStyle = r; x.beginPath(); x.moveTo(-pas, h); P.forEach(p => x.lineTo(...p)); x.lineTo(w + pas, h); x.fill(); if (neige) { x.fillStyle = neige; P.forEach(([a, b], i) => { const p = P[i - 1], n = P[i + 1]; if (!p || !n || b > p[1] || b > n[1]) return; const f = .34; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (n[0] - a) * f, b + (n[1] - b) * f); x.lineTo(a + pas * .06, b + (n[1] - b) * f * .7); x.lineTo(a - pas * .08, b + (p[1] - b) * f * 1.1); x.lineTo(a + (p[0] - a) * f, b + (p[1] - b) * f); x.fill(); }); } };
  if (nom === "montagne") { crete(h * .72, h * .36, w * .17, ton(96, 118, 158), ton(232, 240, 250)); crete(h * .86, h * .22, w * .12, ton(58, 92, 96)); crete(h * .97, h * .12, w * .05, ton(26, 60, 48)); }
  if (nom === "aurore") { crete(h * .90, h * .22, w * .13, "#0a1a22"); crete(h * .99, h * .10, w * .035, "#04100f"); }
  if (nom === "mer") { const y = h * .64, m = x.createLinearGradient(0, y, 0, h); m.addColorStop(0, ton(86, 168, 200)); m.addColorStop(1, ton(16, 78, 118)); x.fillStyle = m; x.fillRect(0, y, w, h - y); for (let i = 0; i < 46; i++) { const p = alea(), l = w * (.02 + p * .10); x.globalAlpha = .55 * (1 - p * .6); x.fillStyle = phase === "nuit" ? "#cfdcff" : "#fff1cf"; x.fillRect(ax - l / 2 + (alea() - .5) * w * .10 * (.4 + p), y + 1 + p * (h - y), l, Math.max(1, h * .008)); } x.globalAlpha = 1; x.fillStyle = ton(248, 248, 244); x.beginPath(); x.moveTo(w * .30, y - h * .15); x.lineTo(w * .30, y - h * .01); x.lineTo(w * .235, y - h * .01); x.fill(); x.beginPath(); x.moveTo(w * .31, y - h * .11); x.lineTo(w * .31, y - h * .01); x.lineTo(w * .35, y - h * .01); x.fill(); x.fillStyle = ton(120, 60, 40); x.fillRect(w * .235, y - h * .008, w * .115, h * .022); }
  if (nom === "ville") for (const [b, r, n] of [[.50, ton(120, 134, 170), 13], [.30, ton(58, 68, 98), 9]]) for (let i = 0; i < n; i++) { const l = w / n * (.7 + alea() * .5), H = h * (b * (.55 + alea() * .8)), X = i * w / n; x.fillStyle = r; x.fillRect(X, h - H, l, H); if (alea() > .7) x.fillRect(X + l * .45, h - H - h * .06, l * .08, h * .06); x.fillStyle = phase === "jour" ? "rgba(235,246,255,.35)" : "#ffd58a"; const c2 = w * .021; for (let a = X + c2 * .7; a < X + l - c2; a += c2 * 1.5) for (let y = h - H + c2; y < h; y += c2 * 1.7) if (alea() > .5) x.fillRect(a, y, c2 * .72, c2 * .8); }
}

/* `decor` : { socle, tranche, trait } du thème ; `deco` : ce qui se change, { phase, murs, sol, fenetre, neon, banc, plante, coin } ;
   `disques` : [[valeur, couleur]…] et `unite` ; `ampoules` : l'objectif de la semaine ; `gemme` : { faces, couleurs }.
   auChoix(nom | null) ; auZone(zone) : on a touché une surface ; auCadre({ loupe, tags }) à chaque image.
   Rend { mois(d, vite), choisir(nom), choix(), decore(deco), vise(zone | null), photo(zone, id, toile), sous(x, y), infos(), detruire() }. */
const vignette = (zone, id, c, C) => { const x = c.getContext("2d"); graine = 11; if (zone === "sol") SOLS[id][3](x, c.width, c.height); else if (zone === "fenetre") paysage(x, c.width, c.height, id, C); else MURAUX[id][2](x, c.width, c.height, C); };
return Object.assign(function monterSalle(canvas, { decor, deco: depart, disques, unite, ampoules: nbAmpoules, gemme: pierre, auCadre = () => {}, auChoix = () => {}, auZone = () => {}, auPerdu = () => {} }) {
  const T = window.TROIS;
  const rendu = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap; rendu.shadowMap.autoUpdate = false;
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.12;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 60);
  const pm = new T.PMREMGenerator(rendu), env = pm.fromScene(new T.RoomEnvironment(), .04); scene.environment = env.texture; scene.environmentIntensity = .32; pm.dispose();

  /* ---------- Matières ---------- */
  const M = {};
  const mat = (nom, o) => M[nom] = new T.MeshStandardMaterial(o);
  mat("acier", { color: "#aebbb8", metalness: .92, roughness: .28 }); mat("cadre", { color: "#23302e", metalness: .45, roughness: .42 }); mat("noir", { color: "#141a19", roughness: .62 });
  mat("cuir", { color: depart.banc, roughness: .58 }); mat("beton", { color: decor.socle, roughness: .95 }); mat("fonte", { color: "#38433f", metalness: .55, roughness: .5 });
  mat("terre", { color: "#c9704a", roughness: .85 }); mat("feuille", { color: "#4fae72", roughness: .6 }); mat("tige", { color: "#3c7f55", roughness: .7 });
  mat("trait", { color: decor.trait, emissive: decor.trait, emissiveIntensity: .5, roughness: .5 }); mat("neon", { color: depart.neon.c, emissive: depart.neon.c, emissiveIntensity: 1.0, roughness: .4 }); mat("magnesie", { color: "#e8efed", roughness: 1 });
  /* Surfaces à repeindre : la nouvelle couleur (ou le nouveau motif) s'étale depuis le point touché, avec un bord encore frais. */
  const blanc = toile(T, 2, 2, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }), coule = new Set(), gardes = new Map(), garde = (k, f) => { if (!gardes.has(k)) gardes.set(k, f()); return gardes.get(k); };
  const ZONES = { murs: { m: ["mur", "murBas", "plinthe", "tranche"], max: 9.5, p: [-3.2, 1.3, -2.8] }, sol: { m: ["sol"], max: 7.2, p: [0, 0, 0] }, fenetre: { m: ["nuit"], max: 1.5, p: [-3.2, 1.72, .95] } };
  for (const z of Object.values(ZONES)) { z.r = { value: 99 }; z.c = { value: new T.Vector3() }; }
  const habits = { murs: d => ({ mur: d.motif ? { t: garde("mur " + d.motif, () => { graine = 11; const [a, b, f] = MURAUX[d.motif]; return toile(T, d.motif === "fresque" ? 1280 : 512, d.motif === "fresque" ? 408 : 288, (x, w, h) => f(x, w, h, d)); }), e: [1 / MURAUX[d.motif][0], 1 / MURAUX[d.motif][1]], r: .92 } : { c: d.mur, r: .92 }, murBas: { c: d.murBas, r: .9 }, plinthe: { c: d.plinthe, r: .8 }, tranche: { c: d.tranche, r: .9 } }),
    sol: d => ({ sol: { t: garde("sol " + d, () => { graine = 11; return toile(T, 512, 512, SOLS[d][3]); }), e: SOLS[d].slice(0, 2), r: SOLS[d][2] } }), fenetre: d => ({ nuit: { t: garde("vue " + d, () => toile(T, 512, 308, (x, w, h) => paysage(x, w, h, d, depart.phase))), r: 1 } }) };
  function peignable(zone, base) {
    for (const [nom, v] of Object.entries(habits[zone](depart[zone]))) {
      const Z = ZONES[zone], m = M[nom] = base(), V = () => ({ value: new T.Vector2(...(v.e || [1, 1])) }), U = m.peint = { uR: Z.r, uP: Z.c, uC0: { value: new T.Color(v.c || "#fff") }, uC1: { value: new T.Color(v.c || "#fff") }, uT0: { value: v.t || blanc }, uT1: { value: v.t || blanc }, uE0: V(), uE1: V(), uG: { value: new T.Vector2(v.r, v.r) } };
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMo; varying vec3 vNo; varying vec2 vPl;").replace("#include <project_vertex>", "#include <project_vertex>\nvMo = (modelMatrix * vec4(position, 1.)).xyz; vNo = normal; vPl = uv;");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMo; varying vec3 vNo; varying vec2 vPl; uniform float uR; uniform vec3 uP, uC0, uC1; uniform sampler2D uT0, uT1; uniform vec2 uE0, uE1, uG; float peinte;")
          .replace("#include <map_fragment>", `vec2 pl = ${zone === "murs" ? "(abs(vNo.x) > .5 ? vec2(-vMo.z - 2.8, vMo.y) : vec2(vMo.x + 3.2, vMo.y)) + vec2(vMo.x > 3.22 || vMo.z > 2.82 ? 4. : 0., 0.)" : "vPl"}; vec3 ec = vMo - uP; float di = length(ec) * (1. + .045 * sin(7. * atan(ec.y + ec.z, ec.x + .001)) + .03 * sin(length(ec) * 9.));
            peinte = 1. - smoothstep(uR - .06, uR, di); float frais = smoothstep(uR - .34, uR - .05, di) * peinte;
            diffuseColor.rgb = mix(uC0 * texture2D(uT0, pl * uE0).rgb, uC1 * texture2D(uT1, pl * uE1).rgb, peinte) * (1. + .55 * frais) + .035 * frais;`)
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(uG.x, uG.y, peinte);"); };
      m.customProgramCacheKey = () => "peint " + (zone === "murs");
    }
  }
  peignable("murs", () => new T.MeshStandardMaterial()); peignable("sol", () => new T.MeshStandardMaterial()); peignable("fenetre", () => new T.MeshBasicMaterial());
  /* `neuf` : les nouveaux habits de la zone. Sans eux, l'onde passe sur la surface sans rien changer : elle répond au doigt. */
  function etale(zone, point, neuf) {
    const Z = ZONES[zone]; for (const nom of Z.m) { const U = M[nom].peint, v = neuf && neuf[nom]; U.uC0.value.copy(U.uC1.value); U.uT0.value = U.uT1.value; U.uE0.value.copy(U.uE1.value); U.uG.value.x = U.uG.value.y; if (v) { U.uC1.value.set(v.c || "#fff"); U.uT1.value = v.t || blanc; U.uE1.value.set(...(v.e || [1, 1])); U.uG.value.y = v.r; } }
    Z.c.value.set(...(point || Z.p)); Z.t = 0; if (calme()) { Z.r.value = 99; coule.delete(Z); } else { Z.r.value = 0; coule.add(Z); } sale = 4;
  }
  const bois = toile(T, 512, 256, (x, w, h) => { for (let i = 0; i < 8; i++) { const c = 108 + alea() * 26; x.fillStyle = `rgb(${c + 46},${c + 8},${c - 38})`; x.fillRect(0, i * h / 8, w, h / 8); for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(60,30,10,${.05 + alea() * .12})`; x.beginPath(); const y = (i + alea()) * h / 8; x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 4 * alea(), w * .6, y - 4 * alea(), w, y); x.stroke(); } x.fillStyle = "rgba(30,14,4,.55)"; x.fillRect(0, i * h / 8, w, 1.5); } });
  mat("bois", { map: bois, roughness: .62 });

  /* ---------- Pièces : tout ce qui ne bouge pas est fondu par matière ---------- */
  const lots = new Map(), Mx = new T.Matrix4(), Q = new T.Quaternion(), un = new T.Vector3(1, 1, 1);
  const pose = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); Mx.compose(new T.Vector3(x, y, z), Q.setFromEuler(new T.Euler(rx, ry, rz)), un); g.applyMatrix4(Mx); if (!lots.has(m)) lots.set(m, []); lots.get(m).push(g); };
  const bloc = (m, w, h, d, x, y, z, r = .02, ...rot) => pose(new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, ...rot);
  const tube = (m, r, l, x, y, z, rx = 0, ry = 0, rz = 0, n = 18) => pose(new T.CylinderGeometry(r, r, l, n), m, x, y, z, rx, ry, rz);
  const X = Math.PI / 2;

  const LX = 6.4, LZ = 5.6, HM = 2.55;
  bloc("tranche", LX + .3, .26, LZ + .3, -.0, -.16, 0, .03); pose(new T.PlaneGeometry(LX, LZ), "sol", 0, 0, 0, -X);
  /* Deux murs coupés : on voit leur épaisseur. */
  bloc("mur", .15, HM, LZ + .3, -LX / 2 - .075, HM / 2, 0, .01); bloc("mur", LX + .3, HM, .15, 0, HM / 2, -LZ / 2 - .075, .01);
  bloc("murBas", .02, .95, LZ, -LX / 2 + .012, .475, 0, .004); bloc("murBas", LX, .95, .02, 0, .475, -LZ / 2 + .012, .004);
  bloc("trait", .024, .022, LZ, -LX / 2 + .016, .965, 0, .005); bloc("trait", LX, .022, .024, 0, .965, -LZ / 2 + .016, .005);
  bloc("plinthe", .05, .10, LZ, -LX / 2 + .03, .05, 0); bloc("plinthe", LX, .10, .05, 0, .05, -LZ / 2 + .03);
  bloc("tranche", .17, .03, LZ + .3, -LX / 2 - .075, HM + .01, 0, .01); bloc("tranche", LX + .3, .03, .17, 0, HM + .01, -LZ / 2 - .075, .01);
  /* Miroir au mur de droite, fenêtre de nuit au mur de gauche. */
  const miroir = toile(T, 256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#35524e"); g.addColorStop(.42, "#6e9a92"); g.addColorStop(.5, "#a9cfc7"); g.addColorStop(.58, "#5f8a83"); g.addColorStop(1, "#243b38"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  mat("miroir", { map: miroir, metalness: .3, roughness: .12 }); bloc("acier", 2.5, 1.14, .03, .95, 1.70, -LZ / 2 + .018, .01); pose(new T.PlaneGeometry(2.42, 1.06), "miroir", .95, 1.70, -LZ / 2 + .036);
  bloc("acier", .05, 1.02, 1.62, -LX / 2 + .02, 1.72, .95, .01); pose(new T.PlaneGeometry(1.5, .9), "nuit", -LX / 2 + .05, 1.72, .95, 0, X); bloc("acier", .03, .92, .03, -LX / 2 + .06, 1.72, .95, .005);
  /* L'ardoise des records sans charge, entre la fenêtre et l'angle. */
  const AZ = -.80, craie = document.createElement("canvas"); craie.width = 640; craie.height = 432; const texteCraie = new T.CanvasTexture(craie); texteCraie.colorSpace = T.SRGBColorSpace; texteCraie.anisotropy = 8; mat("ardoise", { map: texteCraie, roughness: .95 });
  bloc("bois", .045, .98, 1.38, -LX / 2 + .022, 1.80, AZ, .01); pose(new T.PlaneGeometry(1.26, .85), "ardoise", -LX / 2 + .048, 1.80, AZ, 0, X); bloc("bois", .09, .025, 1.2, -LX / 2 + .06, 1.315, AZ, .006); tube("magnesie", .012, .10, -LX / 2 + .07, 1.34, AZ + .28, X); tube("trait", .012, .08, -LX / 2 + .08, 1.34, AZ - .12, X, 0, .3);
  let ecrits = "";
  function ecrit(L) {
    const cle = JSON.stringify(L); if (cle === ecrits) return; ecrits = cle; graine = 5; const x = craie.getContext("2d"), w = craie.width, h = craie.height; x.fillStyle = "#22302c"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,255,255,${.010 + alea() * .018})`; x.lineWidth = 20 + alea() * 46; x.beginPath(); const y = alea() * h; x.moveTo(-20, y); x.quadraticCurveTo(w / 2, y + (alea() - .5) * 120, w + 20, y + (alea() - .5) * 90); x.stroke(); }
    const n = Math.max(3, L.length), H = h / (n + .3), t = Math.min(62, H * .56); x.textBaseline = "middle"; x.font = `600 ${t}px Chalkduster, "Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive`;
    L.forEach(({ nom, val, ici }, i) => { const y = H * (i + .68); x.fillStyle = ici ? decor.trait : "#e9efe9"; x.globalAlpha = .94; x.textAlign = "right"; x.fillText(val, w - 36, y, w * .34); const l = Math.min(w * .34, x.measureText(val).width); x.textAlign = "left"; x.fillText(nom, 36, y, w - 100 - l); if (ici) { x.strokeStyle = decor.trait; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(36, y + t * .62); x.quadraticCurveTo(w * .4, y + t * .74, w - 36, y + t * .60); x.stroke(); } }); x.globalAlpha = 1;
    texteCraie.needsUpdate = true; sale = 3;
  }
  /* Tube de lumière au-dessus du miroir. */
  tube("neon", .022, 2.4, .95, 2.36, -LZ / 2 + .07, 0, 0, X); bloc("noir", 2.5, .04, .05, .95, 2.40, -LZ / 2 + .045, .01);

  /* Le rack à squat. */
  const RX = -1.75, RZ = -1.55; for (const dx of [-.56, .56]) for (const dz of [-.5, .5]) bloc("cadre", .075, 2.14, .075, RX + dx, 1.07, RZ + dz, .012);
  for (const dz of [-.5, .5]) { bloc("cadre", 1.2, .075, .075, RX, 2.12, RZ + dz, .012); } for (const dx of [-.56, .56]) { bloc("cadre", .075, .075, 1.0, RX + dx, 2.12, RZ, .012); bloc("cadre", .075, .06, 1.15, RX + dx, .03, RZ, .012); tube("acier", .024, .94, RX + dx, .74, RZ, X); bloc("trait", .085, .07, .10, RX + dx, 1.335, RZ + .55, .015); }
  /* Le banc de développé. */
  const BX = 1.0, BZ = -1.35; bloc("cuir", .30, .075, 1.22, BX, .455, BZ + .12, .03); bloc("noir", .26, .03, 1.16, BX, .41, BZ + .12, .01); for (const z of [-.42, .62]) { bloc("cadre", .07, .38, .07, BX, .20, BZ + z, .01); bloc("cadre", .46, .05, .07, BX, .025, BZ + z, .01); } bloc("cadre", .06, .06, 1.1, BX, .33, BZ + .1, .01);
  for (const dx of [-.55, .55]) { bloc("cadre", .065, 1.02, .065, BX + dx, .51, BZ - .42, .01); bloc("cadre", .07, .05, .52, BX + dx, .025, BZ - .42, .01); bloc("trait", .075, .05, .11, BX + dx, .955, BZ - .40, .012); } bloc("cadre", 1.12, .05, .05, BX, .16, BZ - .44, .01);
  /* Le plateau de soulevé de terre. */
  const PX = -1.35, PZ = 1.45; bloc("noir", 2.5, .05, 1.5, PX, .026, PZ, .008); pose(new T.PlaneGeometry(1.32, 1.42), "bois", PX, .054, PZ, -X); 
  /* La poulie, contre le mur de droite. */
  const CX = 2.62, CZ = -1.2; bloc("cadre", .5, .06, .72, CX, .03, CZ, .015); for (const dz of [-.3, .3]) bloc("cadre", .07, 2.2, .07, CX + .12, 1.1, CZ + dz, .012); bloc("cadre", .52, .07, .68, CX - .06, 2.18, CZ, .015); for (const dz of [-.12, .12]) tube("acier", .014, 1.5, CX + .12, .86, CZ + dz); tube("fonte", .06, .05, CX - .26, 2.10, CZ, X); tube("noir", .008, .62, CX - .30, 1.78, CZ); tube("acier", .017, .74, CX - .30, 1.47, CZ, X); bloc("cuir", .34, .07, .34, CX - .34, .47, CZ, .03); bloc("cadre", .06, .42, .06, CX - .34, .22, CZ, .01); bloc("cadre", .5, .05, .06, CX - .15, .06, CZ, .01);
  /* Le râtelier d'haltères, contre le mur de gauche. */
  const HX = -2.78, HZ = 1.25 - .0; for (const dz of [-.62, .62]) { bloc("cadre", .42, .05, .06, HX, .03, HZ - 1.5 + dz + 1.5, .01); bloc("cadre", .06, .86, .06, HX - .12, .43, HZ + dz, .01, 0, 0, .12); } for (const [y, dx] of [[.34, .05], [.68, -.05]]) for (const s of [-.07, .07]) bloc("cadre", .035, .035, 1.3, HX + dx + s, y, HZ, .008);
  /* Petites choses vraies : magnésie, gourde. */
  tube("fonte", .13, .42, .25, .21, 1.0); tube("magnesie", .115, .03, .25, .425, 1.0); tube("trait", .035, .2, .62, .10, .15); tube("noir", .024, .05, .62, .22, .15);
  /* La plante : pot fixe, tiges et feuilles mobiles. */
  const VX = 2.62, VZ = 2.1; pose(new T.CylinderGeometry(.21, .15, .32, 26), "terre", VX, .16, VZ); pose(new T.CylinderGeometry(.225, .225, .05, 26), "terre", VX, .32, VZ); pose(new T.CylinderGeometry(.19, .19, .02, 20), "noir", VX, .340, VZ);
  /* Le socle de la pierre. */
  const SX = 1.15, SZ = 1.65; pose(new T.CylinderGeometry(.30, .34, .10, 8), "tranche", SX, .05, SZ, 0, X / 4); pose(new T.CylinderGeometry(.21, .26, .58, 8), "beton", SX, .39, SZ, 0, X / 4); pose(new T.CylinderGeometry(.25, .23, .05, 8), "tranche", SX, .70, SZ, 0, X / 4);

  const fixe = new T.Group(); for (const [m, L] of lots) { const o = new T.Mesh(T.mergeGeometries(L), M[m]); o.castShadow = !["sol", "nuit", "trait", "neon", "miroir"].includes(m); o.receiveShadow = !["nuit", "trait", "neon"].includes(m); fixe.add(o); L.forEach(g => g.dispose()); } scene.add(fixe);

  /* ---------- Ce qui bouge ---------- */
  const ombre = o => { o.traverse(x => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return o; };
  const TAILLES = DISQUES[unite], matDisque = new Map(disques.map(([v, c]) => [v, new T.MeshStandardMaterial({ color: c, roughness: .52 })]));
  const geoDisque = new Map(disques.map(([kg]) => { const [r, e] = TAILLES[kg]; const p = [[.026, -e / 2], [r * .34, -e / 2], [r * .38, -e / 2 + .008], [r * .80, -e / 2 + .010], [r * .84, -e / 2], [r * .97, -e / 2], [r, -e / 2 + .008], [r, e / 2 - .008], [r * .97, e / 2], [r * .84, e / 2], [r * .80, e / 2 - .010], [r * .38, e / 2 - .008], [r * .34, e / 2], [.026, e / 2]].map(q => new T.Vector2(...q)); const g = new T.LatheGeometry(p, 40); g.rotateZ(Math.PI / 2); return [kg, g]; }));
  function barre(x, y, z) {
    const g = new T.Group(); g.position.set(x, y, z); const t = (r, l, dx, m) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 16), m); o.rotation.z = X; o.position.x = dx; g.add(o); };
    t(.0145, 1.32, 0, M.acier); for (const s of [-1, 1]) { t(.026, .42, s * .87, M.acier); t(.034, .028, s * .665, M.acier); } ombre(g); scene.add(g); g.disques = []; return g;
  }
  const barres = { squat: barre(RX, 1.40, RZ + .55), couche: barre(BX, 1.005, BZ - .40), terre: barre(PX, .28, PZ) };
  const mobiles = new Set();
  /* `voulu` : les disques d'un côté, du plus lourd au plus léger. Ceux qui restent ne bougent pas. */
  function charge(b, voulu, vite) {
    const garde = voulu.map((v, i) => { const a = b.disques[i]; return a && a.kg === v ? a : null; });
    b.disques.forEach((a, i) => { if (!garde.includes(a)) { a.sort = true; a.c = .62; mobiles.add(a); } });
    let x = .69; b.disques = voulu.map((v, i) => { const e = TAILLES[v][1]; x += e / 2 + .003; let a = garde[i]; if (!a) { a = { kg: v, b, o: [-1, 1].map(() => { const m = new T.Mesh(geoDisque.get(v), matDisque.get(v)); m.castShadow = m.receiveShadow = true; b.add(m); return m; }), x: vite ? 0 : .62, v: 0, c: 0, att: vite ? 0 : i * .05 }; } a.base = x; a.c = 0; mobiles.add(a); x += e / 2 + .003; return a; });
  }
  /* La pile de fonte de la poulie : les plaques levées sont menthe. */
  const pile = []; for (let i = 0; i < 16; i++) { const o = new T.Mesh(new T.RoundedBoxGeometry(.17, .052, .40, 2, .008), new T.MeshStandardMaterial({ color: "#3a4642", metalness: .5, roughness: .45 })); o.position.set(CX + .12, .15 + i * .058, CZ); o.castShadow = o.receiveShadow = true; scene.add(o); pile.push(o); }
  /* Les haltères : une paire de plus à chaque palier. */
  const halteres = []; for (let i = 0; i < 12; i++) { const g = new T.Group(), k = .6 + (i % 6) * .085 + (i > 5 ? .28 : 0), h = i > 5 ? .39 : .73, dx = i > 5 ? .05 : -.05; for (const s of [-1, 1]) { const o = new T.Mesh(new T.CylinderGeometry(.062 * k + .012, .062 * k + .012, .085 * k + .02, 6), M.fonte); o.rotation.z = X; o.position.x = s * .115; g.add(o); } const m = new T.Mesh(new T.CylinderGeometry(.014, .014, .16, 10), M.acier); m.rotation.z = X; g.add(m); g.position.set(HX + dx, h, HZ - .53 + (i % 6) * .212); ombre(g); scene.add(g); halteres.push(g); }
  /* ---------- Ce qui se change en entier : la plante et l'objet du coin libre ---------- */
  const mate = (color, roughness = .7, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const piece = (g, geo, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
  const boule = (g, m, r, ...p) => piece(g, new T.SphereGeometry(r, 26, 18), m, ...p), cylindre = (g, m, r0, r1, h, ...p) => piece(g, new T.CylinderGeometry(r0, r1, h, 28), m, ...p);
  const branche = (g, m, a, b, r0, r1) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), o = piece(g, new T.CylinderGeometry(r1, r0, A.distanceTo(B), 10), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
  const libere = g => g.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  /* Chaque plante range ses pièces dans `F`, par ordre d'arrivée ([rang, pièce]) : une de plus à chaque semaine tenue. Elle rend sa façon de grandir (h, de .18 à 1.05). */
  const arbre = rose => (g, F) => {
    const bois = mate(rose ? "#4c3630" : "#6b4a35", .85), A = rose ? [mate("#f2a3c0", .8), mate("#ffd3e1", .8)] : [mate("#3f8f5c", .85), mate("#66b273", .85)], t = new T.Group(); g.add(t);
    const P = [[0, 0, 0], [.07, .16, .02], [-.03, .33, 0], [.05, .50, -.03], [0, .66, 0]]; P.slice(1).forEach((p, i) => { branche(t, bois, P[i], p, .052 - i * .009, .044 - i * .009); boule(t, bois, .044 - i * .009, ...p); }); branche(t, bois, P[1], [.25, .27, .08], .024, .012); branche(t, bois, P[2], [-.25, .42, -.05], .024, .012); branche(t, bois, P[3], [.23, .60, -.13], .018, .010);
    [[0, 0, .72, 0, .15], [1, .27, .30, .09, .115], [2, -.27, .46, -.05, .13], [3, .24, .63, -.14, .11], [4, .12, .60, .14, .09], [6, -.15, .62, .10, .10], [7, .37, .34, .02, .08], [9, -.38, .50, .05, .085], [10, .02, .84, .04, .10], [11, .15, .78, -.10, .09], [12, -.14, .76, -.10, .09], [13, .12, .42, .20, .075], [14, -.20, .33, .14, .075]].forEach(([i, x, y, z, r], k) => { const n = new T.Group(); n.position.set(x, y, z); boule(n, A[k % 2], r * .86, 0, r * .10, 0, 1, .74, 1); for (let j = 0; j < 6; j++) { const a = j * 1.047 + k, q = r * (.44 + .10 * ((j * 7 + k) % 3)); boule(n, A[(k + (j % 3 ? 0 : 1)) % 2], q, Math.cos(a) * r * .72, -r * .10 + (j % 2) * r * .14, Math.sin(a) * r * .72, 1, .80, 1); } t.add(n); F.push([i, n]); });
    if (rose) [[6, .30, .12], [8, -.26, .28], [9, .12, .34], [11, .36, -.16], [12, -.38, .02], [14, -.12, .42]].forEach(([i, x, z]) => { const n = new T.Group(); n.position.set(x, -.325, z); cylindre(n, A[1], .026, .026, .004); cylindre(n, A[0], .020, .020, .004, .07, 0, .05); F.push([i, n]); g.add(n); });
    return h => t.scale.setScalar(.62 + .48 * (h - .18) / .87);
  };
  const PLANTES = {
    pousse(g, F) { const f = new T.Shape(); f.moveTo(0, 0); f.bezierCurveTo(.09, .05, .10, .20, 0, .36); f.bezierCurveTo(-.10, .20, -.09, .05, 0, 0); const gf = new T.ExtrudeGeometry(f, { depth: .006, bevelEnabled: false, curveSegments: 8 }); { const p = gf.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.pow(p.getY(i) / .36, 2) * .12 - Math.abs(p.getX(i)) * .25); gf.computeVertexNormals(); }
      for (let i = 0; i < 15; i++) { const n = new T.Group(), a = i * 2.4, h = .06 + i * .062, l = new T.Mesh(gf, M.feuille); l.position.set(0, h, 0); l.rotation.set(.95 - i * .035, a, 0, "YXZ"); l.scale.setScalar(1.12 - i * .035); n.add(l); g.add(n); F.push([i, n]); }
      const t = piece(g, new T.CylinderGeometry(.010, .020, 1, 8).translate(0, .5, 0), M.tige); return h => { t.scale.y = h; }; },
    cactus(g, F) {
      const vert = mate("#3f9a68", .72), rose = mate("#ff8fb4", .6), jaune = mate("#ffd27a", .6), cote = o => { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .10 * Math.cos(9 * Math.atan2(p.getZ(i), p.getX(i))); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } o.geometry.computeVertexNormals(); return o; };
      const fleur = (h, r) => { const n = new T.Group(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; boule(n, rose, r, Math.cos(a) * r * .9, r * .3, Math.sin(a) * r * .9, 1, .5, 1); } boule(n, jaune, r * .6, 0, r * .55, 0); n.position.y = h; return n; };
      const corps = new T.Group(); cote(piece(corps, new T.CapsuleGeometry(.105, .79, 10, 54), vert, 0, .5)); g.add(corps); const tete = new T.Group(), ft = fleur(0, .036); tete.add(ft); F.push([5, ft]); g.add(tete);
      [[3, .26, .5, .15], [6, .40, 3.7, .20], [9, .52, 2.1, .17], [12, .64, 5.2, .15]].forEach(([i, h, a, l]) => { const n = new T.Group(); n.position.y = h; n.rotation.y = a; const b = piece(n, new T.CapsuleGeometry(.046, .12, 6, 14), vert, .13); b.rotation.z = X; cote(piece(n, new T.CapsuleGeometry(.05, l, 6, 36), vert, .20, l / 2 + .02)); g.add(n); F.push([i, n]); const f = fleur(l + .09, .026); f.position.x = .20; n.add(f); F.push([i + 2, f]); });
      return h => { const k = .40 + .60 * (h - .18) / .87; corps.scale.y = k; tete.position.y = k; };
    },
    bonsai: arbre(false), cerisier: arbre(true)
  };
  const plante = { but: .2, haut: .2 };
  function planter(nom, F = []) { const g = new T.Group(), haute = PLANTES[nom](g, F); ombre(g); return { g, haute, F: F.map(([i, n]) => ({ i, g: n, x: 0, c: 0 })) }; }
  /* Le coin libre, au bout du mur de droite. `anime(s, t)` : s est l'élan donné par le doigt, t le temps qui passe. */
  const COINS = {
    kettlebells(g) { const K = [[-.10, -.17, 1], [.09, .20, .82]].map(([x, z, s]) => { const n = new T.Group(); n.position.set(x, 0, z); boule(n, M.fonte, .115 * s, 0, .115 * s, 0); cylindre(n, M.trait, .118 * s, .118 * s, .022 * s, 0, .115 * s, 0); const a = piece(n, new T.TorusGeometry(.066 * s, .017 * s, 10, 22), M.fonte, 0, .235 * s, 0); a.rotation.y = .7; g.add(n); return n; }); return s => K.forEach((n, i) => { n.position.y = Math.abs(s) * (i ? .10 : .16); n.rotation.z = s * (i ? -.10 : .08); }); },
    ballons(g) { const C = [mate("#2f3a3d", .8), mate(decor.trait, .8), mate("#b4553d", .8), mate("#4d6a8c", .8)], r = .135, B = [[-r, 0, -.08], [r, 0, -.08], [0, 0, r * 1.73 - .08], [0, r * 1.60, r * .55 - .06]].map(([x, y, z], i) => { const n = new T.Group(); n.position.set(x, y + r, z); boule(n, C[i], r, 0, 0, 0); for (const a of [0, X]) { const c = piece(n, new T.TorusGeometry(r * .995, .005, 6, 40), M.noir); c.rotation.set(.4, a + i, .3); } g.add(n); n.y0 = y + r; return n; }); return s => B.forEach((n, i) => { n.position.y = n.y0 + (i === 3 ? Math.abs(s) * .22 : 0); n.rotation.y = s * (i === 3 ? 1.6 : .25); }); },
    enceinte(g) { const b = new T.Group(); b.rotation.y = .42; g.add(b); piece(b, new T.RoundedBoxGeometry(.38, .72, .32, 3, .03), M.noir, 0, .36); const d = (y, r) => { const a = cylindre(b, M.acier, r * 1.14, r * 1.14, .012, 0, y, .162); a.rotation.x = X; const c = new T.Group(); c.position.set(0, y, .166); const m = cylindre(c, M.fonte, r, r * .55, .02); m.rotation.x = X; boule(c, M.noir, r * .36, 0, 0, .008, 1, 1, .5); b.add(c); return c; }, G = d(.25, .125), P = d(.54, .068); piece(b, new T.RoundedBoxGeometry(.05, .012, .01, 2, .004), M.trait, .12, .665, .162); cylindre(b, M.trait, .006, .006, .02, -.13, .665, .162).rotation.x = X; return (s, t) => { const k = 1 + .035 * Math.max(0, Math.sin(t * 7.5)) + Math.abs(s) * .16; G.scale.setScalar(k); P.scale.setScalar(1 + (k - 1) * .6); b.position.y = Math.abs(s) * .03; }; },
    sac(g) { cylindre(g, M.noir, .25, .29, .15, 0, .075); cylindre(g, M.fonte, .05, .07, .10, 0, .19); const p = new T.Group(); p.position.y = .2; g.add(p); cylindre(p, M.acier, .028, .028, .3, 0, .12); piece(p, new T.CapsuleGeometry(.165, .80, 10, 30), M.cuir, 0, .80); for (const y of [.46, 1.14]) cylindre(p, M.noir, .168, .168, .05, 0, y); cylindre(p, M.trait, .1675, .1675, .018, 0, .80); return s => { p.rotation.z = -s * .20; p.rotation.x = s * .14; }; },
    chat(g) {
      const roux = mate("#d9954f", .95), creme = mate("#f6e4cb", .95), nez = mate("#e08a86", .8), b = new T.Group(); b.rotation.y = .55; b.scale.setScalar(1.22); g.add(b); piece(b, new T.TorusGeometry(.235, .062, 14, 40), M.cuir, 0, .062).rotation.x = X; cylindre(b, M.cuir, .235, .235, .05, 0, .045);
      const corps = boule(b, roux, 1, -.02, .13, -.02, .205, .115, .165), tete = new T.Group(); tete.position.set(.13, .155, .10); tete.rotation.set(.1, .75, -.12); b.add(tete); boule(tete, roux, .086, 0, 0, 0, 1, .92, .95); boule(tete, creme, .045, 0, -.022, .062, 1.05, .72, .8); boule(tete, nez, .010, 0, -.004, .098);
      const O = [-1, 1].map(s => { const o = cylindre(tete, roux, 0, .034, .062, s * .048, .084, -.004); o.rotation.z = -s * .28; for (let k = -1; k < 2; k++) { const a = boule(tete, M.noir, .0065, s * .036 + k * .010, .014 - Math.abs(k) * -.004, .078, 1.3, .7, .8); a.position.z -= Math.abs(s * .036 + k * .010) * .18; } return o; });
      const Q = []; for (let i = 0; i < 9; i++) { const a = 2.5 + i * .32; Q.push(boule(b, i > 6 ? creme : roux, .036 - i * .0016, Math.cos(a) * .175 - .01, .115 + (i > 6 ? .008 : 0), -Math.sin(a) * -.155 + .01)); } boule(b, creme, .034, .155, .095, .015, 1.3, .7, .9); boule(b, creme, .034, .06, .095, .145, 1, .7, 1.2);
      return (s, t) => { corps.scale.y = .115 * (1 + .05 * Math.sin(t * 1.7) + Math.abs(s) * .10); tete.position.y = .155 + .004 * Math.sin(t * 1.7) + Math.abs(s) * .030; tete.rotation.z = -.12 + s * .16; O.forEach((o, i) => { o.rotation.x = s * (i ? .5 : -.4); }); Q.forEach((q, i) => { q.position.y = .115 + Math.max(0, i - 4) * Math.abs(s) * .035; }); };
    }
  };
  const coin = { s: 0, v: 0 }, entrees = new Set();
  /* Remplacer : l'ancien rétrécit et s'en va, le nouveau pousse à sa place. */
  function installe(o, nom, place, vite) {
    if (o.g) { const g = o.g; o.entre.c = 0; o.entre.fin = () => { g.removeFromParent(); libere(g); }; entrees.add(o.entre); }
    const n = o === plante ? planter(nom) : (() => { const g = new T.Group(), anime = COINS[nom](g); return { g: ombre(g), anime }; })(); Object.assign(o, n, { nom }); o.g.position.set(...place); o.entre = { g: o.g, x: vite ? 1 : 0, v: 0, c: 1, att: vite ? 0 : .12 }; o.g.scale.setScalar(vite ? 1 : .001); entrees.add(o.entre); scene.add(o.g);
    if (o === plante && serie != null) pousse(vite);
  }
  let serie = null;
  function pousse(vite) { const n = Math.round(3 + serie * .95); plante.F.forEach(f => { f.c = f.i < n ? 1 : 0; if (vite) f.x = f.c; f.g.scale.setScalar(Math.max(.001, f.x)); }); plante.but = .18 + Math.min(14, 2 + serie * .95) * .062; if (vite) plante.haut = plante.but; plante.haute(plante.haut); }
  installe(plante, depart.plante, [VX, .33, VZ], true); installe(coin, depart.coin, [2.62, 0, .74], true);
  /* La pierre sur son socle. */
  const gemme = (() => {
    const P = [], C = [], teinte = f => { const h = Math.abs(Math.sin(f * 91.345) * 47453.5453) % 1, [a, b, c] = pierre.couleurs; return h < .5 ? a.map((x, i) => x + (b[i] - x) * h * 1.6) : h < .88 ? a : a.map((x, i) => x + (c[i] - x) * .45); };
    for (const { p, f } of pierre.faces) { const u = p[1].map((x, i) => x - p[0][i]), w = p[2].map((x, i) => x - p[0][i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = [0, 1, 2].map(i => p[0][i] + p[1][i] + p[2][i]); m[1] += .75;
      const s = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? [0, 2, 1] : [0, 1, 2]; for (const k of s) { P.push(...p[k]); C.push(...new T.Color().setRGB(...teinte(f), T.SRGBColorSpace).toArray()); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("color", new T.BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshPhysicalMaterial({ vertexColors: true, emissive: new T.Color().setRGB(...pierre.couleurs[0], T.SRGBColorSpace), emissiveIntensity: .22, metalness: .15, roughness: .08, clearcoat: 1, iridescence: .6, iridescenceIOR: 1.6, flatShading: true }));
  })();
  gemme.scale.setScalar(.24); gemme.position.set(SX, 1.02, SZ); gemme.castShadow = true; scene.add(gemme);
  /* Les ampoules de la semaine, au-dessus du rack. */
  const ampoules = Array.from({ length: nbAmpoules }, (_, i) => { const o = new T.Mesh(new T.SphereGeometry(.062, 18, 14), new T.MeshStandardMaterial({ color: "#31403d", emissive: "#ffc36b", emissiveIntensity: 0, roughness: .35 })); o.position.set(RX + (i - (nbAmpoules - 1) / 2) * Math.min(.34, 2 / nbAmpoules), 2.34, -LZ / 2 + .09); scene.add(o); return { o, x: 0, c: 0 }; });

  /* ---------- Lumières ---------- */
  const cle = new T.DirectionalLight("#fff1de", 2.5); cle.position.set(2.6, 6.4, 3.4); cle.target.position.set(-.3, 0, -.2); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.radius = 5; cle.shadow.bias = -.0006; cle.shadow.normalBias = .02; Object.assign(cle.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 14 }); scene.add(cle, cle.target);
  const ciel = new T.HemisphereLight("#bfeee2", "#20302e", .85); scene.add(ciel);
  const mauve = new T.PointLight(depart.neon.c, 5, 5, 1.8); mauve.position.set(.95, 2.1, -LZ / 2 + .5); scene.add(mauve); const lueur = new T.PointLight(new T.Color().setRGB(...pierre.couleurs[0], T.SRGBColorSpace), 2.2, 2.2, 2); lueur.position.set(SX, 1.15, SZ); scene.add(lueur);
  const lampe = new T.SpotLight("#fff4e2", 0, 9, .34, .7, 1.2); lampe.position.set(1, 5.5, 3); scene.add(lampe, lampe.target);

  /* ---------- Les postes à toucher ---------- */
  const LIEUX = { squat: { c: [RX, 1.18, RZ + .2], z: 2.5, tag: [RX + .42, .02, RZ + 1.12], r: [1.7, 2.4, 1.4] }, couche: { c: [BX, .72, BZ], z: 2.75, tag: [1.57, .05, -.34], r: [1.9, 1.3, 1.6] }, terre: { c: [PX, .34, PZ], z: 2.7, tag: [PX - .55, .05, PZ + .95], r: [2.4, .8, 1.6] }, tirage: { c: [CX - .1, 1.1, CZ], z: 2.5, tag: [CX - .1, 2.86, CZ], r: [.9, 2.4, 1.0] }, halteres: { c: [HX + .1, .5, HZ], z: 3.1, tag: [HX - .30, 1.10, HZ + .20], r: [.7, 1.1, 1.5], az: 1.0 }, ardoise: { c: [-LX / 2 + .05, 1.80, AZ], z: 3.7, tag: [-LX / 2, 2.62, AZ + .1], r: [.2, 1.1, 1.5], y: 1.8, az: .95, el: .24 }, pierre: { c: [SX, .82, SZ], z: 3.6, tag: [SX - .15, 0, SZ + .92], r: [.8, 1.6, .8] }, plante: { c: [VX, .72, VZ], z: 3.4, tag: [VX + .1, -.22, VZ + .25], r: [.8, 1.6, .8] }, semaine: { c: [RX, 2.2, -LZ / 2 + .1], z: 2.6, tag: [RX, 2.86, -LZ / 2], r: [2.2, .5, .3], y: 2.34 } };
  const boite = (nom, r, p, zone) => { const o = new T.Mesh(new T.BoxGeometry(...r), new T.MeshBasicMaterial({ visible: false })); o.position.set(...p); o.nom = nom; o.zone = zone; scene.add(o); return o; };
  const cibles = Object.entries(LIEUX).map(([k, l]) => boite(k, l.r, [l.c[0], l.y || l.r[1] / 2, l.c[2]]));
  /* Ce qui se change : les surfaces répondent aussi en temps normal, le banc et la plante seulement quand on décore (sinon ils montrent leurs chiffres). */
  const surfaces = [boite("murs", [.1, HM, LZ], [-LX / 2, HM / 2, 0], 1), boite("murs", [LX, HM, .1], [0, HM / 2, -LZ / 2], 1), boite("sol", [LX + .3, .3, LZ + .3], [0, -.15, 0], 1), boite("fenetre", [.2, 1.1, 1.7], [-LX / 2, 1.72, .95], 1), boite("neon", [2.6, 1.7, .2], [.95, 1.85, -LZ / 2 + .05], 1), boite("coin", [.75, 1.0, .85], [2.62, .5, .74], 1)];
  const meubles = [boite("banc", LIEUX.couche.r, [BX, .65, BZ]), boite("plante", LIEUX.plante.r, [VX, .8, VZ])];
  const VUES = { murs: { y: 1.22, el: .42, k: .98 }, sol: { y: .95, el: .84, k: .92 }, fenetre: { x: -2.6, y: 1.45, z: .75, k: 1.75, az: 1.12, el: .32 }, neon: { x: .9, y: 1.45, z: -2.2, k: 1.65, az: .46, el: .34 }, banc: { x: BX, y: .75, z: BZ + .1, k: 1.95, el: .5 }, plante: { x: VX - .1, y: .72, z: VZ, k: 2.8, el: .36 }, coin: { x: 2.5, y: .50, z: .74, k: 3.1, el: .38 } };

  /* ---------- Caméra : un seul mouvement continu d'un poste à l'autre ---------- */
  const V = { x: 0, y: 1.12, z: 0, k: 1, az: Math.PI / 4, el: .56, l: 0 }, C = { ...V }, Vv = Object.fromEntries(Object.keys(V).map(k => [k, 0]));
  let choix = null, decore3d = false, az0 = Math.PI / 4, glisse = 0, pair = 0, reveil = performance.now(), larg = 0, haut = 0, sale = 3, fini = false, visible = true, t0 = performance.now(), raf = 0, tour = 0;
  const tourne = az => { az0 = az ?? Math.PI / 4; if (!doigts.size) C.az = az0; }, repos = { x: 0, y: 1.12, z: 0, k: 1, el: .56, l: 0 };
  function choisir(k) { choix = k; decore3d = false; reveil = performance.now(); if (k) { const l = LIEUX[k]; Object.assign(C, { x: l.c[0], y: l.c[1] - .1, z: l.c[2], k: l.z, el: l.el ?? .42, l: 1 }); tourne(l.az); lampe.position.set(l.c[0] + 1.6, 5, l.c[2] + 2.2); lampe.target.position.set(...l.c); } else { Object.assign(C, repos); tourne(); } auChoix(k); sale = 3; }
  /* ---------- Décorer ---------- */
  const deco = { ...depart }, teintes = new Map(), vers = (c, v, vite) => { const b = new T.Color(v); if (vite) c.copy(b); else teintes.set(c, b); };
  function neon(n, vite) { deco.neon = n; if (n.prisme) for (const c of [M.neon.color, M.neon.emissive, mauve.color]) teintes.delete(c); else { vers(M.neon.color, n.c, vite); vers(M.neon.emissive, n.c, vite); vers(mauve.color, n.c, vite); } }
  let touche = null;                                                                     // dernière surface touchée : la peinture part de là
  function decore(d, vite) {
    reveil = performance.now(); sale = 4;
    for (const z of ["murs", "sol", "fenetre"]) if (d[z] && (d[z].id || d[z]) !== (deco[z].id || deco[z])) { deco[z] = d[z]; etale(z, touche && touche.zone === z && touche.p, habits[z](d[z])); if (vite) { ZONES[z].r.value = 99; coule.delete(ZONES[z]); } }
    if (d.neon && d.neon.id !== deco.neon.id) neon(d.neon, vite); if (d.banc && d.banc !== deco.banc) { deco.banc = d.banc; vers(M.cuir.color, d.banc, vite); }
    if (d.plante && d.plante !== plante.nom) installe(plante, d.plante, [VX, .33, VZ], vite); if (d.coin && d.coin !== coin.nom) installe(coin, d.coin, [2.62, 0, .74], vite); touche = null;
  }
  /* Se tourner vers ce qu'on change ; null : on a fini. */
  function vise(z) { if (!z) { if (decore3d) { decore3d = false; Object.assign(C, repos); tourne(); sale = 3; } return; } reveil = performance.now(); choix = null; if (!decore3d) { etale("murs"); etale("sol"); } decore3d = true; Object.assign(C, repos, VUES[z]); tourne(VUES[z].az); sale = 3; }
  function remue() { coin.v += (coin.v > 0 ? 1 : -1) * 7.5; reveil = performance.now(); }
  /* La plante ou l'objet seul, photographié pour sa vignette. */
  function photo(zone, id, c) {
    const s = new T.Scene(), soleil = new T.DirectionalLight("#fff1de", 2.3), g = new T.Group(); s.environment = env.texture; s.environmentIntensity = .5; soleil.position.set(1.5, 4, 4); s.add(g, soleil, new T.HemisphereLight("#e6f5f0", "#46524f", 1.25));
    if (zone === "plante") { const o = planter(id); o.haute(.92); g.add(o.g); o.g.position.y = .33; cylindre(g, M.terre, .21, .15, .32, 0, .16); cylindre(g, M.terre, .225, .225, .05, 0, .32); cylindre(g, M.noir, .19, .19, .02, 0, .340); } else COINS[id](g);
    const B = new T.Box3().setFromObject(g), m = B.getCenter(new T.Vector3()), t = B.getSize(new T.Vector3()), r = Math.max(t.y * .47 + (t.x + t.z) * .12, (t.x + t.z) * .36) * 1.06, k = new T.OrthographicCamera(-r, r, r, -r, .1, 30), q = Math.min(c.width, canvas.width, canvas.height), pr = rendu.getPixelRatio();
    k.position.copy(m).add(new T.Vector3(5, 3, 5)); k.lookAt(m); rendu.setViewport(0, 0, q / pr, q / pr); rendu.setScissor(0, 0, q / pr, q / pr); rendu.setScissorTest(true); rendu.render(s, k); c.getContext("2d").drawImage(canvas, 0, canvas.height - q, q, q, 0, 0, c.width, c.height);
    rendu.setScissorTest(false); rendu.setViewport(0, 0, larg, haut); libere(g); sale = Math.max(sale, 2); rendu.render(scene, cam);
  }
  function mois(d, vite) {
    reveil = performance.now();
    charge(barres.squat, d.squat, vite); charge(barres.couche, d.couche, vite); charge(barres.terre, d.terre, vite);
    pile.forEach((o, i) => { const on = i >= 16 - d.plaques; o.material.color.set(on ? decor.trait : "#3a4642"); o.material.emissive.set(on ? decor.trait : "#000"); o.material.emissiveIntensity = on ? .28 : 0; });
    halteres.forEach((g, i) => { g.c = i < d.paires ? 1 : 0; if (vite) g.scale.setScalar(g.c || .001); for (const o of g.children.slice(0, 2)) o.material = i === d.paire ? M.trait : M.fonte; });
    serie = d.serie; pousse(vite); ecrit(d.ardoise || []);
    ampoules.forEach((a, i) => { a.c = i < d.semaine ? 1 : 0; }); gemme.but = .13 + .13 * Math.min(1, Math.sqrt(d.carats / 600)); if (vite) gemme.scale.setScalar(gemme.but); sale = 40;
  }
  const p3 = new T.Vector3();
  function image(now) {
    if (fini) return; raf = requestAnimationFrame(image); const dt = Math.min(.05, Math.max(0, (now - t0) / 1000)); t0 = now; if (document.hidden || !visible) return;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; if (w !== larg || h !== haut) { larg = w; haut = h; rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(w, h, false); sale = 3; }
    let bouge = false;
    for (const k in V) { const e = C[k] - V[k]; if (Math.abs(e) > 1e-4 || Math.abs(Vv[k]) > 1e-4) { if (calme()) { V[k] += e * Math.min(1, dt * 16); Vv[k] = 0; } else { const n = 4; for (let i = 0; i < n; i++) { Vv[k] += (46 * (C[k] - V[k]) - 13.2 * Vv[k]) * dt / n; V[k] += Vv[k] * dt / n; } } bouge = true; } }
    if (!doigts.size) { glisse *= Math.exp(-dt * 4); C.az += glisse * dt; C.az += (az0 - C.az) * Math.min(1, dt * .9); }
    for (const Z of coule) { Z.t += dt / .95; bouge = true; if (Z.t >= 1) { Z.r.value = 99; coule.delete(Z); } else Z.r.value = Z.max * (1 - Math.pow(1 - Z.t, 1.9)) + .02; }
    for (const [c, b] of teintes) { c.lerp(b, Math.min(1, dt * 9)); bouge = true; if (Math.abs(c.r - b.r) + Math.abs(c.g - b.g) + Math.abs(c.b - b.b) < .004) { c.copy(b); teintes.delete(c); } }
    for (const e of entrees) { if (e.att > 0) { e.att -= dt; bouge = true; continue; } if (e.c && !calme()) { e.v += (170 * (1 - e.x) - 16 * e.v) * dt; e.x += e.v * dt; } else e.x += (e.c - e.x) * Math.min(1, dt * 14); e.g.scale.setScalar(Math.max(.001, e.x)); if (Math.abs(e.c - e.x) < .004 && Math.abs(e.v) < .03 || !e.c && e.x < .02) { e.g.scale.setScalar(e.c || .001); entrees.delete(e); if (!e.c) e.fin(); } bouge = true; }
    if (Math.abs(coin.s) > .002 || Math.abs(coin.v) > .02) { coin.v += (-150 * coin.s - 5.2 * coin.v) * dt; coin.s += coin.v * dt; bouge = true; } else coin.s = coin.v = 0;
    for (const a of mobiles) { if (a.att > 0) { a.att -= dt; bouge = true; continue; } a.v += (190 * (a.c - a.x) - 21 * a.v) * dt; a.x += a.v * dt; const s = a.sort ? Math.max(.001, 1 - a.x / .62) : 1; a.o.forEach((o, i) => { o.position.x = (i ? 1 : -1) * (a.base + Math.max(a.sort ? 0 : -.01, a.x)); o.scale.setScalar(a.sort ? s : Math.min(1, 1.25 - a.x)); }); if (Math.abs(a.c - a.x) < .002 && Math.abs(a.v) < .01) { mobiles.delete(a); if (a.sort) a.o.forEach(o => o.removeFromParent()); } bouge = true; }
    halteres.forEach(g => { const s = g.scale.x, c = g.c || .001; if (Math.abs(s - c) > .003) { g.scale.setScalar(s + (c - s) * Math.min(1, dt * 10)); bouge = true; } }); plante.F.forEach(f => { if (Math.abs(f.c - f.x) > .003) { f.x += (f.c - f.x) * Math.min(1, dt * 7); f.g.scale.setScalar(Math.max(.001, f.x)); bouge = true; } });
    if (Math.abs(plante.but - plante.haut) > .0005) { plante.haut += (plante.but - plante.haut) * Math.min(1, dt * 7); plante.haute(plante.haut); } if (gemme.but) gemme.scale.setScalar(gemme.scale.x + (gemme.but - gemme.scale.x) * Math.min(1, dt * 7));
    ampoules.forEach(a => { a.x += (a.c - a.x) * Math.min(1, dt * 9); a.o.material.emissiveIntensity = a.x * 2.6; });
    const elan = calme() ? 0 : Math.min(1, Math.max(0, (reveil + 14000 - now) / 2500)); if (elan) { tour += dt * elan; gemme.rotation.y = tour * .5; gemme.position.y = 1.02 + Math.sin(tour * 1.2) * .02; if (deco.neon.prisme) { M.neon.color.setHSL(tour * .06 % 1, .72, .70); M.neon.emissive.copy(M.neon.color); mauve.color.copy(M.neon.color); } }
    if (elan || bouge) coin.anime(coin.s, tour);
    ciel.intensity = .85 - .35 * V.l; cle.intensity = 2.5 - 1.1 * V.l; lampe.intensity = 46 * V.l;
    if (bouge || doigts.size) sale = Math.max(sale, 2); if (!sale && (!elan || (pair ^= 1))) return;          // seule la pierre tourne : une image sur deux suffit
    rendu.shadowMap.needsUpdate = sale > 0;
    const asp = w / h, dh = Math.max(3.72, 4.56 / asp) / V.k, bas = .40 * V.l; cam.left = -dh * asp; cam.right = dh * asp; cam.top = dh * (1 - bas); cam.bottom = -dh * (1 + bas); cam.updateProjectionMatrix();
    cam.position.set(V.x + Math.sin(V.az) * Math.cos(V.el) * 20, V.y + Math.sin(V.el) * 20, V.z + Math.cos(V.az) * Math.cos(V.el) * 20); cam.lookAt(V.x, V.y, V.z);
    rendu.render(scene, cam); if (sale) sale--;
    auCadre({ loupe: V.l, tags: Object.fromEntries(Object.entries(LIEUX).map(([k, l]) => { p3.set(...l.tag).project(cam); return [k, [(p3.x + 1) / 2 * w, (1 - p3.y) / 2 * h]]; })) });
  }
  const doigts = new Map(), rayon = new T.Raycaster(), souris = new T.Vector2(); let dep = 0;
  const a = e => { reveil = performance.now(); doigts.set(e.pointerId, e.clientX); dep = 0; glisse = 0; }, b = e => { if (!doigts.has(e.pointerId)) return; const dx = e.clientX - doigts.get(e.pointerId); doigts.set(e.pointerId, e.clientX); dep += Math.abs(dx); C.az = Math.min(Math.max(az0, Math.PI / 4) + .62, Math.max(Math.min(az0, Math.PI / 4) - .62, C.az - dx * .006)); V.az = C.az; glisse = -dx * .25; };
  /* Ce qu'il y a sous le doigt : un poste, ou une surface à décorer. */
  const sous = (x, y) => { const r = canvas.getBoundingClientRect(); souris.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); rayon.setFromCamera(souris, cam); return rayon.intersectObjects(decore3d ? [...surfaces, ...meubles] : [...cibles, ...surfaces])[0]; };
  const c = e => { if (!doigts.delete(e.pointerId) || e.type !== "pointerup" || dep > 8) return;
    const t = sous(e.clientX, e.clientY), o = t && t.object; if (!decore3d && (choix || !o || !o.zone)) return choisir(o && !o.zone && o.nom !== choix ? o.nom : null); if (!o) return;
    if (o.nom === "coin") remue(); if (ZONES[o.nom]) { touche = { zone: o.nom, p: t.point.toArray() }; etale(o.nom, touche.p); } auZone(o.nom, decore3d); };
  canvas.addEventListener("pointerdown", a); canvas.addEventListener("pointermove", b); for (const n of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(n, c);
  const io = new IntersectionObserver(l => { visible = l[l.length - 1].isIntersecting; }); io.observe(canvas);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!fini) { api.detruire(); auPerdu(); } });
  raf = requestAnimationFrame(image);
  const api = { mois, choisir, choix: () => choix, decore, vise, photo, sous: (x, y) => sous(x, y)?.object.nom, infos: () => ({ ...rendu.info.render, murs: deco.murs.id, sol: deco.sol, fenetre: deco.fenetre, neon: deco.neon.id, banc: deco.banc, plante: plante.nom, coin: coin.nom }), detruire() { if (fini) return; fini = true; cancelAnimationFrame(raf); io.disconnect(); rendu.dispose(); rendu.forceContextLoss(); } };
  return api;
}, { vignette });
})();
