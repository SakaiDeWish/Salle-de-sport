/* =========================================================
   Carat — parcours de bienvenue
   Plein écran, une étape par page, les pages glissent de côté.
   D'abord la porte : « J'ai déjà un compte » ramène ses données sans rien
   demander d'autre. Sinon quatre pages de présentation (qu'on peut passer
   d'un geste), les questions une par une, le programme construit avec les
   réponses, puis la proposition de compte, qu'on peut refuser.
   À part le thème, rien n'est écrit tant qu'on n'a pas validé la dernière page.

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
    ["corps", "Rien, à la maison", "Poids du corps seulement."],
    ["rue", "Barres au parc", "Street workout et figures."]
  ];
  /* Ce que l'on fait du programme : toute cette partie se passe d'un geste. */
  const VOIES = [
    ["importer", "J'ai déjà un programme", "Fait dans une autre appli, une note ou un fichier : tu l'importes."],
    ["construire", "J'ai mon idée", "Tu pars d'une semaine vide et tu choisis toi-même tes exercices."],
    ["generer", "Génère-le pour moi", "Carat le construit d'après tes réponses. Le plus simple pour commencer."],
    ["aucun", "Plus tard", "Tu ajouteras un programme depuis l'onglet Programme."]
  ];
  /* Les noms de séances d'un programme à construire, répétés sur la semaine. */
  const STRUCTURES = [
    ["ppl", "Push, Pull, Legs", "Poussée, tirage, jambes.", ["Push", "Pull", "Legs"]],
    ["hb", "Haut et bas du corps", "Deux séances qui alternent.", ["Haut du corps", "Bas du corps"]],
    ["fb", "Corps entier", "Chaque séance travaille tout le corps.", ["Corps entier A", "Corps entier B", "Corps entier C"]],
    ["libre", "Je nommerai moi-même", "Séance 1, séance 2, à renommer ensuite.", []]
  ];
  const nom = (liste, v) => (liste.find(x => x[0] === v) || [])[1] || "";
  const titresSeances = (struct, n) => {
    const base = (STRUCTURES.find(s => s[0] === struct) || [])[3] || [];
    return Array.from({ length: n }, (_, k) => base.length ? base[k % base.length] : `Séance ${k + 1}`);
  };
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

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
  const compteAProposer = () => premiere && comptePossible() && !compteSession();
  const ETAPES = [
    { id: "porte", intro: true, titre: "Bienvenue", si: () => compteAProposer(),
      html: () => `
        <div class="of-visuel of-porte of-in" style="--d:0" aria-hidden="true"><span class="op-gem op-gem-parcours" style="--poli-de:0;--poli:.72;--poli-attente:0"></span></div>
        <div class="of-texte of-porte">
          <h2 class="of-titre display of-in" style="--d:1">Bienvenue<span class="accent">.</span></h2>
          <p class="of-sous of-in" style="--d:2" id="of-porte-etat" role="status">Déjà un compte ? Tes séances reviennent toutes seules.</p>
        </div>` },
    { id: "accueil", intro: true, titre: "Bienvenue sur Carat",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Tu es une pierre brute<span class="accent">.</span></h2>
          <p class="of-sous of-in" style="--d:1">Chaque séance te taille. Chaque semaine tenue te fait briller.</p>
        </div>
        <div class="of-visuel of-taille of-in" style="--d:0">
          <button type="button" class="of-pierre" aria-label="Tailler la pierre"><span class="op-gem op-gem-parcours" style="--poli-de:0;--poli:0;--poli-attente:0"></span></button>
          <ol class="of-coups" aria-hidden="true">${PIERRE_ETAPES.slice(1).map(() => "<li></li>").join("")}</ol>
          <p class="of-etat" aria-live="polite"><strong>Touche-la</strong><span>pour voir ce qu'elle devient</span></p>
          <p class="of-legende">Gratuit, sans compte obligatoire, et tout marche sans réseau.</p>
        </div>` },
    { id: "pierre", intro: true, titre: "Ta pierre, c'est toi",      // la fiche complète s'ouvre depuis l'accueil (js/polissage.js)
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Ta pierre se mérite</h2>
          <p class="of-sous of-in" style="--d:1">Elle se polit avec des carats. Ils ne s'achètent pas, ils se gagnent.</p>
          <div class="of-in" style="--d:2">${pierreGainsHtml()}</div>
        </div>
        <div class="of-visuel of-in" style="--d:3">
          ${pierreEtatsHtml()}
          <p class="of-legende">Il faut des mois, puis des années. Rien ne se perd en route.</p>
        </div>` },
    { id: "seance", intro: true, titre: "Une séance en direct",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Chaque série est un coup de ciseau</h2>
          <p class="of-sous of-in" style="--d:1">Note le poids et les répétitions d'un pouce. Carat s'occupe du chrono et de ton repos.</p>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <ol class="of-series">
            ${[["Série 1", "80 kg × 8"], ["Série 2", "80 kg × 8"], ["Série 3", "82,5 kg × 7"]].map(([a, b], k) => `
            <li style="--k:${k}"><span class="of-s-n">${a}</span><span class="of-s-v">${b}</span><span class="of-s-ok">${icon("tick")}</span></li>`).join("")}
          </ol>
          <p class="of-carat"><span aria-hidden="true">${miniPierre(2)}</span><span><strong>+1 carat</strong> à la fin de la séance, et +1 si tu progresses</span></p>
        </div>` },
    { id: "suivi", intro: true, titre: "Un suivi fidèle",
      html: () => `
        <div class="of-texte">
          <h2 class="of-titre display of-in" style="--d:0">Vois-toi prendre forme</h2>
          <p class="of-sous of-in" style="--d:1">Volume, records, poids de corps et séries par muscle, calculés sur ce que tu as vraiment fait.</p>
          <p class="of-sous of-in" style="--d:2">Envie de tout voir ? « Découvrir Carat » t'attend dans les réglages.</p>
        </div>
        <div class="of-visuel of-in" style="--d:2" aria-hidden="true">
          <div class="of-barres">${[38, 52, 46, 64, 58, 72, 66, 84].map((h, k) => `<span style="--h:${h};--k:${k}"></span>`).join("")}</div>
          <p class="of-legende">Exemple de volume par semaine</p>
        </div>` },
    { id: "style", titre: "Choisis ton style", si: () => premiere,      // les thèmes se dessinent à l'arrivée (js/shell.js se charge après ce fichier)
      html: () => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Choisis ton style</h2>
          <p class="of-sous of-in" style="--d:1">Touche un thème : l'app change tout de suite.</p>
          <div class="of-themes of-in" style="--d:2" role="radiogroup" aria-label="Thème"></div>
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
    { id: "voie", titre: "As-tu déjà un programme ?",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">As-tu déjà un programme ?</h2>
          <p class="of-sous of-in" style="--d:1">Un programme est l'ensemble de tes séances de la semaine. Tu peux le reprendre d'ailleurs, le construire ou le faire générer, et tu peux aussi attendre.</p>
          ${tuiles("voie", VOIES, rep)}
        </div>` },
    { id: "importer", titre: "Importe ton programme", si: rep => rep.voie === "importer",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Importe ton programme</h2>
          <p class="of-sous of-in" style="--d:1">Colle le texte de ton programme, ou choisis un fichier. Carat retrouve les jours et rapproche chaque nom de sa bibliothèque.</p>
          <div class="of-import of-in" style="--d:2">
            <textarea id="of-imp-txt" data-champ="texteImport" rows="7" aria-label="Texte de ton programme" placeholder="Jour 1, Push&#10;Développé couché 4x8&#10;Développé incliné haltères 3x10&#10;Élévations latérales 3x15">${esc(rep.texteImport)}</textarea>
            <div class="of-import-actions">
              <button type="button" class="btn btn-ghost" id="of-imp-fichier">Choisir un fichier</button>
              <button type="button" class="btn btn-ghost" id="of-imp-coller">Coller</button>
              <input type="file" id="of-imp-input" class="visually-hidden" accept="text/plain,.txt,.md,.csv,.json,application/json" tabindex="-1" aria-hidden="true">
            </div>
            <p class="of-imp-etat" id="of-imp-etat" aria-live="polite"></p>
          </div>
          <p class="of-aide of-in" style="--d:3">Fichiers lus : texte (.txt, .md, .csv) et programme exporté par Carat (.json). Pour une photo, copie son texte avec Live Text sur iPhone ou Google Lens sur Android, puis colle-le ici.</p>
        </div>` },
    { id: "materiel", titre: "Avec quel matériel t'entraînes-tu ?", si: rep => rep.voie === "generer",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Avec quel matériel t'entraînes-tu ?</h2>
          ${tuiles("materiel", MATERIELS, rep)}
        </div>` },
    { id: "jours", titre: "Combien de séances par semaine ?", si: rep => rep.voie === "generer" || rep.voie === "construire",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Combien de séances par semaine ?</h2>
          <div class="of-nombres of-in" style="--d:1" role="radiogroup">
            ${[2, 3, 4, 5].map(n => `
            <label class="of-nombre"><input type="radio" name="of-jours" value="${n}" data-champ="jours" ${String(rep.jours) === String(n) ? "checked" : ""}><span>${n}</span></label>`).join("")}
          </div>
          <p class="of-aide of-in" style="--d:2" id="of-jours-aide"></p>
        </div>` },
    { id: "structure", titre: "Comment découpes-tu ta semaine ?", si: rep => rep.voie === "construire",
      html: rep => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Comment découpes-tu ta semaine ?</h2>
          <p class="of-sous of-in" style="--d:1">Ça nomme tes séances. Tu choisiras les exercices de chacune ensuite, et tout reste modifiable.</p>
          ${tuiles("structure", STRUCTURES, rep)}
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
    /* Ce que le premium ajoute, ce qui reste gratuit, les formules et l'essai. Se passe d'un geste. */
    { id: "premium", titre: "Va plus loin avec Premium", facultatif: true,
      html: () => `
        <div class="of-texte of-premium">
          <h2 class="of-titre display of-in" style="--d:0">Va plus loin<span class="accent">.</span></h2>
          <p class="of-sous of-in" style="--d:1">L'essentiel reste gratuit. Premium, c'est le reste.</p>
          <div class="of-in" style="--d:2" id="of-po"></div>
        </div>` },
    { id: "pret", titre: "Ton programme est prêt", final: true,
      html: () => `<div class="of-texte of-centre" id="of-recap"></div>` },
    { id: "compte", titre: "Mets ta pierre à l'abri", si: () => compteAProposer(),
      html: () => `
        <div class="of-texte of-centre">
          <h2 class="of-titre display of-in" style="--d:0">Mets ta pierre à l'abri<span class="accent">.</span></h2>
          <p class="of-sous of-in" style="--d:1">Un compte est conseillé, jamais obligatoire.</p>
          <ul class="of-atouts">
            ${[["download", "Sauvegarde automatique", "Rien ne se perd si l'app est supprimée."], ["refresh", "Sur tous tes appareils", "Nouveau téléphone, tes séances suivent."], ["people", "Au Club", "Ton pseudo et ton profil restent les tiens."]].map(([ic, t, a], k) => `<li class="of-in" style="--d:${k + 2}">${icon(ic)}<span><strong>${t}</strong><span>${a}</span></span></li>`).join("")}
          </ul>
          ${COMPTE_MAIL && compteGoogle() ? `<button type="button" class="of-lien of-in" style="--d:5" data-of="mail">Utiliser mon e-mail plutôt que Google</button>` : ""}
          <p class="of-legende of-in" style="--d:5">Anonyme, tout reste sur ce téléphone et tu peux changer d'avis dans les réglages. Compte dès 15 ans. <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p>
        </div>` }
  ];
  const NB_INTRO = ETAPES.filter(e => e.intro).length;
  const N = ETAPES.length;

  let racine, piste, pages, i, rep, programme, inertes = [], premiere = false, sansReponses = false, retourFocus, importe, analyseT;

  function nouvelleReponse() {
    return { prenom: "", objectif: "masse", niveau: "debutant", materiel: "salle", jours: "3", sexe: "h", age: "", taille: "", poids: "",
             voie: "generer", structure: "ppl", texteImport: "" };
  }
  const params = () => ({
    prenom: rep.prenom.trim() || "Champion", objectif: rep.objectif, niveau: rep.niveau,
    jours: parseInt(rep.jours, 10), materiel: rep.materiel, priorite: null, split: "auto"
  });

  /* Les pages que la voie choisie fait traverser. Les autres restent dans la
     piste, invisibles, pour que la piste ne change jamais de forme. */
  const visible = k => !ETAPES[k].si || ETAPES[k].si(rep);
  const rangDe = id => ETAPES.findIndex(e => e.id === id);
  const chemin = () => ETAPES.map((_, k) => k).filter(visible);
  const voisine = (de, sens) => {
    for (let k = de + sens; k >= 0 && k < N; k += sens) if (visible(k)) return k;
    return de;
  };

  /* ---------- Ouverture ---------- */
  window.ouvrirParcours = function (debut) {
    racine = document.getElementById("parcours");
    if (!racine || !racine.classList.contains("hidden")) return;
    premiere = !localStorage.getItem(STORAGE_KEYS.onboarded); sansReponses = false;
    rep = nouvelleReponse();
    programme = null;
    importe = null;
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
      <div class="of-bas"><button class="btn btn-primary btn-lg of-suite" type="button"></button><button class="btn btn-ghost btn-lg of-second" type="button"></button></div>
      <p class="visually-hidden" id="of-annonce" aria-live="polite"></p>`;
    piste = racine.querySelector(".of-piste");
    pages = [...racine.querySelectorAll(".of-page")];

    racine.querySelector(".of-retour").addEventListener("click", () => aller(voisine(i, -1)));
    racine.querySelector(".of-passer").addEventListener("click", () => {
      if (ETAPES[i].intro) aller(voisine(NB_INTRO - 1, 1));
      else if (visible(rangDe("compte"))) { sansReponses = true; aller(rangDe("compte")); }      // questions passées : le compte se propose quand même
      else fermer(false);
    });
    racine.querySelector(".of-suite").addEventListener("click", () => suivant());
    racine.querySelector(".of-second").addEventListener("click", () => ETAPES[i].id === "porte" ? compteOuvrir() : finir());
    racine.addEventListener("input", saisie);
    racine.addEventListener("change", ev => {
      if (ev.target.id === "of-imp-input") { const f = ev.target.files && ev.target.files[0]; if (f) lireFichier(f); ev.target.value = ""; }
      else saisie(ev);
    });
    racine.addEventListener("click", ev => {
      if (ev.target.closest("#of-imp-fichier")) document.getElementById("of-imp-input").click();
      else if (ev.target.closest("#of-imp-coller")) collerImport();
      else if (ev.target.closest('[data-of="mail"]')) suivant(true);
    });
    racine.addEventListener("keydown", touche);
    racine.querySelector(".of-pierre").addEventListener("click", tailler);
    coups = 0;

    /* Le reste de l'app ne reçoit plus ni focus ni lecteur d'écran. */
    inertes = [...document.body.children].filter(e => e !== racine && !e.inert && e.tagName !== "SCRIPT");
    inertes.forEach(e => { e.inert = true; });
    document.body.style.overflow = "hidden";

    racine.classList.remove("hidden", "sortie");
    racine.style.setProperty("--sens", "1");
    i = -1;
    piste.style.transition = "none";        // à l'ouverture la piste se pose, c'est le fondu qui arrive
    const la = Math.min(N - 1, debut || 0);
    aller(visible(la) ? la : voisine(la, 1), true);
    if (ETAPES[i].id === "porte" && compteRevient()) porteAttend(true);
    void piste.offsetWidth;
    piste.style.transition = "";
    /* Un cadre plus tard : la classe « entree » déclenche le fondu d'arrivée. */
    requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.add("entree")));

  };

  /* ---------- Première page : on taille la pierre soi-même, un état par coup ---------- */
  let coups = 0;
  function tailler(ev) {
    const bouton = ev.currentTarget, page = bouton.closest(".of-taille"), dernier = PIERRE_ETAPES.length - 1, neuf = coups < dernier;
    if (neuf) coups++;
    const e = PIERRE_ETAPES[coups], fin = coups === dernier;
    bouton.querySelector(".op-gem").style.setProperty("--poli", e.poli);
    page.classList.add("commence");
    page.querySelectorAll(".of-coups li").forEach((x, k) => x.classList.toggle("fait", k < coups));
    page.querySelector(".of-etat").innerHTML = `<strong>${e.nom}</strong><span>${fin ? `en ${e.vers} environ, à 3 séances par semaine. À toi.` : `au bout de ${e.vers} environ`}</span>`;
    if (typeof haptique === "function") haptique(fin && neuf ? "succes" : "moyen");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !bouton.animate) return;
    bouton.animate([{ transform: "none" }, { transform: "scale(.94) translateY(3px)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.9,.3,1)" });
    /* Les éclats partent du point touché ; au clavier, du centre. */
    const r = bouton.getBoundingClientRect(), x = ev.detail ? ev.clientX - r.left : r.width / 2, y = ev.detail ? ev.clientY - r.top : r.height / 2;
    for (let k = 0; k < (neuf ? 9 : 4); k++) {
      const c = document.createElement("i"), a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 70;
      c.className = "of-eclat"; c.style.left = x + "px"; c.style.top = y + "px"; c.style.setProperty("--t", 7 + Math.random() * 11 + "px");
      if (k % 3 === 0 || fin) c.classList.add("vif");
      bouton.append(c);
      c.animate([{ transform: "translate(-50%,-50%)", opacity: 1 }, { opacity: 1, offset: .4 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * .8 + 60}px) rotate(${Math.random() * 400 - 200}deg) scale(.5)`, opacity: 0 }],
        { duration: 620 + Math.random() * 260, easing: "cubic-bezier(.12,.7,.35,1)" }).finished.finally(() => c.remove()).catch(() => {});
    }
  }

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
    if (e.id === "premium") offrePremium();
    if (e.id === "style") dessineThemes();

    majProgres();
    majSuite();
    const retour = racine.querySelector(".of-retour");
    retour.style.visibility = i === chemin()[0] || sansReponses ? "hidden" : "visible";
    const passer = racine.querySelector(".of-passer");
    passer.textContent = e.intro ? "Passer la présentation" : "Plus tard";
    passer.style.visibility = e.final || ["premium", "porte", "compte"].includes(e.id) ? "hidden" : "visible";   // « Plus tard » fermerait sans rien enregistrer
    racine.querySelector("#of-annonce").textContent = `Étape ${chemin().indexOf(i) + 1} sur ${chemin().length} : ${e.titre}`;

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

  /* Chaque tuile montre le thème avec ses vraies couleurs et sa vraie police ; la toucher l'applique à toute l'app. */
  function dessineThemes() {
    const zone = racine.querySelector(".of-themes"), t = currentTheme(), noms = { opale: "Opale", gamifie: "Sombre", epure: "Clair", figma: "Studio", mono: "Mono" };
    zone.innerHTML = THEMES.map(v => { const ferme = THEMES_PREMIUM.includes(v) && !estPremium(); return `
      <label class="oth ${themeClasses(v)}"><input type="radio" name="of-theme" value="${v}" ${v === t ? "checked" : ""}>
        <span class="oth-vue" aria-hidden="true"><b>82,5</b><i></i><i></i><em></em></span>
        <span class="oth-nom">${noms[v]}${ferme ? ` <span class="prem-pastille">${icon("gem")} Premium</span>` : ""}</span></label>`; }).join("");
    zone.onchange = ev => {
      const v = ev.target.value;
      if (THEMES_PREMIUM.includes(v) && !estPremium()) { zone.querySelector(`[value="${currentTheme()}"]`).checked = true; toast("Ce thème va avec Premium. On t'en parle juste après.", 3000); return; }
      applyTheme(v); if (typeof haptique === "function") haptique("selection");
    };
  }

  /* Barre d'avancement et grands numéros : comptés sur le chemin choisi, pas sur toute la piste. */
  function majProgres() {
    const route = chemin();
    route.forEach((k, r) => { pages[k].querySelector(".of-num").textContent = String(r + 1).padStart(2, "0"); });
    const rang = route.indexOf(i) + 1;
    racine.querySelector(".of-rempli").style.width = (rang / route.length * 100) + "%";
    const barre = racine.querySelector(".of-barre");
    barre.setAttribute("aria-valuemax", String(route.length));
    barre.setAttribute("aria-valuenow", String(rang));
  }

  /* Étape Premium : dessinée à l'arrivée (au premier lancement, js/premium.js se charge après
     l'ouverture du parcours), puis redessinée à chaque choix (formule, essai lancé). */
  function offrePremium() {
    const zone = document.getElementById("of-po");
    if (!zone || typeof premiumOffreHtml !== "function") return;
    zone.innerHTML = premiumOffreHtml("parcours");
    premiumOffreLier(zone, () => { offrePremium(); majSuite(); });
  }
  /* Essai ou abonnement réellement pris (en version de test, estPremium() est toujours vrai). */
  const premiumActifIci = () => { const e = typeof premiumEtat === "function" ? premiumEtat() : null; return !!(e && e.actif && (!e.jusqua || e.jusqua > Date.now())); };
  /* Texte du bouton principal, selon la page et la voie choisie. */
  function majSuite() {
    const e = ETAPES[i], suite = racine.querySelector(".of-suite");
    /* Sur l'étape Premium, le bouton du bas s'efface devant celui de l'essai. */
    suite.classList.toggle("btn-ghost", e.id === "premium" && !premiumActifIci());
    suite.classList.toggle("btn-primary", !(e.id === "premium" && !premiumActifIci()));
    const second = racine.querySelector(".of-second"), deux = e.id === "porte" || e.id === "compte";
    second.hidden = !deux; second.textContent = e.id === "porte" ? "J'ai déjà un compte" : "Rester anonyme";
    suite.innerHTML = e.id === "porte" ? "Je découvre Carat"
      : e.id === "compte" ? (compteGoogle() ? COMPTE_G + " Continuer avec Google" : "Créer mon compte")
      : e.final && voisine(i, 1) !== i ? "Continuer"
      : e.final ? (rep.voie === "construire" ? "Choisir mes exercices" : "Entrer dans Carat")
      : i === NB_INTRO - 1 ? "Commencer"
      : e.id === "importer" && !(importe && importe.nbOk) ? "Je le ferai plus tard"
      : e.id === "premium" ? (premiumActifIci() ? "Continuer" : "Continuer sans premium")
      : e.facultatif ? "Continuer" : "Suivant";
  }

  /* Compte par e-mail ou par la fenêtre : ce qui attend la fin du parcours (éditeur, « Complète ton app ») attend aussi qu'elle se referme. */
  function ouvreFenetre() {
    compteOuvrir(); const m = document.getElementById("modal");
    const o = new MutationObserver(() => { if (!m.classList.contains("hidden")) return; o.disconnect(); setTimeout(() => { if (compteLire("apres")) parcoursSuite(); else completerProposer(); }, 500); });
    o.observe(m, { attributes: true, attributeFilter: ["class"] });
  }
  function suivant(parMail) {
    if (ETAPES[i].id === "compte") {                                 // tout est rangé avant de partir chez Google : la page va se fermer
      if (!navigator.onLine) { toast("Pas de réseau pour l'instant. Réessaie, ou reste anonyme.", 3500); return; }
      finir(true);
      if (compteGoogle() && !parMail) compteAller("google"); else ouvreFenetre();
      return;
    }
    if (ETAPES[i].final && voisine(i, 1) === i) { terminer(); return; }
    /* Rien de reconnu dans le texte : le bouton l'a dit, on laisse le programme pour plus tard. */
    if (ETAPES[i].id === "importer" && !(importe && importe.nbOk)) {
      rep.voie = "aucun";
      const r = racine.querySelector('input[name="of-voie"][value="aucun"]');
      if (r) r.checked = true;
      majProgres();
    }
    aller(voisine(i, 1));
  }
  const finir = versCompte => sansReponses ? fermer(false, versCompte) : terminer(versCompte);
  /* Retour de Google au premier lancement : la porte attend, puis s'ouvre ou se rend. */
  function porteAttend(oui) {
    racine.querySelectorAll(".of-bas .btn").forEach(b => { b.disabled = oui; });
    document.getElementById("of-porte-etat").textContent = oui ? "Je cherche tes séances…" : "Déjà un compte ? Tes séances reviennent toutes seules.";
  }
  window.parcoursPorte = function (connecte) {
    if (!racine || racine.classList.contains("hidden") || ETAPES[i].id !== "porte") return;
    porteAttend(false);
    if (connecte) aller(voisine(i, 1));                              // compte neuf, rien à reprendre : on fait connaissance
  };
  /* L'éditeur demandé avant de partir chez Google s'ouvre au retour. */
  window.parcoursSuite = function () {
    const apres = compteLire("apres"); if (!apres) return;
    compteEcrire("apres", null);
    if (typeof programmeAutorise !== "function" || programmeAutorise()) openBuilder(null, apres);
  };
  function touche(ev) {
    if (ev.key === "Enter" && ev.target.matches("input[type=text], input[type=number], select") && !ETAPES[i].final) {
      ev.preventDefault(); suivant();
    } else if (ev.key === "ArrowRight" && !["porte", "compte"].includes(ETAPES[i].id) && ev.target.matches(".of-fenetre, .of-titre, body")) suivant();
    else if (ev.key === "Escape") fermer(false);
  }
  function saisie(ev) {
    const c = ev.target.dataset && ev.target.dataset.champ;
    if (!c) return;
    rep[c] = ev.target.value;
    if (c === "jours") majAideJours();
    if (c === "texteImport") { clearTimeout(analyseT); analyseT = setTimeout(analyserImport, 250); }
    if (c === "voie") majProgres();
    if (c === "voie" || c === "texteImport") majSuite();
  }
  function majAideJours() {
    const el = document.getElementById("of-jours-aide");
    if (el) el.textContent = `Ton objectif de la semaine sera de ${rep.jours} séances.`;
  }

  /* ---------- Import : le texte collé ou le fichier, lus avec les fonctions de l'onglet Programme ---------- */
  function analyserImport() {
    const el = document.getElementById("of-imp-etat");
    if (!el) return;
    const txt = (rep.texteImport || "").trim();
    if (!txt) { importe = null; el.textContent = ""; majSuite(); return; }
    if (partageEstLien(txt)) { importeRecu(txt); return; }
    const res = resoudreProgramme(parseProgrammeTexte(txt));
    const nbLignes = res.jours.reduce((n, j) => n + j.lignes.length, 0);
    const nbOk = res.jours.reduce((n, j) => n + j.lignes.filter(l => l.ex).length, 0);
    const nbFlous = res.jours.reduce((n, j) => n + j.lignes.filter(l => l.ex && l.ambigu).length, 0);
    const nbSansSeries = res.jours.reduce((n, j) => n + j.lignes.filter(l => l.ex && l.sansSets).length, 0);
    const prog = nbOk ? programmeDepuisImport(res, "Programme importé") : null;
    importe = { programme: prog, nbOk, nbLignes, nbFlous, nbSansSeries };
    el.textContent = (res.tronque ? "Texte très long : seul le début est lu. " : "") + (nbOk
      ? `${pluriel(prog.days.length, "jour")}, ${pluriel(nbOk, "exercice")} reconnu${nbOk > 1 ? "s" : ""} sur ${nbLignes}.`
        + (nbLignes > nbOk ? (nbLignes - nbOk > 1 ? ` ${nbLignes - nbOk} lignes seront écartées.` : " Une ligne sera écartée.") : "")
      : "Aucun exercice reconnu. Chaque ligne d'exercice doit porter ses séries et ses répétitions, par exemple « Développé couché 4x8 ».");
    majSuite();
  }

  /* Lien ou fichier d'un programme Carat (js/partage.js) */
  async function importeRecu(brut) {
    const dire = t => { const el = document.getElementById("of-imp-etat"); if (el) el.textContent = t; };
    try {
      const r = await partageLire(brut), p = r.programme, nbOk = p.days.reduce((n, d) => n + d.exercices.length, 0);
      if (r.nouveaux.length) saveJSON(STORAGE_KEYS.custom, [...getCustomExercises(), ...r.nouveaux]);
      importe = { programme: p, nbOk, nbLignes: nbOk + r.inconnus, nbFlous: 0, nbSansSeries: 0 };
      dire(`Programme Carat « ${p.nom} » : ${pluriel(p.days.length, "jour")}, ${pluriel(nbOk, "exercice")}.`);
    } catch (e) { importe = null; dire(e.message); }
    majSuite();
  }

  function lireFichier(f) {
    const el = document.getElementById("of-imp-etat");
    if (/^image\//.test(f.type)) { el.textContent = "Une photo n'est pas lisible ici. Copie son texte avec Live Text (iPhone) ou Google Lens (Android), puis colle-le."; return; }
    if (f.size > 1000000) { el.textContent = "Ce fichier est trop gros pour un programme."; return; }
    const fr = new FileReader();
    fr.onerror = () => { el.textContent = "Ce fichier n'a pas pu être lu."; };
    fr.onload = () => {
      const brut = String(fr.result || "");
      const zone = document.getElementById("of-imp-txt");
      if (/\.json$/i.test(f.name) || f.type === "application/json") {
        zone.value = ""; rep.texteImport = "";
        importeRecu(brut);
        return;
      }
      zone.value = brut; rep.texteImport = brut;
      analyserImport();
    };
    fr.readAsText(f);
  }

  async function collerImport() {
    const zone = document.getElementById("of-imp-txt");
    try {
      const t = await navigator.clipboard.readText();
      if (!t || !t.trim()) { document.getElementById("of-imp-etat").textContent = "Le presse-papiers est vide."; return; }
      zone.value = t; rep.texteImport = t;
      analyserImport();
    } catch {
      /* Le presse-papiers peut être refusé : on laisse coller à la main. */
      document.getElementById("of-imp-etat").textContent = "Ton navigateur ne permet pas de lire le presse-papiers. Colle le texte dans le champ.";
      zone.focus();
    }
  }

  /* ---------- Dernière page : ce que la voie choisie va créer ---------- */
  const listeJours = (jours, detail) => `
      <ol class="of-jours-liste">
        ${jours.map((d, k) => `
        <li class="of-in" style="--d:${k + 2}">
          <span class="of-jn">${String(k + 1).padStart(2, "0")}</span>
          <span class="of-jt">${esc(d.titre)}</span>
          <span class="of-jm">${detail(d)}</span>
        </li>`).join("")}
      </ol>`;

  /* Une semaine vide : les séances sont nommées, l'éditeur les remplira. */
  function semaineVide() {
    const n = parseInt(rep.jours, 10);
    const p = newEmptyProgram();
    p.objectif = rep.objectif;
    p.jours = n;
    p.days = titresSeances(rep.structure, n).map((t, k) => ({ numero: k + 1, titre: t, focus: "", exercices: [] }));
    return p;
  }

  function construireRecap() {
    const prenom = rep.prenom.trim();
    const sujet = prenom ? esc(prenom) + ", " : "";
    const cible = document.getElementById("of-recap");
    if (rep.voie === "generer") {
      const voulu = JSON.stringify(params());
      if (!programme || construireRecap.pour !== voulu) { programme = generateProgram(params()); construireRecap.pour = voulu; }      // revenir en arrière ne change pas le programme montré
      const p = programme;
      cible.innerHTML = `
      <h2 class="of-titre display of-in" style="--d:0">${prenom ? sujet + "ton" : "Ton"} programme est prêt<span class="accent">.</span></h2>
      <p class="of-sous of-in" style="--d:1">${esc(p.objectifLabel || "")}, niveau ${esc(nom(NIVEAUX, rep.niveau).toLowerCase())}, ${pluriel(p.days.length, "séance")} par semaine.</p>
      ${listeJours(p.days, d => (typeof estimateDayMinutes === "function" ? "environ " + estimateDayMinutes(d) + " min, " : "") + pluriel(d.exercices.length, "exercice"))}`;
    } else if (rep.voie === "importer" && importe && importe.programme) {
      const p = importe.programme, ecart = importe.nbLignes - importe.nbOk;
      cible.innerHTML = `
      <h2 class="of-titre display of-in" style="--d:0">${prenom ? sujet + "ton" : "Ton"} programme est importé<span class="accent">.</span></h2>
      <p class="of-sous of-in" style="--d:1">${pluriel(p.days.length, "séance")} par semaine.${
        importe.nbFlous ? ` ${pluriel(importe.nbFlous, "exercice")} à vérifier, tu les retrouveras dans l'onglet Programme.` : ""}${
        ecart ? ` ${pluriel(ecart, "ligne")} non reconnue${ecart > 1 ? "s" : ""}, écartée${ecart > 1 ? "s" : ""}.` : ""}${
        importe.nbSansSeries ? ` Les séries absentes du texte sont réglées à 3 × 10.` : ""}</p>
      ${listeJours(p.days, d => pluriel(d.exercices.length, "exercice"))}`;
    } else if (rep.voie === "construire") {
      const titres = titresSeances(rep.structure, parseInt(rep.jours, 10));
      cible.innerHTML = `
      <h2 class="of-titre display of-in" style="--d:0">${prenom ? sujet + "ta" : "Ta"} semaine est posée<span class="accent">.</span></h2>
      <p class="of-sous of-in" style="--d:1">${pluriel(titres.length, "séance")} par semaine. Il reste à choisir les exercices : l'éditeur s'ouvre juste après.</p>
      ${listeJours(titres.map(t => ({ titre: t })), () => "à remplir")}`;
    } else {
      cible.innerHTML = `
      <h2 class="of-titre display of-in" style="--d:0">${prenom ? sujet + "tout" : "Tout"} est prêt<span class="accent">.</span></h2>
      <p class="of-sous of-in" style="--d:1">Pas de programme pour l'instant. Depuis l'onglet Programme, tu pourras en importer un, en construire un ou en faire générer un, quand tu veux.</p>`;
    }
    if (!maPierre().carats) cible.insertAdjacentHTML("beforeend", `<p class="of-attend of-in" style="--d:3"><span aria-hidden="true">${miniPierre(0)}</span>Ta pierre t'attend, encore brute. Ta première séance lui donne son premier carat.</p>`);
  }

  function terminer(versCompte) {
    let prog = null, apres = null;
    if (rep.voie === "generer") {
      if (!programme) programme = generateProgram(params());
      prog = programme;
    } else if (rep.voie === "importer" && importe && importe.programme) {
      prog = importe.programme;
      prog.id = "prog-" + Date.now();
      prog.source = "importe";
      rep.jours = String(Math.min(6, Math.max(2, prog.days.length)));
    } else if (rep.voie === "construire") {
      apres = semaineVide();
    }
    appliquerQuestionsDepart(rep, prog);   // dessine aussi l'accueil, qui apparaît dessous
    fermer(true, versCompte);
    if (apres && versCompte) { compteEcrire("apres", apres); return; }
    /* L'éditeur s'ouvre quand le parcours a fini de se fondre. */
    if (apres) setTimeout(() => { if (typeof programmeAutorise !== "function" || programmeAutorise()) openBuilder(null, apres); }, 620);
  }

  /* ---------- Fermeture : l'accueil est déjà dessiné dessous, le parcours se fond ---------- */
  function fermer(applique, versCompte) {
    localStorage.setItem(STORAGE_KEYS.onboarded, "1");
    if (applique && typeof activateView === "function") activateView("accueil");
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
    if (versCompte) return;
    setTimeout(completerProposer, 1200);                                              // questions passées : « voici quoi remplir »
    if (typeof cycleProposer === "function") setTimeout(cycleProposer, 1200);        // « suivre cette progression ? », une fois le programme posé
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
