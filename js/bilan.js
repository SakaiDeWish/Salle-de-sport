/* =========================================================
   Cisele — ton année en étapes : un bilan à chaque fin d'année, dans ta pierre
   Une étape, un chiffre. On touche à droite pour avancer, à gauche pour revenir (ou on glisse, ou on touche un trait en haut),
   et chaque étape attend : rien ne défile tout seul. D'une étape à l'autre, la caméra traverse la pierre, un cristal par séance.
   Ici : les chiffres, les mots, les petits dessins et les commandes. La scène est dans js/bilan3d.js, chargée à l'ouverture.
   Proposé sur l'accueil du 15 décembre au 31 janvier, tant qu'il n'a pas été vu ; ensuite il reste dans Suivi, « Un an ».
   Premium : le début est gratuit (ton année, tes séances), la suite se débloque.
   ========================================================= */
const BILAN_MIN = 8;                                                       // séances nécessaires
/* Masses vérifiées : [tonnes, un seul, plusieurs, « chacun »]. Éléphant : Universalis (4 à 6 t) ; A320neo : Airbus ; Concorde : British Airways ;
   obélisque : ministère de la Culture ; 747-400ER : Boeing ; A380 : Guinness ; Ariane 5 : ESA et CNES ; Saturn V : NASA. */
const BILAN_POIDS = [[6, "un éléphant d'Afrique", "éléphants d'Afrique", "chacun"], [79, "un Airbus A320neo à pleine charge", "Airbus A320neo à pleine charge", "chacun"], [185, "un Concorde au décollage", "Concorde au décollage", "chacun"],
  [222, "l'obélisque de la Concorde", "", ""], [413, "un Boeing 747-400ER à pleine charge", "Boeing 747-400ER à pleine charge", "chacun"], [575, "un Airbus A380 à pleine charge", "Airbus A380 à pleine charge", "chacun"], [780, "une fusée Ariane 5 au décollage", "fusées Ariane 5 au décollage", "chacune"], [2800, "la fusée Saturn V au décollage", "", ""]];
function bilanCompare(kg) {
  const t = kg / 1000, [m, un, des, ch] = [...BILAN_POIDS].reverse().find(p => p[0] <= t * 1.01) || []; if (!m) return null;
  const n = des ? Math.floor(t / m + .01) : 1, masse = `(${m.toLocaleString("fr-FR")} t${n > 1 ? " " + ch : ""})`.replace(/ /g, "\u00a0");
  const mot = n > 1 ? `Le poids de ${n} ${des}` : t < m * 1.1 ? `Le poids ${un.startsWith("l") ? "de " : "d'"}${un}` : `Plus lourd ${un.startsWith("l") ? "que " : "qu'"}${un}`;
  return { t, m, n, mot: `${mot} ${masse}.` };
}
/* Un nom d'avion ou de fusée ne se coupe pas en bout de ligne. */
const bilanMot = p => esc(p).replace(/747-400ER|A320neo|Ariane 5|Saturn V/g, "<span>$&</span>");

const bilanSeances = an => getHistory().filter(r => new Date(r.date).getFullYear() === an).sort((a, b) => a.date - b.date);
/* Les années à revoir, la plus récente d'abord. Celle en cours n'arrive que le 15 décembre. */
function bilanAnnees(now = new Date()) {
  const ici = now.getFullYear() - (now.getMonth() === 11 && now.getDate() >= 15 ? 0 : 1), n = new Map();
  for (const r of getHistory()) { const a = new Date(r.date).getFullYear(); if (a <= ici) n.set(a, (n.get(a) || 0) + 1); }
  return [...n].filter(([, k]) => k >= BILAN_MIN).map(([a]) => a).sort((a, b) => b - a);
}

/* ---------- Un petit dessin par étape, dans une boîte de 300 × 64 : la preuve du chiffre ----------
   La même liste de formes sert à l'écran (SVG) et sur l'image à partager (toile) :
   ["b", x, y, largeur, hauteur, teinte] barre ; ["t", x, y, mot, ancre, teinte] mot ; ["l", points] courbe ; ["o", x, y, rayon, teinte] point. */
const BL_TEINTES = { vif: "var(--bl-vif)", fort: "#f1f6f5", doux: "#a9bab6", gris: "#ffffff38" };
const blEcran = F => `<svg viewBox="0 0 300 64" aria-hidden="true">${F.map(([k, x, y, a, b, c]) =>
  k === "b" ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${a.toFixed(1)}" height="${b.toFixed(1)}" rx="${Math.min(a, b, 6) / 2}" fill="${BL_TEINTES[c]}"/>`
  : k === "t" ? `<text x="${x.toFixed(1)}" y="${y}" text-anchor="${b}" fill="${BL_TEINTES[c]}">${esc(a)}</text>`
  : k === "l" ? `<path d="M${x.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="${BL_TEINTES.vif}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`
  : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${a}" fill="${BL_TEINTES[b]}"/>`).join("")}</svg>`;
