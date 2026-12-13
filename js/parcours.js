/* =========================================================
   GymCoach — parcours de bienvenue
   Plein écran, une étape par page, les pages glissent de côté.
   Quatre pages de présentation (qu'on peut passer d'un geste), puis
   les questions une par une, puis le programme construit avec les
   réponses. Rien n'est écrit tant qu'on n'a pas validé la dernière page.

   Mouvement : tout glisse ou se fond, rien ne saute. En mouvement réduit
   la durée raccourcit et le glissement s'adoucit, il ne disparaît pas.
   ========================================================= */
(function () {
  const OBJECTIFS = [
    ["masse", "Prise de masse", "Gagner du muscle, avec un léger surplus de calories."],
    ["force", "Force", "Soulever plus lourd sur les mouvements de base."],
    ["seche", "Sèche", "Perdre du gras en gardant le muscle."],
    ["forme", "Remise en forme", "Reprendre et bouger régulièrement, sans pression."]
  ];
  const NIVEAUX = [
    ["debutant", "Débutant", "Moins d'un an de pratique régulière."],
    ["intermediaire", "Intermédiaire", "Entre un et trois ans."],
    ["avance", "Avancé", "Plus de trois ans."]
  ];
  const MATERIELS = [
    ["salle", "Salle complète", "Barres, machines et poulies."],
    ["halteres", "Haltères et banc", "Un équipement simple, à la maison."],
    ["corps", "Poids du corps", "Aucun matériel."]
  ];
  const nom = (liste, v) => (liste.find(x => x[0] === v) || [])[1] || "";

  const tuiles = (champ, liste, rep) => `
    <div class="of-tuiles" role="radiogroup">
      ${liste.map(([v, t, a], k) => `
      <label class="of-tuile of-in" style="--d:${k + 1}">
        <input type="radio" name="of-${champ}" value="${v}" data-champ="${champ}" ${rep[champ] === v ? "checked" : ""}>
        <span class="of-tuile-titre">${t}</span>
        <span class="of-tuile-aide">${a}</span>
      </label>`).join("")}
    </div>`;

  /* ---------- Les pages ---------- */
  const ETAPES = [
    { id: "accueil", intro: true, titre: "Bienvenue sur GymCoach",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">GymCoach<span class="accent">.</span></h2>
          <p class="of-sous of-in" style="--d:1">Ta séance de musculation, chronométrée à la seconde, avec le repos que tu prends vraiment.</p>
          <ul class="of-faits of-in" style="--d:2">
            <li>Gratuit, sans compte.</li>
            <li>Tes données restent dans ton navigateur.</li>
            <li>Les séances fonctionnent sans réseau.</li>
          </ul>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <div class="of-chrono"><span id="of-chrono">00:00</span></div>
        </div>` },
    { id: "programme", intro: true, titre: "Un programme pour toi",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Un programme pour toi</h2>
          <p class="of-sous of-in" style="--d:1">Tu réponds à quelques questions et GymCoach construit ta semaine. Dans l'onglet Séance, tu vois toujours où tu en es : la dernière faite, celle à reprendre, la suivante.</p>
          <p class="of-sous of-in" style="--d:2">La bibliothèque compte ${typeof getAllExercises === "function" ? getAllExercises().length : "plus de 180"} exercices avec fiche.</p>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <div class="jours of-jours">
            <div class="jour jour-fait"><span class="jour-point"></span><span class="jour-corps"><span class="jour-etat">Faite hier</span><span class="jour-titre">Séance 2, bas du corps</span></span></div>
            <div class="jour jour-prochaine"><span class="jour-point"></span><span class="jour-corps"><span class="jour-etat">À reprendre ici</span><span class="jour-titre">Séance 3, haut du corps</span></span><span class="jour-go">${icon("play")} Lancer</span></div>
            <div class="jour jour-apres"><span class="jour-point"></span><span class="jour-corps"><span class="jour-etat">Ensuite</span><span class="jour-titre">Séance 4, bas du corps</span></span></div>
          </div>
        </div>` },
    { id: "seance", intro: true, titre: "Une séance en direct",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Une séance en direct</h2>
          <p class="of-sous of-in" style="--d:1">Le chrono de la séance, celui de l'exercice et le repos réellement pris. Tu notes le poids, les répétitions et la réserve de chaque série, d'un pouce.</p>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <ol class="of-series">
            ${[["Série 1", "80 kg × 8"], ["Série 2", "80 kg × 8"], ["Série 3", "82,5 kg × 7"]].map(([a, b], k) => `
            <li style="--k:${k}"><span class="of-s-n">${a}</span><span class="of-s-v">${b}</span><span class="of-s-ok">${icon("tick")}</span></li>`).join("")}
          </ol>
        </div>` },
    { id: "suivi", intro: true, titre: "Un suivi fidèle",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Un suivi fidèle</h2>
          <p class="of-sous of-in" style="--d:1">Volume, records, poids de corps et séries par muscle, calculés sur ce que tu as fait et non sur ce qui était prévu.</p>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <div class="of-barres">${[38, 52, 46, 64, 58, 72, 66, 84].map((h, k) => `<span style="--h:${h};--k:${k}"></span>`).join("")}</div>
          <p class="of-legende">Exemple de volume par semaine</p>
        </div>` },
    { id: "prenom", titre: "Comment t'appelles-tu ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Comment t'appelles-tu ?</h2>
          <label class="of-champ of-in" style="--d:1">
            <span class="visually-hidden">Ton prénom</span>
            <input type="text" id="of-prenom" data-champ="prenom" value="${esc(rep.prenom)}" placeholder="Ton prénom" autocomplete="given-name" maxlength="30">
          </label>
          <p class="of-aide of-in" style="--d:2">Facultatif. Il sert à te saluer sur l'accueil.</p>
        </div>` },
    { id: "objectif", titre: "Quel est ton objectif ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Quel est ton objectif ?</h2>
          ${tuiles("objectif", OBJECTIFS, rep)}
        </div>` },
    { id: "niveau", titre: "Quel est ton niveau ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Quel est ton niveau ?</h2>
          ${tuiles("niveau", NIVEAUX, rep)}
        </div>` },
    { id: "materiel", titre: "Avec quel matériel t'entraînes-tu ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Avec quel matériel t'entraînes-tu ?</h2>
          ${tuiles("materiel", MATERIELS, rep)}
        </div>` },
    { id: "jours", titre: "Combien de séances par semaine ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Combien de séances par semaine ?</h2>
          <div class="of-nombres of-in" style="--d:1" role="radiogroup">
            ${[2, 3, 4, 5].map(n => `
            <label class="of-nombre"><input type="radio" name="of-jours" value="${n}" data-champ="jours" ${String(rep.jours) === String(n) ? "checked" : ""}><span>${n}</span></label>`).join("")}
          </div>
          <p class="of-aide of-in" style="--d:2" id="of-jours-aide"></p>
        </div>` },
    { id: "corps", titre: "Pour calculer tes calories", facultatif: true,
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Pour calculer tes calories</h2>
          <p class="of-sous of-in" style="--d:1">Facultatif. Ces réponses remplissent ton poids de corps et l'onglet Nutrition.</p>
          <div class="of-grille of-in" style="--d:2">
            <label>Sexe
              <select data-champ="sexe"><option value="h" ${rep.sexe === "h" ? "selected" : ""}>Homme</option><option value="f" ${rep.sexe === "f" ? "selected" : ""}>Femme</option></select></label>
            <label>Âge
              <input type="number" data-champ="age" min="14" max="99" value="${esc(rep.age)}" placeholder="24" inputmode="numeric"></label>
            <label>Taille (cm)
              <input type="number" data-champ="taille" min="120" max="230" value="${esc(rep.taille)}" placeholder="178" inputmode="numeric"></label>
            <label>Poids (kg)
              <input type="number" data-champ="poids" min="30" max="250" step="0.1" value="${esc(rep.poids)}" placeholder="74" inputmode="decimal"></label>
          </div>
        </div>` },
    { id: "pret", titre: "Ton programme est prêt", final: true,
      html: () => `<div class="of-texte of-centre" id="of-recap"></div>` }
  ];
  const NB_INTRO = ETAPES.filter(e => e.intro).length;
  const N = ETAPES.length;

  let racine, piste, pages, i, rep, programme, horloge, inertes = [], retourFocus, debutDemo;

  function nouvelleReponse() {
    return { prenom: "", objectif: "masse", niveau: "debutant", materiel: "salle", jours: "3", sexe: "h", age: "", taille: "", poids: "" };
  }
  const params = () => ({
    prenom: rep.prenom.trim() || "Champion", objectif: rep.objectif, niveau: rep.niveau,
    jours: parseInt(rep.jours, 10), materiel: rep.materiel, priorite: null, split: "auto"
  });

  /* ---------- Ouverture ---------- */
  window.ouvrirParcours = function (debut) {
    racine = document.getElementById("parcours");
    if (!racine || !racine.classList.contains("hidden")) return;
    rep = nouvelleReponse();
    programme = null;
    retourFocus = document.activeElement;
    racine.innerHTML = `
      <div class="of-haut">
        <button class="of-retour" type="button" aria-label="Revenir à l'étape précédente"><svg class="icon" aria-hidden="true"><use href="#ic-chev-left"/></svg></button>
        <div class="of-barre" role="progressbar" aria-label="Avancement" aria-valuemin="1" aria-valuemax="${N}"><span class="of-rempli"></span></div>
        <button class="of-passer" type="button"></button>
      </div>
      <div class="of-fenetre"><div class="of-piste" style="width:${N * 100}%">
        ${ETAPES.map((e, k) => `
        <section class="of-page${e.intro ? " of-intro" : ""}" aria-label="${e.titre}" style="width:${100 / N}%">
          <span class="of-num" aria-hidden="true">${String(k + 1).padStart(2, "0")}</span>
          ${e.html(rep)}
        </section>`).join("")}
      </div></div>
      <div class="of-bas"><button class="btn btn-primary btn-lg of-suite" type="button"></button></div>
      <p class="visually-hidden" id="of-annonce" aria-live="polite"></p>`;
    piste = racine.querySelector(".of-piste");
    pages = [...racine.querySelectorAll(".of-page")];

    racine.querySelector(".of-retour").addEventListener("click", () => aller(i - 1));
    racine.querySelector(".of-passer").addEventListener("click", () => {
      if (ETAPES[i].intro) aller(NB_INTRO);
      else fermer(false);
    });
    racine.querySelector(".of-suite").addEventListener("click", suivant);
    racine.addEventListener("input", saisie);
    racine.addEventListener("change", saisie);
    racine.addEventListener("keydown", touche);

    /* Le reste de l'app ne reçoit plus ni focus ni lecteur d'écran. */
    inertes = [...document.body.children].filter(e => e !== racine && !e.inert && e.tagName !== "SCRIPT");
    inertes.forEach(e => { e.inert = true; });
    document.body.style.overflow = "hidden";

    racine.classList.remove("hidden", "sortie");
    racine.style.setProperty("--sens", "1");
    i = -1;
    piste.style.transition = "none";        // à l'ouverture la piste se pose, c'est le fondu qui arrive
    aller(Math.max(0, Math.min(N - 1, debut || 0)), true);
    void piste.offsetWidth;
    piste.style.transition = "";
    /* Un cadre plus tard : la classe « entree » déclenche le fondu d'arrivée. */
    requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.add("entree")));

    debutDemo = Date.now();
    horloge = setInterval(() => {
      const s = Math.floor((Date.now() - debutDemo) / 1000);
      const el = document.getElementById("of-chrono");
      if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }, 250);
  };

  /* ---------- Navigation ---------- */
  function aller(n, sansSens) {
    n = Math.max(0, Math.min(N - 1, n));
    const sens = sansSens || n >= i ? 1 : -1;
    /* Plus la distance est grande, plus le glissement dure : passer la
       présentation traverse quatre pages, sans les expédier en un éclair. */
    const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dist = i < 0 ? 1 : Math.max(1, Math.abs(n - i));
    piste.style.setProperty("--of-duree", (reduit ? Math.min(0.9, 0.45 + 0.12 * (dist - 1)) : Math.min(1.1, 0.65 + 0.15 * (dist - 1))) + "s");
    i = n;
    racine.style.setProperty("--sens", String(sens));
    piste.style.transform = `translateX(${-i * 100 / N}%)`;
    pages.forEach((p, k) => {
      const actif = k === i;
      p.classList.toggle("actif", actif);
      p.inert = !actif;
      p.setAttribute("aria-hidden", actif ? "false" : "true");
    });
    const e = ETAPES[i];
    if (e.final) construireRecap();
    if (e.id === "jours") majAideJours();

    racine.querySelector(".of-rempli").style.width = ((i + 1) / N * 100) + "%";
    racine.querySelector(".of-barre").setAttribute("aria-valuenow", String(i + 1));
    const retour = racine.querySelector(".of-retour");
    retour.style.visibility = i === 0 ? "hidden" : "visible";
    const passer = racine.querySelector(".of-passer");
    passer.textContent = e.intro ? "Passer la présentation" : "Plus tard";
    passer.style.visibility = e.final ? "hidden" : "visible";
    const suite = racine.querySelector(".of-suite");
    suite.textContent = e.final ? "Entrer dans GymCoach"
      : i === NB_INTRO - 1 ? "Commencer"
      : e.facultatif ? "Continuer" : "Suivant";
    racine.querySelector("#of-annonce").textContent = `Étape ${i + 1} sur ${N} : ${e.titre}`;

    /* Le focus suit la page, une fois qu'elle est arrivée : le déplacer
       tout de suite ferait défiler la zone et casserait le glissement. */
    clearTimeout(aller.t);
    aller.t = setTimeout(() => {
      const champ = pages[i].querySelector("#of-prenom");
      const cible = champ && matchMedia("(pointer: fine)").matches ? champ : pages[i].querySelector(".of-titre") || pages[i];
      if (cible && !cible.matches("input")) cible.setAttribute("tabindex", "-1");
      cible && cible.focus({ preventScroll: true });
    }, 480);
  }

  function suivant() {
    if (ETAPES[i].final) terminer();
    else aller(i + 1);
  }
  function touche(ev) {
    if (ev.key === "Enter" && ev.target.matches("input[type=text], input[type=number], select") && !ETAPES[i].final) {
      ev.preventDefault(); suivant();
    } else if (ev.key === "ArrowRight" && ev.target.matches(".of-fenetre, .of-titre, body")) suivant();
    else if (ev.key === "Escape") fermer(false);
  }
  function saisie(ev) {
    const c = ev.target.dataset && ev.target.dataset.champ;
    if (!c) return;
    rep[c] = ev.target.value;
    if (c === "jours") majAideJours();
  }
  function majAideJours() {
    const el = document.getElementById("of-jours-aide");
    if (el) el.textContent = `Ton objectif de la semaine sera de ${rep.jours} séances.`;
  }

  /* ---------- Dernière page : le programme construit avec les réponses ---------- */
  function construireRecap() {
    programme = generateProgram(params());
    const p = programme;
    const prenom = rep.prenom.trim();
    document.getElementById("of-recap").innerHTML = `
      <h2 class="of-titre display of-in" style="--d:0">${prenom ? esc(prenom) + ", ton" : "Ton"} programme est prêt<span class="accent">.</span></h2>
      <p class="of-sous of-in" style="--d:1">${esc(p.objectifLabel || "")}, niveau ${esc(nom(NIVEAUX, rep.niveau).toLowerCase())}, ${p.days.length} séances par semaine.</p>
      <ol class="of-jours-liste">
        ${p.days.map((d, k) => `
        <li class="of-in" style="--d:${k + 2}">
          <span class="of-jn">${String(d.numero).padStart(2, "0")}</span>
          <span class="of-jt">${esc(d.titre)}</span>
          <span class="of-jm">${typeof estimateDayMinutes === "function" ? "environ " + estimateDayMinutes(d) + " min, " : ""}${d.exercices.length} exercices</span>
        </li>`).join("")}
      </ol>`;
  }

  function terminer() {
    if (!programme) programme = generateProgram(params());
    appliquerQuestionsDepart(rep, programme);   // dessine aussi l'accueil, qui apparaît dessous
    fermer(true);
  }

  /* ---------- Fermeture : l'accueil est déjà dessiné dessous, le parcours se fond ---------- */
  function fermer(applique) {
    localStorage.setItem(STORAGE_KEYS.onboarded, "1");
    if (applique && typeof activateView === "function") activateView("accueil");
    clearInterval(horloge);
    racine.classList.add("sortie");
    inertes.forEach(e => { e.inert = false; });
    inertes = [];
    document.body.style.overflow = "";
    const fin = () => {
      racine.classList.add("hidden");
      racine.classList.remove("entree", "sortie");
      racine.innerHTML = "";
      if (retourFocus && retourFocus.focus) retourFocus.focus({ preventScroll: true });
    };
    setTimeout(fin, 520);
  }

  /* Premier lancement : un seul passage, sauf utilisateur déjà installé. */
  window.maybeOnboard = function () {
    if (localStorage.getItem(STORAGE_KEYS.onboarded)) return;
    if (loadJSON(STORAGE_KEYS.profil, null)) {          // utilisateur existant :
      localStorage.setItem(STORAGE_KEYS.onboarded, "1"); // pas de parcours
      return;
    }
    ouvrirParcours(0);
  };
  window.PARCOURS_PREMIERE_QUESTION = NB_INTRO;
})();
