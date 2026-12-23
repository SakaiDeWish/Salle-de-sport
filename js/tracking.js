/* =========================================================
   Carat — Suivi, gamification & thèmes
   - Bascule de thème Épuré / Gamifié (mémorisée)
   - Tableau de bord : stats, ta pierre (js/polissage.js), badges, PR + graphes
   - Mes séances : liste/tableau, recherche, éditer/dupliquer
   - Calendrier mensuel + objectif hebdo vérifié + streak
   - Export / import JSON, suivi du poids de corps
   Tout est CALCULÉ à partir de l'historique : une seule
   source de vérité, aucune stat stockée en double.
   ========================================================= */

STORAGE_KEYS.weeklyGoal = "gymcoach.weeklyGoal";
STORAGE_KEYS.weights = "gymcoach.weights";
STORAGE_KEYS.schema = "gymcoach.schema";

/* Versionnage du schéma : v2 = ajout rpe/notes/statut sur les séances.
   Les anciennes séances restent valides (champs simplement absents). */
if (!localStorage.getItem(STORAGE_KEYS.schema)) {
  localStorage.setItem(STORAGE_KEYS.schema, "2");
}

/* ---------- Thème ---------- */
const THEME_KEY = "gymcoach.theme";

function currentTheme() { return localStorage.getItem(THEME_KEY) || "gamifie"; }

function applyTheme(theme) {
  document.documentElement.className = "theme-" + theme;
  localStorage.setItem(THEME_KEY, theme);
  document.getElementById("theme-toggle-label").textContent =
    theme === "gamifie" ? "Clair" : "Sombre"; // le bouton propose l'AUTRE thème
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "gamifie" ? "#141210" : "#f6f1e7";
}

document.getElementById("theme-toggle").addEventListener("click", () =>
  applyTheme(currentTheme() === "gamifie" ? "epure" : "gamifie"));
applyTheme(currentTheme());

/* ---------- Accès aux données ---------- */
function getHistory() { return loadJSON(STORAGE_KEYS.history, []); }
function setHistory(h) { saveJSON(STORAGE_KEYS.history, h); setTimeout(() => encaisseBadges(), 0); }   // un badge obtenu rapporte ses étoiles

function getWeeklyGoal() {
  const saved = loadJSON(STORAGE_KEYS.weeklyGoal, null);
  if (saved) return saved;
  const program = loadJSON(STORAGE_KEYS.program, null);
  return program ? program.jours : 3;
}

/* Objectif de CHAQUE semaine : `gymcoach.objectifs` = [{ de: semaine, goal }], du plus ancien au plus récent.
   Sans ce journal, passer de 3 à 4 séances ferait échouer après coup toutes les semaines déjà tenues.
   Un objectif relevé vaut dès la semaine suivante, un objectif baissé tout de suite. */
const OBJECTIFS_CLE = "gymcoach.objectifs";
function objectifsJournal() {
  const goal = getWeeklyGoal(), sem = weekKey(Date.now());
  let l = loadJSON(OBJECTIFS_CLE, []);
  l = Array.isArray(l) ? l.filter(x => x && Number.isFinite(x.de) && x.goal > 0) : [];
  if (l.length && l[l.length - 1].goal === goal) return l;
  if (!l.length || !getHistory().length) l = [{ de: 0, goal }];
  else {
    const de = goal > l[l.length - 1].goal ? semaineSuivante(sem) : sem;
    l = l.filter(x => x.de < de);
    if (!l.length || l[l.length - 1].goal !== goal) l.push({ de: l.length ? de : 0, goal });
  }
  saveJSON(OBJECTIFS_CLE, l);
  return l;
}
function objectifSemaine(cle, journal = objectifsJournal()) {
  let g = journal[0].goal;
  for (const x of journal) if (x.de <= cle) g = x.goal;
  return g;
}

/* ---------- Semaines ISO (objectif hebdo) ---------- */
function mondayOf(ts) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function weekKey(ts) { return mondayOf(ts).getTime(); }
/* Semaine voisine. Jamais « ± 7 × 24 h » : au changement d'heure, une semaine dure 167 ou 169 h,
   on tomberait à 23 h le dimanche (ou 1 h le lundi) et la clé ne correspondrait plus à rien —
   la série se cassait ainsi deux fois par an. On vise le milieu de la semaine voisine. */
function semainePrecedente(cle) { return weekKey(cle - 3 * 86400000); }
function semaineSuivante(cle) { return weekKey(cle + 10 * 86400000); }

function sessionsPerWeek() {
  const map = new Map();
  for (const r of getHistory()) {
    const k = weekKey(r.date);
    map.set(k, (map.get(k) || 0) + 1);
  }
  return map;
}

/* État de l'objectif : semaine courante, streak de semaines validées */
function goalStatus(periodesForcees) {   // periodesForcees : simulation (« et si j'activais le mode vacances ? »)
  const goal = getWeeklyGoal();
  const perWeek = sessionsPerWeek();
  const thisWeek = weekKey(Date.now());
  const doneThisWeek = perWeek.get(thisWeek) || 0;
  const journal = objectifsJournal(), objectif = cle => objectifSemaine(cle, journal);
  const tenue = cle => (perWeek.get(cle) || 0) >= objectif(cle);      // semaine jugée sur l'objectif de l'époque

  // streak : semaines consécutives validées en remontant depuis la semaine
  // précédente ; la semaine en cours compte si elle est déjà validée
  /* MODE VACANCES (vacances.js) : une semaine en pause où l'objectif n'est pas atteint est
     neutre — elle ne prolonge pas la série et ne la casse pas. */
  const periodes = periodesForcees || (typeof vacancesPeriodes === "function" ? vacancesPeriodes() : []);
  const enPause = cle => periodes.length > 0 && semaineEnPause(cle, periodes);
  let streak = 0;
  if (tenue(thisWeek)) { streak = 1; }
  for (let cursor = semainePrecedente(thisWeek), n = 0; n < 2000; cursor = semainePrecedente(cursor), n++) {
    if (tenue(cursor)) streak++;
    else if (!enPause(cursor)) break;
  }

  /* PLUS LONGUE SÉRIE et TOTAL : on ne les recalcule qu'une fois ici,
     pas à chaque affichage de carte — les deux lisent la même carte
     perWeek que le streak courant, donc la même notion de « semaine
     validée » partout.
     ATTENTION : perWeek ne contient QUE les semaines où une séance a
     eu lieu — une semaine blanche en est absente, elle n'y vaut pas 0.
     Parcourir seulement les clés existantes ferait passer deux
     semaines validées séparées par une semaine blanche pour
     consécutives. On balaie donc semaine par semaine, à intervalle
     fixe de 7 jours, du plus ancien au plus récent. */
  let longest = 0, courante = 0, totalAtteintes = 0;
  const clefs = [...perWeek.keys()];
  if (clefs.length) {
    const debut = Math.min(...clefs);
    for (let wk = debut; wk <= thisWeek; wk = semaineSuivante(wk)) {
      if (tenue(wk)) {
        courante++; totalAtteintes++;
        longest = Math.max(longest, courante);
      } else if (!enPause(wk)) courante = 0;
    }
  }
  longest = Math.max(longest, streak);   // la série en cours peut être la plus longue

  const vacances = typeof vacancesEnCours === "function" ? !!vacancesEnCours() : false;
  return { goal, doneThisWeek, achievedThisWeek: doneThisWeek >= goal, streak, longest, totalAtteintes, perWeek, objectif, tenue,
           enPause, vacances, semainePause: doneThisWeek < goal && enPause(thisWeek) };
}