function blToile(g, F, x0, y0, z, vif, police) {
  const T = { ...BL_TEINTES, vif }; g.save(); g.translate(x0, y0); g.scale(z, z); g.lineJoin = g.lineCap = "round";
  for (const [k, x, y, a, b, c] of F) {
    g.beginPath();
    if (k === "b") { g.fillStyle = T[c]; g.roundRect ? g.roundRect(x, y, a, b, Math.min(a, b, 6) / 2) : g.rect(x, y, a, b); g.fill(); }
    else if (k === "t") { g.fillStyle = T[c]; g.font = `500 13.5px ${police}`; g.textAlign = { middle: "center", end: "right" }[b] || "left"; g.fillText(a, x, y); }
    else if (k === "l") { g.strokeStyle = vif; g.lineWidth = 2.5; x.forEach(([X, Y], i) => g[i ? "lineTo" : "moveTo"](X, Y)); g.stroke(); }
    else { g.fillStyle = T[b]; g.arc(x, y, a, 0, 7); g.fill(); }
  }
  g.restore();
}
/* Des barres sur toute la largeur, leur initiale dessous ; celles qui comptent sont vives. */
const blBarres = (V, mots, vives) => { const h = Math.max(...V), p = 300 / V.length, l = Math.min(22, p * .56); return V.flatMap((v, i) => { const e = v ? Math.max(4, 40 * v / h) : 2; return [["b", p * (i + .5) - l / 2, 43 - e, l, e, vives.includes(i) ? "vif" : "gris"], ["t", p * (i + .5), 61, mots[i], "middle", vives.includes(i) ? "fort" : "doux"]]; }); };

/* Toutes les étapes de l'année. Un chiffre qui n'a rien à dire (aucune charge, une seule semaine…) n'y est pas.
   Une étape : { cle, texte (le chiffre), b (ce que c'est), p (la phrase), moi (la phrase sur l'image partagée), dessin, question, s (sa place dans la pierre) }. */
