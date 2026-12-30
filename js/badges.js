/* =========================================================
   Ciselé — les badges
   Chaque badge porte sa mesure et sa cible : un badge verrouillé dit
   toujours où tu en es. Rangés par famille, d'un métal qui suit leur
   difficulté. Un badge obtenu l'est pour toujours, même si la série
   casse ou qu'une séance est supprimée.
   ========================================================= */
const BADGES_PAYES_CLE = "gymcoach.badgesPayes";          // ids déjà obtenus et payés (repris par l'export)
const BADGES_DATES_CLE = "gymcoach.badgesDates";          // { id : date d'obtention }
const BADGE_FAMILLES = [["seances", "Séances"], ["regularite", "Régularité"], ["progres", "Progrès"], ["force", "Force"], ["volume", "Volume"],
  ["temps", "Temps et séries"], ["muscles", "Muscles"], ["variete", "Variété"], ["pierre", "Ta pierre"], ["secrets", "Secrets"]];
const BADGE_METAUX = [["bronze", "Bronze", 0], ["argent", "Argent", 4], ["or", "Or", 8], ["platine", "Platine", 15]];
const badgeMetal = b => BADGE_METAUX.reduce((m, x) => b.etoiles >= x[2] ? x : m);

const badgesPayes = () => { try { const l = JSON.parse(localStorage.getItem(BADGES_PAYES_CLE)); return Array.isArray(l) ? l : null; } catch { return null; } };   // null : jamais écrit, ou clé abîmée
const badgesDates = () => loadJSON(BADGES_DATES_CLE, {}) || {};

/* Tout ce que les badges mesurent, en une seule lecture de l'historique. */
function badgesMesures() {
  const h = getHistory().filter(r => r && r.date).sort((a, b) => a.date - b.date);
  const m = { exos: new Set(), parExo: {}, sports: new Set(), nbSports: 0, jours: new Set(), reps: 0, rir: 0, supersets: 0, max: {}, repsMax: {}, tenue: 0,
    tot: 0, tard: 0, weekend: 0, volumeMax: 0, seriesMax: 0, noel: 0, nouvelAn: 0, vendredi13: 0, nuit: 0, retour: 0, double: 0, longue: 0, anciennete: 0, remplace: 0, echauffe: 0 };
  let avant = null;
  for (const r of h) {
    const d = new Date(r.date), H = new Date(r.date - (r.sport ? 0 : r.dureeMs || 0)).getHours();     // l'heure de début : la date est celle de la fin
    if (r.sport) { m.nbSports++; m.sports.add(r.sport === "autre" ? r.nom : r.sport); }
    else {                                                                                             // un sport noté après coup n'a pas d'heure fiable
      if (H >= 4 && H < 8) m.tot++; if (H >= 21) m.tard++; if (H < 4) m.nuit++;
      if ((r.dureeMs || 0) >= 72e5 && !r.autoClos) m.longue++;
    }
    m.jours.add(d.getDay()); if (d.getDay() % 6 === 0) m.weekend++;
    if (d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25)) m.noel++;
    if (d.getMonth() === 0 && d.getDate() === 1) m.nouvelAn++;
    if (d.getDay() === 5 && d.getDate() === 13) m.vendredi13++;
    if (avant != null) { if (r.date - avant >= 30 * 864e5) m.retour++; if (new Date(avant).toDateString() === d.toDateString()) m.double++; }
    avant = r.date;
    m.volumeMax = Math.max(m.volumeMax, r.volume || 0); m.seriesMax = Math.max(m.seriesMax, r.nbSeries || 0);
    m.supersets += (r.liens || []).length; m.remplace += (r.remplacements || []).length; if (r.echauffementMs > 0) m.echauffe++;
    for (const ex of (r.exercises || [])) {
      if (!(ex.sets || []).length) continue;
      const id = ex.exId || ex.nom; m.exos.add(id); m.parExo[id] = (m.parExo[id] || 0) + 1;
      for (const s of ex.sets) {
        m.reps += s.reps || 0; if (s.rir != null) m.rir++;
        if (s.reps && s.poids) m.max[id] = Math.max(m.max[id] || 0, s.poids);
        if (s.reps) m.repsMax[id] = Math.max(m.repsMax[id] || 0, s.reps); else if (!s.tour) m.tenue = Math.max(m.tenue, s.secondes || 0);
      }
    }
  }
  if (h.length) m.anciennete = Math.floor((h[h.length - 1].date - h[0].date) / 864e5);
  m.fidele = Math.max(0, ...Object.values(m.parExo));
  return m;
}

