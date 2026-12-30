/* =========================================================
   Ciselé — les astuces du temps de repos
   Une carte sous l'anneau du repos : comment mieux se servir de l'app,
   comment progresser, comment récupérer, une anecdote, ou un constat
   tiré de tes propres séances. Une par repos ; un appui donne la suivante.
   Rien n'est répété avant d'avoir tout vu. Se coupe dans les réglages.
   Chaque affirmation doit rester vraie et prudente : ni promesse, ni avis médical.
   ========================================================= */
const ASTUCES_CLE = "gymcoach.astuces";                    // { i : prochaine astuce générale, non : 1 si coupées }
const ASTUCE_GENRES = { app: ["bulb", "Astuce"], progres: ["trend", "Pour progresser"], recup: ["moon", "Récupération"],
  anecdote: ["star", "Anecdote"], geste: ["target", "Le bon geste"], toi: ["gem", "Pour toi"] };

const ASTUCES = {
  app: [
    "Machine prise ? Remplace l'exercice par un équivalent, sans perdre ta séance.",
    "Le repos te paraît court ? « +15 s » l'allonge sans arrêter le chrono.",
    "« Voir la séance » réduit le repos : il continue dans une petite barre pendant que tu regardes la suite.",
    "Une erreur de saisie ? Touche une série déjà validée pour la corriger.",
    "Deux exercices sans repos entre eux ? Crée un superset : le minuteur attend la fin du second.",
    "Foot, natation, vélo : « Autre sport » peut remplacer une séance et compte dans ta semaine.",
    "Le « i » à côté de tes carats explique tout ce qui polit ta pierre.",
    "Tu as changé des exercices ? En fin de séance, l'app te propose de mettre ton programme à jour.",
    "Fais une sauvegarde de temps en temps : elle te rend tout si tu perds ton téléphone.",
    "Tu viens de Strong ou de Hevy ? Ton historique s'importe depuis les réglages.",
    "Trois défis t'attendent chaque semaine sur l'accueil. Ils rapportent des étoiles.",
    "Tes étoiles se dépensent dans l'Atelier, pour changer la taille de ta pierre.",
    "Certains badges sont secrets : seul un indice te met sur la piste.",
    "Touche un badge pour savoir combien il te reste à faire.",
    "Séance oubliée en route ? Ciselé la termine tout seul et garde la bonne durée.",
    "Il manque un exercice ? Ajoute le tien : il s'utilisera partout.",
    "Le volume du bip se règle à part, dans les réglages.",
    "« Découvrir Ciselé », dans le menu +, range toutes les fonctions par thème.",
    "En fin de séance, tu peux partager ton résumé en image.",
    "Avec la 3D, tu peux tourner autour du mouvement pour vérifier ta position.",
    "Sous le mannequin 3D, tourne la molette : l'angle du genou ou du coude s'affiche à chaque moment.",
    "Dans Suivi, « Un an » ouvre ta pierre : une tranche par mois. Touche-en une pour voir ses séances.",
    "Ta salle, dans Suivi : tes records chargent les barres, et la plante pousse avec ta série.",
    "Dans ta salle, touche un mur, le sol ou la fenêtre : tes étoiles changent le décor."],
  progres: [
    "En haut de ta fourchette de répétitions sur toutes les séries ? Ajoute un peu de poids la prochaine fois.",
    "Une répétition de plus qu'avant, c'est déjà un progrès. Et un carat.",
    "Garde 1 à 3 répétitions en réserve sur la plupart des séries : presque autant d'effet, bien moins de fatigue.",
    "Sur les gros mouvements, 2 à 3 minutes de repos aident à garder tes charges.",
    "Contrôle la descente : 2 à 3 secondes suffisent.",
    "Une grande amplitude avec moins de poids vaut souvent mieux qu'une petite avec beaucoup.",
    "Vise environ 10 à 20 séries par muscle et par semaine, en montant petit à petit.",
    "Travailler un muscle deux fois par semaine répartit mieux l'effort qu'une seule grosse séance.",
    "Place en premier l'exercice qui compte le plus pour toi : tu y seras le plus frais.",
    "Tu stagnes depuis des semaines ? Une semaine plus légère relance souvent la machine.",
    "Deux ou trois séries légères avant la première lourde préparent le mouvement.",
    "Filme une série de côté : on corrige mieux ce qu'on voit.",
    "Si la technique se dégrade, la série est finie, même s'il restait une répétition.",
    "Une séance courte vaut mieux qu'une séance sautée.",
    "Souffle pendant l'effort, inspire au retour.",
    "Change peu d'exercices d'une semaine à l'autre : c'est ce qui rend tes progrès visibles.",
    "Un côté plus faible ? Commence par lui, puis fais autant de l'autre."],
  recup: [
    "Pour prendre du muscle, vise autour de 1,6 g de protéines par kilo de poids et par jour.",
    "Le muscle se construit surtout entre les séances. Dors 7 à 9 heures si tu peux.",
    "Pas de courbatures ? Ta séance a quand même compté : elles ne mesurent pas l'efficacité.",
    "Une gorgée d'eau à chaque repos, et tu n'as plus à y penser.",
    "Une douleur vive ou dans l'articulation n'est pas un effort normal : arrête l'exercice.",
    "Une marche tranquille les jours de repos aide à récupérer sans fatiguer.",
    "Un muscle bien travaillé demande souvent autour de 48 heures avant d'y retourner fort.",
    "Répartis tes protéines sur la journée : plus simple à atteindre que tout au dîner.",
    "Fatigué ? Garde la séance, enlève une série par exercice.",
    "Le café tard dans la journée peut coûter du sommeil, donc de la récupération."],
  anecdote: [
    "Un carat pèse 0,2 gramme. Le mot vient de la graine de caroubier, qui servait à peser les pierres.",
    "« Muscle » vient du latin musculus : petite souris. On trouvait qu'un biceps qui roule y ressemblait.",
    "Le diamant est si dur qu'on le taille avec… du diamant.",
    "Le plus gros diamant brut de qualité jamais trouvé, le Cullinan, pesait 3 106 carats : environ 621 grammes.",
    "Une pierre en taille brillant a en général 57 ou 58 facettes.",
    "Selon la légende, Milon de Crotone porta un veau chaque jour jusqu'à l'âge adulte. Ses charges montaient toutes seules.",
    "Le plus gros muscle de ton corps ? Le grand fessier.",
    "Le plus petit muscle du corps est dans l'oreille : il mesure environ 6 millimètres.",
    "Au début, tu prends surtout de la force parce que ton système nerveux apprend le mouvement.",
    "Un muscle déjà entraîné revient plus vite après une pause que la première fois.",
    "Dans la Grèce antique, les haltères servaient à sauter plus loin : on les balançait en prenant son élan.",
    "Rubis et saphir sont le même minéral, le corindon. Seule la couleur change.",
    "À Londres, en 1901, l'un des premiers concours de culturisme avait pour juge le père de Sherlock Holmes.",
    "Une barre olympique pèse 20 kg pour les hommes et 15 kg pour les femmes, avant le moindre disque.",
    "Ton cœur bat environ 100 000 fois par jour. Lui ne prend jamais de repos.",
    "Ton corps compte plus de 600 muscles. Tu en utilises une bonne partie juste pour tenir debout."]
};
/* Un conseil par muscle : il passe pendant le repos de l'exercice concerné. */
const ASTUCES_GESTE = {
  "pectoraux": ["Serre les omoplates contre le banc et garde-les serrées toute la série.", "Descends en contrôle, sans rebond sur la poitrine."],
  "dos": ["Tire avec les coudes, pas avec les mains : le dos travaille davantage.", "Marque un court arrêt quand les omoplates se touchent."],
  "epaules": ["Aux élévations, monte les bras légèrement devant toi plutôt que droit sur les côtés.", "Garde les côtes basses et le ventre ferme quand tu pousses au-dessus de la tête."],
  "biceps": ["Garde les coudes fixes : s'ils avancent, l'épaule prend le relais.", "Descends jusqu'en bas : la partie étirée compte beaucoup."],
  "triceps": ["Garde les coudes en place, seul l'avant-bras bouge.", "Tends le bras jusqu'au bout, sans claquer l'articulation."],
  "quadriceps": ["Tes genoux suivent la direction de tes pieds, ils ne rentrent pas vers l'intérieur.", "Garde tout le pied au sol, du talon aux orteils."],
  "ischios-fessiers": ["Pousse les hanches vers l'arrière au lieu de te pencher en avant.", "Finis debout en serrant les fessiers, sans cambrer le bas du dos."],
  "mollets": ["Marque une pause en bas, le mollet bien étiré.", "Monte le plus haut possible : l'amplitude fait la différence."],
  "abdos": ["Enroule le bassin au lieu de tirer sur la nuque.", "Souffle à fond en haut du mouvement : le ventre se serre tout seul."],
  "lombaires": ["Remonte jusqu'à l'alignement du corps, pas plus haut.", "Va lentement : ici, le contrôle compte plus que la charge."]
};

