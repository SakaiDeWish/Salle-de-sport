/* =========================================================
   Cisele — « Ta salle », une vue du Suivi : tes records posés dans une salle, mois par mois
   Les trois barres, la poulie et le râtelier portent les vraies charges (disques de compétition), l'ardoise les records sans
   charge ; une plante pousse avec la série, une ampoule par séance de la semaine, la pierre sur son socle.
   Chaque poste montre l'exercice qu'on veut, et tout le décor se change en le touchant, avec les étoiles de l'Atelier.
   Ici : les données, les mots, la règle des mois et le bac à décorer. La scène est dans js/salle3d.js, chargée à la première ouverture.
   ========================================================= */
/* Un poste accueille tous les exercices qui se font avec son matériel. Sans choix de ta part : le premier de `ids` que tu pratiques, sinon celui que tu fais le plus. */
const SALLE_POSTES = {
  squat: { seul: "squat à la barre", ids: ["squat-barre", "front-squat", "squat-sumo"], aussi: ["developpe-militaire", "good-morning", "mollets-debout-barre"] },
  couche: { seul: "développé couché", ids: ["developpe-couche-barre", "developpe-incline-barre", "developpe-couche-prise-serree", "developpe-decline-barre"], aussi: ["hip-thrust", "barre-au-front", "barre-au-front-incline"] },
  terre: { seul: "soulevé de terre", ids: ["souleve-de-terre", "souleve-de-terre-barre-hexagonale", "souleve-terre-sumo", "souleve-terre-roumain", "rack-pull"] },
  tirage: { seul: "tirage à la poulie", ids: ["tirage-vertical", "tirage-vertical-prise-serree", "tirage-horizontal-poulie", "tirage-bras-tendus"] },
  halteres: { ids: [] }, ardoise: { ids: [] }
};
const SALLE_MATERIEL = { barre: "terre", halteres: "halteres", poulie: "tirage", machine: "tirage", "poids-du-corps": "ardoise" };
/* Le modèle 3D de chaque exercice (js/materiel3d.js) : le premier motif reconnu dans son identifiant, sinon celui du poste. */
const SALLE_MODELES = {
  squat: [[/./, "rack"]],
  couche: [[/front-incline/, "banc-incline-ez"], [/front/, "banc-ez"], [/incline/, "banc-incline"], [/decline/, "banc-decline"], [/hip-thrust/, "banc-hanches"], [/./, "banc"]],
  terre: [[/hexagonale/, "hexagonale"], [/rack-pull/, "cales"], [/./, "droite"]],
  tirage: [[/t-bar/, "t-bar"], [/pupitre/, "pupitre"], [/horizontale$/, "presse-assise"], [/verticale$/, "presse-verticale"], [/presse/, "presse"], [/hack/, "hack"], [/leg-extension/, "leg-extension"], [/leg-curl-assis/, "leg-curl-assis"], [/leg-curl-debout/, "leg-curl-debout"], [/leg-curl/, "leg-curl"], [/mollets-assis/, "mollets-assis"], [/smith|guide$/, "smith"], [/mollets/, "mollets-debout"],
    [/pec-deck/, "pec-deck"], [/epaules-convergent/, "epaules-disques"], [/convergente/, "developpe-disques"], [/epaules-machine/, "epaules"], [/rowing-machine/, "rowing-machine"], [/curl-machine/, "curl-machine"], [/dips-machine/, "dips-machine"], [/(ab|ad)duction-machine/, "adducteurs"], [/hyperextension/, "hyper-inverse"], [/hip-thrust-machine/, "hip-machine"], [/kickback-fessier-machine/, "kickback"], [/laterales-machine/, "laterales"], [/crunch-machine/, "crunch-machine"], [/lombaire/, "lombaire"],
    [/prise-serree/, "tirage-serre"], [/tirage-horizontal/, "tirage-bas"], [/vis-a-vis|ecarte-poulie/, "vis-a-vis"], [/curl-marteau-corde|nuque|pull-through/, "basse-corde"], [/curl-poulie/, "basse-barre"], [/kickback|hanche/, "basse-sangle"], [/laterales/, "basse-poignee"], [/un-bras|pallof/, "poulie-poignee"], [/bras-tendus|extension-poulie/, "poulie-barre"], [/corde|face-pull|crunch/, "poulie-corde"], [/./, "tirage-haut"]],
  halteres: [[/swing/, "kettlebell"], [/gobelet/, "gobelet"], [/rowing-haltere|nuque|pull-over|concentration|kickback|egyptienne|unilateral|unijambiste/, "haltere"], [/./, "halteres"]],
  ardoise: [[/tractions-lestees/, "traction-lest"], [/traction|muscle-up|suspendu/, "traction"], [/dips-banc/, "dips-banc"], [/dips/, "dips"], [/roulette/, "roulette"], [/rowing-inverse/, "barre-basse"], [/l-sit/, "parallettes"], [/elastique|clamshell/, "elastique"], [/pompes-(de|in)clinees|hanche-banc|pistol/, "caisse"], [/./, "tapis"]]
};
/* Les machines qu'on charge en disques : des deux côtés, ou d'un seul. Les autres ont une pile de plaques. */
const SALLE_COTES = { presse: 2, "presse-verticale": 2, hack: 2, "mollets-assis": 2, "hip-machine": 2, "hyper-inverse": 2, "developpe-disques": 2, "epaules-disques": 2, "t-bar": 1, "traction-lest": 1 };
const SALLE_BARRES = ["rack", "banc", "banc-incline", "banc-decline", "banc-hanches", "banc-ez", "banc-incline-ez", "droite", "ez", "hexagonale", "cales", "smith", "pupitre"];
/* Une barre courte (10 kg, 25 lb) au curl est une barre coudée. */
const salleModele = (id, poste) => /^curl-(barre|inverse)/.test(id) && poidsBarre(id) < materiel().barres[1] ? "ez" : SALLE_MODELES[poste].find(([r]) => r.test(id))[1];
/* Le matériel d'un exercice, chargé à son record : ce que la scène et les vignettes dessinent. `tout` : la charge la plus lourde de sa pile. */
function salleCharge(id, poste, b, tout) {
  const type = salleModele(id || "", poste), c = SALLE_COTES[type];
  return { type, poids: poste === "halteres" && b ? Math.min(80, Math.round(b.poids)) : 0, disques: !b || !b.poids ? [] : c ? salleEmpile(versAff(b.poids) / c) : SALLE_BARRES.includes(type) ? salleDisques(b, id) : [], plaques: b && b.poids ? Math.max(1, Math.min(16, Math.round(b.poids / Math.max(5, (tout || b).poids / 13)))) : 0 };
}
const sallePoste = e => Object.keys(SALLE_POSTES).find(p => SALLE_POSTES[p].ids.includes(e.id) || SALLE_POSTES[p].aussi?.includes(e.id)) || SALLE_MATERIEL[e.materiel];
/* Le nom qui tient sur l'étiquette d'un objet : le premier motif reconnu, sinon le premier mot. */
const SALLE_NOMS = [[/front squat|hack squat|leg (curl|extension)|hip thrust|good morning|rack pull|face pull|pec-deck|pull-over|pallof|farmer walk|step-ups|muscle-up|hollow|l-sit|^wall sit|burpees|mountain climbers|jumping jacks|dead bug|bird-dog|russian twist|nordic curl|dragon flag|frog pumps|donkey kicks|fire hydrant/i, m => m], [/^chaise/i, "Chaise"], [/^relevé/i, "Relevés"], [/^épaulé/i, "Épaulé"], [/^extension de hanche/i, "Hanche"], [/squat gobelet/i, "Gobelet"], [/bulgare/i, "Bulgares"], [/squat/i, "Squat"], [/roumain|jambes tendues/i, "Roumain"], [/soulevé/i, "Soulevé"], [/shrug/i, "Shrugs"], [/swing/i, "Swing"], [/arnold/i, "Arnold"], [/militaire/i, "Militaire"], [/^développé.*épaules/i, "Épaules"], [/^développé.*incliné/i, "Incliné"], [/^développé.*décliné/i, "Décliné"], [/^développé couché/i, "Couché"], [/^barre au front/i, "Au front"], [/kickback/i, "Kickback"], [/^extension.*(triceps|nuque)/i, "Triceps"], [/mollet/i, "Mollets"], [/lombaire/i, "Lombaires"], [/rowing menton/i, "Menton"], [/^fente/i, "Fentes"]];
const salleCourt = nom => { for (const [r, v] of SALLE_NOMS) { const m = nom.match(r); if (m) return typeof v === "string" ? v : svMaj(m[0]); } return nom.split(/[ ,(]/)[0]; };
/* Le nom d'une puce : sans le matériel, quand le poste le dit déjà. */
const sallePuce = (nom, k) => { const n = nom.replace(/ \(.*\)$/, "").replace(/^Soulevé de terre à la barre hex.*/, "Barre hexagonale"); return k === "tirage" || k === "ardoise" ? n : n.replace(/( à la| aux)? (barre(?! hexa)|haltères?)(?= |,|$)/, ""); };
/* Ce que tu as choisi pour ta salle : { ok : décors pris, deco : ceux qui sont posés, exos : l'exercice de chaque poste }. */
const SALLE_CLE = "gymcoach.salle";
/* Une donnée abîmée (sauvegarde retouchée à la main) n'empêche jamais la salle de s'ouvrir. */
const salleLit = () => { const s = loadJSON(SALLE_CLE, null) || {}, o = v => v && typeof v === "object" && !Array.isArray(v) ? v : {}; return { ok: Array.isArray(s.ok) ? s.ok : [], deco: o(s.deco), exos: o(s.exos) }; };
const salleNote = f => { const s = salleLit(); f(s); saveJSON(SALLE_CLE, s); };
let salle = null, sallePannes = 0, salleOu = null;                                         // { vue, regle, m, D, film, zone, essai } ; fois où la carte graphique a lâché

/* Semaines tenues d'affilée à une date : la semaine en cours ne compte que si elle est déjà tenue. */
function salleSerie(gs, t) {
  let w = weekKey(t), n = 0; if (!gs.tenue(w) && semaineSuivante(w) > t) w = semainePrecedente(w);
  for (let k = 0; k < 520; k++, w = semainePrecedente(w)) { if (gs.tenue(w)) n++; else if (!gs.enPause(w)) break; }
  return n;
}
/* L'état de la salle à la fin de chaque mois, depuis la première séance (12 mois au plus). */
function salleDonnees() {
  /* Plusieurs salles de sport : poulies et machines montrent celles d'une seule (js/salles.js), le reste est le même partout. */
  const V = sallesVives(), ou = V.length > 1 ? V.find(s => s.id === salleOu) || salleIci() || V[0] : null, base = ou && sallesEtat().base, chez = new Map(), ici = e => { if (!ou) return true; if (!chez.has(e.exId)) chez.set(e.exId, !!lieuGenre(e.exId)); return !chez.get(e.exId) || (e.lieu ? e.lieu.split(".")[0] : base) === ou.id; };
  const h = [...getHistory()].sort((a, b) => a.date - b.date).map(r => ou ? { ...r, exercises: (r.exercises || []).filter(ici) } : r), gains = caratsParSeance(), gs = goalStatus(), tr = svTranches("annee", h), exos = new Map(allExercisesForUI().map(e => [e.id, e]));
  /* Les exercices pratiqués, poste par poste : les principaux d'abord, puis ceux qu'on fait le plus. */
  const fois = new Map(), choix = {}, ids = {}, voulu = salleLit().exos, compte = (s, p) => p === "ardoise" ? s.reps > 0 || s.secondes > 0 : s.poids > 0, place = new Map();
  for (const r of h) for (const e of r.exercises || []) { const x = exos.get(e.exId), p = x && sallePoste(x); if (p && (e.sets || []).some(s => compte(s, p))) { fois.set(e.exId, (fois.get(e.exId) || 0) + 1); place.set(e.exId, p); } }
  for (const [p, d] of Object.entries(SALLE_POSTES)) {
    const rang = id => (d.ids.indexOf(id) + 1 || 99); choix[p] = [...fois.keys()].filter(id => place.get(id) === p).sort((a, b) => rang(a) - rang(b) || fois.get(b) - fois.get(a)).map(id => ({ id, nom: exos.get(id).nom }));
    ids[p] = choix[p].some(e => e.id === voulu[p]) ? voulu[p] : choix[p][0]?.id || null;
  }
  const best = {}, charges = new Set(); let i = 0, carats = 0;
  const mois = tr.slice(h.length ? Math.max(0, tr.findIndex(x => x.fin > h[0].date)) : 11).map(x => {
    const avant = i;
    for (; i < h.length && h[i].date < x.fin; i++) {
      const r = h[i]; carats += gains.get(r.id ?? r.date)?.carats || 0;
      for (const e of r.exercises || []) for (const s of e.sets || []) {
        const p = place.get(e.exId), b = best[e.exId]; if (!p || !compte(s, p)) continue; if (p === "halteres") charges.add(s.poids);
        const v = [s.poids || 0, s.reps || 0, s.secondes || 0], w = b && [b.poids, b.reps, b.secondes], k = b ? v.findIndex((x, i) => x !== w[i]) : 0;
        if (!b || k >= 0 && v[k] > w[k]) best[e.exId] = { poids: v[0], reps: v[1], secondes: v[2], date: r.date, nom: e.nom, id: e.exId };
      }
    }
    const t = Math.min(Date.now(), x.fin - 1);
    return { nom: x.nom, lettre: x.lab, court: x.court, fin: x.fin, n: h.slice(avant, i).filter(r => r.date >= x.t).length, best: { ...best }, charges: [...charges].sort((a, b) => a - b), carats, serie: salleSerie(gs, t), semaine: gs.perWeek.get(weekKey(t)) || 0, objectif: gs.objectif(weekKey(t)), ici: t < x.fin - 1 };
  });
  return { ids, choix, mois, fois, objectif: gs.goal, ou, salles: V };
}
/* Les disques d'un côté : du plus lourd au plus léger, arrondis vers le bas si la charge ne tombe pas juste. */
function salleDisques(b, id) {
  return b ? salleEmpile((versAff(b.poids) - poidsBarre(id)) / 2) : [];
}
function salleEmpile(r) {
  const out = []; for (const d of DISQUES()) while (r >= d - .01 && out.length < 7) { out.push(d); r -= d; }
  return out;
}
const salleVal = b => !b ? "Pas encore" : b.poids ? fmtPoids(b.poids) : b.reps ? `${b.reps} rép.` : salleTemps(b.secondes);
const salleRecord = (k, m, D) => m.best[D.ids[k]] || null;
const salleTemps = s => s < 60 ? `${s} s` : fmtSec(s).replace(/^0/, "");
function salleScene(m, D) {
  const R = k => salleRecord(k, m, D), fin = D.mois[D.mois.length - 1], a = R("halteres"), n = m.charges.length, rang = a ? m.charges.indexOf(a.poids) : -1;
  const sans = [...D.choix.ardoise].sort((x, y) => (y.id === D.ids.ardoise) - (x.id === D.ids.ardoise)).filter(e => m.best[e.id]).slice(0, 4);
  /* Sans record, le poste garde son matériel de base, vide ; le râtelier et le mur n'ont rien à montrer. */
  const postes = Object.fromEntries(Object.keys(SALLE_POSTES).map(k => [k, !R(k) && (k === "halteres" || k === "ardoise") ? { type: null } : salleCharge(D.ids[k], k, R(k), fin.best[D.ids[k]])]));
  return { postes,
    paires: Math.min(12, n), paire: rang < 0 ? -1 : n > 12 ? Math.round(rang / (n - 1) * 11) : rang, ardoise: sans.map(e => { const b = m.best[e.id]; return { nom: salleCourt(e.nom), val: b.poids ? `+${fmtNb(versAff(b.poids))} ${uPoids()}` : b.reps ? String(b.reps) : salleTemps(b.secondes), ici: e.id === D.ids.ardoise }; }), serie: m.serie, semaine: m.semaine, carats: m.carats };
}

/* ---------- Les mots : l'étiquette posée près de l'objet, puis la fiche quand on le touche ---------- */
function salleMots(k, m, D) {
  const s = n => n > 1 ? "s" : "", dp = "\u00a0: ", P = SALLE_POSTES[k], debut = P && D.mois.find(x => salleRecord(k, x, D));
  if (P) {
    const b = salleRecord(k, m, D), a = debut && salleRecord(k, debut, D), nom = D.choix[k].find(e => e.id === D.ids[k])?.nom, sans = k === "ardoise";
    if (!b) return { tag: "", titre: nom || (sans ? "L'ardoise" : k === "halteres" ? "Haltères" : svMaj(P.seul)), txt: nom ? "Pas encore fait ce mois-là." : sans ? "Tractions, pompes, gainage : tes records sans charge s'écriront ici." : k === "halteres" ? "Chaque nouvelle charge d'haltères remplira le râtelier." : `Ta première série de ${P.seul} ${k === "tirage" ? "lèvera ces plaques" : "chargera cette barre"}.` };
    const c = b.poids ? "poids" : b.reps ? "reps" : "secondes", dit = v => c === "poids" ? fmtPoids(v) : c === "reps" ? `${v} répétition${s(v)}` : salleTemps(v), plus = a && b[c] > a[c] && !(c !== "poids" && a.poids) ? ` ${dit(b[c] - a[c])} de plus qu'en ${debut.nom.split(" ")[0].toLowerCase()}.` : "";
    const val = b.poids ? `${sans ? "+" : ""}${fmtPoids(b.poids)}${b.reps ? " × " + b.reps : b.secondes ? ", " + salleTemps(b.secondes) : ""}` : dit(b[c]), n = m.charges.length;
    const suite = !m.ici ? "" : k === "halteres" ? ` ${n > 1 ? `Ton râtelier compte <b>${n} charges</b>` : "Une paire de plus à chaque nouvelle charge"}.` : b.poids ? ` Prochain palier${dp}${sans ? "+" : ""}${fmtNb(versAff(b.poids) + pasPoids(b.id))} ${uPoids()}.` : "";
    return { tag: `${salleCourt(b.nom)} ${b.poids ? (sans ? "+" : "") + fmtNb(versAff(b.poids)) : b.reps || salleTemps(b.secondes)}`, titre: b.nom, txt: `Record${dp}<b>${val}</b>, le ${new Date(b.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.${plus}${suite}`, va: sans ? null : ["courbe", "Voir la courbe", "chart"] };
  }
  if (k === "pierre") return { tag: enCarats(m.carats), titre: `Ta pierre, ${etatPierre(m.carats).nom.toLowerCase()}`, txt: `<b>${enCarats(m.carats)}</b>. Elle grossit sur son socle avec tes séances.`, va: ["pierre", "Ouvrir ta pierre", "gem"] };
  if (k === "plante") return { tag: `${m.serie} sem.`, titre: "Ta série", txt: m.serie ? `<b>${m.serie} semaine${s(m.serie)}</b> d'affilée. La plante prend une feuille à chaque semaine tenue.` : "La série s'est arrêtée. La plante repart à la prochaine semaine tenue." };
  return { tag: "", titre: m.ici ? "Cette semaine" : `Fin ${m.nom.split(" ")[0].toLowerCase()}`, txt: `<b>${m.semaine} séance${s(m.semaine)}</b>${m.semaine > m.objectif ? `, ${m.semaine - m.objectif} de plus que ton objectif` : ` sur ${m.objectif}`}. Une ampoule s'allume à chaque séance de la semaine.` };
}

/* ---------- Le décor : la teinte du thème, ou ce qu'on a choisi avec ses étoiles ---------- */
const SALLE_DECO = {
  murs: { nom: "Les murs", ico: "roller", choix: [{ id: "theme", nom: "Ton thème" }, { id: "craie", nom: "Craie", cout: 10, c: { mur: "#cbc8c0", murBas: "#98958d", plinthe: "#55534d", tranche: "#ebe8e1" } }, { id: "sauge", nom: "Sauge", cout: 10, c: { mur: "#86a086", murBas: "#566f5a", plinthe: "#303f36", tranche: "#c5d3c1" } },
    { id: "marine", nom: "Marine", cout: 12, c: { mur: "#2a4a7c", murBas: "#1a2f52", plinthe: "#0f1b30", tranche: "#7f9ac6" } }, { id: "ocre", nom: "Ocre", cout: 12, c: { mur: "#c6853f", murBas: "#8a5129", plinthe: "#482a18", tranche: "#edc693" } },
    { id: "brique", nom: "Brique", cout: 25, c: { motif: "brique", mur: "#965040", murBas: "#3a2a26", plinthe: "#201614", tranche: "#c0a89f" } }, { id: "fresque", nom: "Fresque", premium: "La fresque aux couleurs de ta pierre" }] },
  sol: { nom: "Le sol", ico: "floor", choix: [{ id: "gomme", nom: "Gomme" }, { id: "parquet", nom: "Parquet", cout: 15 }, { id: "beton", nom: "Béton ciré", cout: 15 }, { id: "gazon", nom: "Gazon", cout: 20 }, { id: "tatami", nom: "Tatami", cout: 25 }, { id: "damier", nom: "Marbre", premium: "Le sol en marbre" }] },
  fenetre: { nom: "La fenêtre", ico: "window", choix: [{ id: "ville", nom: "Ville" }, { id: "mer", nom: "Mer", cout: 15 }, { id: "montagne", nom: "Montagne", cout: 20 }, { id: "aurore", nom: "Aurore boréale", premium: "La fenêtre sur les aurores boréales" }] },
  neon: { nom: "La lumière", ico: "bulb", choix: [{ id: "theme", nom: "Ton thème" }, { id: "or", nom: "Or", cout: 8, c: "#ffc46b" }, { id: "rose", nom: "Rose", cout: 8, c: "#ff8fcb" }, { id: "bleu", nom: "Bleu", cout: 8, c: "#7fb4ff" }, { id: "rouge", nom: "Rouge", cout: 8, c: "#ff6f61" }, { id: "prisme", nom: "Prisme", c: "#9fe8d8", premium: "La lumière qui change toute seule de couleur" }] },
  banc: { nom: "Le cuir", ico: "bench", choix: [{ id: "theme", nom: "Ton thème" }, { id: "noir", nom: "Noir", cout: 6, c: "#1b1e21" }, { id: "rouge", nom: "Rouge", cout: 6, c: "#a02c34" }, { id: "bleu", nom: "Bleu", cout: 6, c: "#27539a" }, { id: "fauve", nom: "Fauve", cout: 10, c: "#a5642f" }] },
  plante: { nom: "La plante", ico: "plant", choix: [{ id: "pousse", nom: "Pousse" }, { id: "cactus", nom: "Cactus", cout: 20 }, { id: "bonsai", nom: "Bonsaï", cout: 35 }, { id: "cerisier", nom: "Cerisier", premium: "Le cerisier en fleurs" }] },
  coin: { nom: "Le coin libre", ico: "kettlebell", choix: [{ id: "kettlebells", nom: "Kettlebells" }, { id: "ballons", nom: "Ballons lestés", cout: 15 }, { id: "enceinte", nom: "Enceinte", cout: 25 }, { id: "sac", nom: "Sac de frappe", cout: 35 }, { id: "chat", nom: "Chat", cout: 60 }] }
};
const salleAMoi = (z, o) => o.premium ? estPremium() : !o.cout || salleLit().ok.includes(z + ":" + o.id);
const salleMis = z => { const id = salleLit().deco[z]; return SALLE_DECO[z].choix.find(o => o.id === id && salleAMoi(z, o)) || SALLE_DECO[z].choix[0]; };
function salleDecor() {
  const cs = getComputedStyle(document.documentElement), hex = v => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = "#000"; c.fillStyle = v.trim(); return [1, 3, 5].map(i => parseInt(c.fillStyle.slice(i, i + 2), 16) / 255); };
  const [r, g, b] = hex(cs.getPropertyValue("--accent")), f = hex(cs.getPropertyValue("--bg")), clair = (f[0] + f[1] + f[2]) / 3 > .5, M = Math.max(r, g, b), n = Math.min(r, g, b), d = M - n, gris = d < .06;
  const h = gris ? 170 : Math.round(60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4)), T = (s, l) => `hsl(${h}, ${gris ? 2 : s}%, ${l}%)`;
  return clair ? { mur: T(30, 72), murBas: T(30, 52), plinthe: T(22, 26), tranche: T(16, 84), cuir: T(52, 40), socle: T(12, 44), trait: T(80, 88), lueur: T(80, 78) }
    : { mur: T(34, 17), murBas: T(36, 11.5), plinthe: T(30, 7), tranche: T(8, 39), cuir: T(43, 30), socle: T(13, 19), trait: T(58, 68), lueur: gris ? "#dfe8ff" : h > 130 && h < 200 ? "#b9a8ff" : T(90, 74) };
}
/* Les habits de la salle, prêts pour la scène : ce qui est posé, et par-dessus ce qu'on est en train d'essayer. */
function salleHabits(essai = {}) {
  const t = salleDecor(), C = z => essai[z] || salleMis(z), pal = palettePierre(document.documentElement), rgb = v => `rgb(${v.map(x => Math.round(x * 255)).join()})`, m = C("murs"), n = C("neon");
  return { phase: phaseDuCiel(), murs: { mur: t.mur, murBas: t.murBas, plinthe: t.plinthe, tranche: t.tranche, ...(m.id === "fresque" ? { motif: "fresque", c1: rgb(pal.c1), c2: rgb(pal.c2), c3: rgb(pal.c3) } : m.c), id: m.id },
    sol: C("sol").id, fenetre: C("fenetre").id, neon: { id: n.id, c: n.c || t.lueur, prisme: n.id === "prisme" }, banc: C("banc").c || t.cuir, plante: C("plante").id, coin: C("coin").id };
}
/* La vignette d'un décor : la vraie matière en petit ; la plante et les objets sont photographiés dans la scène. */
function salleVignette(z, o, S) {
  const c = document.createElement("canvas"), photo = z === "plante" || z === "coin"; c.width = photo ? 168 : 176; c.height = photo ? 168 : 144; const x = c.getContext("2d"), w = c.width, h = c.height, H = salleHabits({ [z]: o }), t = salleDecor();
  if (photo) { S.vue.photo(z, o.id, c); return c; }
  if (z === "sol") monterSalle.vignette(z, o.id, c);
  else if (z === "fenetre") monterSalle.vignette(z, o.id, c, H.phase);
  else if (z === "murs") {
    if (H.murs.motif === "fresque") { const f = document.createElement("canvas"); f.width = 800; f.height = 255; monterSalle.vignette(z, "fresque", f, H.murs); for (const k of [-800, 0]) x.drawImage(f, w / 2 + k * .8, h * .72 - 159 * .8, 640, 204); }
    else if (H.murs.motif) monterSalle.vignette(z, H.murs.motif, c); else { x.fillStyle = H.murs.mur; x.fillRect(0, 0, w, h); }
    x.fillStyle = H.murs.murBas; x.fillRect(0, h * .72, w, h); x.fillStyle = t.trait; x.fillRect(0, h * .72 - 2, w, 4); x.fillStyle = H.murs.plinthe; x.fillRect(0, h * .93, w, h);
  } else {
    x.fillStyle = z === "neon" ? H.murs.mur : t.socle; x.fillRect(0, 0, w, h); const trace = (l, c) => { x.lineWidth = l; x.strokeStyle = c; x.beginPath(); x.moveTo(w * .16, h * .5); x.lineTo(w * .84, h * .5); x.stroke(); }; x.lineCap = "round";
    if (z === "neon") { let c = H.neon.c; if (H.neon.prisme) { c = x.createLinearGradient(w * .16, 0, w * .84, 0); ["#ff8f8f", "#ffd27a", "#8ff0b8", "#8fc4ff", "#d79bff"].forEach((v, i) => c.addColorStop(i / 4, v)); } x.globalAlpha = .22; trace(40, c); x.globalAlpha = 1; trace(12, c); }
    else { x.fillStyle = "#0c1110"; x.fillRect(w * .26, h * .5, 10, h * .5); x.fillRect(w * .70, h * .5, 10, h * .5); trace(44, H.banc); x.globalAlpha = .22; trace(2, "#fff"); }
  }
  return c;
}