function computeBadges() {
  const h = getHistory(), stats = globalStats(), gs = goalStatus(), m = badgesMesures(), G = stats.parGroupe;
  const weeksOK = [...gs.perWeek.keys()].filter(gs.tenue).length;
  const enProgres = computePRs().filter(p => p.points.length >= 2 && p.best.poids > p.points[0].poids).length;
  const groupes = Object.values(G).filter(n => n > 0).length;
  const gains = [...caratsParSeance().values()], mieux = gains.filter(g => g.progres).length, pierre = etatPierre(gains.reduce((s, g) => s + g.carats, 0));
  const somme = (...l) => l.reduce((s, g) => s + (G[g] || 0), 0), H = 3600000, n = v => v.toLocaleString("fr-FR");
  const obtenus = new Set(badgesPayes() || []), dates = badgesDates();
  let fam = "";
  /* `id` est stable (il sert à ne payer un badge qu'une fois), `etoiles` est la récompense, d'où vient le métal.
     `binaire` : pas d'état intermédiaire, donc pas d'anneau à 0 %. `u` : unité de l'avancement (kg, h ou s). */
  const B = (id, etoiles, ico, nom, desc, val, cible, opts = {}) =>
    ({ id, etoiles, ico, nom, desc, val, cible, fam, ok: val >= cible || obtenus.has(id), date: dates[id] || null, ...opts });
  const kg = { u: "kg" }, hh = { u: "h" }, oui = { binaire: true };
  const secret = (id, etoiles, ico, nom, desc, indice, val, cible = 1) => B(id, etoiles, ico, nom, desc, val, cible, { binaire: true, secret: true, indice });
  const L = [];
  const famille = (f, liste) => { fam = f; L.push(...liste()); };

  /* L'ordre reste fixe : une tuile ne change pas de place d'une visite à l'autre. */
  famille("seances", () => [
    B("premiere", 2, "party", "Première séance", "Terminer ta première séance", h.length, 1, oui),
    B("lance", 2, "flame", "Lancé", "5 séances terminées", h.length, 5),
    B("habitue", 3, "medal", "Habitué", "10 séances terminées", h.length, 10),
    B("machine", 5, "trophy", "Machine", "25 séances terminées", h.length, 25),
    B("legende", 8, "crown", "Légende", "50 séances terminées", h.length, 50),
    B("centurion", 12, "crown", "Centurion", "100 séances terminées", h.length, 100),
    B("increvable", 20, "trophy", "Increvable", "200 séances terminées", h.length, 200),
    B("jour-pour-jour", 25, "crown", "Une année entière", "365 séances terminées", h.length, 365),
    B("cinq-cents", 30, "gem", "Demi-millier", "500 séances terminées", h.length, 500)]);
  famille("regularite", () => [
    B("semaine-parfaite", 2, "check", "Semaine parfaite", "Objectif de la semaine atteint une fois", weeksOK, 1, oui),
    B("regulier", 3, "calendar", "Régulier", "Objectif de la semaine atteint 3 fois", weeksOK, 3),
    B("assidu", 8, "calendar", "Assidu", "Objectif de la semaine atteint 10 fois", weeksOK, 10),
    B("pilier", 15, "calendar", "Pilier", "Objectif de la semaine atteint 25 fois", weeksOK, 25),
    B("roc", 20, "calendar", "Roc", "Objectif de la semaine atteint 52 fois", weeksOK, 52),
    B("inarretable", 4, "bolt", "Inarrêtable", "4 semaines tenues d'affilée", gs.longest, 4),
    B("imparable", 8, "bolt", "Imparable", "8 semaines tenues d'affilée", gs.longest, 8),
    B("indestructible", 12, "flame", "Indestructible", "12 semaines tenues d'affilée", gs.longest, 12),
    B("demi-annee", 18, "flame", "Six mois sans faille", "26 semaines tenues d'affilée", gs.longest, 26),
    B("annee-parfaite", 30, "crown", "Année parfaite", "52 semaines tenues d'affilée", gs.longest, 52)]);
  famille("progres", () => [
    B("premier-pr", 2, "trend", "Premier record", "Monter en charge sur un exercice", enProgres, 1, oui),
    B("cinq-progres", 4, "trend", "En progrès", "Monter en charge sur 5 exercices", enProgres, 5),
    B("quinze-progres", 10, "trend", "Bâtisseur", "Monter en charge sur 15 exercices", enProgres, 15),
    B("trente-progres", 16, "trend", "Architecte", "Monter en charge sur 30 exercices", enProgres, 30),
    B("mieux-10", 3, "arrow-up", "Mieux qu'hier", "Progresser pendant 10 séances", mieux, 10),
    B("mieux-50", 9, "arrow-up", "Toujours plus", "Progresser pendant 50 séances", mieux, 50),
    B("mieux-150", 18, "arrow-up", "Sans plafond", "Progresser pendant 150 séances", mieux, 150),
    B("a-l-ecoute", 3, "message", "À l'écoute", "Noter ta réserve sur 100 séries", m.rir, 100)]);
  const fm = figMeilleurs(), figs = FIGURES.map(f => figEtat(f, fm, {})), max = id => m.max[id] || 0, p = v => fmtPoids(v);
  famille("force", () => [
    B("banc-60", 5, "g-pectoraux", "Banc solide", `${p(60)} au développé couché à la barre`, max("developpe-couche-barre"), 60, kg),
    B("banc-100", 14, "g-pectoraux", "Banc d'acier", `${p(100)} au développé couché à la barre`, max("developpe-couche-barre"), 100, kg),
    B("squat-80", 5, "g-quadriceps", "Jambes solides", `${p(80)} au squat à la barre`, max("squat-barre"), 80, kg),
    B("squat-140", 14, "g-quadriceps", "Jambes d'acier", `${p(140)} au squat à la barre`, max("squat-barre"), 140, kg),
    B("sdt-100", 5, "g-dos", "Dos solide", `${p(100)} au soulevé de terre`, max("souleve-de-terre"), 100, kg),
    B("sdt-180", 14, "g-dos", "Dos d'acier", `${p(180)} au soulevé de terre`, max("souleve-de-terre"), 180, kg),
    B("tractions-10", 6, "arrow-up", "Au-dessus de la barre", "10 tractions dans une même série", m.repsMax["tractions"] || 0, 10),
    B("pompes-30", 4, "dumbbell", "Trente d'un coup", "30 pompes dans une même série", m.repsMax["pompes"] || 0, 30),
    B("figure-etape", 3, "arrow-up", "Première marche", "Franchir une étape d'une figure", figs.reduce((n, e) => n + e.n, 0), 1, oui),
    B("figure-1", 10, "star", "Figure libre", "Obtenir une figure au poids du corps", figs.filter(e => e.fait).length, 1, oui),
    B("figure-5", 22, "star", "Roi de la barre", "Obtenir 5 figures au poids du corps", figs.filter(e => e.fait).length, 5),
    B("tenue-60", 3, "timer", "Minute de fer", "Tenir une position 1 minute", m.tenue, 60, { u: "s" }),
    B("tenue-120", 8, "timer", "Statue", "Tenir une position 2 minutes", m.tenue, 120, { u: "s" })]);
  famille("volume", () => [
    B("10t", 3, "dumbbell", "10 tonnes", `${fmtPoids(10000, true)} soulevés en tout`, stats.volume, 10000, kg),
    B("100t", 6, "stack", "100 tonnes", `${fmtPoids(100000, true)} soulevés en tout`, stats.volume, 100000, kg),
    B("250t", 10, "stack", "250 tonnes", `${fmtPoids(250000, true)} soulevés en tout`, stats.volume, 250000, kg),
    B("500t", 15, "dumbbell", "500 tonnes", `${fmtPoids(500000, true)} soulevés en tout`, stats.volume, 500000, kg),
    B("1000t", 25, "crown", "1 000 tonnes", `${fmtPoids(1000000, true)} soulevés en tout`, stats.volume, 1000000, kg),
    B("jour-5t", 4, "scale", "Grosse journée", `${fmtPoids(5000, true)} en une seule séance`, m.volumeMax, 5000, kg),
    B("jour-10t", 10, "scale", "Journée monstre", `${fmtPoids(10000, true)} en une seule séance`, m.volumeMax, 10000, kg)]);
  famille("temps", () => [
    B("marathonien", 3, "clock", "Marathonien", "10 h d'entraînement en tout", stats.tempsMs, 10 * H, hh),
    B("25h", 6, "clock", "Endurant", "25 h d'entraînement en tout", stats.tempsMs, 25 * H, hh),
    B("50h", 10, "clock", "Infatigable", "50 h d'entraînement en tout", stats.tempsMs, 50 * H, hh),
    B("100h", 18, "clock", "Centenaire", "100 h d'entraînement en tout", stats.tempsMs, 100 * H, hh),
    B("250h", 28, "clock", "Hors du temps", "250 h d'entraînement en tout", stats.tempsMs, 250 * H, hh),
    B("100-series", 3, "target", "100 séries", "100 séries validées", stats.series, 100),
    B("500-series", 6, "target", "500 séries", "500 séries validées", stats.series, 500),
    B("1000-series", 12, "target", "1 000 séries", "1 000 séries validées", stats.series, 1000),
    B("3000-series", 20, "target", "3 000 séries", "3 000 séries validées", stats.series, 3000),
    B("10000-reps", 8, "rotate", "10 000 répétitions", "10 000 répétitions en tout", m.reps, 10000),
    B("50000-reps", 20, "rotate", "50 000 répétitions", "50 000 répétitions en tout", m.reps, 50000)]);
  famille("muscles", () => [
    B("tour-du-corps", 5, "star", "Tour du corps", "Travailler 8 groupes musculaires", groupes, 8),
    B("complet", 7, "star", "De la tête aux pieds", "Travailler les 10 groupes musculaires", groupes, 10),
    B("jambes-100", 5, "g-quadriceps", "Jamais sans les jambes", "100 séries de jambes", somme("quadriceps", "ischios-fessiers", "mollets"), 100),
    B("jambes-500", 14, "g-ischios-fessiers", "Colonnes", "500 séries de jambes", somme("quadriceps", "ischios-fessiers", "mollets"), 500),
    B("dos-200", 7, "g-dos", "Dos en V", "200 séries de dos", somme("dos"), 200),
    B("pecs-200", 7, "g-pectoraux", "Armure", "200 séries de pectoraux", somme("pectoraux"), 200),
    B("epaules-150", 7, "g-epaules", "Larges épaules", "150 séries d'épaules", somme("epaules"), 150),
    B("bras-200", 7, "g-biceps", "Bras chargés", "200 séries de biceps et triceps", somme("biceps", "triceps"), 200),
    B("tronc-100", 5, "g-abdos", "Centre solide", "100 séries d'abdos et de lombaires", somme("abdos", "lombaires"), 100),
    B("mollets-50", 4, "g-mollets", "Les oubliés", "50 séries de mollets", somme("mollets"), 50)]);
  famille("variete", () => [
    B("explorateur", 6, "book", "Explorateur", "Faire 20 exercices différents", m.exos.size, 20),
    B("encyclopedie", 12, "book", "Encyclopédie", "Faire 50 exercices différents", m.exos.size, 50),
    B("fidele", 5, "medal", "Vieille connaissance", "Faire 25 fois le même exercice", m.fidele, 25),
    B("superset-20", 4, "link", "Tout s'enchaîne", "20 supersets réalisés", m.supersets, 20),
    B("plan-b", 3, "swap", "Plan B", "Remplacer 5 exercices en séance", m.remplace, 5),
    B("bien-chaud", 3, "flame", "Bien chaud", "Chronométrer 10 échauffements", m.echauffe, 10),
    B("leve-tot", 4, "sun", "Lève-tôt", "Commencer 5 séances avant 8 h", m.tot, 5),
    B("couche-tard", 4, "moon", "Couche-tard", "Commencer 5 séances après 21 h", m.tard, 5),
    B("weekend", 4, "calendar", "Pas de week-end", "10 séances un samedi ou un dimanche", m.weekend, 10),
    B("sept-jours", 5, "calendar", "Sur tous les jours", "T'entraîner au moins une fois chaque jour de la semaine", m.jours.size, 7),
    B("autre-terrain", 2, "bolt", "Autre terrain", "Noter un autre sport", m.nbSports, 1, oui),
    B("touche-a-tout", 5, "bolt", "Touche-à-tout", "Pratiquer 3 autres sports", m.sports.size, 3)]);
  const teintes = typeof teintesDebloquees === "function" ? teintesDebloquees().filter(id => TEINTES.some(t => t.id === id && !t.premium)).length : 0;
  famille("pierre", () => [
    ...PIERRE_ETAPES.slice(1).map((e, i) => B("pierre-" + (i + 1), [3, 6, 10, 15, 25][i], "gem", "Pierre " + e.nom.toLowerCase(), `Atteindre ${n(e.de)} carats`, pierre.carats, e.de)),
    B("collection-3", 3, "star", "Petite collection", "Posséder 3 tailles de pierre gratuites", teintes, 3),
    B("collection-6", 8, "star", "Joaillier", "Posséder les 6 tailles de pierre gratuites", teintes, 6),
    B("prudent", 2, "download", "Prudent", "Faire une sauvegarde", typeof sauvLire === "function" && sauvLire().date ? 1 : 0, 1, oui)]);
  famille("secrets", () => [
    secret("noel", 5, "star", "Le plus beau cadeau", "S'entraîner le 24 ou le 25 décembre", "Même en période de fêtes.", m.noel),
    secret("nouvel-an", 5, "party", "Bonne résolution", "S'entraîner le 1er janvier", "Commence l'année du bon pied.", m.nouvelAn),
    secret("vendredi-13", 4, "bolt", "Pas superstitieux", "S'entraîner un vendredi 13", "Un jour où d'autres restent au lit.", m.vendredi13),
    secret("noctambule", 4, "moon", "Noctambule", "Commencer une séance entre minuit et 4 h", "Quand tout le monde dort.", m.nuit),
    secret("retour", 6, "undo", "Retour en force", "Reprendre après 30 jours sans séance", "Il n'est jamais trop tard.", m.retour),
    secret("double", 4, "stack", "Coup double", "Deux activités le même jour", "Une fois n'a pas suffi.", m.double),
    secret("longue", 4, "clock", "Long-courrier", "Une séance de 2 heures", "Tu as oublié de rentrer ?", m.longue),
    secret("un-an", 12, "crown", "Un an déjà", "T'entraîner un an après ta première séance", "Celui-là demande de la patience.", m.anciennete, 365)]);
  return L;
}
/* Ce qu'on montre : un badge secret garde son mystère jusqu'au bout. */
const badgeVu = b => b.secret && !b.ok ? { nom: "Badge secret", desc: b.indice, ico: "lock" } : { nom: b.nom, desc: b.desc, ico: b.ico };
const badgePart = b => b.ok ? 1 : b.binaire || !(b.cible > 0) ? 0 : Math.max(0, Math.min(1, b.val / b.cible));