/* L'ordre général alterne les genres, pour ne jamais lire dix conseils du même type à la suite. */
const ASTUCES_SUITE = (() => {
  const files = Object.entries(ASTUCES).map(([g, l]) => l.map((t, i) => ({ g, t, rang: (i + .5) / l.length })));
  return files.flat().sort((a, b) => a.rang - b.rang);
})();
const astucesEtat = () => { const o = loadJSON(ASTUCES_CLE, {}); return o && typeof o === "object" ? o : {}; };
const astucesActives = () => !astucesEtat().non;

/* Les constats tirés des séances de l'utilisateur. Chacun rend une phrase, ou rien s'il n'y a rien d'utile à dire. */
const ASTUCES_TOI = [
  function muscleOublie() {
    const h = getHistory().filter(r => !r.sport); if (h.length < 4) return "";
    const n = volumeSemaine(), recents = new Set(h.filter(r => r.date > Date.now() - 60 * 864e5).flatMap(r => (r.exercises || []).map(e => e.groupe)));
    if (typeof live !== "undefined" && live) for (const e of live.exercises) if (e.groupe in n) n[e.groupe] = e.sets.length ? n[e.groupe] + e.sets.length : 99;   // prévu aujourd'hui : rien à signaler
    const g = Object.keys(n).filter(g => recents.has(g) && n[g] < VOLUME_REPERES[g].mev).sort((a, b) => n[a] / VOLUME_REPERES[a].mev - n[b] / VOLUME_REPERES[b].mev)[0];
    return g ? `${LABELS.groupes[g]} : ${n[g] ? `${n[g]} série${n[g] > 1 ? "s" : ""}` : "aucune série"} sur 7 jours. Un repère courant est d'en faire au moins ${VOLUME_REPERES[g].mev}.` : "";
  },
  function badgeProche() {
    const b = computeBadges().filter(b => !b.ok && !b.binaire && badgePart(b) >= .5).sort((a, b) => badgePart(b) - badgePart(a))[0];
    return b ? `Badge « ${b.nom} » en vue : ${badgeAvance(b)}.` : "";
  },
  function palier() { const e = maPierre(); return e.reste <= 5 ? `${suitePierre(e)}. Ta pierre brille un peu plus à chaque palier.` : ""; },
  function reserve() {
    const s = getHistory().slice().sort((a, b) => b.date - a.date).slice(0, 5).flatMap(r => (r.exercises || []).flatMap(e => e.sets || [])).filter(s => s.rir != null);
    const zero = s.filter(x => +x.rir === 0).length;
    return s.length >= 15 && zero / s.length > .6 ? "Tu finis souvent sans aucune répétition en réserve. En garder 1 ou 2 te laissera plus frais pour la suite." : "";
  },
  function semaine() {
    const gs = goalStatus(), reste = gs.goal - gs.doneThisWeek - 1;      // celle-ci comprise
    return gs.vacances || reste < 0 ? "" : reste === 0 ? "Cette séance boucle ta semaine. Le bonus de série t'attend à la fin." : `Après celle-ci, encore ${reste} séance${reste > 1 ? "s" : ""} pour tenir ta semaine.`;
  }
];