/* ---------- Statistiques globales ---------- */
function globalStats() {
  const h = getHistory();
  const stats = {
    total: h.length,
    tempsMs: h.reduce((s, r) => s + (r.dureeMs || 0), 0),
    volume: h.reduce((s, r) => s + (r.volume || 0), 0),
    series: h.reduce((s, r) => s + (r.nbSeries || 0), 0),
    reps: 0,
    parGroupe: {}
  };
  for (const r of h)
    for (const ex of (r.exercises || [])) {
      stats.parGroupe[ex.groupe] = (stats.parGroupe[ex.groupe] || 0) + ex.sets.length;
      /* Répétitions totales : elles n'étaient pas comptées. Le volume seul
         ne les donne pas — 10 000 kg peuvent venir de 100 reps à 100 kg
         comme de 400 reps à 25 kg. */
      for (const st of ex.sets) {
        stats.reps += (st.reps || 0);
        stats.gainage = (stats.gainage || 0) + (st.secondes || 0);
      }
    }
  // régularité : moyenne de séances/semaine depuis la première séance
  if (h.length) {
    const first = Math.min(...h.map(r => r.date));
    /* Les jours en mode vacances sont retirés de la durée : une pause voulue ne fait pas baisser la moyenne. */
    let absent = 0;
    if (typeof vacancesPeriodes === "function") for (const p of vacancesPeriodes()) {
      const a = Math.max(p.debut, first), b = Math.min(p.fin == null ? Date.now() : p.fin, Date.now());
      if (b > a) absent += b - a;
    }
    const weeks = Math.max(1, (Date.now() - first - absent) / (7 * 86400000));
    stats.regularite = (h.length / weeks).toFixed(1);
  } else stats.regularite = "0";
  return stats;
}

/* ---------- Records personnels (PR) ---------- */
function computePRs() {
  const byEx = new Map(); // exId -> { nom, points:[{date, poids}], best }
  const h = getHistory().slice().sort((a, b) => a.date - b.date);
  for (const r of h) {
    for (const ex of (r.exercises || [])) {
      let max = null;
      for (const s of ex.sets)
        /* Un maintien lesté a bien un poids, mais pas de répétitions :
           le classer ici afficherait « 20 kg × null ». Les records de
           charge ne concernent que ce qui se compte en reps. */
        if (s.reps && s.poids != null && (!max || s.poids > max.poids)) max = { poids: s.poids, reps: s.reps };
      if (!max) continue;
      if (!byEx.has(ex.exId)) byEx.set(ex.exId, { nom: ex.nom, points: [], best: null });
      const e = byEx.get(ex.exId);
      e.points.push({ date: r.date, poids: max.poids });
      if (!e.best || max.poids > e.best.poids) e.best = { ...max, date: r.date };
    }
  }
  return [...byEx.values()].sort((a, b) => b.best.poids - a.best.poids);
}