/* ---------- Récompense ----------
   Chaque badge obtenu rapporte ses étoiles une seule fois. À la première exécution (ou quand une version
   ajoute des badges), ceux qui étaient déjà mérités sont payés d'un coup. */
function encaisseBadges() {
  if (typeof gagneEtoiles !== "function") return;
  const deja = badgesPayes(), payes = deja || [];
  const dus = computeBadges().filter(b => b.ok && !payes.includes(b.id));
  if (!dus.length) { if (!deja) try { localStorage.setItem(BADGES_PAYES_CLE, "[]"); } catch { /* stockage indisponible */ } return; }
  try { localStorage.setItem(BADGES_PAYES_CLE, JSON.stringify([...payes, ...dus.map(b => b.id)])); } catch { return; }   // sans stockage, pas d'étoiles
  const total = dus.reduce((s, b) => s + b.etoiles, 0);
  if (dus.length <= 6) {                                  // au-delà c'est un rattrapage : la vraie date est inconnue
    const t = Date.now(); saveJSON(BADGES_DATES_CLE, { ...badgesDates(), ...Object.fromEntries(dus.map(b => [b.id, t])) });
  }
  gagneEtoiles(total);
  if (badgesAuResume(dus)) return;
  const texte = dus.length === 1
    ? `Badge « ${dus[0].nom} » : +${total} étoile${total > 1 ? "s" : ""}. Dépense-les dans l'Atelier.`
    : `${dus.length} badges rapportent ${total} étoiles. Dépense-les dans l'Atelier ou dans ta salle.`;
  const annoncer = () => document.querySelector("#toast.on") ? setTimeout(annoncer, 400) : toast(texte, 7000);
  annoncer();                                             // après le message en cours (« sauvegarde faite »), jamais à sa place
}
window.addEventListener("load", () => setTimeout(encaisseBadges, 1200));

