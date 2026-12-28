/* =========================================================
   Carat — Accueil, onboarding, nutrition & outils
   - Écran d'accueil : prochaine séance, anneau d'objectif,
     streak, dernier PR, résumé du mois, accroche motivante
   - Onboarding au premier lancement (pré-remplit le profil
     et génère le programme)
   - Nutrition : TDEE (Mifflin-St Jeor), macros, conseils
   - Outils : estimateur de 1RM + calculateur de disques
   ========================================================= */

STORAGE_KEYS.nutrition = "gymcoach.nutrition";
STORAGE_KEYS.onboarded = "gymcoach.onboarded";

/* ---------- Accroches motivantes (sobres, pas de bullshit) ---------- */
const QUOTES = [
  "La meilleure séance, c'est celle que tu fais.",
  "Personne n'a jamais regretté un entraînement terminé.",
  "La régularité bat le talent quand le talent ne s'entraîne pas.",
  "Chaque série te rapproche de la version de toi que tu vises.",
  "Le fer ne ment jamais : tu récoltes ce que tu répètes.",
  "Aujourd'hui compte double : c'est le jour où tu y vas quand même."
];

/* ---------- Écran d'accueil ---------- */
function nextProgramDay() {
  const program = loadJSON(STORAGE_KEYS.program, null);
  if (!program || !program.days.length) return null;
  const idx = programmePosition(program.days);                 // js/sport.js : un autre sport peut avoir remplacé une séance
  return { program, day: program.days[idx], index: idx };
}

/* Progression hebdo « barre olympique » : un disque chargé par séance
   validée — la métaphore appartient à la salle, pas aux dashboards. */
function plateLoader(done, goal) {
  const g = Math.max(1, goal);
  const W = 300, H = 84, midY = H / 2;
  const sleeveX = 74;                       // début du manchon (zone des disques)
  const plateW = 15, gap = 5;
  const plates = [];
  for (let i = 0; i < g; i++) {
    const x = sleeveX + 14 + i * (plateW + gap);
    const ph = 56 - i * 3;                  // disques dégressifs, comme en vrai
    plates.push(`<rect class="plate ${i < done ? "plate-on" : ""}" x="${x}" y="${midY - ph / 2}"
      width="${plateW}" height="${ph}" rx="4" style="animation-delay:${i * 0.08}s"></rect>`);
  }
  return `<div class="plate-loader" role="img" aria-label="${done} séance(s) sur ${g} cette semaine">
    <svg viewBox="0 0 ${W} ${H}">
      <line class="pl-bar" x1="6" y1="${midY}" x2="${W - 6}" y2="${midY}"></line>
      <rect class="pl-collar" x="${sleeveX}" y="${midY - 9}" width="9" height="18" rx="3"></rect>
      ${plates.join("")}
    </svg>
  </div>`;
}

/* Accès direct Programme & Nutrition depuis l'accueil (C1) : pas un simple
   lien, une tuile qui montre déjà l'état — programme actif, calories du jour. */
function homeAccessTiles() {
  const program = loadJSON(STORAGE_KEYS.program, null);
  const nutri = loadJSON(STORAGE_KEYS.nutrition, null);
  let kcal = null;
  if (nutri && nutri.age) {
    const bmr = nutri.sexe === "h"
      ? 10 * nutri.poids + 6.25 * nutri.taille - 5 * nutri.age + 5
      : 10 * nutri.poids + 6.25 * nutri.taille - 5 * nutri.age - 161;
    const delta = nutri.objectif === "masse" ? 300 : nutri.objectif === "seche" ? -400 : 0;
    kcal = Math.round(bmr * parseFloat(nutri.activite) + delta);
  }
  return `<div class="home-access">
    <button class="card access-tile" data-go="programme">
      <span class="access-ico">${icon("target")}</span>
      <span class="access-txt">
        <span class="access-nom">Programme</span>
        <span class="access-val">${program
          ? esc(program.nom || program.objectifLabel || "Actif") + ", " + program.days.length + " séances/sem."
          : "À créer, 2 min de questions"}</span>
      </span>
    </button>
    <button class="card access-tile" data-go="nutrition">
      <span class="access-ico">${icon("apple")}</span>
      <span class="access-txt">
        <span class="access-nom">Nutrition</span>
        <span class="access-val">${kcal
          ? kcal.toLocaleString("fr-FR") + " kcal/jour, macros calculées"
          : "Calcule tes besoins"}</span>
      </span>
      <span class="access-hint" aria-hidden="true">Panneau</span>
    </button>
    <button class="card access-tile" data-go="bibliotheque">
      <span class="access-ico">${icon("book")}</span>
      <span class="access-txt">
        <span class="access-nom">Bibliothèque d'exercices</span>
        <span class="access-val">${(typeof allExercisesForUI === "function"
          ? allExercisesForUI().length : 0)} exercices, schémas animés</span>
      </span>
      <span class="access-hint" aria-hidden="true">Panneau</span>
    </button>
  </div>`;
}

/* ---------- Carte « Série » : bandeau de calendrier + records ----------
   Le numéral géant de l'en-tête (streak-hero) dit CE QU'ON EN EST ; cette
   carte dit COMMENT ON EN EST ARRIVÉ LÀ — les dernières semaines d'un
   coup d'œil, la plus longue série jamais tenue, le total de semaines
   validées. Les trois lisent goalStatus(), donc la même définition
   d'une « semaine validée » partout : pas de streak qui se contredit
   d'une carte à l'autre. */