/* Mini-graphique SVG (pas de librairie : une polyline suffit) */
function sparkline(points, w = 220, h = 48) {
  if (points.length < 2) return "";
  const xs = points.map(p => p.date), ys = points.map(p => p.poids);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const px = x => maxX === minX ? w / 2 : 4 + (x - minX) / (maxX - minX) * (w - 8);
  const py = y => maxY === minY ? h / 2 : h - 4 - (y - minY) / (maxY - minY) * (h - 8);
  const pts = points.map(p => `${px(p.date).toFixed(1)},${py(p.poids).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts}"></polyline>
    <circle cx="${px(last.date).toFixed(1)}" cy="${py(last.poids).toFixed(1)}" r="3"></circle>
  </svg>`;
}

/* ---------- Badges ---------- */
function computeBadges() {
  const h = getHistory();
  const stats = globalStats();
  const gs = goalStatus();
  const weeksOK = [...gs.perWeek.keys()].filter(gs.tenue).length;
  const prs = computePRs();
  const hasProgress = prs.some(p => p.points.length >= 2 && p.best.poids > p.points[0].poids);
  /* Chaque badge porte désormais SA MESURE et SA CIBLE, pas seulement
     un booléen. Un badge verrouillé qui ne dit pas où tu en es ne
     motive personne : « 7 séances sur 10 » vaut mieux qu'une tuile
     grisée.

     `binaire: true` marque les badges qui n'ont PAS d'état
     intermédiaire — on progresse sur sa charge ou non. Leur afficher
     un anneau à 0 % serait inventer une progression qui n'existe
     pas ; ils gardent donc la simple tuile verrouillée. */
  /* `id` est stable (il sert à ne payer un badge qu'une fois), `etoiles` est la récompense :
     de 2 pour un premier pas à 20 pour un badge qui se mérite sur des mois. */
  const B = (id, etoiles, ico, nom, desc, val, cible, opts = {}) =>
    ({ id, etoiles, ico, nom, desc, val, cible, ok: val >= cible, ...opts });
  const enProgres = prs.filter(p => p.points.length >= 2 && p.best.poids > p.points[0].poids).length;
  const groupes = Object.values(stats.parGroupe).filter(n => n > 0).length;
  const H = 3600000;

  /* Regroupés par thème, l'ordre reste fixe. Les 5 premiers gardent leur rang (les tests et le jalon les visent). */
  return [
    B("premiere", 2, "party", "Première séance", "Terminer ta première séance", h.length, 1, { binaire: true }),
    B("lance", 2, "flame", "Lancé", "5 séances terminées", h.length, 5),
    B("habitue", 3, "medal", "Habitué", "10 séances terminées", h.length, 10),
    B("machine", 5, "trophy", "Machine", "25 séances terminées", h.length, 25),
    B("legende", 8, "crown", "Légende", "50 séances terminées", h.length, 50),
    B("centurion", 12, "crown", "Centurion", "100 séances terminées", h.length, 100),
    B("increvable", 20, "trophy", "Increvable", "200 séances terminées", h.length, 200),

    B("semaine-parfaite", 2, "check", "Semaine parfaite", "Objectif hebdo atteint une fois", weeksOK, 1, { binaire: true }),
    B("regulier", 3, "calendar", "Régulier", "Objectif hebdo atteint 3 fois", weeksOK, 3),
    B("assidu", 8, "calendar", "Assidu", "Objectif hebdo atteint 10 fois", weeksOK, 10),
    B("pilier", 15, "calendar", "Pilier", "Objectif hebdo atteint 25 fois", weeksOK, 25),
    B("inarretable", 4, "bolt", "Inarrêtable", "Streak de 4 semaines validées", gs.streak, 4),
    B("imparable", 8, "bolt", "Imparable", "Streak de 8 semaines validées", gs.streak, 8),
    B("indestructible", 12, "flame", "Indestructible", "Streak de 12 semaines validées", gs.streak, 12),

    B("premier-pr", 2, "trend", "Premier PR", "Progresser sur la charge d'un exercice", hasProgress ? 1 : 0, 1, { binaire: true }),
    B("cinq-progres", 4, "trend", "En progrès", "Avoir progressé sur 5 exercices", enProgres, 5),
    B("quinze-progres", 10, "trend", "Bâtisseur", "Avoir progressé sur 15 exercices", enProgres, 15),

    B("10t", 3, "dumbbell", "10 tonnes", "10 000 kg de volume cumulé", stats.volume, 10000),
    B("100t", 6, "stack", "100 tonnes", "100 000 kg de volume cumulé", stats.volume, 100000),
    B("250t", 10, "stack", "250 tonnes", "250 000 kg de volume cumulé", stats.volume, 250000),
    B("500t", 15, "dumbbell", "500 tonnes", "500 000 kg de volume cumulé", stats.volume, 500000),

    B("marathonien", 3, "clock", "Marathonien", "10 h d'entraînement cumulées", stats.tempsMs, 10 * H),
    B("25h", 6, "clock", "Endurant", "25 h d'entraînement cumulées", stats.tempsMs, 25 * H),
    B("50h", 10, "clock", "Infatigable", "50 h d'entraînement cumulées", stats.tempsMs, 50 * H),
    B("100h", 18, "clock", "Centenaire", "100 h d'entraînement cumulées", stats.tempsMs, 100 * H),

    B("100-series", 3, "target", "100 séries", "100 séries validées", stats.series, 100),
    B("500-series", 6, "target", "500 séries", "500 séries validées", stats.series, 500),
    B("1000-series", 12, "target", "1 000 séries", "1 000 séries validées", stats.series, 1000),

    B("tour-du-corps", 5, "star", "Tour du corps", "Travailler 8 groupes musculaires différents", groupes, 8),
    B("explorateur", 6, "book", "Explorateur", "Faire 20 exercices différents", prs.length, 20)
  ];
}

/* ---------- Récompense des badges ----------
   Chaque badge obtenu rapporte ses étoiles une seule fois (`gymcoach.badgesPayes`, repris par l'export).
   À la première exécution, les badges déjà obtenus sont payés d'un coup. */
const BADGES_PAYES_CLE = "gymcoach.badgesPayes";
function encaisseBadges() {
  if (typeof gagneEtoiles !== "function") return;
  let payes = null;
  try { payes = JSON.parse(localStorage.getItem(BADGES_PAYES_CLE)); } catch { /* clé abîmée : on repart de zéro */ }
  const rattrapage = !Array.isArray(payes);
  if (rattrapage) payes = [];
  const dus = computeBadges().filter(b => b.ok && !payes.includes(b.id));
  if (!dus.length) { if (rattrapage) try { localStorage.setItem(BADGES_PAYES_CLE, "[]"); } catch { /* stockage indisponible */ } return; }
  try { localStorage.setItem(BADGES_PAYES_CLE, JSON.stringify([...payes, ...dus.map(b => b.id)])); } catch { return; }   // sans stockage, pas d'étoiles
  const total = dus.reduce((s, b) => s + b.etoiles, 0);
  gagneEtoiles(total);
  toast(dus.length === 1
    ? `Badge « ${dus[0].nom} » : +${total} étoile${total > 1 ? "s" : ""}. Dépense-les dans l'Atelier.`
    : `${dus.length} badges rapportent ${total} étoiles. Dépense-les dans l'Atelier.`, 7000);
}
window.addEventListener("load", () => setTimeout(encaisseBadges, 1200));

/* Formate l'avancement d'un badge dans son unité d'origine.
   Un badge de volume se lit en kg, un badge de temps en heures : dire
   « 36000000 / 36000000 » n'aiderait personne. */
function badgeAvance(b) {
  if (b.ico === "clock") {
    const h = v => (v / 3600000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    return `${h(b.val)} h sur ${h(b.cible)} h`;
  }
  if (b.ico === "dumbbell" || b.ico === "stack") {
    const k = v => Math.round(v).toLocaleString("fr-FR");
    return `${k(versAff(b.val))} ${uPoids()} sur ${k(versAff(b.cible))} ${uPoids()}`;
  }
  return `${Math.round(b.val)} sur ${b.cible}`;
}

/* Anneau de progression. Le pourcentage est BORNÉ à [0, 1] : un
   volume de 120 000 kg sur une cible de 100 000 donnerait un
   dasharray négatif, et l'anneau se dessinerait à l'envers. */
function badgeRing(b) {
  const r = 15, circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, b.cible > 0 ? b.val / b.cible : 0));
  return `<svg class="badge-ring" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
    <circle class="br-fond" cx="18" cy="18" r="${r}"/>
    <circle class="br-arc" cx="18" cy="18" r="${r}"
      stroke-dasharray="${(circ * pct).toFixed(2)} ${circ.toFixed(2)}"/>
    <text class="br-txt" x="18" y="18" text-anchor="middle" dominant-baseline="central">${Math.round(pct * 100)}</text>
  </svg>`;
}

/* ---------- Panneaux du suivi ---------- */
document.querySelectorAll('.seg[data-panel]').forEach(seg =>
  seg.addEventListener("click", () => {
    document.querySelectorAll('.seg[data-panel]').forEach(s => s.classList.remove("active"));
    seg.classList.add("active");
    document.querySelectorAll(".suivi-panel").forEach(p => p.classList.add("hidden"));
    document.getElementById("panel-" + seg.dataset.panel).classList.remove("hidden");
    renderSuivi();
  }));

/* L'onglet Suivi se dessine via activateView (un seul chemin pour tous les accès). */

function renderSuivi() {
  if (!document.getElementById("panel-dashboard").classList.contains("hidden")) renderDashboard();
  if (!document.getElementById("panel-seances").classList.contains("hidden")) renderSessionsPanel();
  if (!document.getElementById("panel-calendrier").classList.contains("hidden")) renderCalendar();
  if (!document.getElementById("panel-photos").classList.contains("hidden")) renderPhotos();
}