/* ---------- La vue ---------- */
const chargeScript = (src, ok) => ok() ? Promise.resolve() : new Promise((oui, non) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok() ? oui() : non(new Error(src)); s.onerror = () => { s.remove(); non(new Error(src)); }; document.head.appendChild(s); });
function salleFerme() { const S = salle; if (!S) return; salle = null; clearInterval(S.film); S.vue?.detruire(); }
function renderSalle() {
  const p = document.getElementById("panel-salle"), D = salleDonnees(), N = D.mois.length, libre = estPremium() ? 0 : Math.max(0, N - 3), vide = !getHistory().length;
  const m = salle && !salle.touche ? N - 1 : Math.min(N - 1, salle?.m ?? N - 1); salleFerme();
  const debut = D.mois[0].nom.split(" ")[0].toLowerCase();
  p.classList.remove("decore");
  p.innerHTML = `<div class="sa-scene"><svg class="sa-attente" viewBox="-100 -78 200 150" aria-hidden="true"><path d="M-88 -8 0 43 88 -8 0 -59Z"/><path d="M-88 -8v-48L0 -107v48ZM88 -8v-48L0 -107v48Z" transform="translate(0 30) scale(1 .98)"/></svg><div class="sa-tags"></div>
      <button type="button" class="sa-deco-b" data-sa="deco" aria-label="Décorer ta salle" hidden>${icon("roller")}</button>
      <div class="sa-fiche" hidden><div class="sa-tete"><h3></h3><button type="button" class="sa-ic" data-sa="va"></button><button type="button" class="sa-ic" data-sa="tout" aria-label="Revoir toute la salle">${icon("x")}</button></div><p aria-live="polite"></p></div></div>
      <div class="sa-exos" role="group" aria-label="Exercice affiché ici" hidden></div>
    <div class="sa-bac" hidden></div>
    ${vide ? `<div class="sv-rien"><p>Elle t'attend. Ta première séance chargera ces barres.</p><button class="btn btn-primary" data-go-seance>${icon("play")} Commencer</button></div>` : `
    ${D.ou ? `<label class="sa-ou">${icon("pin")}<select aria-label="Salle de sport montrée">${D.salles.map(s => `<option value="${s.id}"${s === D.ou ? " selected" : ""}>${esc(salleBref(s))}</option>`).join("")}</select></label>` : ""}
    <div class="sa-ligne"><strong id="sa-mois" aria-live="polite"></strong>${N > 2 ? `<button type="button" class="sv-lien" data-sa="film">Revoir depuis ${debut}</button>` : ""}</div>
    ${N > 1 ? `<div id="sa-regle"></div>` : `<p class="sa-mot">Chaque mois restera en mémoire : tu pourras revoir ta salle grandir.</p>`}
    <section class="sa-vitrine" hidden><h2>Ton matériel</h2><div class="sa-grille"></div></section>
    <div class="sa-verrou" hidden><span class="prem-pastille">${icon("gem")} Premium</span><p>Remonte jusqu'à ta première séance.</p><button class="btn btn-primary btn-sm" type="button" data-premium-pour="analyses">Débloquer</button></div>`}`;
  const S = salle = { D, m, libre, vue: null, regle: null, film: 0, touche: false, zone: null, essai: {}, vus: new Map() }, $ = s => p.querySelector(s), scene = $(".sa-scene"), tags = $(".sa-tags"), fiche = $(".sa-fiche"), T = {};
  for (const k of [...Object.keys(SALLE_POSTES), "pierre", "plante", "semaine"]) { const b = document.createElement("button"); b.type = "button"; b.dataset.objet = k; b.innerHTML = "<span></span>"; tags.append(b); T[k] = b; }
  const remplit = k => {
    const x = salleMots(k, D.mois[S.m], D), va = fiche.querySelector("[data-sa=va]"), exos = $(".sa-exos"), l = D.choix[k] || []; fiche.querySelector("h3").textContent = x.titre; fiche.querySelector("p").innerHTML = x.txt; va.hidden = !x.va; if (x.va) { va.innerHTML = icon(x.va[2]); va.setAttribute("aria-label", x.va[1]); va.dataset.va = x.va[0]; }
    exos.hidden = l.length < 2; if (fiche.dataset.objet !== k) { fiche.dataset.objet = k; exos.innerHTML = l.length < 2 ? "" : l.map(e => `<button type="button" data-exo="${esc(e.id)}"><span class="sa-mat"></span><span>${esc(sallePuce(e.nom, k))}</span><small></small></button>`).join(""); exos.scrollLeft = 0; }
    exos.querySelectorAll("button").forEach(b => { b.lastChild.textContent = salleVal(D.mois[S.m].best[b.dataset.exo]); S.peint(b.firstChild, b.dataset.exo, k); });
    exos.querySelectorAll("button").forEach(b => { const ici = b.dataset.exo === D.ids[k]; b.setAttribute("aria-pressed", ici); if (ici) exos.scrollTo({ left: b.offsetLeft - (exos.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); });
  };
  /* Une vignette : le matériel de l'exercice, photographié dans la scène avec la charge du mois affiché. Une par image, pour que le doigt ne sente rien. */
  const attente = []; let peintre = 0;
  const peindre = () => { peintre = 0; if (salle !== S || !S.vue) return; const x = attente.shift(); if (!x) return; if (x.z.isConnected && x.z.dataset.cle === x.cle) { const c = document.createElement("canvas"); c.width = c.height = 200; S.vue.photo("materiel", x.o.type, c, x.o); S.vus.set(x.cle, c); x.z.replaceChildren(c); } peintre = requestAnimationFrame(peindre); };
  S.peint = (z, id, k) => {
    if (!S.vue) return; const o = salleCharge(id, k, D.mois[S.m].best[id], D.mois[N - 1].best[id]), cle = "mat " + JSON.stringify(o); if (z.dataset.cle === cle) return; z.dataset.cle = cle;
    const deja = S.vus.get(cle); if (deja && !deja.isConnected) return z.replaceChildren(deja); if (deja) { const c = document.createElement("canvas"); c.width = c.height = 200; c.getContext("2d").drawImage(deja, 0, 0); return z.replaceChildren(c); }
    attente.push({ z, cle, o }); peintre ||= requestAnimationFrame(peindre);
  };
  /* Tous les exercices qui ont un record ce mois-là, du plus fait au moins fait. */
  S.vitrine = () => {
    const v = $(".sa-vitrine"), m = D.mois[S.m], L = Object.entries(D.choix).flatMap(([k, l]) => l.map(e => ({ ...e, k }))).filter(e => m.best[e.id]).sort((a, b) => D.fois.get(b.id) - D.fois.get(a.id)); if (!v) return; v.hidden = !S.vue || L.length < 2; if (v.hidden) return;
    const g = v.lastChild, cle = L.map(e => e.id).join(); if (g.dataset.cle !== cle) { g.dataset.cle = cle; g.innerHTML = L.map(e => `<button type="button" data-vit="${esc(e.id)}" data-poste="${e.k}"><span class="sa-mat"></span><span>${esc(sallePuce(e.nom, "ardoise"))}</span><small></small></button>`).join(""); }
    [...g.children].forEach((b, i) => { b.lastChild.textContent = salleVal(m.best[L[i].id]); S.peint(b.firstChild, L[i].id, L[i].k); });
  };
  S.dire = () => {
    const x = D.mois[S.m]; if ($("#sa-mois")) $("#sa-mois").textContent = x.nom;
    if (S.liste) { S.liste.innerHTML = Object.keys(T).map(k => { const t = salleMots(k, x, D); return `<li><strong>${esc(t.titre)}</strong><span>${t.txt}</span></li>`; }).join(""); return; }
    for (const k in T) { const t = salleMots(k, x, D); T[k].firstChild.textContent = t.tag || t.titre; T[k].classList.toggle("muet", !t.tag); T[k].setAttribute("aria-label", `${t.titre}. ${t.txt.replace(/<[^>]+>/g, "")}`); }
    const k = S.vue?.choix(); if (k) remplit(k);
  };
  S.va = (i, vite) => { S.m = i; S.vue?.mois(salleScene(D.mois[i], D), vite); S.dire(); clearTimeout(S.expo); S.expo = setTimeout(() => { if (salle === S) S.vitrine(); }, 220); };
  S.montre = k => { if (!k && fiche.contains(document.activeElement)) T[fiche.dataset.objet]?.focus({ preventScroll: true }); fiche.hidden = !k; if (!k) $(".sa-exos").hidden = true; $(".sa-deco-b").hidden = !!k || !S.vue || !!S.zone; if (k) remplit(k); };
  S.stop = () => { clearInterval(S.film); S.film = 0; const b = $("[data-sa=film]"); if (b) b.textContent = `Revoir depuis ${debut}`; };
  if ($("#sa-regle")) {
    const top = Math.max(1, ...D.mois.map(x => x.n)), verrou = $(".sa-verrou");
    S.regle = Regle($("#sa-regle"), { n: N - 1, pas: 46, haut: 62, nom: "Mois", aimant: true, trait: i => 8 + 22 * D.mois[i].n / top, mot: i => D.mois[i].lettre, lire: i => D.mois[i].nom,
      auChange: v => { const i = Math.round(v); S.touche = true; if (i < libre) { S.stop(); if (verrou.hidden) { verrou.hidden = false; haptique("seuil"); } clearTimeout(S.retour); S.retour = setTimeout(() => S.regle.place(libre, true), 160); if (S.m !== libre) S.va(libre); return; } if (i === S.m) return; haptique("selection"); S.va(i); } });
    if (libre) $("#sa-regle").style.setProperty("--libre", libre * 46 + "px");
    requestAnimationFrame(() => S.regle.place(S.m)); S.regle.vue.addEventListener("pointerdown", S.stop);
  }
  S.dire();
  /* La scène 3D : le moteur puis le décor, à la première ouverture. Sans carte graphique, les mêmes records en liste. */
  const pal = palettePierre(document.documentElement), sansScene = () => { S.vue = null; salleBac(null); scene.classList.add("sans3d"); scene.innerHTML = `<ul class="sa-liste"></ul>`; S.liste = scene.firstChild; S.dire(); };
  if (!(window.pierre3dOk && pierre3dOk())) return sansScene();
  vue3dChargerMoteur().then(() => chargeScript("js/materiel3d.js", () => window.materiel3d)).then(() => chargeScript("js/salle3d.js", () => window.monterSalle)).then(() => {
    if (salle !== S || !scene.isConnected) return;
    const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); scene.prepend(c);
    S.vue = monterSalle(c, { decor: salleDecor(), deco: salleHabits(), unite: uPoids(), disques: DISQUES().map(d => [d, couleurDisque(d)]), ampoules: Math.max(1, Math.min(7, D.objectif)), gemme: { faces: Strates.facettes(pal.forme), couleurs: [pal.c1, pal.c2, pal.c3] },
      auChoix: k => { haptique("selection"); S.montre(k); }, auZone: (z, deja) => { haptique(z === "coin" && !deja ? "leger" : "selection"); if (deja ? z !== S.zone : z !== "coin") salleBac(z); },
      auPerdu: () => { if (salle !== S) return; if (++sallePannes > 2) return sansScene(); setTimeout(() => { if (salle === S && !document.getElementById("panel-salle").classList.contains("hidden")) renderSalle(); }, 500); },
      auCadre({ loupe, tags: L }) { const o = S.zone ? 0 : Math.max(0, 1 - loupe * 2.2); tags.style.opacity = o; tags.style.visibility = o > .02 ? "visible" : "hidden"; for (const k in T) { const [x, y] = L[k]; T[k].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } } });
    S.vue.mois(salleScene(D.mois[S.m], D), true); $(".sa-deco-b").hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => { scene.classList.add("prete"); S.vitrine(); }));
  }).catch(e => { console.warn(e); if (salle === S && scene.isConnected) sansScene(); });
}