/* Fin de séance : les badges gagnés s'affichent dans le résumé, sous les carats. */
function badgesAuResume(dus) {
  const carte = document.querySelector("#seance-summary:not(.hidden) .summary-card");
  if (!carte || !carte.offsetParent || carte.querySelector(".badges-gagnes")) return false;
  const tous = computeBadges(), vus = dus.slice().sort((a, b) => b.etoiles - a.etoiles).slice(0, 4), bloc = document.createElement("div");
  bloc.className = "badges-gagnes";
  bloc.innerHTML = `<p class="chrono-label">${dus.length > 1 ? `${dus.length} badges débloqués` : "Badge débloqué"}, +${dus.reduce((s, b) => s + b.etoiles, 0)} ★</p>
    <div class="badge-grid">${vus.map(b => badgeTuile(b, tous.findIndex(x => x.id === b.id))).join("")}</div>`;
  const repere = carte.querySelector(".pierre-gain") || carte.querySelector(".op-gem-recompense");
  if (repere) repere.after(bloc); else carte.prepend(bloc);
  if (typeof sonDoux === "function") sonDoux("defi");
  if (typeof haptique === "function") haptique("succes");
  return true;
}

/* Avancement dans l'unité du badge. */
function badgeAvance(b) {
  const f = (v, d = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: d });
  if (b.u === "h") return `${f(b.val / 3600000, 1)} h sur ${f(b.cible / 3600000)} h`;
  if (b.u === "s") return `${f(b.val)} s sur ${f(b.cible)} s`;
  if (b.u === "kg") return `${f(Math.round(versAff(b.val)))} sur ${f(Math.round(versAff(b.cible)))} ${uPoids()}`;
  return `${f(Math.floor(b.val))} sur ${f(b.cible)}`;
}