/* ==================== TABLEAU DE BORD ==================== */
function renderDashboard() {
  const stats = globalStats();
  const gs = goalStatus();
  const pierre = maPierre();
  const badges = computeBadges();
  const prs = computePRs();
  const weights = loadJSON(STORAGE_KEYS.weights, []);
  const maxGroupe = Math.max(1, ...Object.values(stats.parGroupe));
  const badgesOK = badges.filter(b => b.ok).length;
  const lastW = weights.length ? weights[weights.length - 1] : null;

  /* Tableau de bord dense : chaque bloc montre une ligne de résumé et
     déplie ses détails + leur explication (A2/A3/A4). */
  const poidsHtml = `
    <!-- Poids de corps -->
    <div class="card">
      ${disclosure("dash.weight", {
        summary: `<span class="disc-title">Poids de corps${statInfo("poidsCorps")}</span>
          <span class="disc-meta">${lastW ? fmtPoids(lastW.kg) + " le " + new Date(lastW.date).toLocaleDateString("fr-FR") : "aucun relevé"}</span>`,
        label: "Relever",
        detail: `<div class="weight-row">
            <input type="number" id="weight-input" min="${enLb() ? 44 : 20}" max="${enLb() ? 660 : 300}" step="0.1" placeholder="Ex : ${enLb() ? "164" : "74.5"}">
            <button class="btn btn-ghost" id="weight-add">Enregistrer</button>
          </div>
          ${weights.length >= 2 ? evolutionChart(weights.map(w => ({ date: w.date, poids: w.kg })), { w: 340 }) : ""}
          ${weights.length ? `<p class="video-hint">${weights.length} relevé${weights.length > 1 ? "s" : ""} enregistré${weights.length > 1 ? "s" : ""}.</p>` : ""}`
      })}
    </div>
  `;
  /* Premier lancement : rien à analyser. On renvoie vers l'action, en gardant le poids de corps. */
  const vide = !stats.total;
  const videHtml = `
    <div class="card empty-suivi">
      <p class="chrono-label">Aucune séance pour l'instant</p>
      <p>Tes statistiques, records et badges apparaîtront ici dès ta première séance.</p>
      <button class="btn btn-primary" id="suivi-go" aria-label="Commencer une séance">${icon("play")} Commencer</button>
    </div>
    ${poidsHtml}
    ${typeof mensurationsCarte === "function" ? mensurationsCarte() : ""}
    ${typeof analysesApercu === "function" && !estPremium() ? analysesApercu() : ""}`;
  document.getElementById("panel-dashboard").innerHTML = vide ? videHtml : `
    <!-- Objectif de la semaine + streak : le seul bloc ouvert d'office -->
    <div class="card goal-card">
      <div class="goal-sum"><span class="goal-big">${gs.doneThisWeek}<span class="goal-sep">/</span>${gs.goal}</span>${statInfo("objectif")}
          <span class="disc-meta">cette semaine · ${gs.streak} sem. d'affilée${statInfo("streak")}
          ${gs.achievedThisWeek ? `<span class="goal-ok">${icon("tick")} atteint</span>` : ""}</span></div>
      <div class="progress-track"><div class="progress-bar" style="width:${Math.min(100, gs.doneThisWeek / gs.goal * 100)}%"></div></div>
    </div>

    <!-- Statistiques : 4 chiffres, toujours visibles (c'est déjà l'essentiel) -->
    <div class="stat-tiles">
      ${[["seances", stats.total, "Séances"],
         ["temps", fmtClock(stats.tempsMs), "Temps total"],
         ["volume", fmtPoids(stats.volume, true), "Volume"],
         ["regularite", stats.regularite, "Moyenne / sem."],
         ["reps", stats.reps.toLocaleString("fr-FR"), "Répétitions"],
         ["series", stats.series.toLocaleString("fr-FR"), "Séries"]
        ].map(([k, v, lab]) => `
        <div class="card stat-tile">
          <span class="chrono-value">${v}</span>
          <span class="chrono-label">${lab}${statInfo(k)}</span>
          ${statLigne(k)}
        </div>`).join("")}
    </div>

    ${typeof volumeBlocHTML === "function" ? volumeBlocHTML() : ""}

    ${typeof recuperationBloc === "function" ? recuperationBloc() : ""}

    ${prs.length ? `
    <div class="card">
      ${disclosure("dash.prs", {
        summary: `<span class="disc-title">Records personnels${statInfo("pr")}</span>
          <span class="disc-meta">${prs.length} exercice${prs.length > 1 ? "s" : ""} · top ${fmtPoids(prs[0].best.poids)}</span>`,
        detail: `<div class="pr-list">
          ${prs.slice(0, 10).map(p => `
            <div class="pr-row">
              <div class="pr-info">
                <strong>${esc(p.nom)}</strong>
                <span class="pr-best">${fmtPoids(p.best.poids)} × ${p.best.reps} · ${new Date(p.best.date).toLocaleDateString("fr-FR")}</span>
              </div>
              ${sparkline(p.points)}
            </div>`).join("")}
        </div>`
      })}
    </div>` : ""}

    ${Object.keys(stats.parGroupe).length ? `
    <div class="card">
      ${disclosure("dash.muscles", {
        summary: `<span class="disc-title">Répartition par muscle${statInfo("muscles")}</span>
          <span class="disc-meta">${Object.keys(stats.parGroupe).length} groupes travaillés</span>`,
        detail: `<div class="muscle-bars">
          ${Object.entries(stats.parGroupe).sort((a, b) => b[1] - a[1]).map(([g, n]) => `
            <div class="muscle-bar-row">
              <span class="muscle-bar-label">${LABELS.groupes[g] || g}</span>
              <div class="muscle-bar-track"><div class="muscle-bar" style="width:${Math.round(n / maxGroupe * 100)}%"></div></div>
              <span class="muscle-bar-n">${n}</span>
            </div>`).join("")}
        </div>`
      })}
    </div>` : ""}

    <!-- Ta pierre et les badges -->
    <div class="card xp-card">
      ${disclosure("dash.xp", {
        summary: `<span class="xp-level">${miniPierre(pierre.etape)} ${pierre.nom}${statInfo("carats")}</span>
          <span class="disc-meta">${enCarats(pierre.carats)}</span>`,
        detail: `${(() => {
          /* Le badge le plus proche, nommé en tête. L'ordre de la
             grille reste FIXE — le trier par avancement ferait sauter
             les tuiles d'une visite à l'autre, et on ne retrouverait
             plus rien. La motivation passe par cette ligne, pas par
             un classement mouvant. */
          const proches = badges.filter(b => !b.ok && !b.binaire && b.cible > 0)
            .sort((x, y) => (y.val / y.cible) - (x.val / x.cible));
          const p = proches[0];
          return p ? `<p class="badge-next">Le plus proche : <strong>${esc(p.nom)}</strong>
            <span class="badge-next-n">${esc(badgeAvance(p))}</span></p>` : "";
        })()}
        <div class="badge-grid">
          ${badges.map((b, bi) => `
            <div class="badge-tile ${b.ok ? "badge-ok" : ""}" data-badge="${bi}">
              <span class="badge-ico">${icon(b.ico)}</span>
              <span class="badge-nom">${esc(b.nom)}</span>
              <span class="badge-desc">${esc(b.desc)}</span>
              <span class="badge-gain">${icon("star")}${b.ok ? "" : "+"}${b.etoiles}</span>
              ${b.ok ? `<span class="badge-check">${icon("tick")}</span>`
                     : (b.binaire ? "" : `<span class="badge-prog" role="img"
                          aria-label="Avancement : ${esc(badgeAvance(b))}">${badgeRing(b)}</span>`)}
              ${b.ok || b.binaire ? "" : `<span class="badge-compte">${esc(badgeAvance(b))}</span>`}
            </div>`).join("")}
        </div>
        <p class="video-hint">${badgesOK} badge${badgesOK > 1 ? "s" : ""} sur ${badges.length} débloqué${badgesOK > 1 ? "s" : ""}.</p>`,
        label: `Badges ${badgesOK}/${badges.length}`
      })}
      ${pierreFriseHtml(pierre, gs)}
    </div>

    ${poidsHtml}

    ${typeof mensurationsCarte === "function" ? mensurationsCarte() : ""}

    ${typeof analysesCarte === "function" ? analysesCarte() : ""}
  `;
  document.getElementById("suivi-go")?.addEventListener("click", () => activateView("seance"));
  if (typeof analysesLier === "function") analysesLier();

  // poids de corps
  document.getElementById("weight-add").addEventListener("click", () => {
    const kg = versKg(parseFloat(document.getElementById("weight-input").value));
    if (!kg || kg < 20 || kg > 300) return;
    const weights = loadJSON(STORAGE_KEYS.weights, []);
    weights.push({ date: Date.now(), kg });
    weights.sort((a, b) => a.date - b.date);
    saveJSON(STORAGE_KEYS.weights, weights);
    renderDashboard();
  });
}