function bilanDonnees(an) {
  const L = bilanSeances(an), gains = caratsParSeance(), gs = goalStatus(), M0 = new Date(L[0].date).getMonth(), M1 = new Date(L[L.length - 1].date).getMonth(), nomMois = m => new Date(an, m, 1).toLocaleDateString("fr-FR", { month: "long" }), P = (n, m) => n > 1 ? m + "s" : m;
  const mois = Array.from({ length: M1 - M0 + 1 }, (_, i) => ({ nom: nomMois(M0 + i), seances: L.filter(r => new Date(r.date).getMonth() === M0 + i).map(r => ({ record: !!gains.get(r.id ?? r.date)?.progres })) }));
  const fin = +new Date(an + 1, 0, 1), carats = getHistory().reduce((s, r) => s + (r.date < fin ? gains.get(r.id ?? r.date)?.carats || 0 : 0), 0);
  const kg = L.reduce((s, r) => s + (r.volume || 0), 0), ms = L.reduce((s, r) => s + (r.dureeMs || 0), 0);
  /* Tes séances : les jours et le moment qui reviennent. */
  const J = Array(7).fill(0), Q = { "le matin": 0, "à midi": 0, "l'après-midi": 0, "le soir": 0 };
  for (const r of L) { const d = new Date(r.date), h = d.getHours(); J[(d.getDay() + 6) % 7]++; Q[h >= 5 && h < 11 ? "le matin" : h >= 11 && h < 14 ? "à midi" : h >= 14 && h < 18 ? "l'après-midi" : "le soir"]++; }
  const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"], forts = J.map((n, i) => n >= Math.max(...J) * .85 ? i : -1).filter(i => i >= 0), [quand, nq] = Object.entries(Q).sort((a, b) => b[1] - a[1])[0], plutot = nq > L.length * .6;
  const noms = forts.map(i => "le " + JOURS[i]), liste = noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}` : noms[0], tous = (L[L.length - 1].date - L[0].date) / 864e5 / Math.max(1, L.length - 1);
  const suite = [{ cle: "seances", texte: String(L.length), b: P(L.length, "séance"), p: forts.length <= 3 ? `Surtout ${liste}${plutot ? `, plutôt ${quand}` : ""}.` : `Une tous les ${fmtNb(Math.max(1, Math.round(tous * 10) / 10))} jours${plutot ? `, plutôt ${quand}` : ""}.`, dessin: blBarres(J, [..."LMMJVSD"], forts.length <= 3 ? forts : []) }];
  if (kg >= 1000) {
    const q = bilanCompare(kg), dessin = [];
    if (q) { const z = 300 / q.t, l = Math.min(300, q.m * z), r = 300 - q.n * l; for (let i = 0; i < q.n; i++) { dessin.push(["b", i * l, 14, l - 3, 20, "doux"]); if (l > 44 || !i) dessin.push(["t", l > 44 ? (i + .5) * l - 1.5 : 0, 54, q.m.toLocaleString("fr-FR") + " t", l > 44 ? "middle" : "start", "doux"]); } if (r > 5) { dessin.push(["b", 300 - r, 14, r, 20, "vif"]); if (r > 58) dessin.push(["t", 300 - r / 2, 54, `+ ${Math.round(q.t - q.n * q.m).toLocaleString("fr-FR")} t`, "middle", "fort"]); } }
    suite.push({ cle: "tonnes", ...(enLb() ? { texte: Math.round(versAff(kg)).toLocaleString("fr-FR"), b: "livres soulevées" } : { texte: (kg < 1e4 ? fmtNb(Math.round(kg / 100) / 10) : Math.round(kg / 1000).toLocaleString("fr-FR")) + " t", b: "soulevées" }), p: q ? q.mot : `${fmtPoids(kg / L.length, true)} par séance en moyenne.`, dessin: dessin.length ? dessin : null });
  } else if (ms > 36e5) suite.push({ cle: "heures", texte: Math.round(ms / 36e5) + " h", b: "d'entraînement", p: `${Math.round(ms / L.length / 6e4)} minutes par séance en moyenne.` });
  /* Le mouvement qui a le plus progressé : du premier mois où tu l'as fait à ton meilleur poids de l'année. Les quatre grands passent d'abord. */
  const ex = new Map(); for (const r of L) for (const e of r.exercises || []) { const top = Math.max(0, ...(e.sets || []).map(s => s.reps ? s.poids || 0 : 0)); if (!top) continue; const o = ex.get(e.exId) || { nom: e.nom, id: e.exId, n: 0, d0: r.date, a: top, b: top, points: [] }; o.n++; o.points.push([r.date, top]); if (r.date - o.d0 < 21 * 864e5) o.a = Math.max(o.a, top); o.b = Math.max(o.b, top); ex.set(e.exId, o); }
  const AU = { squat: "au squat", couche: "au développé couché", terre: "au soulevé de terre", tirage: "au tirage" }, grand = id => Object.keys(SALLE_POSTES).find(k => SALLE_POSTES[k].ids[0] === id);
  const top = [...ex.values()].filter(o => o.n >= 3 && o.b > o.a).sort((x, y) => !!grand(y.id) - !!grand(x.id) || y.b - y.a - (x.b - x.a))[0];
  if (top) {
    const pts = top.points, bas = Math.min(...pts.map(p => p[1])), d0 = pts[0][0], d1 = pts[pts.length - 1][0], C = pts.map(([d, k]) => [4 + 292 * (d - d0) / (d1 - d0 || 1), 42 - 32 * (k - bas) / (top.b - bas || 1)]), im = C[pts.findIndex(p => p[1] === top.b)], m0 = nomMois(new Date(d0).getMonth()), m1 = nomMois(new Date(d1).getMonth());
    suite.push({ cle: "progres", texte: `${fmtNb(versAff(top.b))} ${uPoids()}`, b: grand(top.id) ? AU[grand(top.id)] : top.nom, p: `En ${m0}, tu étais à ${fmtNb(versAff(top.a))}.`, moi: `En ${m0}, j'étais à ${fmtNb(versAff(top.a))} ${uPoids()}.`, dessin: [["l", C], ["o", ...C[0], 4, "doux"], ["o", ...im, 5.5, "fort"], ["t", 0, 62, m0, "start", "doux"], ...(m1 !== m0 ? [["t", 300, 62, m1, "end", "doux"]] : [])] });
  }
  /* La plus longue série tenue dans l'année ; les vacances ne la coupent pas. */
  const sem = []; let serie = [], longue = []; for (let w = weekKey(L[0].date); w < fin && w <= Date.now(); w = semaineSuivante(w)) { const o = { tenue: gs.tenue(w), pause: gs.enPause(w) }; sem.push(o); if (o.tenue) { serie.push(o); if (serie.length > longue.length) longue = [...serie]; } else if (!o.pause && w !== weekKey(Date.now())) serie = []; }
  if (longue.length > 1) { const p = 300 / sem.length, l = Math.min(12, p * .62); suite.push({ cle: "serie", texte: String(longue.length), large: 1.8, b: "semaines d'affilée", p: "Sans en manquer une.", dessin: [...sem.map((o, i) => { const e = o.tenue ? 30 : 7; return ["b", p * (i + .5) - l / 2, 42 - e, l, e, longue.includes(o) ? "vif" : o.tenue ? "doux" : "gris"]; }), ["t", 0, 62, mois[0].nom, "start", "doux"], ...(mois.length > 1 ? [["t", 300, 62, mois[mois.length - 1].nom, "end", "doux"]] : [])] }); }
  /* Le plus gros mois se place à sa vraie place dans l'année. On le fait deviner quand il est seul en tête. */
  const n = suite.length + (mois.length > 1 ? 1 : 0), S = i => n > 1 ? .16 + .86 * i / (n - 1) : .5;
  if (mois.length > 1) {
    const c = mois.map(m => m.seances.length), haut = Math.max(...c), tetes = c.map((v, i) => v === haut ? i : -1).filter(i => i >= 0), g = tetes[0], tri = c.map((_, i) => i).sort((a, b) => c[b] - c[a] || a - b), s = .055 + .9 * (g + .5) / mois.length;
    const i = Math.min(n - 1, Math.max(1, Array.from({ length: n }, (_, k) => k).reduce((a, k) => Math.abs(S(k) - s) < Math.abs(S(a) - s) ? k : a, 0))), ex2 = tetes.slice(1).map(t => mois[t].nom);
    suite.splice(i, 0, { cle: "mois", texte: String(haut), large: 1.8, b: `${P(haut, "séance")} en ${mois[g].nom}`, p: ex2.length ? `Et autant en ${ex2.length > 1 ? `${ex2.slice(0, -1).join(", ")} et ${ex2[ex2.length - 1]}` : ex2[0]}.` : "Ton plus gros mois.", moi: ex2.length ? undefined : "Mon plus gros mois.", dessin: blBarres(c, mois.map(m => m.nom[0].toUpperCase()), tetes),
      question: tetes.length < 2 && tri.length > 2 && c[tri[2]] ? tri.slice(0, 3).sort((a, b) => a - b).map(t => ({ nom: mois[t].nom, bon: t === g })) : null });
  }
  suite.forEach((c, i) => { c.s = S(i); });
  return { an, n: L.length, mois, etapes: suite, carats, kg, ms, serie: longue.length, debut: mois[0].nom, records: mois.some(m => m.seances.some(x => x.record)) };
}