function serieCardHtml(gs) {
  const N = 12;                                   // fenêtre affichée
  const thisWeek = weekKey(Date.now());
  const debutSuivi = gs.perWeek.size ? Math.min(...gs.perWeek.keys()) : thisWeek;
  const semaines = [];
  for (let i = 0, k = thisWeek; i < N; i++, k = semainePrecedente(k)) semaines.unshift(k);

  const bande = semaines.map(wk => {
    const avant = wk < debutSuivi;
    const atteinte = gs.tenue(wk);
    const pause = !avant && !atteinte && gs.enPause && gs.enPause(wk);
    const courante = wk === thisWeek;
    const cls = ["serie-cell"];
    if (avant) cls.push("before");
    else if (atteinte) cls.push("on");
    else if (pause) cls.push("pause");
    if (courante) cls.push("now");
    const dateLab = new Date(wk).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const etat = avant ? "hors période de suivi" : atteinte ? "objectif atteint" : pause ? "en pause (vacances)" : courante ? "en cours" : "objectif manqué";
    return `<span class="${cls.join(" ")}" title="Semaine du ${dateLab} : ${etat}"></span>`;
  }).join("");

  return `
    <div class="card serie-card">
      <div class="serie-head">
        <span class="serie-flame">${icon("flame")}</span>
        <div>
          <p class="chrono-label">Série${statInfo("streak")}</p>
          <p class="serie-num">${gs.streak}<span class="goal-left"> semaine${gs.streak > 1 ? "s" : ""} d'affilée</span></p>
        </div>
      </div>
      <div class="serie-strip" role="img" aria-label="${N} dernières semaines, objectif ${gs.goal} séance(s) : ${gs.streak} d'affilée actuellement, ${gs.longest} au plus long">
        ${bande}
      </div>
      <div class="serie-stats">
        <div><p class="chrono-label">Plus longue série</p><p class="goal-big">${gs.longest}<span class="goal-left"> sem.</span></p></div>
        <div><p class="chrono-label">Total de semaines validées</p><p class="goal-big">${gs.totalAtteintes}</p></div>
      </div>
      ${disclosure("accueil.serieComment", {
        summary: `<span class="disc-title">Comment fonctionne la série ?</span>`,
        label: "Voir",
        detail: `
          <div class="serie-explique">
            <p><strong>${icon("check")}</strong> Valide ton objectif hebdo (${gs.goal} séance${gs.goal > 1 ? "s" : ""}) au moins une fois pour commencer la série.</p>
            <p><strong>${icon("flame")}</strong> Chaque semaine où l'objectif est de nouveau atteint prolonge la série d'un cran.</p>
            <p><strong>${icon("rotate")}</strong> Une semaine ratée la ramène à zéro, mais elle n'efface ni ta plus longue série, ni le total déjà validé.</p>
            <p><strong>${icon("sun")}</strong> En mode vacances, les semaines de pause ne comptent pas : la série ne bouge pas jusqu'à ton retour.</p>
          </div>`
      })}
    </div>`;
}

/* Panneau de personnalisation : quelles cartes, dans quel ordre (C2) */
function homeCustomizePanel() {
  const cards = getHomeCards();
  return disclosure("home.custom", {
    summary: `<span class="disc-title">Personnaliser</span>`,
    label: "Modifier",
    what: `Choisis ce que tu veux voir en ouvrant l'app, et dans quel ordre. Décoche ce qui ne
      te sert pas : un accueil court se lit d'un coup d'œil entre deux séries. Ton choix est
      mémorisé sur cet appareil.`,
    detail: `<ul class="hc-list">
      ${cards.map((c, i) => `
        <li class="hc-item">
          <label class="hc-check">
            <input type="checkbox" class="hc-on" data-key="${esc(c.key)}" ${c.on ? "checked" : ""}>
            <span>${esc(HOME_CARD_LABELS[c.key] || c.key)}</span>
          </label>
          <span class="hc-order">
            <button class="btn-ic hc-up" data-key="${esc(c.key)}" title="Monter" aria-label="Monter" ${i === 0 ? "disabled" : ""}>${icon("arrow-up")}</button>
            <button class="btn-ic hc-down" data-key="${esc(c.key)}" title="Descendre" aria-label="Descendre" ${i === cards.length - 1 ? "disabled" : ""}>${icon("arrow-down")}</button>
          </span>
        </li>`).join("")}
    </ul>
    <button class="btn btn-ghost btn-sm" id="hc-reset">Rétablir l'accueil par défaut</button>`
  });
}

/* Même panneau sans premium : les deux premières cartes nettes, la suite bloquée. */
function homeCustomizeApercu() {
  const ligne = c => `<li class="hc-item"><label class="hc-check"><input type="checkbox" ${c.on ? "checked" : ""}><span>${esc(HOME_CARD_LABELS[c.key] || c.key)}</span></label>
    <span class="hc-order"><span class="btn-ic">${icon("arrow-up")}</span><span class="btn-ic">${icon("arrow-down")}</span></span></li>`;
  const l = getHomeCards().map(ligne);
  return premiumApercu("accueil", {
    reel: true,
    vu: `<ul class="hc-list">${l.slice(0, 2).join("")}</ul>`,
    cache: `<ul class="hc-list">${l.slice(2, 6).join("")}</ul>`,
    texte: "Choisis les cartes de l'accueil et leur ordre."
  });
}

/* Aperçu complet du programme : toutes les séances avec leurs exercices,
   et la possibilité de commencer par n'importe laquelle. */