/* ---------- Export / import JSON ---------- */
function exportData() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("gymcoach.") && k !== "gymcoach.premium" && k !== "gymcoach.essai" && k !== "gymcoach.dejaAbonne") data[k] = localStorage.getItem(k);
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  Natif.exporterFichier("carat-sauvegarde-" + new Date().toISOString().slice(0, 10) + ".json", blob);
}

document.getElementById("import-file").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const keys = Object.keys(data).filter(k => k.startsWith("gymcoach.") && k !== "gymcoach.premium" && k !== "gymcoach.essai" && k !== "gymcoach.dejaAbonne");
      if (!keys.length) { alert("Fichier invalide : aucune donnée Carat trouvée."); return; }
      if (!confirm(`Restaurer ${keys.length} clé(s) de données ? Les données actuelles seront remplacées.`)) return;
      keys.forEach(k => localStorage.setItem(k, data[k]));
      try { localStorage.setItem("gymcoach.homeEpure", "1"); } catch (e) { /* stockage plein */ }   // ne pas effacer l'accueil restauré
      location.reload();
    } catch { alert("Fichier illisible : ce n'est pas un JSON valide."); }
  };
  reader.readAsText(file);
  e.target.value = "";
});

/* ==================== MES SÉANCES ==================== */
const sessionsState = { q: "", period: "all", mode: "cartes", sortBy: "date", sortDir: -1 };