/* ---------- Les images à partager : celle de l'étape `k`, ou l'image finale (la pierre et tes chiffres) ---------- */
const bilanVif = () => palettePierre(document.documentElement).c1.map(x => Math.round((x + (1 - x) * .3) * 255));
async function bilanImage(D, k, vue) {
  await Promise.all([document.fonts.load("200px Anton"), document.fonts.ready]).catch(() => {});
  const W = 1080, H = 1920, c = document.createElement("canvas"), g = c.getContext("2d"), css = getComputedStyle(document.documentElement), corps = getComputedStyle(document.body).fontFamily, disp = css.getPropertyValue("--font-display").trim() || corps, e = D.etapes[k - 1]; c.width = W; c.height = H;
  g.fillStyle = "#070909"; g.fillRect(0, 0, W, H); g.textAlign = "center";
  let seule = null; if (!vue && window.pierre3dOk && pierre3dOk()) { try { seule = document.createElement("canvas"); vue = await bilanScene(seule, D, D.etapes); } catch { vue = null; } }
  if (vue) g.drawImage(vue.image(W, H, e ? k : D.etapes.length + 1), 0, 0);
  else if (!e) { const p = etatPierre(D.carats); FACETTES.forEach(([pts, o], i) => { const f = new Path2D(); pts.split(" ").map(q => q.split(",").map(Number)).forEach(([x, y], j) => f[j ? "lineTo" : "moveTo"](W / 2 + (x - 12) * 32, 620 + y * 32)); f.closePath(); g.globalAlpha = i <= p.etape ? o : .14; g.fillStyle = `rgb(${bilanVif()})`; g.fill(f); }); g.globalAlpha = 1; }
  if (seule) vue?.detruire();
  if (e) {
    const d = g.createLinearGradient(0, H * .50, 0, H * .66); d.addColorStop(0, "#07090900"); d.addColorStop(1, "#070909f2"); g.fillStyle = d; g.fillRect(0, H * .5, W, H * .5);
    g.fillStyle = "#f1f6f5"; if (!vue) { g.font = "430px Anton"; g.fillText(e.texte, W / 2, 940, W - 160); }
    g.font = `800 86px ${disp}`; g.fillText(e.b, W / 2, 1236, W - 120);
    g.font = `500 47px ${corps}`; g.fillStyle = "#dbe6e3"; let y = 1318, l = ""; const mots = (e.moi || e.p).split(" ");
    for (const m of mots) { const essai = l ? l + " " + m : m; if (l && g.measureText(essai).width > 800) { g.fillText(l, W / 2, y); y += 62; l = m; } else l = essai; } g.fillText(l, W / 2, y);
    if (e.dessin) blToile(g, e.dessin, W / 2 - 390, y + 56, 2.6, `rgb(${bilanVif()})`, corps);
    g.textAlign = "center"; g.fillStyle = "#a9bab6"; g.font = `600 40px ${corps}`; g.fillText(`Mon année ${D.an} avec Cisele`, W / 2, 1812, W - 120);
  } else {
    g.fillStyle = "#f1f6f5"; g.font = `800 92px ${disp}`; g.fillText(`Mon année ${D.an}`, W / 2, 250, W - 120);
    const bloc = [[String(D.n), D.n > 1 ? "séances" : "séance"], D.kg >= 1000 ? [enLb() ? Math.round(versAff(D.kg) / 1000) + "k" : (D.kg < 1e4 ? fmtNb(Math.round(D.kg / 100) / 10) : Math.round(D.kg / 1000).toLocaleString("fr-FR")) + " t", enLb() ? "livres" : "soulevées"] : D.ms > 36e5 ? [Math.round(D.ms / 36e5) + " h", "de sport"] : null, D.serie > 1 ? [String(D.serie), "semaines d'affilée"] : null].filter(Boolean);
    bloc.forEach(([v, l], i) => { const x = W * (i + .5) / bloc.length; g.fillStyle = "#f1f6f5"; g.font = "150px Anton"; g.fillText(v, x, 1540, W / bloc.length - 30); g.fillStyle = "#a9bab6"; g.font = `500 38px ${corps}`; g.fillText(l, x, 1602, W / bloc.length - 20); });
    g.fillStyle = "#a9bab6"; g.font = `600 40px ${corps}`; g.fillText(`Cisele, pierre ${etatPierre(D.carats).nom.toLowerCase()} de ${enCarats(D.carats)}`, W / 2, 1772, W - 120);
  }
  return new Promise(ok => c.toBlob(ok, "image/png"));
}
/* Le moteur, le décor puis la scène, sur la toile donnée. Sans premium, la suite n'y est même pas : juste un arrêt vide après la première étape. */
async function bilanScene(canvas, D, vues, auPerdu) {
  await vue3dChargerMoteur(); await chargeScript("js/bilan3d.js", () => window.monterBilan);
  const pal = palettePierre(document.documentElement), arrets = vues.map(({ cle, texte, large, s }) => ({ cle, texte, large, s }));
  if (vues.length < D.etapes.length) arrets.push({ cle: "seances", s: D.etapes[vues.length].s });
  return monterBilan(canvas, { mois: D.mois, arrets, sortie: vues.length === D.etapes.length, couleurs: [pal.c1, pal.c2, pal.c3, pal.core], faces: Strates.facettes(pal.forme), auPerdu });
}