let astucesVues = { seance: null, n: 0, gestes: new Set(), toi: 0 };
function astuceSuivante(ex) {
  const cle = typeof live !== "undefined" && live ? live.startedAt : 0;
  if (astucesVues.seance !== cle) astucesVues = { seance: cle, n: 0, gestes: new Set(), toi: 0 };
  const k = astucesVues.n++, L = ex && ASTUCES_GESTE[ex.groupe];
  if (k % 3 === 0 && L) {                                   // un repos sur trois au plus : le geste du muscle en cours
    const i = L.findIndex((_, i) => !astucesVues.gestes.has(ex.groupe + i));
    if (i > -1) { astucesVues.gestes.add(ex.groupe + i); return { g: "geste", t: L[i] }; }
  }
  if (k % 3 === 1) while (astucesVues.toi < ASTUCES_TOI.length) {   // puis un constat personnel, chacun une fois par séance
    let t = ""; try { t = ASTUCES_TOI[astucesVues.toi++](); } catch { /* donnée incomplète : on passe */ }
    if (t) return { g: "toi", t };
  }
  const o = astucesEtat(), i = (Number.isInteger(o.i) ? o.i : 0) % ASTUCES_SUITE.length;
  saveJSON(ASTUCES_CLE, { ...o, i: i + 1 });
  return ASTUCES_SUITE[i];
}