function filteredSessions() {
  const q = normalize(sessionsState.q.trim());
  const now = Date.now();
  const periods = { "7": 7 * 86400000, "30": 30 * 86400000, "90": 90 * 86400000 };
  return getHistory().filter(r => {
    if (sessionsState.period !== "all" && now - r.date > periods[sessionsState.period]) return false;
    if (q) {
      const hay = normalize(r.nom + " " + (r.exercises || []).map(e => e.nom).join(" "));
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderSessionsPanel() {
  const panel = document.getElementById("panel-seances");
  const list = filteredSessions();

  // tri (utilisé par la vue tableau)
  const sorted = list.slice().sort((a, b) => {
    const k = sessionsState.sortBy;
    const va = k === "date" ? a.date : k === "duree" ? a.dureeMs : k === "volume" ? a.volume : a.nbSeries;
    const vb = k === "date" ? b.date : k === "duree" ? b.dureeMs : k === "volume" ? b.volume : b.nbSeries;
    return (va - vb) * sessionsState.sortDir;
  });

  const gains = caratsParSeance();
  const arrow = k => sessionsState.sortBy === k ? (" " + icon(sessionsState.sortDir === 1 ? "arrow-up" : "arrow-down")) : "";

  panel.innerHTML = `
    <div class="sessions-controls">
      <input type="search" id="sessions-q" placeholder="Rechercher (séance ou exercice)…" value="${esc(sessionsState.q)}">
      <select id="sessions-period" aria-label="Période">
        <option value="all" ${sessionsState.period === "all" ? "selected" : ""}>Toute la période</option>
        <option value="7" ${sessionsState.period === "7" ? "selected" : ""}>7 derniers jours</option>
        <option value="30" ${sessionsState.period === "30" ? "selected" : ""}>30 derniers jours</option>
        <option value="90" ${sessionsState.period === "90" ? "selected" : ""}>3 derniers mois</option>
      </select>
      <div class="segmented segmented-sm">
        <button class="seg ${sessionsState.mode === "cartes" ? "active" : ""}" data-mode="cartes">Cartes</button>
        <button class="seg ${sessionsState.mode === "tableau" ? "active" : ""}" data-mode="tableau">Tableau</button>
      </div>
    </div>

    ${list.length === 0 ? `<div class="card empty-live"><p>Aucune séance sur cette période. Va transpirer, je t'attends ici.
    </p></div>` : ""}

    ${sessionsState.mode === "cartes" ? `
      <div class="sessions-list">
        ${sorted.map(r => `
          <div class="card history-item session-open" data-id="${esc(r.id)}" tabindex="0" role="button">
            <div class="history-head">
              <div>
                <h3>${typeChip(sessionType(r))} ${esc(r.nom)} ${marqueProgres(gains.get(r.id ?? r.date))}</h3>
                <p class="day-focus">${new Date(r.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}
                  · ${fmtClock(r.dureeMs)} · ${r.nbSeries} série${r.nbSeries > 1 ? "s" : ""} · ${fmtPoids(r.volume, true)}${r.rpe ? ` · RPE ${r.rpe}` : ""}</p>
              </div>
            </div>
          </div>`).join("")}
      </div>` : `
      <!-- Colonnes prioritaires : les secondaires disparaissent sur petit
           écran (classe col-lo) — aucun défilement latéral, le détail
           complet s'ouvre d'un tap sur la ligne (F1). -->
      <div class="card">
        <table class="day-table sessions-table">
          <thead><tr>
            <th class="sortable" data-sort="date">Date${arrow("date")}</th>
            <th>Type</th>
            <th class="sortable col-lo" data-sort="duree">Durée${arrow("duree")}</th>
            <th class="sortable col-lo" data-sort="series">Séries${arrow("series")}</th>
            <th class="sortable" data-sort="volume">Volume${arrow("volume")}</th>
            <th class="col-lo">RPE</th>
          </tr></thead>
          <tbody>
            ${sorted.map(r => `
              <tr class="session-open" data-id="${esc(r.id)}" tabindex="0" role="button">
                <td>${new Date(r.date).toLocaleDateString("fr-FR")}</td>
                <td>${typeChip(sessionType(r))} <span class="sess-nom">${esc(r.nom)}</span> ${marqueProgres(gains.get(r.id ?? r.date))}</td>
                <td class="num col-lo">${fmtClock(r.dureeMs)}</td>
                <td class="num col-lo">${(r.exercises || []).length} / ${r.nbSeries}</td>
                <td class="num">${fmtPoids(r.volume, true)}</td>
                <td class="num col-lo">${r.rpe ? r.rpe + "/10" : "—"}</td>
              </tr>`).join("")}
          </tbody>
        </table>
        <p class="video-hint">Touche une ligne pour le détail complet (durée, repos, RPE, séries).</p>
      </div>`}
  `;

  document.getElementById("sessions-q").addEventListener("input", e => {
    sessionsState.q = e.target.value; renderSessionsPanel();
    const input = document.getElementById("sessions-q");
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
  });
  document.getElementById("sessions-period").addEventListener("change", e => {
    sessionsState.period = e.target.value; renderSessionsPanel();
  });
  panel.querySelectorAll(".seg[data-mode]").forEach(b =>
    b.addEventListener("click", () => { sessionsState.mode = b.dataset.mode; renderSessionsPanel(); }));
  panel.querySelectorAll(".sortable").forEach(th =>
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (sessionsState.sortBy === k) sessionsState.sortDir *= -1;
      else { sessionsState.sortBy = k; sessionsState.sortDir = -1; }
      renderSessionsPanel();
    }));
  panel.querySelectorAll(".session-open").forEach(el => {
    el.addEventListener("click", () => openSessionModal(el.dataset.id));
    el.addEventListener("keydown", e => {
      if (e.key === "Enter") openSessionModal(el.dataset.id);
    });
  });
}

/* ---------- Modale détail / édition / duplication ---------- */
const sessionModal = document.getElementById("session-modal");
const sessionModalContent = document.getElementById("session-modal-content");

function closeSessionModal() {
  sessionModal.classList.add("hidden");
  document.body.style.overflow = "";
}
sessionModal.querySelector(".modal-close").addEventListener("click", closeSessionModal);
sessionModal.querySelector(".modal-backdrop").addEventListener("click", closeSessionModal);

function openSessionModal(id, edit = false) {
  const r = getHistory().find(s => s.id === id);
  if (!r) return;

  if (!edit) {
    sessionModalContent.innerHTML = `
      <h2 class="display-sm">${esc(r.nom)}</h2>
      <p class="program-meta">${new Date(r.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        à ${new Date(r.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
        · ${fmtClock(r.dureeMs)}${r.echauffementMs ? ` (dont ${fmtClock(r.echauffementMs)} d'échauffement)` : ""}
        · repos ${fmtClock(r.reposMs)} · ${fmtPoids(r.volume, true)}
        ${r.objectifLabel ? " · Programme : " + esc(r.objectifLabel) : ""}</p>
      ${(g => g ? `<p class="program-meta">+${enCarats(g.carats)} (${detailGain(g)}) ${marqueProgres(g)}</p>` : "")(caratsParSeance().get(r.id ?? r.date))}
      ${r.rpe ? `<p class="program-meta">Ressenti : <strong>RPE ${r.rpe}/10</strong></p>` : ""}
      ${r.notes ? `<p class="session-notes">« ${esc(r.notes)} »</p>` : ""}
      ${/* Le récap d'abord, les chiffres ensuite : on relit une séance
            pour se rappeler comment elle s'est passée, pas pour
            recompter les kilos. Non modifiable ici. */
        typeof recapHtml === "function" ? recapHtml(r, false) : ""}
      ${renderSessionDetail(r)}
      <div class="program-actions">
        <button class="btn btn-ghost" id="sm-edit">Modifier</button>
        <button class="btn btn-primary" id="sm-dup">Dupliquer (rejouer)</button>
        <button class="btn btn-ghost" id="sm-share">Partager en image</button>
        <button class="btn btn-ghost" id="sm-to-program">Créer un programme</button>
        <button class="btn btn-ghost" id="sm-add-prog">Ajouter à un programme</button>
        <button class="btn btn-danger-ghost" id="sm-del">Supprimer</button>
      </div>`;
    document.getElementById("sm-edit").addEventListener("click", () => openSessionModal(id, true));
    document.getElementById("sm-dup").addEventListener("click", () => duplicateSession(id));
    document.getElementById("sm-share").addEventListener("click", e => partagerSeance(r, e.currentTarget));
    document.getElementById("sm-to-program").addEventListener("click", () => {
      closeSessionModal();
      activateView("programme");
      document.querySelector('[data-ppanel="programmes"]').click();
      createProgramFromRecord(r);
    });
    document.getElementById("sm-add-prog").addEventListener("click", () => {
      closeSessionModal();
      if (typeof ouvrirSeancesVersProgramme === "function") ouvrirSeancesVersProgramme([id]);
    });
    document.getElementById("sm-del").addEventListener("click", () => {
      if (!confirm("Supprimer définitivement cette séance ?")) return;
      setHistory(getHistory().filter(s => s.id !== id));
      closeSessionModal();
      renderSuivi();
    });
  } else {
    /* Mode édition : nom, RPE, notes, et chaque série (poids/reps) */
    sessionModalContent.innerHTML = `
      <h2 class="display-sm">Modifier la séance</h2>
      <div class="edit-grid">
        <label class="edit-label">Nom
          <input type="text" id="sm-nom" value="${esc(r.nom)}">
        </label>
        <label class="edit-label">Ressenti (RPE 1-10)
          <div class="rpe-row" id="sm-rpe">
            ${Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
              `<button type="button" class="rpe-chip ${r.rpe === n ? "active" : ""}" data-rpe="${n}">${n}</button>`).join("")}
          </div>
        </label>
        <label class="edit-label">Notes
          <textarea id="sm-notes" rows="2" placeholder="Sensations, douleurs, contexte…">${esc(r.notes || "")}</textarea>
        </label>
      </div>
      ${r.exercises.map((ex, i) => `
        <div class="edit-ex">
          <h4>${esc(ex.nom)}</h4>
          ${ex.sets.map((s, j) => `
            <div class="edit-set">
              <span class="edit-set-n">Série ${j + 1}</span>
              <input type="number" step="0.5" min="0" value="${versAff(s.poids) ?? ""}" placeholder="${uPoids()}" data-e="${i}" data-s="${j}" data-f="poids">
              ${s.secondes != null
                ? `<input type="number" step="5" min="1" value="${s.secondes}" placeholder="secondes" data-e="${i}" data-s="${j}" data-f="secondes">`
                : `<input type="number" step="1" min="1" value="${s.reps ?? ""}" placeholder="reps" data-e="${i}" data-s="${j}" data-f="reps">`}
            </div>`).join("")}
        </div>`).join("")}
      <div class="program-actions">
        <button class="btn btn-primary" id="sm-save">Enregistrer</button>
        <button class="btn btn-ghost" id="sm-cancel">Annuler</button>
      </div>`;

    let rpe = r.rpe || null;
    sessionModalContent.querySelectorAll(".rpe-chip").forEach(c =>
      c.addEventListener("click", () => {
        const v = parseInt(c.dataset.rpe, 10);
        rpe = (rpe === v) ? null : v;
        sessionModalContent.querySelectorAll(".rpe-chip").forEach(x =>
          x.classList.toggle("active", parseInt(x.dataset.rpe, 10) === rpe));
      }));

    document.getElementById("sm-cancel").addEventListener("click", () => openSessionModal(id));
    document.getElementById("sm-save").addEventListener("click", () => {
      const h = getHistory();
      const rec = h.find(s => s.id === id);
      rec.nom = document.getElementById("sm-nom").value.trim() || rec.nom;
      rec.rpe = rpe;
      rec.notes = document.getElementById("sm-notes").value.trim();
      sessionModalContent.querySelectorAll("input[data-f]").forEach(inp => {
        const set = rec.exercises[+inp.dataset.e].sets[+inp.dataset.s];
        if (inp.dataset.f === "poids") set.poids = inp.value === "" ? null : versKg(parseFloat(inp.value));
        else if (inp.dataset.f === "secondes") set.secondes = Math.max(1, parseInt(inp.value, 10) || set.secondes);
        else set.reps = Math.max(1, parseInt(inp.value, 10) || set.reps);
      });
      // recalcul des agrégats après édition
      rec.nbSeries = rec.exercises.reduce((n, e) => n + e.sets.length, 0);
      rec.volume = rec.exercises.reduce((v, e) => v + e.sets.reduce((s, x) => s + (x.poids || 0) * (x.reps || 0), 0), 0);
      setHistory(h);
      openSessionModal(id);
      renderSuivi();
    });
  }

  sessionModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

/* Dupliquer : relance une séance en direct avec les mêmes exercices */
function duplicateSession(id) {
  const r = getHistory().find(s => s.id === id);
  if (!r) return;
  if (live && !confirm("Une séance est déjà en cours. La remplacer ?")) return;
  const exercises = r.exercises.map(ex => {
    const ref = allExercisesForUI().find(e => e.id === ex.exId) || { id: ex.exId, nom: ex.nom, groupe: ex.groupe };
    if (ex.sets.every(s => s.secondes != null)) {
      const t = ex.sets.map(s => s.secondes);
      return newLiveExercise(ref, `${ex.sets.length} × ${Math.min(...t)}-${Math.max(...t)} s`, null);
    }
    const reps = ex.sets.map(s => s.reps);
    return newLiveExercise(ref, `${ex.sets.length} × ${Math.min(...reps)}-${Math.max(...reps)}`, null); // repos auto
  });
  closeSessionModal();
  startSession(r.nom.replace(/ \(bis\)$/, "") + " (bis)", exercises);
  activateView("seance");
}

/* ==================== CALENDRIER ==================== */
const calState = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();
let calSelectedDay = null;

function renderCalendar() {
  const panel = document.getElementById("panel-calendrier");
  const gs = goalStatus();
  const first = new Date(calState.y, calState.m, 1);
  const monthName = first.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  // séances par jour du mois affiché
  const byDay = new Map();
  for (const r of getHistory()) {
    const d = new Date(r.date);
    if (d.getFullYear() === calState.y && d.getMonth() === calState.m) {
      const k = d.getDate();
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(r);
    }
  }

  // grille : semaines du mois (lundi → dimanche) + statut d'objectif par semaine
  const start = mondayOf(first.getTime());
  const weeks = [];
  let cursor = new Date(start);
  while (cursor <= new Date(calState.y, calState.m + 1, 0)) {
    const week = { days: [], key: weekKey(cursor.getTime()) };
    for (let i = 0; i < 7; i++) {
      week.days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const gains = caratsParSeance(), bonus = new Map([...gains.values()].filter(g => g.bonus).map(g => [g.semaine, g.bonus]));
  const monthOK = weeks.filter(w => gs.tenue(w.key)).length;

  panel.innerHTML = `
    <div class="card cal-card">
      <div class="cal-nav">
        <button class="btn btn-ghost btn-sm" id="cal-prev" aria-label="Mois précédent">${icon("chevron-left")}</button>
        <h3 class="panel-title cal-title">${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</h3>
        <button class="btn btn-ghost btn-sm" id="cal-next" aria-label="Mois suivant">${icon("chevron-right")}</button>
      </div>
      <div class="cal-grid cal-head">
        ${["L", "M", "M", "J", "V", "S", "D"].map(d => `<span class="cal-dow">${d}</span>`).join("")}
        <span class="cal-dow">Obj.</span>
      </div>
      ${weeks.map(w => `
        <div class="cal-grid">
          ${w.days.map(d => {
            const inMonth = d.getMonth() === calState.m;
            const list = inMonth ? (byDay.get(d.getDate()) || []) : [];
            const n = list.length;
            const isToday = d.getTime() === today.getTime();
            // type de la séance du jour : couleur + initiale, lisible sans ouvrir
            const t = n ? sessionType(list[0]) : null;
            const tn = t ? SESSION_TYPES[t] : null;
            return `<button class="cal-day ${inMonth ? "" : "cal-out"} ${isToday ? "cal-today" : ""} ${n ? "cal-has" : ""}"
              ${inMonth && n ? `data-day="${d.getDate()}"` : "disabled"}
              aria-label="${d.toLocaleDateString("fr-FR")}${n ? `, ${n} séance(s), type ${tn.nom}` : ""}">
              <span class="cal-num">${inMonth ? d.getDate() : ""}</span>
              ${marqueProgres(list.map(r => gains.get(r.id ?? r.date)).find(g => g && g.progres))}
              ${n ? `<span class="cal-type t-${t}">${tn.court}${n > 1 ? `<span class="cal-plus">+${n - 1}</span>` : ""}</span>` : ""}
            </button>`;
          }).join("")}
          ${(() => { const ok = gs.tenue(w.key), pause = !ok && w.key <= weekKey(Date.now()) && gs.enPause(w.key);
            return `<span class="cal-week-status ${ok ? "goal-ok" : pause ? "goal-pause" : ""}"${pause ? ' title="Semaine en pause (mode vacances)" aria-label="Semaine en pause"' : ""}>
            ${ok ? icon("tick") + (bonus.has(w.key) ? `<small title="Bonus de série, en carats">+${bonus.get(w.key)}</small>` : "") : pause ? icon("sun") : `${gs.perWeek.get(w.key) || 0}/${gs.objectif(w.key)}`}
          </span>`; })()}
        </div>`).join("")}

      ${typeLegend()}
      ${disclosure("cal.legend", {
        summary: `<span class="disc-title">Ce mois</span>
          <span class="disc-meta">objectif atteint ${monthOK}/${weeks.length} semaines · streak ${gs.streak}</span>`,
        what: `Chaque jour travaillé porte la <strong>couleur et l'initiale de son type de séance</strong> :
          la couleur donne la vue d'ensemble, l'initiale reste lisible même si tu distingues mal
          les couleurs. La colonne « Obj. » à droite indique si l'objectif de la semaine est atteint.`,
        detail: `<ul class="conseils">
          ${Object.entries(SESSION_TYPES).map(([k, v]) =>
            `<li>${typeChip(k)} <strong>${v.nom}</strong> — ${esc(v.desc)}</li>`).join("")}
        </ul>
        <p class="video-hint">Le type est déduit de l'intitulé de la séance, ou à défaut des muscles réellement
          travaillés. Les jours vides sont tes jours de récupération : ils comptent aussi.</p>`
      })}
    </div>
    <div id="cal-day-detail"></div>
  `;

  document.getElementById("cal-prev").addEventListener("click", () => {
    calState.m--; if (calState.m < 0) { calState.m = 11; calState.y--; }
    calSelectedDay = null; renderCalendar();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    calState.m++; if (calState.m > 11) { calState.m = 0; calState.y++; }
    calSelectedDay = null; renderCalendar();
  });
  panel.querySelectorAll(".cal-day[data-day]").forEach(btn =>
    btn.addEventListener("click", () => {
      calSelectedDay = parseInt(btn.dataset.day, 10);
      renderCalDayDetail(byDay.get(calSelectedDay) || []);
    }));

  if (calSelectedDay && byDay.has(calSelectedDay)) renderCalDayDetail(byDay.get(calSelectedDay));
}

function renderCalDayDetail(sessions) {
  document.getElementById("cal-day-detail").innerHTML = `
    <div class="card">
      <h3 class="panel-title">${new Date(sessions[0].date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h3>
      ${sessions.map(r => `
        <div class="history-head cal-session">
          <div>
            <strong>${typeChip(sessionType(r))} ${esc(r.nom)}</strong>
            <p class="day-focus">${fmtClock(r.dureeMs)} · ${r.nbSeries} série${r.nbSeries > 1 ? "s" : ""} · ${fmtPoids(r.volume, true)}${r.rpe ? " · RPE " + r.rpe : ""}</p>
          </div>
          <button class="btn btn-ghost btn-sm session-open" data-id="${esc(r.id)}">Voir</button>
        </div>`).join("")}
    </div>`;
  document.querySelectorAll("#cal-day-detail .session-open").forEach(b =>
    b.addEventListener("click", () => openSessionModal(b.dataset.id)));
}

/* ---------- Service worker (PWA hors-ligne) ----------

   L'enregistrement seul ne suffisait pas. Une app ajoutée à l'écran
   d'accueil n'est pas rechargée quand on la rouvre depuis le sélecteur
   d'applications : le service worker se met à jour en silence, mais la
   page continue d'exécuter le JavaScript chargé des jours plus tôt. Une
   fonctionnalité livrée restait donc invisible, sans rien à l'écran qui
   permette de s'en apercevoir.

   Trois ajouts, tous passifs : on CHERCHE une mise à jour à l'ouverture
   et à chaque retour au premier plan ; on PRÉVIENT quand il y en a une ;
   on ne recharge JAMAIS tout seul — recharger sous le pouce de quelqu'un
   au milieu d'une série serait pire que le défaut qu'on corrige. */
function versionDuServiceWorker() {
  return new Promise(resolve => {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw || typeof MessageChannel === "undefined") return resolve(null);
    const canal = new MessageChannel();
    const stop = setTimeout(() => resolve(null), 1500);
    canal.port1.onmessage = e => { clearTimeout(stop); resolve(e.data); };
    try { sw.postMessage({ type: "version" }, [canal.port2]); }
    catch { clearTimeout(stop); resolve(null); }
  });
}

let majAnnoncee = false;
function annonceMaj() {
  if (majAnnoncee) return;
  majAnnoncee = true;
  toast("Nouvelle version disponible — touche ici pour recharger", 60000);
  const t = document.getElementById("toast");
  if (!t) return;
  t.classList.add("toast-action");
  t.addEventListener("click", () => location.reload(), { once: true });
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").then(reg => {
    const cherche = () => { try { reg.update(); } catch { /* hors ligne */ } };
    cherche();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) cherche(); });
    /* Une version est téléchargée et attend : on le dit, sans l'imposer. */
    if (reg.waiting && navigator.serviceWorker.controller) annonceMaj();
    reg.addEventListener("updatefound", () => {
      const neuf = reg.installing;
      if (!neuf) return;
      neuf.addEventListener("statechange", () => {
        if (neuf.state === "installed" && navigator.serviceWorker.controller) annonceMaj();
      });
    });
  }).catch(() => { /* hors ligne / non supporté */ });

  /* Le cas le plus traître : le service worker a DÉJÀ pris la main et
     sert du neuf, pendant que cette page-ci exécute encore l'ancien
     code. Rien ne le signalait. La comparaison des deux numéros le
     révèle — c'est à ça que sert leur duplication. */
  /* Premier lancement : le worker prend la main pour la première fois (controllerchange) — ce n'est
     pas une mise à jour. On n'annonce que si la page était déjà pilotée par un worker. */
  const dejaPilotee = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (dejaPilotee) annonceMaj(); });
  window.addEventListener("load", () => setTimeout(() =>
    versionDuServiceWorker().then(v => {
      if (v && typeof APP_VERSION !== "undefined" && v !== APP_VERSION) annonceMaj();
    }), 1200));
}