/* ---------- Les étapes : 0 devant ta pierre, puis un chiffre à la fois, et la pierre entière à la fin ---------- */
let bilanFerme = null;                                                     // non nul : le bilan est ouvert
/* Pas encore d'année à revoir : le même bilan avec les données d'exemple. C'est écrit dessus à chaque étape, rien ne s'enregistre ni ne se partage. */
function bilanExemple(clavier = false) {
  const n = new Map(); dansExemple(() => getHistory().forEach(r => { const a = new Date(r.date).getFullYear(); n.set(a, (n.get(a) || 0) + 1); }));
  bilanOuvre([...n].sort((a, b) => b[1] - a[1])[0][0], clavier, true);
}
function bilanOuvre(an = bilanAnnees()[0], clavier = false, exemple = false) {
  if (!an || bilanFerme) return;
  const D = exemple ? dansExemple(() => bilanDonnees(an)) : bilanDonnees(an), entier = estPremium(), calme = matchMedia("(prefers-reduced-motion: reduce)").matches, ici = document.activeElement;
  const vues = entier ? D.etapes : D.etapes.slice(0, 1), N = vues.length + 2, total = D.etapes.length + 2;
  const z = document.createElement("div"); z.className = "bl attend" + (clavier ? " clavier" : ""); z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", `Ton année ${an}${exemple ? ", exemple" : ""}`); z.style.setProperty("--bl-vif", `rgb(${bilanVif()})`);
  const mot = (html, k, plus = "") => `<div class="bl-mot${plus}" data-k="${k}">${html}</div>`;
  z.innerHTML = `<div class="bl-toile"></div><div class="bl-gemme" aria-hidden="true">${miniPierre(etatPierre(D.carats).etape)}</div>
    <button type="button" class="bl-va bl-avant" aria-label="Étape précédente"></button><button type="button" class="bl-va bl-apres" aria-label="Étape suivante"></button>
    <div class="bl-barre">${Array.from({ length: total }, (_, i) => `<button type="button" data-bl-va="${i}" aria-label="Étape ${i + 1} sur ${total}"${i < N ? "" : " disabled"}><i></i></button>`).join("")}</div>
    ${exemple ? `<span class="bl-exemple">Exemple</span>` : ""}<div class="bl-haut"><button type="button" class="bl-rond bl-partage" data-bl="etape" aria-label="Partager cette étape">${icon("share")}</button><button type="button" class="bl-rond bl-x" aria-label="Fermer">${icon("x")}</button></div>
    <div class="bl-mots">${mot(`<h2>Ton année ${an}</h2><p>Un cristal allumé par séance${D.records ? ", doré quand tu bats un record" : ""}.</p><div class="bl-actions"><button type="button" class="btn btn-primary" data-bl="entrer">Entrer dans ta pierre</button></div>`, 0, " bl-bord")}${vues.map((e, i) =>
      mot(`${e.question ? `<div class="bl-question"><h2>Ton plus gros mois ?</h2><div class="bl-choix">${e.question.map((q, j) => `<button type="button" class="bl-reponds" data-bl-choix="${j}">${esc(q.nom)}</button>`).join("")}</div></div>` : ""}<div class="bl-reponse"><em>${esc(e.texte)}</em><h3>${esc(e.b)}</h3><p>${bilanMot(e.p)}</p>${e.dessin ? blEcran(e.dessin) : ""}</div>`, i + 1, e.question ? " bl-devine" : "")).join("")}${
      mot(entier && exemple ? `<h2>Et la tienne ?</h2><p>Elle arrive le 15 décembre, avec au moins ${BILAN_MIN} séances dans l'année.</p><div class="bl-actions"><button type="button" class="btn btn-primary" data-bl="fermer">Fermer</button><button type="button" class="btn btn-ghost" data-bl="revoir">Revoir</button></div>`
        : entier ? `<h2>${enCarats(D.carats)}</h2><p>${D.n > 1 ? `Tes ${D.n} séances étaient dedans` : "Ta séance était dedans"}.</p><div class="bl-actions"><button type="button" class="btn btn-primary" data-bl="fin">${icon("share")} Partager</button><button type="button" class="btn btn-ghost" data-bl="revoir">Revoir</button></div>`
        : `<h2>La suite de ton année</h2><p>Tes tonnes, ton plus gros mois, ton plus beau record, et une image à partager à chaque étape.</p><div class="bl-actions"><button type="button" class="btn btn-primary" data-bl="debloquer">Débloquer</button></div><span class="prem-pastille">${icon("gem")} Premium</span>`, N - 1, " bl-bord")}</div>
    <p class="bl-aide" aria-hidden="true">Touche à droite pour avancer, à gauche pour revenir.</p><p class="visually-hidden" role="status"></p>`;
  const $ = s => z.querySelector(s), M = [...z.querySelectorAll(".bl-mot")], traits = [...z.querySelectorAll(".bl-barre button")], avantB = $(".bl-avant"), apresB = $(".bl-apres"), aide = $(".bl-aide"), dire = $("[role=status]"), gemme = $(".bl-gemme");
  const lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let vue = null, raf = 0, t0 = performance.now(), ferme = false, k = 0, venu = 0, u = 0, v = 0, glisse = 0, geste = t0, paire = false, bout = false; const repondu = new Set();
  z.querySelectorAll(".bl-devine .bl-reponse").forEach(r => { r.inert = true; });        // pas de réponse lue avant l'heure
  const attend = i => !!vues[i - 1]?.question && !repondu.has(i);         // la question de cette étape n'a pas encore sa réponse

  function maj() {
    traits.forEach((b, i) => { b.classList.toggle("vu", i <= k); if (i === k) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    M.forEach((m, i) => { m.inert = i !== k; }); avantB.disabled = k === 0; apresB.disabled = k === N - 1;
    const part = $(".bl-partage"); part.classList.toggle("cache", !entier || exemple || k === 0 || k === N - 1 || attend(k)); part.inert = part.classList.contains("cache"); aide.classList.toggle("vu", k === 1 && !z.dataset.su);
    const e = vues[k - 1]; dire.textContent = `Étape ${k + 1} sur ${total}. ` + (!e ? M[k].querySelector("h2").textContent + ". " + M[k].querySelector("p").textContent : attend(k) ? `Ton plus gros mois ? ${e.question.map(q => q.nom).join(", ")}.` : `${e.texte} ${e.b}. ${M[k].querySelector(".bl-reponse p").textContent}`);
    if (k === N - 1 && entier && !exemple && !bout) { bout = true; }
    if (!z.contains(document.activeElement) || document.activeElement.closest("[inert], :disabled")) (k === 0 || k === N - 1 ? M[k].querySelector("button") : apresB).focus({ preventScroll: true });
  }
  function va(x) {
    x = Math.min(N - 1, Math.max(0, x)); geste = performance.now();
    if (x === k + 1 && attend(k)) return repond();                         // passer la question : la réponse d'abord
    if (x === k) return; if (k === 1) z.dataset.su = "1"; venu = k; k = x; haptique(k === N - 1 ? "succes" : "leger"); maj();
  }
  function repond(j) {
    const e = vues[k - 1], q = e.question[j]; repondu.add(k); M[k].classList.add("repondu"); M[k].querySelector(".bl-question").inert = true; M[k].querySelector(".bl-reponse").inert = false;
    M[k].querySelector(".bl-reponse p").textContent = !q ? e.p : q.bon ? "Bien vu, c'est ton plus gros mois." : `Pas ${q.nom} : ton plus gros mois, c'est ${e.question.find(x => x.bon).nom}.`;
    haptique(q && !q.bon ? "erreur" : "succes"); vue?.cache(k, false); maj();
  }
  /* Les mots suivent la caméra : ceux qu'on quitte partent avec elle, les nouveaux arrivent quand elle s'arrête. */
  function temps() {
    M.forEach((m, i) => { const o = i === k || i === venu ? 1 - lisse(.08, .4, Math.abs(u - i)) : 0; m.style.opacity = o.toFixed(3); m.style.visibility = o ? "" : "hidden"; m.style.transform = `translateX(${((i - u) * 60).toFixed(1)}px)`; });
    gemme.style.opacity = Math.max(1 - lisse(.05, .4, u), entier ? 1 - lisse(.05, .4, N - 1 - u) : 0).toFixed(3);
  }
  const marche = now => {
    if (ferme) return; raf = requestAnimationFrame(marche); const dt = Math.min(.05, Math.max(.001, (now - t0) / 1000)); t0 = now; if (document.hidden) return;
    /* Un ressort sans rebond : on peut changer d'avis en route, il repart de sa vitesse. Plus lent pour entrer dans la pierre et en sortir. */
    const but = k + glisse, bord = Math.min(u, but) < .97 || entier && Math.max(u, but) > N - 1.97, d = calme ? .1 : glisse ? .12 : bord && vue ? .60 : .32 + .05 * Math.min(4, Math.max(0, Math.abs(k - venu) - 1)), w = 2 / d, x = w * dt, f = Math.exp(-x), e = u - but, r = (v + w * e) * dt;
    v = (v - w * r) * f; u = but + (e + r) * f; if (Math.abs(u - but) < 1e-4 && Math.abs(v) < 1e-3) { u = but; v = 0; }
    temps(); if (!vue) return; if (!v && now - geste > 15e3 && (paire = !paire)) return; vue.rendre(u, v, now, dt);      // au repos, une image sur deux suffit
  };
  const quitte = bilanFerme = () => { if (ferme) return; ferme = true; bilanFerme = null; cancelAnimationFrame(raf); document.removeEventListener("keydown", touche, true); z.classList.add("part"); document.documentElement.classList.remove("bl-ouvert"); setTimeout(() => { vue?.detruire(); z.remove(); }, 240); if (ici?.isConnected) ici.focus({ preventScroll: true }); if (bout) renderHome(); };
  function touche(e) {
    z.classList.add("clavier"); const pas = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key];
    if (e.key === "Escape") quitte(); else if (pas) va(k + pas); else if (e.key === "Home") va(0); else if (e.key === "End") va(N - 1);
    else if (e.key === "Tab") { const F = [...z.querySelectorAll("button:not(:disabled)")].filter(b => !b.closest("[inert]") && b.offsetParent && getComputedStyle(b).visibility !== "hidden"), i = F.indexOf(document.activeElement); F[(i + (e.shiftKey ? -1 : 1) + F.length) % F.length].focus({ preventScroll: true }); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }
  z.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return; const a = b.dataset.bl;
    if (b.classList.contains("bl-x")) quitte();
    else if (b === avantB || b === apresB) { if (!tire) va(k + (b === avantB ? -1 : 1)); tire = false; }
    else if (b.dataset.blVa) va(+b.dataset.blVa); else if (b.dataset.blChoix) repond(+b.dataset.blChoix);
    else if (a === "entrer") va(1); else if (a === "revoir") va(0); else if (a === "fermer") quitte();
    else if (a === "debloquer") { quitte(); premiumPour("bilan"); }
    else if (a) partageBouton(b, () => bilanImage(D, a === "fin" ? 0 : k, vue), `cisele-${an}${a === "fin" ? "" : "-" + vues[k - 1].cle}.png`, `Mon année ${an}`);
  });
  /* Glisser : la caméra suit le doigt, puis va à l'étape la plus proche. */
  let g = null, tire = false;
  for (const zone of [avantB, apresB]) {
    zone.addEventListener("touchmove", e => e.preventDefault(), { passive: false });        // sinon, après un geste vif, le toucher suivant est avalé
    zone.addEventListener("pointerdown", e => { g = { x: e.clientX, y: e.clientY, id: e.pointerId, pas: [[e.timeStamp, e.clientX]] }; tire = false; });
    zone.addEventListener("pointermove", e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; g.pas.push([e.timeStamp, e.clientX]); if (!tire && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - g.y)) { tire = true; zone.setPointerCapture?.(e.pointerId); } if (tire) { const x = -dx / innerWidth, mur = x > 0 ? k === N - 1 || attend(k) : k === 0; glisse = mur ? x * .12 : Math.min(.6, Math.max(-.6, x * .9)); geste = performance.now(); } });
    for (const t of ["pointerup", "pointercancel"]) zone.addEventListener(t, e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, [t0g, x0g] = g.pas.find(q => e.timeStamp - q[0] < 110) || g.pas[g.pas.length - 1], elan = (e.clientX - x0g) / Math.max(8, e.timeStamp - t0g), vite = Math.abs(elan) > .35 && elan * dx > 0; g = null; if (!tire) return; glisse = 0; if (t === "pointerup" && (Math.abs(dx) > innerWidth * .24 || vite && Math.abs(dx) > 30)) va(k + (dx < 0 ? 1 : -1)); setTimeout(() => { tire = false; }, 60); });
  }
  z.addEventListener("pointerdown", () => z.classList.remove("clavier"));
  document.addEventListener("keydown", touche, true); document.body.append(z); document.documentElement.classList.add("bl-ouvert"); temps(); maj(); raf = requestAnimationFrame(marche);
  /* Sans 3D (mouvements réduits, pas de carte graphique, première fois hors ligne) : les mêmes étapes, les chiffres en grand. */
  const plat = () => { vue = null; z.classList.remove("attend"); z.classList.add("sans3d"); };
  if (calme || !(window.pierre3dOk && pierre3dOk())) return plat();
  const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); $(".bl-toile").append(c);
  bilanScene(c, D, vues, plat).then(x => { if (ferme) return x.detruire(); vues.forEach((e, i) => { if (attend(i + 1)) x.cache(i + 1, true); }); vue = x; vue.rendre(u, 0, performance.now(), 0); requestAnimationFrame(() => z.classList.remove("attend")); }).catch(() => { if (!ferme) plat(); });
}