/* ---------- Affichage ---------- */
function badgeTuile(b, i) {
  const v = badgeVu(b), metal = badgeMetal(b), part = badgePart(b), circ = 2 * Math.PI * 27;
  return `<button type="button" class="badge-tile m-${metal[0]}${b.ok ? " badge-ok" : ""}" data-badge="${i}"
      aria-label="${esc(v.nom)}, ${metal[1].toLowerCase()}, ${b.ok ? "obtenu" : b.binaire ? "pas encore obtenu" : esc(badgeAvance(b))}">
    <span class="badge-medaille"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="bm-fond" cx="30" cy="30" r="27"/>${part ? `<circle class="bm-arc" cx="30" cy="30" r="27" stroke-dasharray="${(circ * part).toFixed(1)} ${circ.toFixed(1)}"/>` : ""}</svg>${icon(v.ico)}</span>
    <span class="badge-nom">${esc(v.nom)}</span>
    <span class="badge-compte">${b.ok ? "Obtenu" : b.secret ? "?" : b.binaire ? "À faire" : Math.floor(part * 100) + " %"}</span>
  </button>`;
}
let badgeFamille = "vue";
function badgesPanneau(badges) {
  const rang = new Map(badges.map((b, i) => [b.id, i])), tuiles = l => `<div class="badge-grid">${l.map(b => badgeTuile(b, rang.get(b.id))).join("")}</div>`;
  const ok = badges.filter(b => b.ok), dates = ok.filter(b => b.date).sort((a, b) => b.date - a.date);
  const proches = badges.filter(b => !b.ok && !b.binaire && b.val > 0).sort((a, b) => badgePart(b) - badgePart(a)).slice(0, 3);
  const vue = () => `
    ${proches.length ? `<p class="chrono-label">Tout proches</p><ul class="badges-proches">${proches.map(b => `<li><button type="button" data-badge="${rang.get(b.id)}" class="bp m-${badgeMetal(b)[0]}">
        <span class="bp-ico">${icon(b.ico)}</span><span class="bp-txt"><strong>${esc(b.nom)}</strong><small>${esc(b.desc)}</small><i class="bp-barre" style="--a:${badgePart(b).toFixed(3)}"></i></span>
        <span class="bp-n">${esc(badgeAvance(b))}<small>+${b.etoiles} ★</small></span></button></li>`).join("")}</ul>` : `<p class="video-hint">Termine ta première séance : les badges s'allument tout seuls.</p>`}
    ${dates.length ? `<p class="chrono-label">Derniers obtenus</p>${tuiles(dates.slice(0, 4))}`
      : ok.length ? `<p class="chrono-label">Tes plus beaux</p>${tuiles(ok.slice().sort((a, b) => b.etoiles - a.etoiles).slice(0, 4))}` : ""}`;   // obtenus avant que les dates existent
  return `
    <ul class="badge-metaux">${BADGE_METAUX.map(([id, nom]) => { const l = badges.filter(b => badgeMetal(b)[0] === id); return `<li class="m-${id}"><i></i>${nom}<b>${l.filter(b => b.ok).length}/${l.length}</b></li>`; }).join("")}</ul>
    <div class="badge-familles" role="group" aria-label="Famille de badges">${[["vue", "En vue"], ...BADGE_FAMILLES].map(([id, nom]) => { const l = badges.filter(b => b.fam === id);
      return `<button type="button" class="chip${id === badgeFamille ? " active" : ""}" data-bfam="${id}" aria-pressed="${id === badgeFamille}">${nom}${l.length ? ` <small>${l.filter(b => b.ok).length}/${l.length}</small>` : ""}</button>`; }).join("")}</div>
    ${badgeFamille === "vue" ? vue() : tuiles(badges.filter(b => b.fam === badgeFamille))}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-bfam]"); if (!b) return;
  badgeFamille = b.dataset.bfam;
  const zone = b.closest(".badges-zone"), x = zone.querySelector(".badge-familles").scrollLeft;
  zone.innerHTML = badgesPanneau(computeBadges());
  zone.querySelector(".badge-familles").scrollLeft = x;
  zone.querySelector(`[data-bfam="${badgeFamille}"]`).focus({ preventScroll: true });
});