/* La carte du repos : posée à l'ouverture, changée au toucher. Sa hauteur est réservée, les boutons ne bougent jamais. */
let astuceEx = null, astuceVue = null;
function astuceRepos(ex) {
  const c = document.getElementById("rest-tip"); if (!c) return;
  astuceEx = ex || null; astuceVue = null;
  c.classList.toggle("hidden", !astucesActives());
  if (!astucesActives()) return;
  const { g, t } = astuceVue = astuceSuivante(astuceEx), [ic, titre] = ASTUCE_GENRES[g];
  c.dataset.genre = g;
  c.innerHTML = `<span class="rt-tete">${icon(ic)}${titre}<span class="rt-suite">${icon("chevron-right")}</span></span><span class="rt-txt">${esc(t)}</span>`;
  const ici = document.querySelector(".ri-astuce"); if (ici) ici.outerHTML = astuceLigneHtml();
}
/* La même astuce, sous la ligne du repos (js/seance-ici.js) : une phrase, sa hauteur est réservée. */
function astuceLigneHtml() {
  if (!astuceVue || !astucesActives()) return "";
  const { g, t } = astuceVue, [ic, titre] = ASTUCE_GENRES[g];
  return `<button type="button" class="ri-astuce" data-repos="astuce" data-genre="${g}" aria-label="${titre} : ${esc(t)} Toucher pour une autre.">${icon(ic)}<span class="rt-txt">${esc(t)}</span></button>`;
}
document.getElementById("rest-tip")?.addEventListener("click", e => {
  astuceRepos(astuceEx);
  if (typeof haptique === "function") haptique("selection");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) e.currentTarget.querySelector(".rt-txt").animate([{ opacity: 0, transform: "translateX(14px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "ease-out" });
});
/* Séance rouverte en plein repos (mise à jour, rechargement) : la carte revient avec lui. */
if (typeof rest !== "undefined" && rest && live) { astuceRepos(restEx); renderLiveExercises(); }