function apercuProgramme() {
  const nx = nextProgramDay();
  if (!nx) return;
  const { program } = nx;
  const box = document.getElementById("modal-content");
  if (!box) return;
  box.innerHTML = `
    <div class="modal-header"><div><h2>${esc(program.nom || "Mon programme")}</h2>
    <p class="day-focus">${program.days.length} séances. Touche « Commencer » sur celle de ton choix.</p></div></div>
    ${program.days.map((d, i) => `
      <section class="apercu-day ${i === nx.index ? "apercu-next" : ""}">
        <div class="apercu-head">
          <div><h3>${esc(titreSeance(d.numero, d.titre))}</h3>
          <p class="day-focus">${d.focus ? `${esc(listeMuscles(d.focus))} (~${estimateDayMinutes(d)} min)` : `~${estimateDayMinutes(d)} min`}</p></div>
          ${i === nx.index ? '<span class="apercu-tag">Suggérée</span>' : ""}
        </div>
        <ol class="apercu-list">${d.exercices.map(l =>
          `<li><span>${esc(l.exercice.nom)}</span><span class="apercu-sr">${esc(String(l.series))} × ${esc(String(l.reps))}</span></li>`).join("")}</ol>
        <button class="btn ${i === nx.index ? "btn-primary" : "btn-ghost"} btn-sm apercu-go" data-day="${i}">Commencer cette séance</button>
      </section>`).join("")}`;
  box.querySelectorAll(".apercu-go").forEach(b => b.addEventListener("click", () => {
    const day = program.days[parseInt(b.dataset.day, 10)];
    const exercises = exercicesDuJour(day);
    if (typeof closeSheet === "function") closeSheet();
    startSession(titreSeance(day.numero, day.titre), exercises);
    activateView("seance");
  }));
  openSheet();
}