/* ---------- Le bac à décorer : on touche une surface ou une vignette, la salle change tout de suite ---------- */
/* Ce qui est à toi se pose aussitôt. Le reste s'essaie librement ; sans le prendre, il repart quand on a terminé. null : on range le bac. */
function salleBac(z) {
  const S = salle, p = document.getElementById("panel-salle"), bac = p.querySelector(".sa-bac"); if (!S || !bac) return;
  const avant = S.zone; S.zone = z; p.classList.toggle("decore", !!z); bac.hidden = !z; const b = p.querySelector(".sa-deco-b"); if (b) b.hidden = !!z || !S.vue;
  if (!z) { if (avant && S.vue) { S.essai = {}; S.vue.decore(salleHabits()); S.vue.vise(null); if (bac.contains(document.activeElement)) b.focus({ preventScroll: true }); } bac.innerHTML = ""; return; }
  S.stop(); S.vue.vise(z);
  if (!avant) {
    p.querySelector(".sa-fiche").hidden = p.querySelector(".sa-exos").hidden = true;
    bac.innerHTML = `<div class="sa-ligne"><strong aria-live="polite"></strong><span class="sa-bourse" title="Tes étoiles">★ <b class="op-etoiles-n">${nbEtoiles()}</b></span><button type="button" class="btn btn-ghost btn-sm" data-sa="fini">Terminé</button></div>
      <div class="sa-zones" role="tablist" aria-label="Que changer">${Object.entries(SALLE_DECO).map(([k, d]) => `<button type="button" role="tab" data-zone="${k}" aria-label="${d.nom}" title="${d.nom}">${icon(d.ico)}</button>`).join("")}</div>
      <div class="sa-choix" role="radiogroup"></div><div class="sa-prix"></div>`;
  }
  bac.querySelector("strong").textContent = SALLE_DECO[z].nom; bac.querySelectorAll("[data-zone]").forEach(b => { b.setAttribute("aria-selected", b.dataset.zone === z); b.tabIndex = b.dataset.zone === z ? 0 : -1; });
  const choix = bac.querySelector(".sa-choix"); choix.setAttribute("aria-label", SALLE_DECO[z].nom); choix.innerHTML = SALLE_DECO[z].choix.map(o => `<button type="button" role="radio" data-deco="${o.id}"><span class="sa-vig"></span><span>${o.nom}</span><small></small></button>`).join(""); choix.scrollLeft = 0;
  /* Les vignettes se peignent après l'image suivante : le bac s'ouvre sans attendre. */
  requestAnimationFrame(() => requestAnimationFrame(() => { if (salle !== S || S.zone !== z || !S.vue) return; SALLE_DECO[z].choix.forEach((o, i) => { const k = z + o.id; if (!S.vus.has(k)) S.vus.set(k, salleVignette(z, o, S)); choix.children[i]?.firstChild.replaceChildren(S.vus.get(k)); }); }));
  salleBacDit(); const d = choix.querySelector('[aria-checked="true"]'); if (d) choix.scrollLeft = d.offsetLeft - (choix.clientWidth - d.offsetWidth) / 2;
  /* Petit écran : la page remonte juste assez pour voir la salle et le bac ensemble. */
  if (!avant) { const nav = document.querySelector(".bottom-nav").getBoundingClientRect(), bas = nav.height && nav.top > innerHeight / 2 ? nav.top : innerHeight, d = Math.min(bac.getBoundingClientRect().bottom + 10 - bas, p.querySelector(".sa-scene").getBoundingClientRect().top - 8); if (d > 4) scrollBy({ top: d, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }
}
/* L'état des vignettes et le bouton du bas : prendre, ce qu'il manque, ou le premium. */
function salleBacDit() {
  const S = salle, bac = document.querySelector("#panel-salle .sa-bac"), z = S.zone, mis = salleMis(z), o = S.essai[z] || mis, prix = bac.querySelector(".sa-prix"), manque = (o.cout || 0) - nbEtoiles();
  bac.querySelectorAll("[data-deco]").forEach(b => { const x = SALLE_DECO[z].choix.find(x => x.id === b.dataset.deco), ici = x === o; b.setAttribute("aria-checked", ici); b.tabIndex = ici ? 0 : -1; b.lastChild.textContent = x === mis ? "Posé" : salleAMoi(z, x) ? "À toi" : x.premium ? "Premium" : `${x.cout} ★`; });
  bac.querySelector(".op-etoiles-n").textContent = nbEtoiles();
  prix.innerHTML = !S.essai[z] ? `<p>Touche ce que tu veux changer.</p>` : o.premium ? `<button type="button" class="btn btn-primary" data-sa="prend">${icon("gem")} Débloquer</button>` : manque > 0 ? `<p>Il te manque ${manque} ★</p><button type="button" class="btn btn-ghost" data-sa="defis">Mes défis</button>` : `<button type="button" class="btn btn-primary" data-sa="prend">Prendre, ${o.cout} ★</button>`;
}
function salleEssaie(z, id) {
  const S = salle, o = SALLE_DECO[z].choix.find(x => x.id === id), mien = salleAMoi(z, o); haptique("selection"); sonDoux("choix");
  if (mien) { delete S.essai[z]; salleNote(s => { s.deco[z] = id; }); } else S.essai[z] = o;
  S.vue.decore(salleHabits(S.essai)); salleBacDit();
}
function sallePrend() {
  const S = salle, z = S.zone, o = S.essai[z], cle = z + ":" + (o && o.id), avant = salleMis(z).id; if (!o) return;
  if (o.premium) { haptique("selection"); return ouvrirPremium(`${o.premium} est ${/^(La|Une) /.test(o.premium) ? "réservée" : "réservé"} au premium.`); }
  if (nbEtoiles() < o.cout) return;
  const r = document.querySelector(".sa-scene").getBoundingClientRect(); gagneEtoiles(-o.cout); salleNote(s => { s.ok.push(cle); s.deco[z] = o.id; }); delete S.essai[z]; sonDoux("deblocage"); haptique("succes"); jaillit(document.body, r.left + r.width / 2, r.top + r.height / 2, 22, 130, true); salleBacDit(); document.querySelector('.sa-choix [aria-checked="true"]')?.focus({ preventScroll: true });
  annulable(`${o.nom}\u00a0: ${o.cout} ★`, () => { gagneEtoiles(o.cout); salleNote(s => { s.ok = s.ok.filter(x => x !== cle); s.deco[z] = avant; }); if (!salle?.vue) return; salle.vue.decore(salleHabits(salle.essai)); if (salle.zone) salleBacDit(); });
}
document.getElementById("panel-salle").addEventListener("change", e => { if (!e.target.closest(".sa-ou")) return; salleOu = e.target.value; const S = salle; if (!S) return; haptique("selection"); Object.assign(S.D, salleDonnees()); const f = document.querySelector("#panel-salle .sa-fiche"); if (f) delete f.dataset.objet; S.va(S.m); });
document.getElementById("panel-salle").addEventListener("click", e => {
  const S = salle, b = e.target.closest("button"); if (!S || !b) return; const sa = b.dataset.sa;
  if (b.dataset.objet) S.vue ? S.vue.choisir(b.dataset.objet) : null;
  else if (b.dataset.exo) { const k = document.querySelector(".sa-fiche").dataset.objet; if (S.D.ids[k] === b.dataset.exo) return; haptique("selection"); salleNote(s => { s.exos[k] = b.dataset.exo; }); S.D.ids[k] = b.dataset.exo; S.va(S.m); }
  else if (b.dataset.vit) {                                               // de la vitrine à la salle : l'objet se pose à sa place et on s'en approche
    const k = b.dataset.poste, id = b.dataset.vit; haptique("selection"); if (S.D.ids[k] !== id) { salleNote(s => { s.exos[k] = id; }); S.D.ids[k] = id; S.va(S.m); }
    document.querySelector("#panel-salle .sa-scene").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); S.vue.choisir(k); }
  else if (b.dataset.zone) { haptique("selection"); salleBac(b.dataset.zone); }
  else if (b.dataset.deco) salleEssaie(S.zone, b.dataset.deco);
  else if (sa === "deco") { haptique("selection"); salleBac(S.derniere || "murs"); }
  else if (sa === "fini") { haptique("selection"); S.derniere = S.zone; salleBac(null); }
  else if (sa === "prend") sallePrend();
  else if (sa === "defis") activateView("defis");
  else if (sa === "tout") { const k = S.vue?.choix(); S.vue?.choisir(null); if (!e.detail && k) document.querySelector(`.sa-tags [data-objet="${k}"]`)?.focus(); }
  else if (sa === "va") {
    const tab = document.querySelector('.seg[data-panel="dashboard"]');
    if (b.dataset.va === "courbe") { svEtat.ex = S.D.ids[document.querySelector(".sa-fiche").dataset.objet]; tab.click(); document.querySelector(".sv-force")?.scrollIntoView({ block: "center", behavior: "instant" }); }
    else { svEtat.periode = "annee"; tab.click(); scrollTo({ top: 0, behavior: "instant" }); }
  }
  else if (sa === "film") {
    if (S.film) return S.stop(); const N = S.D.mois.length; let i = S.libre; S.touche = true;
    const pas = () => { if (salle !== S) return clearInterval(S.film); S.regle?.place(i, i > S.libre); S.va(i); haptique("selection"); if (++i >= N) S.stop(); };
    if (S.libre) document.querySelector(".sa-verrou").hidden = false; b.textContent = "Arrêter"; S.film = setInterval(pas, 640); pas();
  }
  else if ("goSeance" in b.dataset) activateView("seance");
});
/* Au clavier : les flèches passent d'une zone ou d'une vignette à l'autre, Échap range le bac ou la fiche. */
document.getElementById("panel-salle").addEventListener("keydown", e => {
  const S = salle, b = e.target.closest("[data-zone], [data-deco]"), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!S) return;
  if (e.key === "Escape" && (S.zone || S.vue?.choix())) { e.preventDefault(); S.zone ? salleBac(null) : S.vue.choisir(null); return; } if (!b || !d) return;
  e.preventDefault(); const l = [...b.parentNode.children], n = l[(l.indexOf(b) + d + l.length) % l.length]; n.click(); (n.isConnected ? n : document.querySelector(`#panel-salle [data-zone="${n.dataset.zone}"]`))?.focus();
});
/* On quitte la vue : la scène rend la mémoire du téléphone, et la prochaine visite repart du mois en cours. */
document.addEventListener("remballe", e => { if (e.target.id === "view-suivi" || e.target.id === "panel-salle") salleFerme(); });
document.addEventListener("pierre-couleurs", () => { if (salle && !document.getElementById("panel-salle").classList.contains("hidden")) renderSalle(); });