/* ---------- Les portes d'entrée : l'accueil en fin d'année, puis Suivi, « Un an » ---------- */
/* Sur l'accueil du 15 décembre au 15 janvier ; toute l'année dans l'onglet Bilans du Suivi. */
const bilanCarte = (an, n, classe = "") => `<button class="card home-cta home-bilan${classe}" type="button" data-bilan-an="${an}"><svg class="bl-cristaux" viewBox="0 0 48 48" aria-hidden="true"><path d="M11 45 6 24l7-9 6 10-3 20z"/><path d="M18 45 16 14l8-11 8 11-3 31z"/><path d="M32 45l-1-20 6-9 6 11-5 18z"/></svg>
    <div><h2 class="display-sm">Ton année ${an}</h2><p class="day-focus">${n} séances, vues de l'intérieur de ta pierre.</p></div><span class="home-cta-go">${icon("chevron-right")}</span></button>`;
function bilanCarteHtml(now = new Date()) {
  const m = now.getMonth(), j = now.getDate(); if (!(m === 11 && j >= 15 || m === 0 && j <= 15)) return "";
  const an = m ? now.getFullYear() : now.getFullYear() - 1, n = bilanSeances(an).length;
  return n < BILAN_MIN ? "" : bilanCarte(an, n);
}
function renderBilans() {
  document.getElementById("panel-bilans").innerHTML = bilanAnnees().map(an => bilanCarte(an, bilanSeances(an).length)).join("")
    || `<p class="day-focus">Ton premier bilan arrive le 15 décembre, avec au moins ${BILAN_MIN} séances dans l'année.</p><button type="button" class="btn btn-ghost btn-sm" data-bilan-exemple>Voir un exemple</button>`;
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-bilan-an], [data-bilan-exemple]"); if (!b) return; if (b.dataset.bilanAn) bilanOuvre(+b.dataset.bilanAn, !e.detail); else bilanExemple(!e.detail); });