function renderHome() {
  majEclat();                                       // l'éclat de l'app suit la vraie pierre, jamais l'exemple
  const next = nextProgramDay(), exemple = exempleActif();
  const vraie = [maPierre(), goalStatus()];         // la pierre, elle, est toujours la vraie : brute au début
  avecExemple(() => dessineAccueil(next, exemple, vraie));
}
function dessineAccueil(next, exemple, [pierre, gsVrai]) {
  const profil = loadJSON(STORAGE_KEYS.profil, null);
  const gs = goalStatus();
  const h = getHistory();
  document.body.classList.toggle("home-nouveau", h.length === 0 && !next);
  const now = new Date();
  const thisMonth = h.filter(r => {
    const d = new Date(r.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const moisTemps = thisMonth.reduce((s, r) => s + r.dureeMs, 0);
  const moisVolume = thisMonth.reduce((s, r) => s + (r.volume || 0), 0);

  /* MOIS PRÉCÉDENT, SUR LA MÊME PORTION DE MOIS.
     Comparer un mois en cours à un mois complet est trompeur : le 3
     du mois, la variation serait toujours un effondrement de 90 %,
     et le badge dirait n'importe quoi vingt-huit jours sur trente.
     On borne donc le mois précédent au même quantième. Le 3 août se
     compare au 1er-3 juillet, pas à juillet entier. */
  const jourDuMois = now.getDate();
  const refPrec = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = h.filter(r => {
    const d = new Date(r.date);
    return d.getMonth() === refPrec.getMonth()
      && d.getFullYear() === refPrec.getFullYear()
      && d.getDate() <= jourDuMois;
  });
  const precTemps = lastMonth.reduce((s, r) => s + r.dureeMs, 0);
  const precVolume = lastMonth.reduce((s, r) => s + (r.volume || 0), 0);
  const contexteMois = "par rapport à la même période du mois dernier";
  const prs = computePRs();
  const lastPR = prs.slice().sort((a, b) => b.best.date - a.best.date)[0] || null;
  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  const prenom = profil?.prenom ? ", " + esc(profil.prenom) : "";
  const weights = loadJSON(STORAGE_KEYS.weights, []);

  /* Chaque bloc de l'accueil est indépendant : affiché ou non, dans
     l'ordre choisi par l'utilisateur (C2). */
  const BLOCKS = {
    next: () => next ? `
      <button class="card home-cta" id="home-start">
        <div>
          <h2 class="display-sm">${esc(titreSeance(next.day.numero, next.day.titre))}</h2>
          <p class="day-focus">~${estimateDayMinutes(next.day)} min, ${next.day.exercices.length} exercices</p>
        </div>
        <span class="home-cta-go">${icon("play")}</span>
      </button>
      <div class="home-next-act"><button class="btn btn-ghost btn-sm" id="home-sport" type="button">${icon("swap")} Autre sport</button>
      <button class="btn-ic home-apercu-btn" id="home-apercu" title="Voir le programme" aria-label="Voir le programme et choisir une autre séance">${icon("stack")}</button></div>` : `
      <button class="card home-cta" id="home-configurer">
        <div>
          <h2 class="display-sm">Configure ton Carat</h2>
          <p class="day-focus">Quelques questions, et ton accueil se remplit.</p>
        </div>
        <span class="home-cta-go">${icon("play")}</span>
      </button>`,

    defis: () => `<section class="defis-place" data-defis aria-label="Défis de la semaine"></section>`,     // rempli par js/atelier.js

    acces: () => homeAccessTiles(),

    objectif: () => `
      <div class="card home-tile home-goal">
        <div>
          <p class="chrono-label">La barre de la semaine</p>
          ${plateLoader(gs.doneThisWeek, gs.goal)}
          <p class="goal-big">${gs.doneThisWeek}<span class="goal-sep">/</span>${gs.goal}
          ${gs.achievedThisWeek
            ? '<span class="goal-ok">Objectif atteint</span>'
            : gs.semainePause ? `<span class="goal-left">${icon("sun")} semaine en pause</span>`
            : `<span class="goal-left">encore ${gs.goal - gs.doneThisWeek} disque${gs.goal - gs.doneThisWeek > 1 ? "s" : ""}</span>`}</p>
        </div>
      </div>`,

    pr: () => `
      <div class="card home-tile">
        <p class="chrono-label">${icon("trophy")} Dernier record</p>
        ${lastPR
          ? `<p class="home-pr">${esc(lastPR.nom)}</p>
             <p class="goal-left"><strong>${fmtPoids(lastPR.best.poids)} × ${lastPR.best.reps}</strong>, le ${new Date(lastPR.best.date).toLocaleDateString("fr-FR")}</p>`
          : `<p class="goal-left">Valide des séries chargées pour débloquer tes records.</p>`}
      </div>`,

    mois: () => `
      <div class="stat-tiles">
        ${[["seancesMois", thisMonth.length, "Séances ce mois", thisMonth.length, lastMonth.length],
           ["tempsMois", fmtClock(moisTemps), "Temps ce mois", moisTemps, precTemps],
           ["volumeMois", fmtPoids(moisVolume, true), "Volume ce mois", moisVolume, precVolume]
          ].map(([k, v, lab, a, p]) => `
          <div class="card stat-tile">
            <span class="chrono-value">${v}</span>
            <span class="chrono-label">${lab}${statInfo(k)}</span>
            ${deltaBadge(a, p, { bon: "haut", contexte: contexteMois })}
            ${statLigne(k)}
          </div>`).join("")}
      </div>`,

    serieCard: () => serieCardHtml(gs),

    poids: () => `
      <div class="card home-tile">
        <p class="chrono-label">Poids de corps${statInfo("poidsCorps")}</p>
        ${weights.length
          ? `<p class="goal-big">${versAff(weights[weights.length - 1].kg)} <span class="goal-left">${uPoids()}</span></p>
             ${/* LE SEUL ENDROIT OÙ LE SENS DÉPEND DE L'UTILISATEUR.
                  Monter est un progrès en prise de masse et un recul
                  en sèche : la couleur suit donc l'objectif du profil,
                  pas le signe du nombre. Sans objectif connu, le badge
                  reste cendre : il montre la direction sans trancher.
                  Seuil à 1 % : sur 80 kg, c'est 800 g, déjà lisible. */""}
             ${weights.length >= 2 ? deltaBadge(
                 weights[weights.length - 1].kg, weights[0].kg,
                 { bon: { masse: "haut", force: "haut", seche: "bas" }[profil?.objectif] || "neutre",
                   seuil: 1, contexte: "depuis le premier relevé" }) : ""}
             <p class="goal-left">Relevé du ${new Date(weights[weights.length - 1].date).toLocaleDateString("fr-FR")}${
               weights.length >= 2 ? `, ${(weights[weights.length - 1].kg - weights[0].kg >= 0 ? "+" : "")}${versAff(weights[weights.length - 1].kg - weights[0].kg).toFixed(1)} ${uPoids()} depuis le début` : ""}</p>`
          : `<p class="goal-left">Aucun relevé : ajoute-le depuis l'onglet Suivi.</p>`}
      </div>`,

    liens: () => `
      <div class="program-actions home-links">
        <button class="btn btn-ghost" data-go="bibliotheque">Exercices</button>
        <button class="btn btn-ghost" data-go="suivi">Mon suivi</button>
        <button class="btn btn-ghost" data-go="seance">Démarrer une séance</button>
      </div>`
  };

  const cards = getHomeCards();
  const on = k => cards.some(c => c.key === k && c.on);
  // les tuiles objectif + PR partagent une grille quand les deux sont visibles
  const gridKeys = ["objectif", "pr", "poids"].filter(on);
  const rendered = [];
  let gridDone = false, defisHaut = false, suiteHaut = "";
  for (const c of cards) {
    if (!c.on || c.key === "streak") continue;
    if (c.key === "next" && !rendered.length && !defisHaut && !suiteHaut) { suiteHaut = BLOCKS.next(); continue; }      // en tête : juste sous les chiffres, sans défiler
    if (c.key === "defis" && !rendered.length && !suiteHaut) { defisHaut = true; continue; }           // en tête : dans le bloc de la pierre
    if (gridKeys.includes(c.key)) {
      if (gridDone) continue;
      gridDone = true;
      const grille = `<div class="home-grid">${gridKeys.map(k => BLOCKS[k]()).join("")}</div>`;
      rendered.push(exemple ? `<div class="ex-bloc">${grille}</div>` : grille);
      continue;
    }
    if (!BLOCKS[c.key]) continue;
    const grise = exemple && !["next", "acces", "liens", "defis"].includes(c.key);                     // celles-là marchent dès le premier jour
    rendered.push(grise ? `<div class="ex-bloc">${BLOCKS[c.key]()}</div>` : BLOCKS[c.key]());
  }

  const vacCarte = !exemple && typeof vacancesCarteHtml === "function" ? vacancesCarteHtml(gs) : "";
  const sauvCarte = vacCarte || exemple ? "" : sauvCarteHtml();          // une seule demande à la fois
  const completer = vacCarte || sauvCarte || !next && on("next") ? "" : completerCarteHtml(exemple);      // sans programme, « Configure ton Carat » dit déjà par où commencer
  document.getElementById("home-content").innerHTML = `
    <section class="hero home-hero">
      <div class="home-hero-text">
        <p class="kicker">${now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 class="display">Salut${prenom}<span class="accent">.</span></h1>
      </div>
      ${on("streak") && !exemple ? `
      <!-- pièce héros : le streak en numéral géant, décalé -->
      <div class="streak-hero" aria-label="${gs.streak} semaine${gs.streak > 1 ? "s" : ""} d'affilée">
        <span class="streak-num">${gs.streak}</span>
        <span class="streak-cap">${icon("flame")} semaine${gs.streak > 1 ? "s" : ""}<br>d'affilée</span>
      </div>` : ""}
    </section>
    ${exemple ? exempleTete() : ""}
    <!-- Hero du thème Opale : joyau + trois colonnes. Invisible dans les autres thèmes. -->
    <section class="op-hero"${defisHaut ? " data-defis" : ""}${exemple ? ' data-exemple aria-label="Ton accueil, encore vide"' : ' aria-label="Résumé de ton entraînement"'}>
      <div class="op-gem op-gem-hero" style="--poli:${pierre.poli.toFixed(4)}" aria-hidden="true">${pierreAuraHtml(pierre, gsVrai)}</div>
      ${pierreLigneHtml(pierre, gsVrai)}
      <div class="op-stats">
        <div class="op-stat"><span class="op-k">Semaines</span>
          <span class="op-v"><span class="chrono-value">${gs.streak}</span></span><span class="op-d">d'affilée</span></div>
        <div class="op-stat"><span class="op-k">Séances</span>
          <span class="op-v"><span class="chrono-value">${thisMonth.length}</span>${thisMonth.length > lastMonth.length ? '<i class="op-up">▲</i>' : thisMonth.length < lastMonth.length ? '<i class="op-down">▼</i>' : ""}</span><span class="op-d">ce mois</span></div>
        <div class="op-stat"><span class="op-k">Volume</span>
          <span class="op-v"><span class="chrono-value">${Math.round(versAff(moisVolume)).toLocaleString("fr-FR")}</span>${moisVolume > precVolume ? '<i class="op-up">▲</i>' : moisVolume < precVolume ? '<i class="op-down">▼</i>' : ""}</span><span class="op-d">${uPoids()} ce mois</span></div>
      </div>
      ${/* juste sous les trois chiffres, avant la semaine et les défis ajoutés ensuite dans ce bloc */ suiteHaut + (exemple ? "" : bilanCarteHtml()) + (vacCarte || sauvCarte)}
    </section>
    ${completer + rendered.join("")}
    ${Natif.estNatif() ? "" : `<div class="home-maj">
      <span class="home-maj-ver"><strong>${esc(typeof APP_VERSION !== "undefined" ? APP_VERSION : "")}</strong><span id="home-maj-etat"></span></span>
      <button class="btn-ic" id="home-maj" type="button" title="Mettre à jour" aria-label="Mettre à jour">${icon("refresh")}</button>
    </div>`}
  `;
  if (vacCarte) vacancesLier(document.getElementById("home-content"));
  if (sauvCarte) sauvLier(document.getElementById("home-content"));
  const majBtn = document.getElementById("home-maj");
  if (majBtn) majBtn.addEventListener("click", () => rechargerApp(majBtn));
  /* Dit si la page tourne sur l'ancien code : le service worker actif
     annonce sa version, la page annonce la sienne. */
  const etatMaj = document.getElementById("home-maj-etat");
  if (etatMaj && typeof versionDuServiceWorker === "function")
    etatMaj.innerHTML = '<span class="squelette" style="width:56px;height:.8em"></span>';   // pendant la vérification
  if (typeof versionDuServiceWorker === "function") versionDuServiceWorker().then(v => {
    const etat = document.getElementById("home-maj-etat");
    if (!etat) return;
    if (!v) { etat.textContent = ""; return; }
    if (v === APP_VERSION) etat.textContent = ", à jour";
    else { etat.textContent = ", " + v + " disponible"; majBtn && majBtn.classList.add("home-maj-new"); }
  }).catch(() => { const e = document.getElementById("home-maj-etat"); if (e) e.textContent = ""; });

  const start = document.getElementById("home-start");
  if (start) start.addEventListener("click", () => {
    // même logique que le lancement depuis l'écran Séance
    const exercises = exercicesDuJour(next.day);
    startSession(titreSeance(next.day.numero, next.day.titre), exercises);
    activateView("seance");
  });
  const apercu = document.getElementById("home-apercu");
  if (apercu) apercu.addEventListener("click", apercuProgramme);
  document.getElementById("home-sport")?.addEventListener("click", ouvrirSport);
  const configurer = document.getElementById("home-configurer");
  if (configurer) configurer.addEventListener("click", () => ouvrirParcours(PARCOURS_PREMIERE_QUESTION));
  document.querySelectorAll("#home-content [data-go]").forEach(b =>
    b.addEventListener("click", () => activateView(b.dataset.go)));
}

/* Personnalisation de l'accueil : branchée depuis les Réglages (une seule page de configuration). */
function homeCustomizeBind() {
  const refresh = () => {
    renderHome();
    const m = document.getElementById("hc-mount");
    if (m) { m.innerHTML = homeCustomizePanel(); homeCustomizeBind(); }
  };
  document.querySelectorAll(".hc-on").forEach(box =>
    box.addEventListener("change", () => {
      const list = getHomeCards();
      const c = list.find(x => x.key === box.dataset.key);
      if (c) c.on = box.checked;
      saveHomeCards(list);
      refresh();
    }));
  const move = (key, dir) => {
    const list = getHomeCards();
    const i = list.findIndex(x => x.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    saveHomeCards(list);
    refresh();
  };
  document.querySelectorAll(".hc-up").forEach(b =>
    b.addEventListener("click", () => move(b.dataset.key, -1)));
  document.querySelectorAll(".hc-down").forEach(b =>
    b.addEventListener("click", () => move(b.dataset.key, 1)));
  const reset = document.getElementById("hc-reset");
  if (reset) reset.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEYS.homeCards);
    refresh();
  });
}

document.querySelectorAll('.tab[data-view="accueil"]').forEach(t =>
  t.addEventListener("click", renderHome));

/* ---------- Application des réponses du parcours de bienvenue (js/parcours.js) ----------
   Génère le programme (déjà prévisualisé par le parcours, donc passé en
   paramètre : le générateur n'est pas rejoué) et pré-remplit ce que
   l'accueil montre : profil, poids de corps et besoins en calories. Le
   poids et les calories ne sont écrits que si les réponses sont complètes. */
function appliquerQuestionsDepart(rep, program) {
  const params = {
    prenom: (rep.prenom || "").trim() || "Champion",
    objectif: rep.objectif,
    niveau: rep.niveau,
    jours: parseInt(rep.jours, 10),
    materiel: rep.materiel,
    priorite: null,
    split: "auto"
  };
  saveJSON(STORAGE_KEYS.profil, params);
  // pré-remplit le formulaire Programme avec les réponses
  document.getElementById("p-prenom").value = params.prenom;
  document.getElementById("p-objectif").value = params.objectif;
  document.getElementById("p-niveau").value = params.niveau;
  document.getElementById("p-jours").value = String(params.jours);
  document.getElementById("p-materiel").value = params.materiel;
  document.getElementById("p-split").value = params.split;
  /* Pas de programme (voie « plus tard » ou éditeur ouvert ensuite) : le profil suffit. */
  if (program) {
    if (program.id && typeof setActiveProgram === "function") setActiveProgram(program);   // importé : garde son nom
    else if (typeof registerGeneratedProgram === "function") registerGeneratedProgram(program);
    else saveJSON(STORAGE_KEYS.program, program);
    renderProgram(program);
  }

  const age = parseInt(rep.age, 10), taille = parseInt(rep.taille, 10), poids = parseFloat(rep.poids);
  if (poids > 0) {
    const weights = loadJSON(STORAGE_KEYS.weights, []);
    weights.push({ date: Date.now(), kg: poids });
    saveJSON(STORAGE_KEYS.weights, weights);
  }
  if (age > 0 && taille > 0 && poids > 0) {
    saveJSON(STORAGE_KEYS.nutrition, {
      sexe: rep.sexe, age, taille, poids, activite: "1.55",
      objectif: params.objectif === "force" ? "forme" : params.objectif
    });
  }
  renderHome();
}

/* ---------- Nutrition ---------- */
function renderNutrition() {
  const saved = loadJSON(STORAGE_KEYS.nutrition, null);
  const profil = loadJSON(STORAGE_KEYS.profil, null) || {};
  const weights = loadJSON(STORAGE_KEYS.weights, []);
  const lastWeight = weights.length ? weights[weights.length - 1].kg : "";

  const d = saved || { sexe: "h", age: "", taille: "", poids: lastWeight, activite: "1.55", objectif: profil.objectif || "masse" };
  const calcule = !!(saved && saved.age);

  /* Une fois les besoins calculés, le questionnaire disparaît derrière
     « Modifier mes infos » : on ne montre plus que le résultat (H1). */
  const formHTML = `
    <form class="card program-form" id="nutri-form">
      <div class="form-grid">
        <label>Sexe
          <select id="n-sexe">
            <option value="h" ${d.sexe === "h" ? "selected" : ""}>Homme</option>
            <option value="f" ${d.sexe === "f" ? "selected" : ""}>Femme</option>
          </select></label>
        <label>Âge
          <input type="number" id="n-age" min="14" max="99" value="${esc(d.age)}" placeholder="Ex : 24" required></label>
        <label>Taille (cm)
          <input type="number" id="n-taille" min="120" max="230" value="${esc(d.taille)}" placeholder="Ex : 178" required></label>
        <label>Poids (${uPoids()})
          <input type="number" id="n-poids" min="${enLb() ? 66 : 30}" max="${enLb() ? 550 : 250}" step="0.1" value="${esc(versAff(d.poids))}" placeholder="Ex : 74" required></label>
        <label>Activité hors sport
          <select id="n-activite">
            <option value="1.2" ${d.activite === "1.2" ? "selected" : ""}>Sédentaire (bureau)</option>
            <option value="1.375" ${d.activite === "1.375" ? "selected" : ""}>Légèrement actif</option>
            <option value="1.55" ${d.activite === "1.55" ? "selected" : ""}>Actif (3-5 séances/sem.)</option>
            <option value="1.725" ${d.activite === "1.725" ? "selected" : ""}>Très actif (physique + sport)</option>
          </select></label>
        <label>Objectif
          <select id="n-objectif">
            <option value="masse" ${d.objectif === "masse" ? "selected" : ""}>Prise de masse (+300 kcal)</option>
            <option value="seche" ${d.objectif === "seche" ? "selected" : ""}>Sèche (−400 kcal)</option>
            <option value="forme" ${d.objectif === "forme" || d.objectif === "force" ? "selected" : ""}>Maintien / recomposition</option>
          </select></label>
      </div>
      <button type="submit" class="btn btn-primary btn-lg">${calcule ? "Recalculer" : "Calculer mes besoins"}</button>
    </form>`;

  document.getElementById("nutrition-content").innerHTML = `
    <div id="nutri-result"></div>
    ${calcule ? `<div class="card">${disclosure("nutri.form", {
      summary: `<span class="disc-title">Mes infos</span>
        <span class="disc-meta">${d.sexe === "h" ? "Homme" : "Femme"}, ${d.age} ans, ${d.taille} cm, ${fmtPoids(d.poids)}</span>`,
      label: "Modifier mes infos",
      what: `Tes besoins sont recalculés à partir de ces cinq données. Mets-les à jour quand ton
        poids bouge de 2-3 kg ou quand ton objectif change : les calories suivent.`,
      detail: formHTML
    })}</div>` : formHTML}
  `;

  document.getElementById("nutri-form").addEventListener("submit", e => {
    e.preventDefault();
    const data = {
      sexe: document.getElementById("n-sexe").value,
      age: parseInt(document.getElementById("n-age").value, 10),
      taille: parseInt(document.getElementById("n-taille").value, 10),
      poids: versKg(parseFloat(document.getElementById("n-poids").value)),
      activite: document.getElementById("n-activite").value,
      objectif: document.getElementById("n-objectif").value
    };
    saveJSON(STORAGE_KEYS.nutrition, data);
    renderNutrition();   // repasse en « résultat seul + infos repliées »
  });

  if (calcule) renderNutriResult(saved);
}

function renderNutriResult(d) {
  /* Mifflin-St Jeor : la formule de référence pour le métabolisme de base */
  const bmr = d.sexe === "h"
    ? 10 * d.poids + 6.25 * d.taille - 5 * d.age + 5
    : 10 * d.poids + 6.25 * d.taille - 5 * d.age - 161;
  const tdee = bmr * parseFloat(d.activite);
  const delta = d.objectif === "masse" ? 300 : d.objectif === "seche" ? -400 : 0;
  const cible = Math.round(tdee + delta);

  // macros : protéines élevées (référence g/kg), lipides ~1 g/kg, le reste en glucides
  const protG = Math.round(d.poids * (d.objectif === "seche" ? 2.2 : 1.8));
  const lipG = Math.round(d.poids * 1.0);
  const glucG = Math.max(0, Math.round((cible - protG * 4 - lipG * 9) / 4));
  const eau = Math.round(d.poids * 35 / 100) / 10; // ~35 ml/kg

  document.getElementById("nutri-result").innerHTML = `
    <div class="stat-tiles nutri-tiles">
      <div class="card stat-tile"><span class="chrono-value">${Math.round(tdee)}</span><span class="chrono-label">Maintenance (TDEE) kcal${statInfo("tdee")}</span></div>
      <div class="card stat-tile"><span class="chrono-value">${cible}</span><span class="chrono-label">${statInfo("kcalCible")}Objectif kcal/jour ${delta ? (delta > 0 ? "(+" + delta + ")" : "(" + delta + ")") : ""}</span></div>
      <div class="card stat-tile"><span class="chrono-value">${eau} L</span><span class="chrono-label">Eau par jour (repère)</span></div>
    </div>

    <div class="card">
      <h3 class="panel-title">Macros du jour</h3>
      <p class="disc-what">Les calories disent <em>combien</em>, les macros disent <em>quoi</em> :
        les protéines réparent le muscle, les lipides tiennent les hormones, les glucides
        alimentent la séance.</p>
      <div class="macro-bars">
        <div class="macro-row"><span class="macro-label">Protéines</span>
          <div class="muscle-bar-track"><div class="muscle-bar" style="width:${Math.round(protG * 4 / cible * 100)}%"></div></div>
          <span class="macro-val"><strong>${protG} g</strong> (${d.objectif === "seche" ? "2,2" : "1,8"} g/kg)</span></div>
        <div class="macro-row"><span class="macro-label">Lipides</span>
          <div class="muscle-bar-track"><div class="muscle-bar" style="width:${Math.round(lipG * 9 / cible * 100)}%"></div></div>
          <span class="macro-val"><strong>${lipG} g</strong> (~1 g/kg)</span></div>
        <div class="macro-row"><span class="macro-label">Glucides</span>
          <div class="muscle-bar-track"><div class="muscle-bar" style="width:${Math.round(glucG * 4 / cible * 100)}%"></div></div>
          <span class="macro-val"><strong>${glucG} g</strong> (le reste des calories)</span></div>
      </div>
    </div>

    <div class="card">
      ${disclosure("nutri.bases", {
        summary: `<span class="disc-title">Les bases qui comptent</span>
          <span class="disc-meta">timing, protéines, compléments</span>`,
        what: `Le reste n'est que du détail : ces six points couvrent 95 % du résultat.
          Tout ce qui n'est pas là est optionnel.`,
        detail: `<ul class="conseils">
          <li><strong>Autour de l'entraînement :</strong> protéines + glucides 2-3 h avant, et dans les heures qui suivent. Le total de la journée prime sur la « fenêtre anabolique ».</li>
          <li><strong>Protéines :</strong> 3-4 prises de ~20-40 g (viande, poisson, œufs, laitages, légumineuses, tofu).</li>
          <li><strong>Collations utiles :</strong> fromage blanc + fruits, œufs durs, amandes, yaourt grec, banane + beurre de cacahuète.</li>
          <li><strong>Hydratation :</strong> ton repère quotidien, plus 500 ml autour de la séance.</li>
          <li><strong>Compléments :</strong> seules la <em>créatine monohydrate</em> (3-5 g/jour) et la <em>whey</em> ont une efficacité solidement démontrée. La caféine aide avant une grosse séance. Le reste est optionnel.</li>
          <li><strong>Journée type :</strong> flocons et œufs, riz-poulet-légumes, collation protéinée, poisson-patates douces-légumes.</li>
        </ul>
        <p class="disclaimer">${icon("alert")} Estimations générales, pas une prescription. Pas de restriction sévère : en cas de doute, d'antécédents médicaux ou de troubles alimentaires, parles-en à un médecin ou un(e) diététicien(ne).</p>`
      })}
    </div>

    <div class="card">
      <h3 class="panel-title">Partager mes besoins</h3>
      <p class="disc-what">Envoie tes cibles et tes 12 dernières pesées par mail, par exemple
        à l'outil qui prépare tes menus.</p>
      <form id="nutri-envoi" class="nutri-envoi">
        <label>Adresse qui reçoit <input type="email" id="nutri-mail" autocomplete="email" required value="${esc(localStorage.getItem("gymcoach.exportMail") || "")}"></label>
        <button type="submit" class="btn btn-ghost" id="nutri-export">Envoyer par mail</button>
      </form>
    </div>
  `;

  /* L'adresse n'est pas dans le code (dépôt public) : écrite une fois ici,
     puis gardée sur l'appareil. */
  document.getElementById("nutri-envoi").addEventListener("submit", e => {
    e.preventDefault();
    const dest = document.getElementById("nutri-mail").value.trim();
    localStorage.setItem("gymcoach.exportMail", dest);
    const data = {
      gymcoachExport: 1,
      date: new Date().toISOString().slice(0, 10),
      profil: d,
      cibles: { kcal: cible, proteines_g: protG, lipides_g: lipG, glucides_g: glucG },
      poids: loadJSON(STORAGE_KEYS.weights, []).slice(-12)
    };
    location.href = `mailto:${dest}?subject=${encodeURIComponent("Carat : export nutrition")}&body=${encodeURIComponent(JSON.stringify(data))}`;
  });
}

document.querySelectorAll('.tab[data-view="nutrition"]').forEach(t =>
  t.addEventListener("click", renderNutrition));

/* ---------- Outils : 1RM + calculateur de disques ---------- */
/* (inspirés de Strong / Hevy — très utilisés entre deux séries) */
function renderTools() {
  const holder = document.getElementById("seance-tools");
  if (!holder) return;
  holder.innerHTML = `
    <div class="card">
      <h3 class="panel-title">Outils rapides</h3>
      <div class="tools-grid">
        <div class="tool">
          <p class="chrono-label">Estimateur de 1RM (formule d'Epley)${statInfo("rm1")}</p>
          <div class="weight-row">
            <input type="number" id="rm-poids" aria-label="Poids soulevé" placeholder="Poids (${uPoids()})" min="1" step="0.5">
            <input type="number" id="rm-reps" aria-label="Répétitions faites" placeholder="Reps" min="1" max="15" step="1">
          </div>
          <p class="tool-result" id="rm-result" role="status"></p>
        </div>
        <div class="tool">
          <p class="chrono-label">Disques par côté (barre olympique ${materiel().barre} ${uPoids()})</p>
          <div class="weight-row">
            <input type="number" id="plate-target" aria-label="Poids total sur la barre" placeholder="Total (${uPoids()})" min="${materiel().barre}" step="0.5">
          </div>
          <p class="tool-result" id="plate-result" role="status"></p>
        </div>
      </div>
    </div>`;

  const rmCalc = () => {
    const p = parseFloat(document.getElementById("rm-poids").value);
    const r = parseInt(document.getElementById("rm-reps").value, 10);
    document.getElementById("rm-result").innerHTML = (p && r)
      ? `1RM estimé : <strong>${Math.round(p * (1 + r / 30))} ${uPoids()}</strong>. À 90 % : ${Math.round(p * (1 + r / 30) * 0.9)} ${uPoids()}, à 80 % : ${Math.round(p * (1 + r / 30) * 0.8)} ${uPoids()}.`
      : "";
  };
  ["rm-poids", "rm-reps"].forEach(id =>
    document.getElementById(id).addEventListener("input", rmCalc));

  document.getElementById("plate-target").addEventListener("input", e => {
    const target = parseFloat(e.target.value);
    const out = document.getElementById("plate-result");
    const u = uPoids(), barre = materiel().barre;
    if (!target || target < barre) { out.textContent = ""; return; }
    const { pris: used, reste: side } = disquesParCote(target);
    out.innerHTML = used.length
      ? `Par côté : <strong>${used.join(" + ")} ${u}</strong>${side > 0.01 ? ` (reste ${side.toFixed(2)} ${u} non chargeable)` : ""}`
      : `Barre seule (${barre} ${u})`;
  });
}

/* Disques à mettre de chaque côté d'une barre olympique (20 kg ou 45 lb) pour
   atteindre `total`, dans l'unité affichée, les plus lourds d'abord. Partagé
   avec le plein écran (js/plein-ecran.js). */
function disquesParCote(total) {
  const m = materiel();
  let reste = (total - m.barre) / 2;
  const pris = [];
  for (const pl of m.disques) while (reste >= pl - 0.001) { pris.push(pl); reste -= pl; }
  return { pris, reste: reste > 0.01 ? reste : 0 };
}

/* ---------- Initialisation ---------- */
(function initHome() {
  // point d'ancrage des outils sur l'écran Séance
  const setup = document.getElementById("seance-setup");
  if (setup && !document.getElementById("seance-tools")) {
    const div = document.createElement("div");
    div.id = "seance-tools";
    setup.appendChild(div);
    renderTools();
  }
  renderHome();
  renderNutrition();
  // l'onboarding ne s'affiche pas si une séance live est en cours de reprise
  if (!live && !/^#(programme=|createur$)/.test(location.hash)) maybeOnboard();      // programme reçu par un lien : il passe d'abord (js/partage.js)
})();
