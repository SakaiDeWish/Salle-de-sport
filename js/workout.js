/* =========================================================
   Cisele — Séance en direct (style Nike Training Club)
   Chronomètre global, chrono par exercice, minuteur de repos
   avec anneau de progression, journal exact et historique.
   Tous les temps sont basés sur des horodatages réels
   (Date.now) : la précision ne dérive jamais.
   ========================================================= */

STORAGE_KEYS.live = "gymcoach.liveSession";
STORAGE_KEYS.history = "gymcoach.history";
STORAGE_KEYS.restDefault = "gymcoach.restDefault";
STORAGE_KEYS.restEchauffement = "gymcoach.restEchauffement";
STORAGE_KEYS.restSound = "gymcoach.restSound";
STORAGE_KEYS.restVibrate = "gymcoach.restVibrate";
STORAGE_KEYS.lastWeights = "gymcoach.lastWeights"; // { exId: [{poids, reps} par numéro de série] }

let live = null;          // séance en cours
let liveTimer = null;     // interval d'affichage
let rest = null;          // { setRef, exName, startAt, targetSec, beeped }
let restMinimized = false; // vrai quand le grand minuteur est fermé : le repos vit alors sous la série (js/seance-ici.js)
let restEx = null;         // l'exercice qui se repose, par référence : sa place dans la liste peut changer
let editingSet = null;     // { i, j } : série validée en cours de modification
let expandedIndex = null;  // accordéon : seul cet exercice est déplié

/* Mémoire des charges : ce que tu as mis la dernière fois pour la
   même combinaison (exercice, numéro de série) — pré-rempli ensuite. */
function getLastWeights() { return loadJSON(STORAGE_KEYS.lastWeights, {}); }
/* Sans mémoire (historique importé de Strong ou Hevy, sauvegarde ancienne), la dernière séance enregistrée en tient lieu. */
let memoLue = null;
/* « squat-barre#10 » : la mémoire d'un exercice prévu à deux façons dans le programme (lourd un jour, long un autre). */
const memoCle = ex => exoCle(ex) + (ex.rang ? "#" + ex.rang : "");
/* Séance d'avant cette distinction : ses répétitions disent de laquelle des deux il s'agit. */
const rangColle = (l, rang) => { const n = (/^[\d+\s–-]+$/.test(rang) && rang.match(/\d+/g) || []).map(Number), r = l && l[0] && l[0].reps; return !!n.length && r >= (n[1] ? n[0] : n[0] - 1) && r <= n.at(-1); };
function memoCharges(cle) {
  const m = getLastWeights()[cle]; if (m && m.length) return m;
  const [cleExo, rang] = cle.split("#");
  const brut = localStorage.getItem(STORAGE_KEYS.history) || "", signe = brut.length + brut.slice(0, 200);     // un long historique n'est relu que s'il a changé
  if (!memoLue || memoLue.signe !== signe) memoLue = { signe, h: loadJSON(STORAGE_KEYS.history, []), par: new Map() };
  if (!memoLue.par.has(cle)) {
    let quand = -1, vu = [];
    for (const r of memoLue.h) if (!r.deload && r.date > quand) { const ex = (r.exercises || []).find(e => exoCle(e) === cleExo && (!rang || (e.rang ? e.rang === rang : rangColle(e.sets, rang))) && (e.sets || []).some(s => s && !s.tour)); if (ex) { quand = r.date; vu = ex.sets.filter(s => s && !s.tour); } }
    memoLue.par.set(cle, vu.map(s => ({ poids: s.poids ?? null, reps: s.reps ?? null, rir: s.rir ?? null, secondes: s.secondes ?? null })));
  }
  return memoLue.par.get(cle);
}
function rememberSet(exId, setIndex, poids, reps, rir, secondes) {
  if (live && live.deload) return;                       // charges allégées exprès : la prochaine fois repart des vraies (js/cycle.js)
  const mem = getLastWeights();
  for (const cle of new Set([exId, exId.split("#")[0]])) (mem[cle] = mem[cle] || memoCharges(cle).slice())[setIndex] = { poids, reps, rir: rir ?? null, secondes: secondes ?? null };
  saveJSON(STORAGE_KEYS.lastWeights, mem);
}
function recallSet(exId, setIndex) {
  return memoCharges(exId)[setIndex] || null;
}

/* ==================== EXERCICES MESURÉS EN TEMPS ====================

   Une planche ne se compte pas en répétitions : elle se tient. Demander
   « combien de reps ? » devant un gainage oblige à inventer un nombre,
   et le chiffre noté ne veut alors plus rien dire.

   QUI EST CONCERNÉ. Le champ `mesure` de la fiche, posé en fin de
   motion-ex.js depuis le `isometrique` des schémas — une seule source,
   douze exercices aujourd'hui. Un exercice perso peut le déclarer
   lui-même ; le repli sur le schéma ne sert qu'aux fiches muettes.

   CE QUI DISPARAÎT, ET POURQUOI. Le RIR. « Combien de répétitions tu
   aurais pu faire de plus » ne veut rien dire devant un maintien : il
   n'y a pas de répétition. Le tableau des maintiens a donc quatre
   colonnes là où les autres en ont cinq.

   CE QUI RESTE. La CHARGE : un L-sit lesté ou une planche avec un
   disque sur le dos existent. Le formulaire garde donc deux paliers,
   Temps et Lest. */
function estStatique(ex) {
  if (!ex) return false;
  if (ex.mesure) return ex.mesure === "temps";
  const id = ex.exId || ex.id;
  const fiche = (typeof allExercisesForUI === "function")
    ? allExercisesForUI().find(e => e.id === id) : null;
  if (fiche && fiche.mesure) return fiche.mesure === "temps";
  return !!(typeof EXERCISE_MOTIONS !== "undefined" && (EXERCISE_MOTIONS[id] || {}).isometrique);
}

/* CHRONO DE MAINTIEN.

   Le départ vit dans la SÉANCE, pas dans une variable de module : une
   app rechargée en plein gainage doit retrouver son chrono en cours,
   au lieu de le perdre avec la page. C'est la même règle que pour le
   repos et l'échauffement.

   nowRef() fige pendant une pause — mettre la séance en pause met donc
   le maintien en pause, ce qui est la seule lecture honnête. */
function holdEnCours(i) { return !!(live && live.holdStart && live.holdIndex === i); }
function holdSecondes() {
  if (!live || !live.holdStart) return 0;
  return Math.max(0, Math.round((nowRef() - live.holdStart) / 1000));
}
function demarrerHold(i) {
  if (!live) return;
  if (warmupOn()) endWarmup();
  if (rest) soldeRepos();                       // on repart : le repos est fini
  live.holdStart = Date.now();
  live.holdIndex = i;
  if (!live.exercises[i].startedAt) live.exercises[i].startedAt = live.holdStart;
  saveLive();
  renderLiveExercises();
}
/* Arrêter n'enregistre RIEN : le chrono ne fait qu'écrire dans le
   champ, qui reste la source de vérité — comme les boutons ± des
   paliers. On peut donc corriger le temps avant de valider. */
function arreterHold() {
  if (!live || !live.holdStart) return;
  const s = holdSecondes(), i = live.holdIndex;
  live.holdStart = null; live.holdIndex = null;
  saveLive();
  renderLiveExercises();
  const champ = document.getElementById("temps-" + i);
  if (champ) { champ.value = String(s); champ.dispatchEvent(new Event("input", { bubbles: true })); }
}

/* Suggestion de progression (double progression). Tant que toutes les
   séries ne sont pas au haut de la fourchette, on garde la charge et on
   ajoute des reps ; une fois le haut atteint partout ET sans finir à
   l'échec, on monte la charge (+2,5 kg haut du corps, +5 kg bas du corps)
   et on repart du bas de la fourchette. Le RIR cible de l'exercice
   (ex.rir) est rappelé dans le message. Basé sur la dernière séance du
   même exercice, figée au démarrage (ex.memoDepart) pour ne pas dériver
   en cours de séance. */
const LOWER_BODY = new Set(["quadriceps", "ischios-fessiers", "mollets"]);

/* { sens: "monte" | "garde" | "essai", txt, poids, reps, de } ; poids et de en kg. Affiché et appliqué par js/cycle.js. */
function conseilCharge(ex) {
  if (ex.estime && !ex.sets.length) return { sens: "essai", txt: lieuEstimeMot(ex) };       // première fois sur ce matériel (js/salles.js)
  if (!ex.target) return null;                       // séance libre : pas de cible
  const m = String(ex.target).match(/(\d+)\s*[-–]\s*(\d+)\s*(s)?/), f = !m && /^\s*(\d+)\s*[x×]\s*(\d+)(\+?)\s*$/.exec(ex.target);
  if (!m && !f || m && m[3]) return null;            // ni fourchette ni nombre de reps (gainage en secondes)
  const lo = m ? +m[1] : +f[2], hi = m ? +m[2] : lo;
  const memo = (ex.memoDepart || memoCharges(memoCle(ex))).filter(s => s && s.reps != null);
  if (!memo.length) return { sens: "essai", txt: f && +f[1] >= 8 && lo >= 8 ? "Première fois : prends environ 60 % de ton max. Les premières séries doivent sembler faciles." : `Première fois : prends une charge qui te laisse 1 à 2 répétitions en réserve autour de ${lo}.` };
  if (f) return conseilFixe(ex, memo, lo, !!f[3]);
  const charges = memo.map(s => s.poids).filter(v => v != null);
  const charge = charges.length ? Math.max(...charges) : null;
  const minReps = Math.min(...memo.map(s => s.reps));
  const inc = LOWER_BODY.has(ex.groupe) ? 5 : 2.5;
  const rirs = memo.map(s => s.rir).filter(v => v != null);
  const rirLo = ex.rir ? parseInt(String(ex.rir), 10) : NaN;
  const rirCible = Number.isFinite(rirLo) ? rirLo : null;

  if (minReps >= hi) {
    // Haut de la fourchette atteint partout. On ne monte la charge que si
    // ce n'était pas fait à l'échec : sinon on consolide d'abord.
    if (rirs.length && Math.min(...rirs) <= 0)
      return { sens: "garde", txt: `Pas encore plus lourd : la dernière fois tu finissais à l'échec. Garde ${charge != null ? fmtPoids(charge) : "la charge"} et refais ${hi} répétitions propres${rirCible ? ` en gardant ${rirCible} en réserve` : ""}.` };
    if (charge > 0)
      return { sens: "monte", poids: versKg(versAff(charge) + (enLb() ? inc * 2 : inc)), reps: lo, de: charge,
        txt: `Tu as fait au moins ${hi} répétitions partout la dernière fois : c'est le moment de monter. Repars de ${lo} répétitions${rirCible ? `, ${ex.rir} en réserve` : ""}.` };
    return { sens: "essai", txt: `Haut de la fourchette atteint : rends l'exercice plus dur (lest, variante) et repars de ${lo} répétitions.` };
  }
  const cible = Math.min(minReps + 1, hi);
  const suffixe = rirCible ? `, en gardant ${rirCible} en réserve` : "";
  return { sens: "garde", txt: charge != null ? `Garde ${fmtPoids(charge)} et vise ${cible} répétitions par série${suffixe}. Tu monteras quand toutes tes séries seront à ${hi}.`
    : `Garde ta charge et vise ${cible} répétitions par série${suffixe}.` };
}

/* Nombre de répétitions fixe (« 5 × 5 ») ou dernière série ouverte (« 3 × 5+ ») : toutes les séries faites, on monte.
   Trois séances de suite sous le compte au même poids, dans un programme en cinq : 10 % de moins, comme le veut la règle. */
function conseilFixe(ex, memo, n, ouvert) {
  const charge = Math.max(0, ...memo.map(s => s.poids || 0)), der = memo.at(-1).reps, seuil = ouvert && n >= 15 ? n + 10 : n, faites = memo.every((s, k) => s.reps >= (k === memo.length - 1 ? seuil : n)), inc = LOWER_BODY.has(ex.groupe) || /^souleve/.test(ex.exId) ? 5 : 2.5;
  if (!(charge > 0)) return faites ? { sens: "essai", txt: "Toutes tes séries y sont : rends l'exercice plus dur (lest, variante)." } : { sens: "garde", txt: `Vise ${n} répétitions à chaque série.` };
  if (faites) { const x = ouvert && n < 15 && der >= n * 2 ? 2 : 1; return { sens: "monte", poids: versKg(versAff(charge) + (enLb() ? inc * 2 : inc) * x), reps: n, de: charge, txt: x > 1 ? `${der} répétitions à la dernière série : tu peux monter deux fois plus.` : "Toutes tes séries y étaient la dernière fois : c'est le moment de monter." }; }
  if (n === 5) {
    let rates = 0; for (const r of getHistory()) { const e = r.deload ? null : (r.exercises || []).find(x => exoCle(x) === exoCle(ex) && (x.rang || "") === (ex.rang || "")); if (!e) continue; const p = Math.max(0, ...e.sets.map(s => s.poids || 0)); if (p !== charge || !e.sets.some(s => s.reps < n)) break; if (++rates === 3) break; }
    if (rates === 3) return { sens: "monte", bas: true, poids: cycleAllege(charge, 10), reps: n, de: charge, txt: `Trois séances sous ${n} répétitions à ${fmtPoids(charge)} : enlève 10 % et remonte, c'est prévu.` };
  }
  return { sens: "garde", txt: seuil > n ? `Garde ${fmtPoids(charge)}. Tu monteras quand ta dernière série atteindra ${seuil} répétitions.` : `Garde ${fmtPoids(charge)} et vise ${n} répétitions à chaque série.` };
}

/* ==================== TENDANCE PAR SÉRIE ====================

   Le conseil de progression répond une fois par exercice : « monte »
   ou « garde ». Mais une séance se perd rarement d'un bloc : les deux
   premières séries passent, la troisième lâche. Une petite flèche à
   côté de chaque série validée le montre au moment où ça arrive.

   CONTRE QUOI. La série de même numéro dans memoDepart, la mémoire
   figée au démarrage : la série 3 d'aujourd'hui face à la série 3 de
   la dernière fois. Une série sans équivalent n'a rien à dire.

   MIEUX, C'EST QUOI. Le poids d'abord, puis les reps : plus de l'un et
   pas moins de l'autre, c'est mieux. Quand ils se contredisent (plus
   lourd mais moins de reps), le 1RM estimé d'Epley tranche, la formule
   déjà utilisée par l'estimateur : 70 × 6 bat 60 × 8. Sans charge, ce
   sont les reps. Pour un maintien, le lest puis les secondes, et rien
   quand ils se contredisent : il n'y a pas d'Epley du gainage.

   Renvoie 1, 0, -1, ou null quand il n'y a rien à comparer. */
function tendanceSerie(s, avant, statique) {
  if (!s || !avant) return null;
  const cmp = (a, b) => (a > b) - (a < b);
  const pA = s.poids ?? null, pB = avant.poids ?? null;
  if ((pA == null) !== (pB == null)) return null;   // lesté d'un côté seulement
  const dP = pA == null ? 0 : cmp(pA, pB);
  if (statique) {
    if (s.secondes == null || avant.secondes == null) return null;
    const dT = cmp(s.secondes, avant.secondes);
    if (dP === 0) return dT;
    if (dT === 0 || dT === dP) return dP;
    return null;
  }
  if (s.reps == null || avant.reps == null) return null;
  const dR = cmp(s.reps, avant.reps);
  if (dP === 0) return dR;
  if (dR === 0 || dR === dP) return dP;
  return cmp(pA * (1 + s.reps / 30), pB * (1 + avant.reps / 30));
}

function badgeTendance(ex, j, statique) {
  if (live && live.deload) return "";                  // plus léger exprès : rien à comparer
  const avant = (ex.memoDepart || [])[j];
  const t = tendanceSerie(ex.sets[j], avant, statique);
  if (t == null) return "";
  const ref = statique
    ? `${avant.poids != null ? fmtPoids(avant.poids) + ", " : ""}${fmtSec(avant.secondes)}`
    : `${avant.poids != null ? fmtPoids(avant.poids) + " × " : ""}${avant.reps} reps`;
  const [cls, glyphe, mot] = t > 0 ? ["up", icon("arrow-up"), "Mieux"] : t < 0 ? ["down", icon("arrow-down"), "Moins bien"] : ["eq", "=", "Pareil"];
  const texte = `${mot} que la dernière fois (${ref})`;
  return ` <span class="set-trend set-trend-${cls}" title="${esc(texte)}" aria-label="${esc(texte)}">${glyphe}</span>`;
}

/* ==================== ÉCRAN ALLUMÉ ====================

   Entre deux séries, le téléphone posé sur le banc se met en veille, et
   il faut le déverrouiller pour voir le repos ou valider la série. On
   demande donc au navigateur de garder l'écran allumé tant qu'une
   séance est ouverte (API Screen Wake Lock).

   Le système relâche ce verrou dès que l'app passe en arrière-plan :
   on le redemande au retour (visibilitychange). Navigateur sans l'API,
   batterie faible ou refus : l'écran se met en veille comme avant, ce
   n'est qu'un confort, pas une fonction dont la séance dépend. */
let verrouEcran = null;
async function garderEcranAllume() {
  if (!live || verrouEcran || document.hidden || !("wakeLock" in navigator)) return;
  try {
    verrouEcran = await navigator.wakeLock.request("screen");
    verrouEcran.addEventListener("release", () => { verrouEcran = null; });
  } catch (e) {
    verrouEcran = null;
    console.info("Cisele : écran allumé refusé par le navigateur", e && e.name);
  }
}
function libererEcran() {
  if (verrouEcran) verrouEcran.release().catch(() => {});
  verrouEcran = null;
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) garderEcranAllume();
});

/* Référence temporelle : figée pendant une pause */
function nowRef() { return (live && live.pausedAt) ? live.pausedAt : Date.now(); }

/* circonférence de l'anneau SVG (r = 88) */
const RING_CIRC = 2 * Math.PI * 88;

/* ---------- Utilitaires temps ---------- */
function fmtClock(ms) {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, "0"), ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
function fmtSec(sec) { return fmtClock(sec * 1000); }

function getDefaultRest() {
  return loadJSON(STORAGE_KEYS.restDefault, 90);
}
/* Repos après un échauffement, en secondes : 45 par défaut, 0 pour n'en avoir aucun. */
function getReposEchauffement() {
  const v = loadJSON(STORAGE_KEYS.restEchauffement, 45);
  return Number.isFinite(v) ? Math.max(0, Math.min(600, v)) : 45;
}

/* Repos auto-adapté : type de mouvement (poly/iso) x objectif x niveau
   de l'exercice. Force = long, sèche = court ; les gros mouvements
   avancés gagnent +30 s. Toujours modifiable pendant le repos (±15 s). */
const SMART_REST = {
  force: { poly: 180, iso: 90 },
  masse: { poly: 120, iso: 75 },
  seche: { poly: 75,  iso: 45 },
  forme: { poly: 90,  iso: 60 }
};

function smartRest(ex) {
  const objectif = (loadJSON(STORAGE_KEYS.profil, null) || {}).objectif || "masse";
  const table = SMART_REST[objectif] || SMART_REST.masse;
  let s = table[ex.type === "poly" ? "poly" : "iso"];
  if (ex.niveau === "avance" && ex.type === "poly") s += 30;
  if (ex.niveau === "debutant" && ex.type !== "poly") s = Math.max(30, s - 15);
  return s;
}

/* Signal de fin de repos (WebAudio, aucun fichier à charger).

   UN SEUL coup, puis silence. La version précédente envoyait DEUX
   impulsions de 880 Hz espacées de 250 ms et une vibration en trois
   temps (200-100-200) : en salle, entre deux séries, c'était une
   alarme. Ici : une sinusoïde de 1000 Hz pendant 260 ms, avec une
   attaque de 15 ms et une extinction exponentielle — assez net pour
   percer le bruit ambiant, assez court pour ne pas déranger le voisin.

   L'attaque douce n'est pas cosmétique : un oscillateur démarré à plein
   volume produit un claquement (discontinuité du signal) bien plus
   agressif que le son lui-même.

   Les deux canaux sont indépendamment désactivables dans les Réglages.
   `force` sert au bouton « Tester le signal », qui doit sonner même
   quand le son est coupé. */
const REST_BEEP_HZ = 1000;
const REST_BEEP_MS = 260;

/* VOLUME DU BIP — réglable dans les Réglages, de 0 à 100 %.

   Le curseur ne pilote pas l'amplitude directement. L'oreille perçoit le
   volume à peu près comme la racine de l'amplitude : un curseur linéaire
   sur l'amplitude paraît ne rien faire au début puis tout faire à la
   fin. On élève donc la position au CARRÉ, ce qui rend la course du
   doigt régulière à l'oreille.

   Le maximum est la pleine échelle (1) : à 100 % le bip ne peut pas être
   plus fort, et il tient ce niveau au lieu de s'éteindre aussitôt. */
const REST_BEEP_GAIN_MAX = 1;
const REST_VOL_DEFAUT = 70;

function restVolume() {
  const v = parseInt(localStorage.getItem("gymcoach.restVolume"), 10);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : REST_VOL_DEFAUT;
}
/* La voix et les petits sons ont leur volume ; jamais réglés, ils suivent celui du bip. */
function volumeDe(cle) {
  const v = parseInt(localStorage.getItem(cle), 10);
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : restVolume();
}
function beepGain(pct) {
  const p = (pct != null ? pct : restVolume()) / 100;
  return REST_BEEP_GAIN_MAX * p * p;
}

/* UN SEUL contexte audio, débloqué au premier geste de l'utilisateur.

   Deux raisons, et la seconde est la vraie.
   1. Créer un AudioContext par bip fuit : les navigateurs en limitent le
      nombre (souvent 6) et refusent les suivants — après quelques séries,
      plus de son du tout.
   2. Surtout : iOS/Safari démarre tout contexte à l'état « suspended » et
      ne le débloque QUE pendant un geste utilisateur. Or le bip de fin de
      repos survient précisément quand personne ne touche l'écran. Un
      contexte créé à ce moment-là reste muet, définitivement. On le crée
      donc au premier contact avec l'app — n'importe lequel — et on l'y
      réveille avec un souffle à volume nul, inaudible mais suffisant pour
      que le système considère l'audio comme autorisé. */
let audioCtx = null;

function audioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) { try { audioCtx = new AC(); } catch { return null; } }
  if (audioCtx.state !== "running") { try { audioCtx.resume(); } catch { /* ignoré */ } }
  return audioCtx;
}

(function debloqueAudio() {
  const ouvrir = () => {
    const ctx = audioContext();
    if (!ctx) return;
    try {                       // souffle à volume nul : inaudible, mais il « arme » iOS
      const o = ctx.createOscillator(), g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.01);
    } catch { /* sans importance */ }
    document.removeEventListener("pointerdown", ouvrir);
    document.removeEventListener("keydown", ouvrir);
  };
  document.addEventListener("pointerdown", ouvrir, { once: false });
  document.addEventListener("keydown", ouvrir, { once: false });
})();

STORAGE_KEYS.sonSilencieux = "gymcoach.sonSilencieux";
/* Sur demande, dans l'app iPhone : le son part même le bouton silencieux enclenché. */
function sonSilencieux(nom, volume) {
  return localStorage.getItem(STORAGE_KEYS.sonSilencieux) === "1" && typeof Natif !== "undefined" && Natif.son(nom, volume);
}

function beep(force, volume) {
  const sonOn = force || localStorage.getItem(STORAGE_KEYS.restSound) !== "0";
  const vibOn = force || localStorage.getItem(STORAGE_KEYS.restVibrate) !== "0";
  const pic = beepGain(volume);
  /* À 0 %, on ne fabrique aucun oscillateur : une rampe exponentielle
     vers zéro n'existe pas, et un bip inaudible reste un bip payé. */
  if (sonOn && pic > 0.0002 && !sonSilencieux("bip", pic)) {
    if (typeof baisseLesAutres === "function") baisseLesAutres();
    try {
      const ctx = audioContext();
      if (ctx) {
        const t0 = ctx.currentTime, d = REST_BEEP_MS / 1000;
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(REST_BEEP_HZ, t0);
        osc.connect(gain); gain.connect(ctx.destination);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(pic, t0 + 0.015);    // attaque 15 ms
        gain.gain.setValueAtTime(pic, t0 + d - 0.06);              // tenu : c'est ce qui porte en salle
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);     // extinction
        osc.start(t0);
        osc.stop(t0 + d + 0.02);
        /* on ne ferme PAS le contexte : il resservira au bip suivant, et
           le refermer redemanderait un geste utilisateur sur iOS. */
      }
    } catch { /* audio indisponible : silencieux, jamais bloquant */ }
  }
  if (vibOn) {
    /* L'iPhone ignore navigator.vibrate : dans l'app, c'est le module natif qui secoue. */
    if (!(typeof Natif !== "undefined" && Natif.haptique("repos"))) try { navigator.vibrate && navigator.vibrate(600); } catch { /* non supporté */ }
  }
}

/* Voix du décompte « 3, 2, 1 » avant la reprise : trois clips enregistrés (sons/), joués par le même contexte
   audio que le bip, donc déjà débloqués par le premier toucher. Volume et interrupteur à elle : couper le bip ne la coupe pas. */
STORAGE_KEYS.restVoice = "gymcoach.restVoice";
/* Baisse la musique/podcast d'une autre app pendant le décompte.
   `navigator.audioSession` (Safari iOS 16.4+, Chrome récent) : le type
   « transient » déclare un son bref qui doit passer AU-DESSUS des autres
   (ils baissent, puis remontent d'eux-mêmes). Ni la page ni l'app ne
   peut régler le volume d'une autre app : c'est au système de le faire.
   Détecté, jamais exigé : sans l'API, la voix est dite normalement. */
let finDuck = null;
function baisseLesAutres() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "transient";
  } catch { /* API absente ou refusée */ }
  clearTimeout(finDuck);
  finDuck = setTimeout(() => {
    try { if (navigator.audioSession) navigator.audioSession.type = "auto"; } catch { /* idem */ }
  }, 1800);
}

const VOIX = {};   // 3, 2, 1 : chargés et décodés une seule fois
function chargeVoix() {
  const ctx = audioContext();
  if (!ctx) return;
  for (const n of [3, 2, 1]) {
    if (VOIX[n]) continue;
    VOIX[n] = fetch(`sons/${n}.wav`).then(r => r.arrayBuffer())
      .then(a => new Promise((ok, ko) => ctx.decodeAudioData(a, ok, ko)));   // forme à rappels : vieux Safari
    VOIX[n].catch(() => { delete VOIX[n]; });                                 // raté : on retentera
  }
}
document.addEventListener("pointerdown", chargeVoix, { once: true, passive: true });

function annonce(n, forcer) {
  if (!forcer && localStorage.getItem(STORAGE_KEYS.restVoice) === "0") return;
  if (!forcer && typeof estPremium === "function" && !estPremium()) return;       // voix : premium
  const vol = volumeDe("gymcoach.voiceVolume") / 100;
  if (vol <= 0 || sonSilencieux(String(n), vol)) return;
  chargeVoix();
  if (!VOIX[n]) return;
  VOIX[n].then(son => {
    const ctx = audioContext(), src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = son; gain.gain.value = vol;
    src.connect(gain); gain.connect(ctx.destination);
    baisseLesAutres();
    src.start();
  }).catch(() => { /* voix indisponible : silencieux, jamais bloquant */ });
}

/* Notification de reprise, posée par le service worker pour apparaître
   aussi quand l'app est en arrière-plan. Limite assumée : une page ne peut
   pas programmer une notification à l'avance. Elle part d'un minuteur de la
   page, que le système peut geler écran verrouillé. Seul un serveur
   d'envoi (Web Push) le garantirait. */
STORAGE_KEYS.restNotif = "gymcoach.restNotif";
function notifOn() {
  if (typeof Natif !== "undefined" && Natif.estNatif()) return localStorage.getItem(STORAGE_KEYS.restNotif) === "1";
  return localStorage.getItem(STORAGE_KEYS.restNotif) === "1" &&
    "Notification" in window && Notification.permission === "granted";
}
async function notifierReprise(exName) {
  if (typeof Natif !== "undefined" && Natif.estNatif()) { if (!document.hidden) Natif.notifAnnuler(); return; }   // app ouverte : le bip suffit
  if (!notifOn() || !document.hidden) return;
  if (typeof pushConfigure === "function" && pushConfigure()) return;   // le serveur s'en charge
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const opts = { body: exName || "", tag: "gymcoach-reprise", renotify: true,
      icon: "icon.svg", vibrate: [200, 100, 200] };
    if (reg) reg.showNotification("Repos terminé, on reprend", opts);
    else new Notification("Repos terminé, on reprend", opts);
  } catch { /* notification indisponible : jamais bloquant */ }
}

/* Vibration SEULE, sans le bip. Même interrupteur que le signal de fin
   de repos : qui a coupé la vibration ne veut pas la retrouver
   ailleurs sous un autre nom. */
function vibre(motif) {
  if (localStorage.getItem(STORAGE_KEYS.restVibrate) === "0") return;
  try {
    if (navigator.vibrate) { navigator.vibrate(motif); return; }
    tapIos(motif);
  } catch { /* non supporté */ }
}

/* iOS (Safari et écran d'accueil) n'a pas navigator.vibrate. Depuis iOS 17.4,
   basculer un <input type="checkbox" switch> donne un retour haptique : on
   clique un interrupteur caché, un tic par tronçon « vibre » du motif.
   ponytail: un seul tic, pas de durée ni d'intensité ; non vérifiable sans iPhone. */
let ticIos = null, ticIosAt = 0;
function tapIos(motif) {
  if (!ticIos) {
    ticIos = document.createElement("label");
    ticIos.style.display = "none";
    ticIos.innerHTML = '<input type="checkbox" switch>';
    document.body.appendChild(ticIos);
  }
  const tronçons = Array.isArray(motif) ? motif : [motif];
  let t = 0;
  tronçons.forEach((ms, k) => {
    if (k % 2 === 0) {
      if (t === 0) tic(); else setTimeout(tic, t);
    }
    t += ms;
  });
}
function tic() {
  const now = Date.now();
  if (now - ticIosAt < 25) return;       // pas d'engorgement quand le doigt défile vite
  ticIosAt = now;
  ticIos.click();
}

/* ==================== PRÉAVIS DE REPRISE ====================

   Le bip de fin de repos arrive quand le repos est DÉJÀ fini : on se
   remet en position après coup, et la série commence en retard sur le
   chrono. Trois impulsions brèves AVANT la reprise laissent le temps
   de se placer.

   Elles se distinguent du signal final par leur durée, pas par leur
   nombre : trois tapes de 45 ms, puis la vibration pleine de 180 ms.
   C'est un décompte, pas une seconde alarme.

   Ce préavis ne se rattrape jamais. tick() ne bat pas quand l'app est
   en arrière-plan ; au réveil, le repos peut être terminé depuis une
   minute. Prévenir alors d'une reprise déjà passée serait pire que se
   taire — d'où la condition « il reste encore du temps ». */
const REST_PREAVIS_S = 3;

/* Une secousse par « 3, 2, 1 », au choix, à part de celle de la fin. */
STORAGE_KEYS.restVibre321 = "gymcoach.restVibre321";
function vibreDecompte() {
  if (localStorage.getItem(STORAGE_KEYS.restVibre321) !== "1") return;
  if (typeof Natif !== "undefined" && Natif.haptique("decompte")) return;
  try { if (navigator.vibrate) navigator.vibrate(150); else tapIos(150); } catch { /* non supporté */ }
}

/* ==================== EXERCICE QUI TRAÎNE ====================

   « Plus long que la normale » suppose une normale. Ce n'est pas une
   invention pour l'occasion : c'est le modèle qui sert déjà à estimer
   la durée d'une séance (estimateDayMinutes) — 40 s d'effort par
   série, plus le repos prescrit. Un exercice qui dépasse ce total a
   pris plus de temps que ce que le programme prévoyait.

   SANS PRESCRIPTION, PAS DE RAPPEL. En séance libre, aucune normale
   n'existe : se fabriquer un seuil pour avoir quelque chose à dire
   vaudrait moins que se taire. */
const EFFORT_PAR_SERIE_S = 40;
const DEBORD_VIB = [70, 110, 70];   // double impulsion : reconnaissable

STORAGE_KEYS.exDeborde = "gymcoach.exDeborde";
function debordOn() { return localStorage.getItem(STORAGE_KEYS.exDeborde) !== "0"; }

/* ---------- Éléments ---------- */
const elSetup = document.getElementById("seance-setup");
const elLive = document.getElementById("seance-live");
const elSummary = document.getElementById("seance-summary");
const elLiveExercises = document.getElementById("live-exercises");
const elRestOverlay = document.getElementById("rest-overlay");
const elPicker = document.getElementById("picker");

/* ---------- Persistance de la séance en cours ---------- */
function saveLive() {
  /* Le repos en cours est rangé avec la séance : une mise à jour de l'app
     (ou un rechargement) ne doit pas faire disparaître le chrono. */
  if (rest && restEx) { const k = live ? live.exercises.indexOf(restEx) : -1; rest.setRef = k < 0 ? { exIndex: 0, setIndex: -1 } : { ...rest.setRef, exIndex: k }; }
  if (live) live.restSauve = rest ? { ...rest, min: restMinimized } : null;
  saveJSON(STORAGE_KEYS.live, live);
  if (typeof Direct !== "undefined") Direct.maj();                  // écran verrouillé et Dynamic Island (js/direct.js)
}
let restSigSauve = "";
/* Fin de séance : DÉMONTAGE COMPLET, en un seul endroit.

   Le bug corrigé ici : clearLive() ne faisait que `live = null`, et
   finishSession() arrêtait le minuteur juste avant. Or c'est tick() qui
   appelle updateMinibar(). Le minuteur arrêté, plus rien ne repeignait
   la mini-barre : elle restait affichée avec son DERNIER texte, par
   exemple « Repos 01:30 », alors que la séance était finie et que rest
   valait déjà null. L'état interne était propre, l'écran mentait.

   La leçon : une fonction qui s'appelle clearLive doit rendre vrai ce
   que son nom affirme — plus aucune séance, donc plus rien à l'écran
   qui prétende le contraire. Elle ferme donc AUSSI le minuteur, le
   repos, la surcouche de repos et la mini-barre. Les deux sorties
   (terminer et abandonner) passent par là, ce qui les empêche de
   diverger comme elles avaient commencé à le faire. */
function clearLive() {
  bonusRows.clear(); openNext = -1; editingSet = null; notingSet = null; swapOuvert = null;
  localStorage.removeItem(STORAGE_KEYS.live);
  live = null;
  if (rest && typeof pushAnnuler === "function") pushAnnuler();     // plus de repos : plus de notification de reprise
  rest = null; restEx = null;
  restMinimized = false;
  if (typeof Direct !== "undefined") Direct.maj();
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
  libererEcran();           // plus de séance, plus de raison de garder l'écran
  if (elRestOverlay) elRestOverlay.classList.add("hidden");
  /* Même raison que ci-dessus, pour les deux modes d'édition de liste :
     sans séance, ni l'appairage ni la réorganisation n'ont de carte à
     toucher, et leur barre resterait affichée par-dessus l'écran suivant
     en proposant une action devenue impossible. */
  reordering = false; reorderBar(false); if (typeof railDefilement === "function") railDefilement(false);
  ssPicking = false; ssPickFirst = null; ssPickBar(false);
  updateMinibar();          // sans ça, la barre garde son dernier texte
}

/* ---------- Démarrage ---------- */
/* Les exercices d'une séance du programme, super sets compris : une ligne marquée `superset` est
   enchaînée avec la suivante (et ainsi de suite tant que les lignes suivantes le sont aussi). */
function exercicesDuJour(day) {
  const prog = loadJSON(STORAGE_KEYS.program, null), ici = !!prog && (prog.days || []).some(d => d.titre === day.titre && d.exercices.length === day.exercices.length), toutes = (ici ? prog.days : [day]).flatMap(d => d.exercices);
  const ex = day.exercices.map(l => {
    const e = newLiveExercise(l.exercice, `${l.series} × ${l.reps}`, l.reposDit ? restToSecondsFR(l.repos) : null, l.rir, l.tempo);
    if (l.note) e.noteProg = l.note;
    /* Prévu autrement un autre jour (5 × 3 puis 3 × 10) : chacun garde sa charge. */
    if (toutes.some(x => x.exercice.id === l.exercice.id && (x.onde || String(x.reps)) !== (l.onde || String(l.reps)))) { e.rang = l.onde || String(l.reps); lieuPose(e); }
    if (l.onde) ondePose(e, l.onde, day.numero, ici ? prog.id || null : null);
    if ((l.alternatives || []).length) e.alts = l.alternatives.map(a => a.id);     // alternatives choisies par l'utilisateur
    return e;
  });
  let gid = null;
  day.exercices.forEach((l, i) => {
    if (l.superset && i + 1 < ex.length) { gid = gid || ("ss" + Math.random().toString(36).slice(2, 8)); ex[i].ss = ex[i + 1].ss = gid; }
    else gid = null;
  });
  return ex;
}

/* Les groupes de super set de la séance en cours, par identifiants d'exercice, dans l'ordre. */
function liensDeLaSeance() {
  const groupes = new Map();
  live.exercises.forEach(e => { if (e.ss) { if (!groupes.has(e.ss)) groupes.set(e.ss, []); groupes.get(e.ss).push(e.exId); } });
  return [...groupes.values()].filter(g => g.length > 1);
}

function newLiveExercise(ex, target, restSec, rir, tempo) {
  return lieuPose({
    exId: ex.id,
    nom: ex.nom,
    groupe: ex.groupe,
    target: target || null,        // ex : "4 × 8-12"
    rir: rir || null,              // RIR cible, ex : "1-3"
    tempo: tempo || null,          // ex : "2-3 s en descente, explosif en montée"
    // charges/reps/rir de la dernière séance de cet exercice, figés ici pour
    // que la suggestion de progression ne bouge pas en cours de séance
    // (memoDepart), avec le lieu quand la salle change la charge : lieuPose, js/salles.js
    restSec: restSec || (ex.type ? smartRest(ex) : getDefaultRest()),
    restAuto: !restSec,
    sets: [],                      // { poids, reps, doneAt, restAfter }
    startedAt: null,
    endedAt: null
  });
}

/* ==================== ÉCHAUFFEMENT ====================

   L'échauffement était un chrono SÉPARÉ, lancé avant la séance depuis
   l'écran de préparation, puis « consommé » au démarrage. Il est
   maintenant une PHASE DE LA SÉANCE, et ce n'est pas qu'un
   déplacement d'écran : ça change le calcul.

   Avant : durée = (fin − début) + échauffement. Le temps
   d'échauffement était ajouté DE L'EXTÉRIEUR, et rien ne garantissait
   sa cohérence avec la fenêtre de la séance — on pouvait déclarer
   vingt minutes d'échauffement sur une séance de quinze.

   Maintenant : la séance démarre AVEC l'échauffement, donc
   durée = fin − début, point. `echauffementMs` ne s'ajoute plus à
   rien : il DÉCRIT une portion de cette durée. Un chiffre qui décrit
   ne peut pas contredire le total.

   La phase se termine de trois façons : le bouton, la validation de
   la première série (personne ne pense au bouton une barre à la
   main), ou la fin de séance.

   RESTE DE L'ANCIEN MODÈLE : une clé « gymcoach.warmup » peut traîner
   chez quelqu'un qui avait lancé un échauffement sans démarrer de
   séance. On la récupère UNE FOIS au démarrage, en reculant d'autant
   le début de séance — ce temps entre ainsi vraiment dans la fenêtre
   au lieu de s'y ajouter par-dessus. */
STORAGE_KEYS.warmup = "gymcoach.warmup";

function warmupLegacyMs() {
  const w = loadJSON(STORAGE_KEYS.warmup, null);
  if (!w || typeof w !== "object") return 0;
  const ms = (w.cumul || 0) + (w.startedAt ? Date.now() - w.startedAt : 0);
  localStorage.removeItem(STORAGE_KEYS.warmup);
  return Math.max(0, ms);
}

/* Échauffement en cours ? */
function warmupOn() { return !!(live && live.echauffementDebut); }

/* Temps d'échauffement à cet instant : figé une fois la phase close,
   vivant tant qu'elle tourne. */
function warmupMs() {
  if (!live) return 0;
  const base = live.echauffementMs || 0;
  return live.echauffementDebut ? base + (nowRef() - live.echauffementDebut) : base;
}

/* Clôt la phase. Idempotent : appelé par le bouton, par la première
   série validée et par la fin de séance, il ne doit rien accumuler
   deux fois. */
function endWarmup() {
  if (!live || !live.echauffementDebut) return;
  live.echauffementMs = (live.echauffementMs || 0) + (nowRef() - live.echauffementDebut);
  live.echauffementDebut = null;
  saveLive();
  /* NE PAS appeler renderLiveExercises() ici. La phase d'échauffement
     n'a aucune incidence sur les cartes d'exercice — et surtout, cette
     fonction est appelée EN TÊTE de validateSet : re-rendre la liste
     recréait les champs #poids-N / #reps-N, effaçant les valeurs
     saisies juste avant que validateSet ne les lise. Résultat : plus
     aucune série ne s'enregistrait. */
  renderWarmupBand();
  tick();
}

/* Avec ou sans phase d'échauffement : le même interrupteur, sur le bandeau de la séance et dans les réglages. Le choix
   vaut aussi pour les séances suivantes. */
STORAGE_KEYS.echauffement = "gymcoach.echauffement";
const echauffementVoulu = () => loadJSON(STORAGE_KEYS.echauffement, true) !== false;
const aucuneSerie = () => !!live && !live.exercises.some(e => (e.sets || []).length);
function echauffementChoisir(oui) {
  saveJSON(STORAGE_KEYS.echauffement, oui);
  if (!live) return;
  if (!oui && live.echauffementDebut) {                    // le temps déjà compté est mis de côté : un toucher par erreur ne le perd pas
    live.echauffementGarde = { debut: live.echauffementDebut, ms: live.echauffementMs || 0 };
    live.echauffementDebut = null; live.echauffementMs = 0;
  } else if (oui && !live.echauffementDebut && aucuneSerie() && !(live.echauffementMs > 0)) {
    const g = live.echauffementGarde; live.echauffementDebut = g ? g.debut : nowRef(); live.echauffementMs = g ? g.ms : 0; delete live.echauffementGarde;
  }
  saveLive(); renderWarmupBand(); tick();
}

/* Bandeau d'échauffement, dans l'écran de séance. Il ne s'affiche que
   pendant la phase : une fois close, le temps vit dans l'en-tête sous
   « dont échauff. » et le bandeau disparaît au lieu d'encombrer.
   Échauffement désactivé : une seule ligne, jusqu'à la première série. */
function renderWarmupBand() {
  const el = document.getElementById("warmup-band");
  if (!el) return;
  const on = warmupOn(), sans = !on && !echauffementVoulu() && aucuneSerie();
  el.classList.toggle("hidden", !on && !sans); el.classList.toggle("wb-sans", sans);
  if (!on && !sans) { el.innerHTML = ""; return; }
  const garde = document.activeElement?.id === "wb-choix";
  el.innerHTML = `
    <label class="wb-head set-check">
      <span class="wb-lab">${on ? '<span class="wb-dot" aria-hidden="true">●</span> ' : ""}Échauffement</span>
      ${on ? `<span class="wb-val" id="wb-val">${fmtClock(warmupMs())}</span>` : ""}
      <input type="checkbox" id="wb-choix" aria-label="Échauffement au début de la séance" ${on ? "checked" : ""}>
    </label>${on ? `
    <div class="wb-actions">
      <button class="btn btn-primary btn-sm" id="wb-done">Échauffement terminé</button>
    </div>
    <p class="wb-sub">Il s'arrête tout seul dès que tu valides ta première série.</p>` : ""}`;
  document.getElementById("wb-choix").addEventListener("change", e => { const oui = e.target.checked; setTimeout(() => echauffementChoisir(oui), appuiCalme() ? 0 : 240); });   // l'interrupteur finit sa course
  if (garde) document.getElementById("wb-choix").focus({ preventScroll: true });
  document.getElementById("wb-done")?.addEventListener("click", endWarmup);
}

/* ==================== ARRÊT AUTOMATIQUE ====================

   Une séance oubliée reste ouverte indéfiniment et empoisonne tout ce
   qui en dépend : la durée, le temps du mois, la moyenne par séance.
   Au bout d'un certain temps sans rien valider, on la clôt.

   DEUX SUBTILITÉS QUI DÉCIDENT DE LA JUSTESSE DU RÉSULTAT.

   1. L'HEURE DE FIN N'EST PAS « MAINTENANT ».
      Si tu oublies ta séance le mardi soir et rouvres l'app le jeudi,
      clore à l'instant présent enregistrerait une séance de 40 heures
      — soit exactement le mensonge qu'on cherche à éviter. On clôt à
      la DERNIÈRE ACTIVITÉ RÉELLE : la dernière série validée, ou le
      début de séance s'il n'y en a aucune.

   2. LE MINUTEUR NE TOURNE PAS QUAND L'APP EST FERMÉE.
      Un setInterval ne s'exécute pas dans une poche. Le cas le plus
      fréquent — fermer l'app et revenir le lendemain — n'est donc PAS
      couvert par une surveillance en direct. La vérification a lieu
      aux deux moments : pendant que l'app tourne, ET au chargement
      d'une séance reprise. */
STORAGE_KEYS.autoStop = "gymcoach.autoStop";
const AUTOSTOP_DEFAUT = 120;   // minutes

function autoStopMin() {
  const v = parseInt(localStorage.getItem(STORAGE_KEYS.autoStop), 10);
  return Number.isFinite(v) && v >= 0 ? v : AUTOSTOP_DEFAUT;
}

/* Dernière activité réelle : la série validée la plus récente, ou à
   défaut le début de la séance. La pause ne compte pas comme
   activité — c'est justement l'état dans lequel on oublie. */
function derniereActivite(l = live) {
  if (!l) return 0;
  let t = l.startedAt || 0;
  for (const ex of l.exercises || [])
    for (const st of ex.sets || [])
      if (st.doneAt && st.doneAt > t) t = st.doneAt;
  return t;
}

/* Séance périmée ? Renvoie l'heure de dernière activité, ou 0. */
function seancePerimee(l = live) {
  const min = autoStopMin();
  if (!min || !l || l.endedAt) return 0;
  const t = derniereActivite(l);
  return (Date.now() - t) > min * 60000 ? t : 0;
}

/* Clôture d'une séance oubliée. Sans série validée il n'y a rien à
   garder : on efface au lieu d'enregistrer une coquille vide. */
/* finishSession solde la pause et l'échauffement, ce qui relance tick(), qui rappellerait la clôture. */
let clotureEnCours = false;
function autoStopSession() {
  if (!live || clotureEnCours) return;
  const t = derniereActivite();
  const aDesSeries = live.exercises.some(ex => ex.sets.length > 0);
  if (!aDesSeries) {
    clearLive();
    showSetup();
    toast(`Séance oubliée depuis plus de ${autoStopMin()} min : abandonnée, aucune série n'avait été validée.`);
    return;
  }
  /* On fige l'horloge à la dernière activité AVANT d'appeler
     finishSession, qui lit Date.now() : sans ça la séance durerait
     jusqu'à l'instant de la découverte. */
  live.autoStopAt = t;
  clotureEnCours = true;
  try { finishSession(true); } finally { clotureEnCours = false; }
}

function startSession(nom, exercises) {
  if (typeof vacancesRetour === "function") vacancesRetour();     // une séance qui démarre clôt les vacances
  const salle = (salleIci() || {}).id;
  live = {
    nom, ...(salle ? { salle } : {}),
    startedAt: Date.now(),
    endedAt: null,
    pausedAt: null,   // séance en pause ?
    pauseMs: 0,       // temps total passé en pause (exclu du chrono)
    exercises,
    currentIndex: exercises.length ? 0 : -1
  };
  /* Un éventuel échauffement de l'ancien modèle est reversé en
     RECULANT le début de séance : le temps entre dans la fenêtre au
     lieu de s'y ajouter par-dessus, et durée = fin − début reste vrai. */
  const legacy = warmupLegacyMs();
  if (legacy > 0) live.startedAt -= legacy;
  live.echauffementMs = legacy;
  /* La séance s'ouvre EN ÉCHAUFFEMENT. C'est le cas de très loin le
     plus fréquent, et en sortir coûte un tap ; l'inverse — devoir
     penser à le lancer — coûte l'oubli. */
  live.echauffementDebut = echauffementVoulu() ? Date.now() : null;     // désactivé : on commence directement
  ssApplyRemembered();
  saveLive();
  showLive();
  seanceNait(nom, exercises);
}

/* Temps écoulé de la séance, ÉCHAUFFEMENT COMPRIS. Un seul endroit :
   trois calculs recopiés à la main finissaient toujours par diverger. */
function liveElapsed() {
  if (!live) return 0;
  /* Plus de « + echauffementMs » : la phase d'échauffement se déroule
     ENTRE startedAt et maintenant. L'ajouter la compterait deux fois. */
  return nowRef() - live.startedAt - (live.pauseMs || 0);
}

document.getElementById("start-free").addEventListener("click", () => {
  startSession("Séance libre", []);
  openPicker();
});

/* « Où j'en suis » dans le programme : la séance d'avant en retrait, celle à
   faire allumée, la suivante à demi éteinte, le reste replié. La prochaine
   vient de nextProgramDay() (home.js), la même que sur l'accueil : deux écrans
   qui annonceraient deux séances différentes se contrediraient. */
function jourFaitIl(numero) {
  const h = loadJSON(STORAGE_KEYS.history, []), re = new RegExp("^Séance " + numero + "\\b");   // récent -> ancien
  return h.find(x => x.sport ? x.remplace === numero : re.test(x.nom || "")) || null;
}
function depuisLe(date) {
  const j = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 864e5);
  return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} jours`;
}

function renderProgramDayButtons() {
  const container = document.getElementById("program-day-buttons");
  const program = loadJSON(STORAGE_KEYS.program, null), prevu = !!(program && program.days.length), libre = document.getElementById("start-free");
  /* Avec un programme, la prochaine séance passe devant et la séance libre rejoint les autres départs. */
  libre.className = prevu ? "btn btn-ghost" : "btn btn-primary btn-lg"; libre.innerHTML = prevu ? `${icon("play")} Séance libre` : "Démarrer une séance libre";
  document.getElementById("start-sport").classList.toggle("hidden", !prevu);
  if (!prevu) {
    container.innerHTML = `<p class="video-hint">${icon("bulb")} Avec un programme, ta prochaine séance t'attend ici. Il se crée dans l'onglet « Programme ».</p>`;
    return;
  }
  /* home.js se charge après ce fichier : au tout premier rendu la fonction
     n'existe pas encore, l'écran se redessine à l'arrivée sur l'onglet. */
  if (typeof nextProgramDay !== "function") return;
  const n = program.days.length;
  const { index: next } = nextProgramDay();
  const aDejaJoue = loadJSON(STORAGE_KEYS.history, []).some(x => x.remplace || /^Séance \d+/.test(x.nom || ""));
  const prev = aDejaJoue && n > 1 ? (next - 1 + n) % n : -1;
  const apres = n > 2 ? (next + 1) % n : -1;
  const ligne = (i, etat) => {
    const d = program.days[i];
    const fait = etat === "fait" ? jourFaitIl(d.numero) : null;
    const badge = { fait: !fait ? "Faite" : fait.sport ? `${esc(fait.nom)} à la place, ${depuisLe(fait.date)}` : `Faite ${depuisLe(fait.date)}`, prochaine: aDejaJoue ? "À reprendre ici" : "Pour commencer", apres: "Ensuite", autre: "" }[etat];
    return `
    <button class="jour jour-${etat} start-day" data-day="${i}">
      <span class="jour-point" aria-hidden="true"></span>
      <span class="jour-corps">
        ${badge ? `<span class="jour-etat">${badge}</span>` : ""}
        <span class="jour-titre">${esc(titreSeance(d.numero, d.titre))}</span>
        ${etat === "autre" ? "" : `<span class="jour-focus">${d.focus ? `${esc(listeMuscles(d.focus))} (${d.exercices.length} exercices)` : `${d.exercices.length} exercices`}</span>`}
      </span>
      ${etat === "prochaine" ? `<span class="jour-go">${icon("play")} Lancer</span>` : ""}
    </button>`;
  };
  const visibles = [prev, next, apres].filter(i => i >= 0);
  const autres = program.days.map((_, i) => i).filter(i => !visibles.includes(i));
  container.innerHTML = `
    <div class="jours">
      ${prev >= 0 ? ligne(prev, "fait") : ""}${ligne(next, "prochaine")}${apres >= 0 ? ligne(apres, "apres") : ""}
    </div>
    ${autres.length ? `<details class="jours-autres"><summary>${autres.length > 1 ? `Les ${autres.length} autres séances du programme` : "Voir l'autre séance du programme"} ${icon("chevron-down", "day-chev")}</summary>
      <div class="jours">${autres.map(i => ligne(i, "autre")).join("")}</div></details>` : ""}`;
  container.querySelectorAll(".start-day").forEach(btn => {
    btn.addEventListener("click", () => {
      const day = program.days[parseInt(btn.dataset.day, 10)];
      startSession(titreSeance(day.numero, day.titre), exercicesDuJour(day));       // repos auto (smartRest)
    });
  });
}

/* ---------- Affichage de la séance en cours ---------- */
function showLive() {
  elSetup.classList.add("hidden");
  elSummary.classList.add("hidden");
  elLive.classList.remove("hidden");
  elLive.classList.toggle("live-compact", localStorage.getItem("gymcoach.liveCompact") === "1");
  // au retour sur la séance on repart en grand : le scroll pilotera ensuite
  applyHeaderMin(false);
  resetHdrScroll();
  renderPauseState();
  document.getElementById("live-title").textContent = nomSeance(live.nom); salleBadge();
  renderWarmupBand();
  renderLiveExercises();
  if (liveTimer) clearInterval(liveTimer);
  liveTimer = setInterval(tick, 250);
  tick();
  garderEcranAllume();
}

function totalRestMs() {
  let total = 0;
  for (const ex of live.exercises)
    for (const s of ex.sets)
      if (s.restAfter) total += s.restAfter * 1000;
  if (rest) total += nowRef() - rest.startAt;
  return total;
}

function setCount() {
  return live.exercises.reduce((n, ex) => n + ex.sets.length, 0);
}

function exerciseElapsed(ex) {
  if (!ex.startedAt) return 0;
  return (ex.endedAt || nowRef()) - ex.startedAt;
}

/* ---------- Pause / reprise ---------- */
function pauseSession() {
  if (!live || live.pausedAt) return;
  live.pausedAt = Date.now();
  if (rest && typeof pushAnnuler === "function") pushAnnuler();     // le repos s'arrête avec la séance : rien ne doit sonner
  saveLive();
  renderPauseState();
}

function resumeSession() {
  if (!live || !live.pausedAt) return;
  const d = Date.now() - live.pausedAt;
  live.pauseMs = (live.pauseMs || 0) + d;
  const cur = live.exercises[live.currentIndex];
  if (cur && cur.startedAt && !cur.endedAt) cur.startedAt += d; // le chrono d'exo ignore la pause
  if (rest) rest.startAt += d;                                   // le repos aussi
  live.pausedAt = null;
  if (rest) armeRepos();
  saveLive();
  renderPauseState();
}

function renderPauseState() {
  /* Un seul bouton : pause quand ça tourne, lecture quand c'est en pause. */
  const enPause = !!(live && live.pausedAt);
  for (const btn of [document.getElementById("live-pause"), document.getElementById("hdr-pill-pause")]) {
    if (!btn) continue;
    fonduLecture(btn, enPause ? "play" : "pause");
    btn.title = enPause ? "Reprendre la séance" : "Mettre la séance en pause";
    btn.setAttribute("aria-label", btn.title);
    btn.classList.toggle("btn-pause-on", enPause);
  }
  document.getElementById("live-header")?.classList.toggle("en-pause", enPause);
  tick();
}

/* Nombre de séries prescrites pour un exercice ("4 × 8-12" -> 4).
   Retourne null pour une séance libre (aucune prescription). */
function targetSetsOf(ex) {
  if (!ex.target) return null;
  const m = String(ex.target).match(/^\s*(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

/* Durée « normale » d'un exercice, en millisecondes. Zéro quand il n'y
   a pas de prescription : l'absence de normale se dit par zéro, pas
   par un chiffre par défaut. */
function dureeNormaleMs(ex) {
  const n = targetSetsOf(ex);
  if (!n) return 0;
  return n * (EFFORT_PAR_SERIE_S + (ex.restSec || 0)) * 1000;
}

/* Prévient UNE fois, et le retient dans la séance enregistrée : une
   app rechargée ne doit pas re-signaler ce qu'elle a déjà signalé.
   Le repère est posé même si le rappel est désactivé, sinon l'activer
   en cours d'exercice déclencherait une alerte périmée. */
function signaleDebordement(ex) {
  if (!ex.startedAt || ex.endedAt || ex.debordVu) return;
  const normale = dureeNormaleMs(ex);
  if (!normale || exerciseElapsed(ex) <= normale) return;
  ex.debordVu = true;
  saveLive();
  if (!debordOn()) return;
  vibre(DEBORD_VIB);
  toast(`« ${ex.nom} » dépasse les ${Math.round(normale / 60000)} min prévues. `
      + `Simple repère : rien ne t'oblige à accélérer.`);
}

/* Séries restantes POUR UN EXERCICE (point 2).
   Sur un programme préfabriqué on connaît la prescription ; en séance
   libre il n'y a pas de cible, on compte simplement ce qui est fait. */
function exerciseProgress(ex) {
  const target = targetSetsOf(ex);
  const done = ex.sets.length;
  if (target == null) {
    return { target: null, done, restant: null, fini: false,
             texte: done ? `${done} série${done > 1 ? "s" : ""}` : "à démarrer" };
  }
  const restant = Math.max(0, target - done);
  return {
    target, done, restant, fini: restant === 0,
    texte: restant === 0 ? "Terminé" : `${done}/${target} séries, ${restant} restante${restant > 1 ? "s" : ""}`
  };
}

/* Prochain exercice dont les séries prescrites ne sont pas toutes faites */
function nextUnfinished(from) {
  if (!live) return null;
  for (let k = 1; k <= live.exercises.length; k++) {
    const i = (from + k) % live.exercises.length;
    if (i === from) break;
    if (!exerciseProgress(live.exercises[i]).fini) return i;
  }
  return null;
}

/* Ce qu'affiche l'en-tête : l'exercice EN COURS et sa progression à lui
   (le total de séance a été remplacé par le détail par exercice).
   `court` met la progression en premier : sur la pilule étroite, c'est
   le nom de l'exercice qui doit être tronqué, pas le compteur. */
function currentProgressText(court = false) {
  if (!live || !live.exercises.length) return "";
  const cur = live.exercises[Math.max(0, live.currentIndex)];
  if (!cur) return "";
  const p = exerciseProgress(cur);
  const etat = p.target == null ? p.texte
             : p.fini ? "terminé"
             : `série ${p.done + 1}/${p.target}`;
  return court ? `${etat}, ${cur.nom}` : `${cur.nom}, ${etat}`;
}

/* La mini-pierre à côté du titre : elle s'allume quand la séance a déjà gagné son carat de progrès. */
function majCaratSeance(neuf = false) {
  const el = document.getElementById("live-carat"); if (!el) return;
  const on = !!(live && live.carat);
  if (on && el.classList.contains("hidden")) el.innerHTML = miniPierre(5);
  el.classList.toggle("hidden", !on);
  if (neuf) { el.classList.remove("neuf"); void el.offsetWidth; el.classList.add("neuf"); }
}

/* Progression : exercice courant + barre d'avancement de la séance */
function updateProgress() {
  const label = document.getElementById("live-progress-label");
  const bar = document.getElementById("live-progress-bar");
  if (!label || !bar || !live) return;
  const total = live.exercises.length;
  if (total === 0) { label.textContent = ""; bar.style.width = "0%"; return; }
  const current = Math.min(Math.max(live.currentIndex, 0) + 1, total);
  // avancement = part des séries prescrites déjà validées
  let t = 0, d = 0;
  for (const ex of live.exercises) {
    const p = exerciseProgress(ex);
    d += Math.min(p.done, p.target ?? p.done);
    t += p.target ?? p.done;
  }
  /* Forme COURTE : « série 2/4 · Développé couché ». Le compteur passe
     devant le nom parce que la ligne est tronquée sur une seule ligne en
     mobile — c'est donc la fin qui disparaît, et il vaut mieux perdre le
     nom de l'exercice, répété en entier sur sa carte juste en dessous,
     que le numéro de série, qu'on ne lit nulle part ailleurs. */
  label.innerHTML = `<strong class="prog-strong">${esc(currentProgressText(true))}</strong>
    <span class="prog-dim">Exercice ${current}/${total}</span>`;
  bar.style.width = (t ? Math.min(100, Math.round(d / t * 100)) : 0) + "%";
  majCaratSeance();

  const pillLeft = document.getElementById("hdr-pill-left");
  if (pillLeft) pillLeft.textContent = currentProgressText(true);
  if (rest && typeof peindRepos === "function") peindRepos();       // pendant le repos, l'en-tête dit le temps qui reste
}

/* ---------- Point 1 · chrono collant qui se réduit au scroll ----------
   Descente = état compact (pilule, chrono seul), remontée = état complet.
   Seuil + anti-rebond pour ne pas clignoter sur un micro-scroll ; un tap
   bascule manuellement puis l'automatisme reprend la main. */
const HDR_SCROLL_THRESHOLD = 26;   // px parcourus dans un sens avant de réagir
const HDR_MIN_SCROLL_Y = 90;       // en haut de page, jamais compact
/* hdrRef = position de référence, remise à jour à chaque changement d'état
   et « tirée » par les extrêmes atteints. Comparer à un point de référence
   plutôt qu'à la frame précédente rend la bascule insensible aux
   micro-oscillations du scroll (élastique, inertie, reflow). */
let hdrRef = 0, hdrLastY = 0, hdrTicking = false, hdrManualUntil = 0, hdrLockUntil = 0;

function headerMinimized() { return elLive.classList.contains("hdr-min"); }

function applyHeaderMin(on) {
  localStorage.setItem(STORAGE_KEYS.liveHeaderMin, on ? "1" : "0");
  elLive.classList.toggle("hdr-min", on);
  tick();
}

function resetHdrScroll() {
  hdrRef = hdrLastY = window.scrollY || document.documentElement.scrollTop || 0;
}

function onLiveScroll() {
  if (!live || elLive.classList.contains("hidden")) return;
  const y = window.scrollY || document.documentElement.scrollTop;
  const now = Date.now();

  // après une bascule manuelle, ou pendant que le layout s'anime,
  // on ne redéclenche pas (sinon la hauteur qui change se relance elle-même)
  if (now < hdrManualUntil || now < hdrLockUntil) { hdrLastY = y; hdrRef = y; return; }

  if (y <= HDR_MIN_SCROLL_Y) {                 // haut de page : toujours grand
    if (headerMinimized()) { applyHeaderMin(false); hdrLockUntil = now + 260; }
    hdrLastY = y; hdrRef = y;
    return;
  }
  /* Page à peine plus haute que l'écran : réduire ne libérerait rien et
     rendrait la page non scrollable, ce qui ferait osciller l'état. */
  const marge = defileur().scrollHeight - window.innerHeight;
  if (!headerMinimized() && marge < 240) { hdrLastY = y; hdrRef = y; return; }

  const min = headerMinimized();
  // la référence suit l'extrême atteint dans l'état courant : en grand on
  // retient le point le plus haut, en compact le point le plus bas
  hdrRef = min ? Math.max(hdrRef, y) : Math.min(hdrRef, y);
  const delta = y - hdrRef;
  hdrLastY = y;

  /* LE SCROLL NE PEUT QUE RÉDUIRE, JAMAIS RÉ-AGRANDIR.

     La version précédente ré-ouvrait l'en-tête dès 26 px de remontée. À
     l'usage c'est intenable : on relit une série au-dessus, on remonte de
     trois centimètres, et la bande resurgit en plein milieu de l'écran
     pile au moment où on regardait ailleurs. Un en-tête qui décide seul
     de reprendre de la place est plus gênant qu'utile.

     Désormais la remontée ne fait rien. L'en-tête se ré-ouvre par une
     action VOULUE, et par trois chemins seulement : toucher la pilule,
     toucher le bouton flottant de retour au chrono, ou arriver
     réellement en haut de page (le cas traité plus haut, y <= 90) — et
     là, c'est qu'on y allait exprès. */
  if (!min && delta > HDR_SCROLL_THRESHOLD) {          // descente franche
    applyHeaderMin(true); hdrRef = y; hdrLockUntil = now + 260;
  }
}

window.addEventListener("scroll", () => {
  if (hdrTicking) return;                       // une seule évaluation par frame
  hdrTicking = true;
  requestAnimationFrame(() => { hdrTicking = false; onLiveScroll(); });
}, { passive: true });

/* Bascule manuelle : on applique, puis l'automatique reprend après 1,2 s */
function toggleHeaderManual(on) {
  applyHeaderMin(on);
  hdrManualUntil = Date.now() + 1200;
  resetHdrScroll();
}

let autoStopCheck = 0;
function tick() {
  if (live) {
    const sig = rest ? [rest.startAt, rest.targetSec, rest.beeped, restMinimized].join() : "";
    if (sig !== restSigSauve) { restSigSauve = sig; saveLive(); }
  }
  if (!live) return;
  /* Surveillance de l'oubli. tick() bat toutes les 250 ms ; inutile de
     recalculer aussi souvent, un passage toutes les 10 s suffit. */
  if (Date.now() - autoStopCheck > 10000) {
    autoStopCheck = Date.now();
    if (seancePerimee()) {
      const min = autoStopMin();
      autoStopSession();
      toast(`Séance close automatiquement : plus rien de validé depuis ${min} min. La durée s'arrête à ta dernière série.`);
      return;
    }
  }
  const clock = fmtClock(liveElapsed());
  document.getElementById("chrono-session").textContent = clock;
  const echMs = warmupMs();
  const ech = document.getElementById("chrono-warmup");
  if (ech) ech.textContent = fmtClock(echMs);
  const echB = document.getElementById("chrono-warmup-block");
  if (echB) echB.classList.toggle("hidden", !(echMs > 0));
  const wbv = document.getElementById("wb-val");
  if (wbv) wbv.textContent = fmtClock(echMs);
  const pillChrono = document.getElementById("hdr-pill-chrono");
  if (pillChrono) pillChrono.textContent = clock;
  document.getElementById("chrono-rest-total").textContent = fmtClock(totalRestMs());
  document.getElementById("live-set-count").textContent = setCount();

  // chrono de maintien en cours
  if (live.holdStart) {
    const h = document.getElementById("hold-val-" + live.holdIndex);
    if (h) h.textContent = fmtSec(holdSecondes());
  }

  // chrono de l'exercice actif
  live.exercises.forEach((ex, i) => {
    const el = document.getElementById("ex-chrono-" + i);
    if (el) el.textContent = fmtClock(exerciseElapsed(ex));
    signaleDebordement(ex);
  });

  updateMinibar();
  if (typeof peindRepos === "function") peindRepos();          // la ligne sous la série et le rappel de l'en-tête

  // minuteur de repos + anneau de progression
  if (rest) {
    const elapsed = (nowRef() - rest.startAt) / 1000;
    const remaining = rest.targetSec - elapsed;
    const cd = document.getElementById("rest-countdown");
    const ring = document.getElementById("rest-ring");
    if (remaining > 0) {
      const s = Math.ceil(remaining);
      cd.textContent = fmtSec(s);
      cd.classList.remove("overtime");
      /* Une tape par seconde sur les trois dernières, et une seule par
         seconde : tick() bat quatre fois plus vite qu'elles. */
      const preavis = s <= REST_PREAVIS_S;
      cd.classList.toggle("preavis", preavis);
      if (preavis && rest.preavis !== s) { rest.preavis = s; vibreDecompte(); annonce(s); }
      if (ring) {
        ring.classList.remove("ring-over");
        // l'anneau se vide à mesure que le repos s'écoule
        ring.style.strokeDashoffset = RING_CIRC * (1 - remaining / rest.targetSec);
      }
    } else {
      if (!rest.beeped) { beep(); rest.beeped = true; notifierReprise(rest.exName); }
      cd.textContent = "+" + fmtSec(Math.floor(-remaining));
      cd.classList.remove("preavis");
      cd.classList.add("overtime");
      if (ring) {
        ring.classList.add("ring-over");
        ring.style.strokeDashoffset = 0; // anneau plein, en rouge : dépassement
      }
    }
  }
}

/* Mini-barre flottante : la séance te suit partout dans l'app
   (pause, repos réduit, ou navigation sur un autre onglet). */
function updateMinibar() {
  const bar = document.getElementById("live-minibar");
  if (!bar) return;
  const onSeance = document.getElementById("view-seance").classList.contains("active");
  /* Sur la séance, le repos se lit sous la série et dans l'en-tête : la mini-barre ne sert qu'ailleurs, ou en pause. */
  const show = !!live && (!!live.pausedAt || !onSeance);
  bar.classList.toggle("hidden", !show);
  if (!show) return;
  const chrono = fmtClock(liveElapsed());
  let status = "Séance en cours";
  if (live.pausedAt) status = "En pause";
  else if (rest) {
    const remaining = rest.targetSec - (nowRef() - rest.startAt) / 1000;
    status = remaining > 0 ? "Repos " + fmtSec(Math.ceil(remaining)) : "Repos terminé !";
  }
  document.getElementById("mb-chrono").textContent = chrono;
  document.getElementById("mb-status").textContent = status;
}

document.getElementById("live-minibar").addEventListener("click", () => {
  activateView("seance");
  if (live) {
    showLive();
    if (live.pausedAt) resumeSession();
    if (rest && restMinimized && typeof reposVu === "function") reposVu();
  }
});

/* Assemble les cartes en enveloppant les membres d'un même super set
   dans un bloc unique. Les membres sont adjacents par construction
   (ssCreate les rapproche), donc un simple parcours suffit. */
function ssAssemble(cartes) {
  const out = [];
  for (let i = 0; i < cartes.length; i++) {
    const gid = live.exercises[i].ss;
    if (!gid) { out.push(cartes[i]); continue; }
    const membres = ssMembers(gid);
    if (membres[0] !== i) continue;                  // déjà émis avec son groupe
    const noms = membres.map(k => esc(live.exercises[k].nom));
    const series = membres.map(k => {
      const p = exerciseProgress(live.exercises[k]);
      return p.target ? p.done + "/" + p.target : String(p.done);
    });
    const memo = ssIsRemembered(gid);
    out.push(`<div class="ss-group" data-ss="${gid}">
      <div class="ss-head">
        <span class="ss-badge">${icon("zap")} Super set</span>
        <span class="ss-flow">${noms.map((n, k) => n + " (" + series[k] + ")").join(" → ")},
          repos ${ssRest(gid)} s après la paire</span>
        <span class="ss-actions">
          ${reordering
            ? moveButtons(membres[0], "blk",
                blocIndex(membres[0]) > 0,
                blocIndex(membres[0]) < reorderBlocks().length - 1,
                "le super set", "Le groupe entier")
            : `<button class="btn btn-ghost btn-sm ss-memo" data-ss="${gid}">${
                 memo ? icon("star", "on") + " Mémorisé" : icon("star") + " Mémoriser"}</button>
               <button class="btn btn-danger-ghost btn-sm ss-break" data-ss="${gid}">Dissocier</button>`}
        </span>
      </div>
      ${membres.map((k, r) => cartes[k] + (r < membres.length - 1
        ? '<div class="ss-link">'+ icon("arrow-down") + ' enchaîne sans repos</div>' : "")).join("")}
    </div>`);
  }
  return out.join("");
}

/* ---------- Séries à cocher ----------
   Une série se VALIDE d'un tap sur sa case. Le formulaire complet (poids,
   reps, RIR, notes, tableau modifiable) reste disponible dans « Détail »,
   replié par défaut : à la salle on veut cocher, pas remplir un
   formulaire. Les champs existent toujours dans la page, seulement cachés :
   validateSet les lit par leur id comme avant, rien n'a changé dessous. */
let openNext = -1;               // carte dont le réglage de la prochaine série est ouvert
const bonusRows = new Set();     // exercices où l'on a demandé une série en plus

/* Répétitions / secondes prescrites : « 3 × 10 » -> 10, « 3 × 45 s » -> 45 s */
function targetRepsOf(ex) {
  const m = String(ex.target || "").match(/[x×]\s*(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}
function targetSecondsOf(ex) {
  const m = String(ex.target || "").match(/(\d+)\s*s\b/i);
  return m ? parseInt(m[1], 10) : null;
}
/* Valeurs proposées pour la PROCHAINE série : celles de la dernière fois,
   à défaut celles de la série qui vient d'être faite, à défaut la
   prescription. Cocher revient donc à dire « pareil ». */
/* Ce qu'on a TAPÉ pour la prochaine série, qui survit aux rendus. Rangé par exercice (la référence), pas par
   place dans la liste : retirer ou déplacer un exercice ne donne plus ses valeurs au voisin. */
const saisies = new WeakMap();
const saisieDe = ex => { let s = saisies.get(ex); if (!s) saisies.set(ex, s = {}); return s; };
function prefillSet(ex) {
  const n = ex.sets.length;
  const tape = champ => {
    const v = saisieDe(ex)[n + ":" + champ];
    return v === undefined ? undefined : (v === "" ? null : champ === "poids" ? versKg(parseFloat(v)) : parseFloat(v));
  };
  const base = prefillBase(ex);
  const out = {};
  for (const [k, champ] of [["poids", "poids"], ["reps", "reps"], ["rir", "rir"], ["secondes", "temps"]]) {
    const t = tape(champ);
    out[k] = t === undefined ? base[k] : t;
  }
  return out;
}
function prefillBase(ex) {
  const n = ex.sets.length;
  const mem = recallSet(memoCle(ex), n) || (!n && ex.estime ? { poids: ex.estime.poids, reps: ex.estime.reps, rir: null, secondes: null } : null);
  const prev = n ? ex.sets[n - 1] : null;
  const pal = palierDe(ex, n); if (pal) return { poids: pal.p ?? (mem ? mem.poids : prev ? prev.poids : null), reps: pal.r, rir: null, secondes: null };   // série en pourcentage
  /* Charge choisie avec un conseil (js/cycle.js) : hausse acceptée ou deload. Dès que tu mets autre chose, c'est ta charge qui compte. */
  if (live && (live.deload || ex.charge) && !ex.typeProchaine) {
    const vise = k => { if (!live.deload) return ex.charge.poids; const s = (ex.memoDepart || [])[k] || (ex.memoDepart || []).filter(Boolean).at(-1); return s && s.poids != null ? cycleAllege(s.poids, live.deload.moins) : null; };
    const v = vise(n), suit = prev && prev.poids != null && !prev.type && prev.poids !== vise(n - 1) ? prev.poids : v;
    if (suit != null) return { poids: suit, reps: live.deload ? (mem && mem.reps != null ? mem.reps : targetRepsOf(ex)) : ex.charge.reps, rir: null, secondes: mem ? mem.secondes : targetSecondsOf(ex) };
  }
  return {
    poids: mem ? mem.poids : (prev ? prev.poids : null),
    reps: mem && mem.reps != null ? mem.reps : (prev && prev.reps != null ? prev.reps : targetRepsOf(ex)),
    rir: mem ? mem.rir : null,
    secondes: mem && mem.secondes != null ? mem.secondes : (prev && prev.secondes != null ? prev.secondes : targetSecondsOf(ex))
  };
}
/* Types de série. L'ÉCHAUFFEMENT vit à part (`ex.echauffements`, jamais dans
   `ex.sets`) : il ne compte ni dans les séries prévues, ni dans le volume, ni
   dans les records, ni dans la progression, et tous les calculs qui lisent
   `sets` l'ignorent sans y toucher. Dégressive et à l'échec sont des séries de
   travail ordinaires, juste étiquetées (`set.type`). `ex.typeProchaine` dit
   ce que sera la prochaine validation, puis retombe à « normale ». */
const TYPES_SERIE = [
  { id: "normal", nom: "Normale" },
  { id: "echauffement", nom: "Échauffement" },
  { id: "degressive", nom: "Dégressive" },
  { id: "echec", nom: "À l'échec" }
];
const typeNom = id => (TYPES_SERIE.find(t => t.id === id) || TYPES_SERIE[0]).nom;
function echauffementsTexte(ex, statique) {
  return (ex.echauffements || []).map(w => resumeSerie(statique, w.poids, w.reps, w.secondes, null)).join(", ");
}
function resumeSerie(statique, poids, reps, secondes, rir) {
  const kg = poids != null ? fmtPoids(poids) : "";
  if (statique) return [kg, secondes != null ? fmtSec(secondes) : ""].filter(Boolean).join(", ") || "à noter";
  return [reps == null ? kg : kg ? `${kg} × ${reps}` : `${reps} reps`, rir != null ? `${rir}\u00a0en réserve` : ""]
    .filter(Boolean).join(", ") || "à noter";
}
/* Une ligne par série : la case valide, le reste de la ligne règle, « ••• » (ou le doigt qui reste dessus) ouvre
   le menu, posé par js/seance-ici.js. `data-cle` dit qui est la ligne d'un rendu à l'autre : js/transitions.js la
   fait glisser à sa nouvelle place au lieu de la faire sauter. */
function casesHtml(ex, i, statique, p, pre) {
  const nb = ex.sets.length;
  const slots = p.target != null ? Math.max(p.target, nb) : nb;
  const lignes = [];
  const qui = (quoi, j, cle) => `data-ligne="${quoi}" data-i="${i}" data-j="${j}" data-cle="${cle}"`;
  const plus = nom => `<button type="button" class="cb-plus" aria-haspopup="menu" aria-label="Autres actions, ${nom}">${icon("points")}</button>`;
  (ex.echauffements || []).forEach((w, k) => {
    const ed = !!editingSet && !!editingSet.w && editingSet.i === i && editingSet.j === k;
    lignes.push(`<li class="cb-row done warm${ed ? " open" : ""}" ${qui("ech", k, "w" + (w.doneAt || k))}>
      <button type="button" class="cb on" data-undo-w-i="${i}" data-undo-w-k="${k}" aria-label="Échauffement ${k + 1} validé, toucher pour le retirer">${icon("tick")}</button>
      <button type="button" class="cb-main" data-open-w-i="${i}" data-open-w-k="${k}" aria-expanded="${ed}" aria-label="Corriger l'échauffement ${k + 1}">
        <span class="cb-lab">Échauffement ${k + 1}</span><span class="cb-sum"${ed ? ' id="ed-sum"' : ""}>${esc(resumeSerie(statique, w.poids, w.reps, w.secondes, null))}</span>
      </button>${plus(`échauffement ${k + 1}`)}
    </li>`);
    if (ed) lignes.push(`<li class="cb-edit" data-cle="ed">${correctionHtml(ex, k, statique, true)}</li>`);
  });
  for (let j = 0; j < nb; j++) {
    const s = ex.sets[j], cle = s.doneAt || j;
    const ed = !!editingSet && !editingSet.w && editingSet.i === i && editingSet.j === j;
    lignes.push(`<li class="cb-row done${ed ? " open" : ""}" ${qui("serie", j, "s" + cle)}>
      <button type="button" class="cb on" data-undo-i="${i}" data-undo-j="${j}" aria-label="Série ${j + 1} validée, toucher pour la retirer">${icon("tick")}</button>
      <button type="button" class="cb-main" data-open-i="${i}" data-open-j="${j}" aria-expanded="${ed}" aria-label="Corriger la série ${j + 1}">
        <span class="cb-lab">Série ${j + 1}</span>
        <span class="cb-sum"${ed ? ' id="ed-sum"' : ""}>${s.type ? `<span class="cb-type">${typeNom(s.type)}</span> ` : ""}${esc(resumeSerie(statique, s.poids, s.reps, s.secondes, s.rir))}${badgeTendance(ex, j, statique)}</span>
      </button>${plus(`série ${j + 1}`)}
    </li>`);
    if (ed) lignes.push(`<li class="cb-edit" data-cle="ed">${correctionHtml(ex, j, statique)}</li>`);
    if (notingSet && notingSet.i === i && notingSet.j === j) lignes.push(`<li class="cb-edit cb-noter" data-cle="noter">${noteHtml(i, j, notingSet.texte ?? s.note)}</li>`);
    else if (s.note) lignes.push(`<li class="cb-note" data-cle="n${cle}"><button type="button" data-note-i="${i}" data-note-j="${j}" aria-label="Modifier la note de la série ${j + 1} : ${esc(s.note)}">${esc(s.note)}</button></li>`);
  }
  if (typeof reposIciHtml === "function") lignes.push(reposIciHtml(ex, i));          // le repos, juste sous la série qu'on vient de cocher
  const prochaine = nb < slots || p.target == null || bonusRows.has(ex);
  if (prochaine) {
    const ouv = openNext === i;
    const nom = ex.typeProchaine === "echauffement" ? "Échauffement " + ((ex.echauffements || []).length + 1)
      : `Série ${nb + 1}${ex.typeProchaine ? " (" + typeNom(ex.typeProchaine).toLowerCase() + ")" : ""}${nb >= slots && p.target != null ? " (en plus)" : ""}`;
    lignes.push(`<li class="cb-row next${ouv ? " open" : ""}" ${qui("suite", nb, "suite")}>
      <button type="button" class="cb" data-check="${i}" aria-label="Valider la série ${nb + 1}"></button>
      <button type="button" class="cb-main" data-open-i="${i}" data-open-j="${nb}" aria-expanded="${ouv}" aria-label="Régler la série ${nb + 1}">
        <span class="cb-lab">${nom}${palierDe(ex, nb)?.plus ? `<small class="cb-ouverte">autant que possible</small>` : ""}</span>
        <span class="cb-sum" id="cb-sum-${i}">${esc(resumeSerie(statique, pre.poids, pre.reps, pre.secondes, pre.rir))}</span>
      </button>${plus(`série ${nb + 1}`)}
    </li>`);
    if (notingSet && notingSet.i === i && notingSet.j === nb) lignes.push(`<li class="cb-edit cb-noter" data-cle="noter">${noteHtml(i, nb, notingSet.texte ?? ex.noteProchaine)}</li>`);
    else if (ex.noteProchaine) lignes.push(`<li class="cb-note" data-cle="n-suite"><button type="button" data-note-i="${i}" data-note-j="${nb}" aria-label="Modifier la note de la série ${nb + 1} : ${esc(ex.noteProchaine)}">${esc(ex.noteProchaine)}</button></li>`);
    lignes.push(`<li class="cb-edit next-edit${ouv ? "" : " live-detail-off"}" data-cle="suite-e">${formulaireProchaine(ex, i, statique, pre)}</li>`);
  }
  for (let j = nb + 1; j < slots; j++) {
    lignes.push(`<li class="cb-row todo" ${qui("avenir", j, "t" + (slots - j))}><span class="cb off" aria-hidden="true"></span>
      <span class="cb-lab">Série ${j + 1}</span><span class="cb-sum">${palierDe(ex, j) ? esc(palierTexte(palierDe(ex, j))) : "à venir"}</span></li>`);
  }
  /* Pied de liste : combien de séries on veut faire, et « j'ai fini ».
     − retire une série à venir, + en ajoute une ; « Valider l'exercice »
     clôt l'exercice avec les séries déjà faites (4 prévues, 3 faites,
     on s'arrête : l'exercice est terminé, ni plus ni moins). */
  const prevu = Math.max(slots, 1);
  const peutRetirer = prevu > Math.max(nb, 1);
  const pied = `<li class="cb-pied" data-cle="pied">
      <div class="cb-nb" role="group" aria-label="Nombre de séries prévues">
        <button type="button" class="cb-nb-btn" data-nb="-1" data-i="${i}" ${peutRetirer ? "" : "disabled"} aria-label="Retirer une série">${icon("minus")}</button>
        <span class="cb-nb-val"><strong>${prevu}</strong> série${prevu > 1 ? "s" : ""} prévue${prevu > 1 ? "s" : ""}</span>
        <button type="button" class="cb-nb-btn" data-nb="1" data-i="${i}" ${prevu < 20 ? "" : "disabled"} aria-label="Ajouter une série">${icon("plus")}</button>
      </div>
      ${nb > 0 && !p.fini ? `<button type="button" class="btn btn-ghost btn-sm cb-fin" data-fin="${i}">${icon("tick")} Valider l'exercice</button>` : ""}
      ${i === live.currentIndex && p.fini && nextUnfinished(i) != null ? `<button type="button" class="btn btn-primary go-next" data-i="${nextUnfinished(i)}"><span>Ensuite : ${esc(live.exercises[nextUnfinished(i)].nom)}</span>${icon("arrow-right")}</button>` : ""}
    </li>`;
  return `<ul class="cb-list">${lignes.join("")}${pied}</ul>`;
}
/* Fixe le nombre de séries prévues dans la prescription (« 3 × 10 » ->
   « 4 × 10 »). Sans prescription (séance libre), on en crée une. */
function fixeNbSeries(ex, n) {
  n = Math.max(1, Math.min(20, n));
  if (ex.target && /^\s*\d+/.test(String(ex.target))) {
    ex.target = String(ex.target).replace(/^(\s*)\d+/, "$1" + n);
  } else {
    const derniere = ex.sets[ex.sets.length - 1];
    const stat = estStatique(ex);
    const val = stat ? (derniere && derniere.secondes ? derniere.secondes + " s" : "30 s")
                     : (derniere && derniere.reps ? derniere.reps : 10);
    ex.target = `${n} × ${val}`;
  }
}

function changerNbSeries(i, delta) {
  const ex = live.exercises[i];
  const p = exerciseProgress(ex);
  const actuel = Math.max(p.target != null ? p.target : ex.sets.length, 1);
  const n = Math.max(ex.sets.length, 1, Math.min(20, actuel + delta));
  if (n === actuel) return;
  bonusRows.delete(ex);
  fixeNbSeries(ex, n);
  vibre(10);
  saveLive();
  renderLiveExercises();
}

/* « J'ai fini » : l'exercice est clos avec les séries déjà faites, puis on
   passe au suivant s'il en reste un à faire. */
function validerExercice(i) {
  const ex = live.exercises[i];
  if (!ex.sets.length) return;
  bonusRows.delete(ex);
  fixeNbSeries(ex, ex.sets.length);
  openNext = -1; fermeCorrection();
  vibre([12, 40, 12]);
  saveLive();
  const suivant = i === live.currentIndex ? nextUnfinished(i) : null;
  if (suivant != null) setCurrentExercise(suivant);
  else renderLiveExercises();
}

/* Cocher : on valide avec ce que la case annonce. Si une valeur manque (rien à proposer), le réglage s'ouvre
   sous la ligne et le dit ; la case est toujours au même endroit pour valider ensuite. */
const sansChargeOk = new WeakSet();          // exercices pour lesquels on a déjà demandé le poids une fois
function reclame(i, champ, dit) {
  openNext = i; expandedIndex = i; fermeCorrection(); notingSet = null;
  renderLiveExercises();
  const c = document.getElementById(champ + "-" + i), b = c && c.closest(".stepper"); if (!b) return;
  b.classList.add("attend");
  const mot = b.querySelector(".ch-mot span"); if (mot) mot.textContent = dit;
  c.addEventListener("input", () => b.classList.remove("attend"), { once: true });
  const dite = document.getElementById("cb-sum-" + i); if (dite && champ !== "poids") dite.textContent = champ === "temps" ? "Il manque le temps" : "Il manque les répétitions";
  refuse(document.querySelector(`.cb[data-check="${i}"]`)?.closest(".cb-row"));
  b.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function cocherSerie(i) {
  const ex = live.exercises[i];
  const statique = estStatique(ex);
  const champ = document.getElementById((statique ? "temps-" : "reps-") + i);
  const chronoEnCours = statique && holdEnCours(i);
  /* Un exercice avec charge (barre, haltères, machine, poulie) dont le poids est vide : on le demande
     d'abord. Sinon un débutant valide « au poids du corps » sans le savoir et sa progression ne
     s'enregistre jamais. S'il ne règle rien, le tap suivant valide tel quel. */
  const poidsChamp = document.getElementById("poids-" + i);
  const defExo = allExercisesForUI().find(e => e.id === ex.exId);
  const chargee = !!defExo && ["barre", "halteres", "machine", "poulie"].includes(defExo.materiel) && !statique;
  if (chargee && poidsChamp && poidsChamp.value === "" && !sansChargeOk.has(ex)) {
    sansChargeOk.add(ex);
    reclame(i, "poids", "Choisis ta charge, puis coche");
    return;
  }
  if (!chronoEnCours && !(champ && parseInt(champ.value, 10) > 0)) {
    reclame(i, statique ? "temps" : "reps");
    return;
  }
  validateSet(i);
}

/* Régler une série : la barre qui se charge et la règle graduée (js/seance-ici.js les monte dans `.charge`), puis
   les répétitions. LES <input> RESTENT LA SOURCE DE VÉRITÉ : validateSet et le plein écran les lisent par leur id,
   les boutons ± et la règle ne font qu'écrire dedans. En lecture seule : les toucher ouvre le pavé numérique, pour
   une valeur exacte. `id(champ)` : « poids-0 » pour la prochaine série, « ed-poids » pour une série corrigée. */
function reglagesHtml(ex, statique, id, v, sansRir) {
  const def = allExercisesForUI().find(e => e.id === ex.exId), lest = statique || (!!def && def.materiel === "poids-du-corps");
  const unite = enLb() ? "livres" : "kilogrammes", pas = pasPoids(ex.exId);
  const compteur = (champ, nom, mot, val, pasC, min, moins, enPlus, vide = "") => `
        <div class="stepper" data-step="${pasC}" data-min="${min}">
          <button type="button" class="step-btn" data-target="${id(champ)}" data-delta="-1" aria-label="${moins}">−</button>
          <label class="st-val"><input type="number" inputmode="none" readonly min="${min}" step="1" placeholder="${esc(vide)}" id="${id(champ)}" class="set-input" aria-label="${nom}" value="${val ?? ""}"><span aria-hidden="true">${mot}</span></label>
          <button type="button" class="step-btn" data-target="${id(champ)}" data-delta="1" aria-label="${enPlus}">+</button>
        </div>`;
  const charge = `
        <div class="stepper charge" data-step="${pas}" data-min="0" data-charge="${id("poids")}" data-exid="${esc(ex.exId)}"${lest ? " data-lest" : ""}>
          <div class="ch-haut"><div class="ch-barre" aria-hidden="true"></div>
            <label class="ch-val"><input type="number" inputmode="none" readonly min="0" step="0.5" placeholder="${lest ? "Lest" : "Poids"}" id="${id("poids")}" class="set-input" aria-label="${lest ? "Lest" : "Poids"} en ${unite}" value="${versAff(v.poids) ?? ""}"><span aria-hidden="true">${uPoids()}</span></label></div>
          <p class="ch-mot"><span></span><button type="button" class="step-pas" data-exid="${esc(ex.exId)}" aria-label="Changer le pas du poids">±${fmtNb(pas)}</button></p>
          <button type="button" class="step-btn" data-target="${id("poids")}" data-delta="-1" aria-label="${lest ? "Retirer du lest" : "Retirer du poids"}">−</button>
          <div class="ch-regle"></div>
          <button type="button" class="step-btn" data-target="${id("poids")}" data-delta="1" aria-label="${lest ? "Ajouter du lest" : "Ajouter du poids"}">+</button>
        </div>`;
  const effort = statique
    ? compteur("temps", "Temps de maintien en secondes", "secondes", v.secondes, 5, 1, "Cinq secondes de moins", "Cinq secondes de plus")
    : compteur("reps", "Répétitions", "reps", v.reps, 1, 1, "Une répétition de moins", "Une répétition de plus")
      + (sansRir ? "" : compteur("rir", "Répétitions en réserve : combien tu aurais pu en faire de plus", "en réserve", v.rir, 1, 0, "Une répétition en réserve de moins", "Une répétition en réserve de plus", ex.rir || "?"));
  return `<div class="set-form">${lest ? "" : charge}<div class="st-rang">${effort}</div>${lest ? charge : ""}</div>`;
}

/* Réglages de la PROCHAINE série et rappel de la dernière fois, sous sa ligne. Repliés, ils restent dans la page. */
function formulaireProchaine(ex, i, statique, pre) {
  const mem = ex.paliers ? null : recallSet(memoCle(ex), ex.sets.length);
  const avant = !mem ? "" : statique
    ? (mem.secondes != null ? `<strong>${fmtSec(mem.secondes)}</strong>${mem.poids != null ? `, ${fmtPoids(mem.poids)}` : ""}` : "")
    : `<strong>${mem.poids != null ? fmtPoids(mem.poids) + " × " : ""}${mem.reps ?? "?"}</strong>${mem.rir != null ? `, ${mem.rir} en réserve` : ""}`;
  return `${avant ? `<p class="last-hint">Dernière fois : ${avant}</p>` : ""}${reglagesHtml(ex, statique, c => c + "-" + i, pre)}`;
}

/* Corriger une série (ou un échauffement) DÉJÀ validée, sous sa ligne. Chaque changement s'applique tout de suite,
   la ligne le montre ; à la fermeture, « Annuler » remet la série d'avant (fermeCorrection). */
function correctionHtml(ex, j, statique, ech) {
  const s = (ech ? ex.echauffements : ex.sets)[j];
  return `${reglagesHtml(ex, statique, c => "ed-" + c, s, ech)}
      <div class="ed-bas"><span class="set-sub-line">${s.restAfter != null ? `Repos pris : ${fmtSec(s.restAfter)}` : ""}</span>
        <button type="button" class="btn btn-primary btn-sm set-edit-ok">OK</button></div>`;
}
/* La note d'une série : quelques mots d'un tap, ou les siens. */
function noteHtml(i, j, valeur) {
  return `<input type="text" id="note-input" maxlength="${NOTE_MAX}" class="set-note-input" enterkeyhint="done" autocomplete="off"
        placeholder="Genou ok, aidé sur la fin" value="${esc(valeur || "")}" aria-label="Note de la série ${j + 1}">
      <div class="note-suggests">${NOTE_RAPIDES.map(t => `<button type="button" class="chip note-chip">${esc(t)}</button>`).join("")}</div>
      <div class="ed-bas"><button type="button" class="btn btn-ghost btn-sm note-cancel">Fermer</button>
        <button type="button" class="btn btn-primary btn-sm note-save" data-i="${i}" data-j="${j}">Garder la note</button></div>`;
}

/* ---------- Aperçu du mouvement, dans la carte de l'exercice ----------
   Pendant une série on regarde l'écran entre deux efforts : le schéma
   animé de l'exercice y est donc rendu DANS la carte ouverte, au-dessus
   du formulaire, sans passer par la fiche. Seule la carte dépliée en
   porte un : un schéma animé par exercice de la liste, c'est autant
   d'animations qui tournent pour rien. Le choix « afficher / masquer »
   est mémorisé, parce qu'un écran de téléphone est petit et que
   certains préfèrent récupérer la place. */
const APERCU_KEY = "gymcoach.apercu";
function apercuOn() {
  try { return localStorage.getItem(APERCU_KEY) !== "0"; } catch { return true; }
}
function apercuHtml(ex) {
  if (typeof motionSVG !== "function") return "";
  const def = allExercisesForUI().find(e => e.id === ex.exId);
  if (!def) return "";
  const on = apercuOn();
  let fig = "";
  if (on) {
    /* Le schéma animé seulement : la seconde vue statique, quand elle
       existe, reste dans la fiche — ici elle doublerait la hauteur. */
    const tmp = document.createElement("div");
    tmp.innerHTML = motionSVG(def);
    tmp.querySelectorAll(".motion-statique").forEach(n => n.remove());
    fig = tmp.innerHTML;
  }
  return `<div class="live-apercu${on ? "" : " live-apercu-off"}">
    <button type="button" class="live-apercu-toggle" aria-expanded="${on}" aria-label="Aperçu du mouvement" title="Aperçu du mouvement">
      <span>${icon("clapper")}</span><span aria-hidden="true">${on ? icon("chevron-up") : icon("chevron-down")}</span>
    </button>
    ${on ? `<div class="live-apercu-fig">${fig}</div>` : ""}
  </div>`;
}

/* Bouton plein écran de l'exercice en cours : « Gratuit » ou diamant pour un compte gratuit (js/premium.js), nu sinon. */
function pleinBoutonHtml(ex, i) {
  const compteGratuit = typeof estPremium === "function" && !estPremium(), offert = compteGratuit && pleinEcranOuvert(ex.exId), reserve = compteGratuit && !offert;
  return `<button class="btn btn-ghost btn-sm ex-plein${offert ? " offert" : ""}" data-i="${i}" title="Plein écran" aria-label="Plein écran${offert ? " (gratuit pour cet exercice)" : reserve ? " (premium)" : ""}">${icon("expand")}${offert ? "<span>Gratuit</span>" : reserve ? `<span class="ex-plein-gem" aria-hidden="true">${icon("gem")}</span>` : ""}</button>`;
}

function renderLiveExercises() {
  document.getElementById("live-cycle").innerHTML = cycleBandeauHtml();
  if (!warmupOn()) renderWarmupBand();                      // la ligne « sans échauffement » s'en va à la première série
  if (live.exercises.length === 0) {
    elLiveExercises.innerHTML = `<div class="card empty-live">
      <p>Ta séance est vide pour l'instant : ajoute ton premier exercice pour commencer.</p>
    </div>`;
    updateProgress();
    if (typeof peRefresh === "function") peRefresh();
    return;
  }

  // accordéon : un seul exercice déplié — celui en cours par défaut
  if (expandedIndex == null || expandedIndex >= live.exercises.length)
    expandedIndex = live.currentIndex;

  const cartes = live.exercises.map((ex, i) => {
    const isCurrent = i === live.currentIndex;
    /* En réorganisation, TOUT est replié : on déplace en voyant la liste,
       pas en voyant un formulaire de série. */
    const open = !reordering && i === expandedIndex;
    const choisi = reordering && swapSel === ex;
    const p = exerciseProgress(ex);
    // ligne récapitulative de l'exercice replié : séries faites + charges
    /* Mesuré en temps ou en répétitions : la question se pose une fois
       par carte, et décide du tableau, du formulaire et de l'édition. */
    const statique = estStatique(ex);
    const pre = prefillSet(ex);
    const poidsUtilises = [...new Set(ex.sets.map(s => s.poids).filter(v => v != null))];
    /* Un maintien s'y résume par le temps TOTAL tenu : « 3 séries ·
       02:15 tenu » dit quelque chose, « 3 séries » seul ne dit rien. */
    const tempsTotal = ex.sets.reduce((t, x) => t + (x.secondes || 0), 0);
    const recap = !ex.sets.length ? "aucune série"
      : `${ex.sets.length} série${ex.sets.length > 1 ? "s" : ""}` + (statique
          ? (tempsTotal ? `, ${fmtSec(tempsTotal)} tenu` : "")
          : (poidsUtilises.length ? " à " + poidsUtilises.slice(0, 4).map(versAff).join(" / ") + " " + uPoids() : ""));
    return `
    <div class="card live-ex ${choisi ? "reorder-sel" : ""} ${isCurrent ? "live-ex-current" : ""} ${open ? "live-ex-open" : "live-ex-collapsed"} ${p.fini ? "live-ex-done" : ""}" data-i="${i}">
      <button type="button" class="live-ex-head" data-toggle="${i}" aria-expanded="${open}">
        <div class="live-ex-id">
          <h3>${esc(ex.nom)}</h3>
          <p class="day-focus live-ex-sub">
            ${[LABELS.groupes[ex.groupe], ex.target && esc(ex.target), ex.rir && "RIR " + esc(ex.rir), ex.restSec + " s"].filter(Boolean).join(", ")}
          </p>
          ${ex.tempo ? `<p class="day-focus live-ex-tempo">Tempo : ${esc(ex.tempo)}</p>` : ""}
          ${ex.noteProg ? `<p class="day-focus live-ex-tempo">${esc(ex.noteProg)}</p>` : ""}
          <p class="day-focus live-ex-recap">${esc(recap)}</p>
        </div>
        <div class="live-ex-right">
          <span class="ex-sets ${p.fini ? "ex-sets-done" : ""}">${p.fini ? icon("tick") : esc(p.texte)}</span>
          <span class="ex-chrono" id="ex-chrono-${i}">${fmtClock(exerciseElapsed(ex))}</span>
          
          <span class="live-ex-chev" aria-hidden="true">${icon("chevron-down")}</span>
        </div>
      </button>
      ${reordering ? moveStrip(i) : ""}

      <div class="live-ex-body"><div class="live-ex-body-inner">
      ${open ? apercuHtml(ex) : ""}
      <div class="live-ex-tools">
        <button class="btn btn-ghost btn-sm ex-fiche" data-exid="${esc(ex.exId)}" title="Fiche" aria-label="Fiche de l'exercice">${icon("book")}</button>
        ${isCurrent ? pleinBoutonHtml(ex, i) : ""}
        ${live.exercises.length > 1 ? `<button class="btn btn-ghost btn-sm ex-move" type="button" title="Ordre" aria-label="Changer l'ordre">${icon("arrows-v")}</button>` : ""}
        <button class="btn btn-ghost btn-sm swap-ex" data-i="${i}" aria-expanded="${swapOuvert === ex}" title="Remplacer par une alternative" aria-label="Remplacer par une alternative">${icon("swap")}</button>
        <button class="btn btn-danger-ghost btn-sm remove-ex" data-i="${i}" title="Retirer l'exercice" aria-label="Retirer l'exercice">${icon("trash")}</button>
        ${isCurrent ? "" : `<button class="btn btn-ghost btn-sm set-current" data-i="${i}" title="Passer à cet exercice" aria-label="Passer à cet exercice">${icon("play")}</button>`}
      </div>

      ${open ? remplacerHtml(ex, i) : ""}
      ${open ? cycleConseilHtml(ex, i) : ""}
      ${open ? lieuLigneHtml(ex, i) : ""}

      ${casesHtml(ex, i, statique, p, pre)}

      ${statique ? `
      <!-- CHRONO DE MAINTIEN. On ne demande pas à quelqu'un en gainage
           de compter dans sa tête : le bouton tient le compte, et se
           contente de remplir le champ en s'arrêtant. Il reste visible
           hors du détail : c'est lui, pas un formulaire, qui sert ici. -->
      <div class="hold-bloc${holdEnCours(i) ? " on" : ""}">
        <span class="hold-val" id="hold-val-${i}">${fmtSec(holdEnCours(i) ? holdSecondes() : 0)}</span>
        <button type="button" class="btn ${holdEnCours(i) ? "btn-danger-ghost" : "btn-primary"} hold-go" data-i="${i}">
          ${holdEnCours(i) ? icon("stop") + " Arrêter" : icon("play") + " Démarrer le maintien"}
        </button>
      </div>` : ""}

      </div></div><!-- /live-ex-body -->
    </div>`;
  });
  const plume = document.activeElement && document.activeElement.id === "note-input" ? document.activeElement.selectionStart : null;
  elLiveExercises.innerHTML = ssAssemble(cartes);
  if (typeof peRefresh === "function") peRefresh();   // le plein écran relit ces champs

  /* Accordéon : ouvrir un exercice replie les autres (point 3) */
  elLiveExercises.querySelectorAll(".live-ex-head").forEach(head =>
    head.addEventListener("click", () => {
      const i = parseInt(head.dataset.toggle, 10);
      if (Date.now() - dernierGeste < 450) return;      // fin d'un glisser ou d'un appui long
      if (reordering) { toucheEchange(i); return; }
      expandedIndex = (expandedIndex === i) ? -1 : i;   // re-tap = tout replier
      renderLiveExercises();
    }));

  elLiveExercises.querySelectorAll(".step-btn").forEach(btn =>
    btn.addEventListener("click", () => stepValue(btn)));

  elLiveExercises.querySelectorAll(".hold-go").forEach(b =>
    b.addEventListener("click", () => {
      const i = parseInt(b.dataset.i, 10);
      holdEnCours(i) ? arreterHold() : demarrerHold(i);
    }));

  elLiveExercises.querySelectorAll(".cb[data-check]").forEach(btn =>
    btn.addEventListener("click", () => cocherSerie(+btn.dataset.check)));
  elLiveExercises.querySelectorAll(".cb[data-undo-i]").forEach(btn =>
    btn.addEventListener("click", () => unvalidateSet(+btn.dataset.undoI, +btn.dataset.undoJ)));
  elLiveExercises.querySelectorAll(".cb[data-undo-w-i]").forEach(btn =>
    btn.addEventListener("click", () => retireEchauffement(+btn.dataset.undoWI, +btn.dataset.undoWK)));
  elLiveExercises.querySelectorAll(".cb-nb-btn").forEach(btn =>
    btn.addEventListener("click", () => changerNbSeries(+btn.dataset.i, +btn.dataset.nb)));
  elLiveExercises.querySelectorAll(".cb-fin").forEach(btn =>
    btn.addEventListener("click", () => validerExercice(+btn.dataset.fin)));
  elLiveExercises.querySelectorAll(".cb-bonus").forEach(btn =>
    btn.addEventListener("click", () => { bonusRows.add(live.exercises[+btn.dataset.bonus]); renderLiveExercises(); }));
  elLiveExercises.querySelectorAll(".cb-main[data-open-w-i]").forEach(btn =>
    btn.addEventListener("click", () => ouvreCorrection(+btn.dataset.openWI, +btn.dataset.openWK, true)));
  elLiveExercises.querySelectorAll(".cb-main[data-open-i]").forEach(btn =>
    btn.addEventListener("click", () => {
      const i = +btn.dataset.openI, j = +btn.dataset.openJ;
      if (j < live.exercises[i].sets.length) { ouvreCorrection(i, j); return; }        // série validée : on la corrige
      fermeCorrection();                                                                // prochaine série : on la règle
      openNext = openNext === i ? -1 : i; notingSet = null;
      renderLiveExercises();
    }));
  elLiveExercises.querySelectorAll(".set-edit-ok").forEach(b =>
    b.addEventListener("click", () => { fermeCorrection(); renderLiveExercises(); }));
  /* La ligne de la prochaine série annonce ce qu'un tap va enregistrer :
     elle suit donc les champs quand on les modifie dans le détail. */
  live.exercises.forEach((ex, i) => {
    const out = document.getElementById("cb-sum-" + i);
    if (!out) return;
    const st = estStatique(ex);
    const maj = () => {
      const g = id => { const el = document.getElementById(id + i); return el && el.value !== "" ? parseFloat(el.value) : null; };
      out.textContent = resumeSerie(st, versKg(g("poids-")), g("reps-"), g("temps-"), g("rir-"));
    };
    ["poids-", "reps-", "temps-", "rir-"].forEach(id => {
      const el = document.getElementById(id + i); if (el) el.addEventListener("input", maj);
    });
  });
  elLiveExercises.querySelectorAll(".set-current, .go-next").forEach(btn =>
    btn.addEventListener("click", e => {
      e.stopPropagation();                       // ne pas replier via l'en-tête
      setCurrentExercise(parseInt(btn.dataset.i, 10));
    }));
  elLiveExercises.querySelectorAll(".ex-move").forEach(btn =>
    btn.addEventListener("click", e => {
      e.stopPropagation();
      reorderStart();
      const bar = document.getElementById("reorder-bar");
      if (bar) bar.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }));
  elLiveExercises.querySelectorAll(".live-apercu-toggle").forEach(btn =>
    btn.addEventListener("click", () => {
      try { localStorage.setItem(APERCU_KEY, apercuOn() ? "0" : "1"); } catch {}
      renderLiveExercises();
    }));
  elLiveExercises.querySelectorAll(".remove-ex").forEach(btn =>
    btn.addEventListener("click", () => removeExercise(parseInt(btn.dataset.i, 10))));
  elLiveExercises.querySelectorAll(".swap-ex").forEach(btn =>
    btn.addEventListener("click", () => swapExercise(parseInt(btn.dataset.i, 10))));
  elLiveExercises.querySelectorAll(".ex-fiche").forEach(btn =>
    btn.addEventListener("click", () => openExercise(btn.dataset.exid)));
  elLiveExercises.querySelectorAll("[data-note-i]").forEach(btn =>
    btn.addEventListener("click", () => openSetNote(+btn.dataset.noteI, +btn.dataset.noteJ)));
  elLiveExercises.querySelectorAll(".note-save").forEach(btn =>
    btn.addEventListener("click", () => saveSetNote(+btn.dataset.i, +btn.dataset.j)));
  elLiveExercises.querySelectorAll(".note-cancel").forEach(btn =>
    btn.addEventListener("click", () => { notingSet = null; renderLiveExercises(); }));
  const noteInp = document.getElementById("note-input");
  if (noteInp) {
    /* La liste peut se redessiner pendant qu'on écrit (repos passé, série annulée) : le texte et le curseur restent. */
    const garde = () => { if (notingSet) notingSet.texte = noteInp.value; };
    noteInp.addEventListener("input", garde);
    if (plume != null) { noteInp.focus({ preventScroll: true }); noteInp.setSelectionRange(plume, plume); }
    /* Les mots tout prêts s'ajoutent sans ouvrir le clavier. */
    elLiveExercises.querySelectorAll(".note-chip").forEach(chip => chip.addEventListener("click", () => {
      noteInp.value = ((noteInp.value ? noteInp.value.replace(/\s*$/, "") + ", " : "") + chip.textContent.trim()).slice(0, NOTE_MAX); garde();
    }));
    noteInp.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); saveSetNote(notingSet.i, notingSet.j); }
      if (e.key === "Escape") { notingSet = null; renderLiveExercises(); }
    });
  }

  /* Flèches de réorganisation. Elles vivent HORS du bouton d'en-tête —
     un bouton dans un bouton n'est pas du HTML valide — mais un clic qui
     remonterait jusqu'à la carte replierait l'accordéon au passage. */
  elLiveExercises.classList.toggle("reordering", reordering);
  elLiveExercises.querySelectorAll(".mv").forEach(btn =>
    btn.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      const i = +btn.dataset.i, d = +btn.dataset.dir;
      btn.dataset.mv === "in" ? moveInGroup(i, d) : moveBlock(i, d);
    }));

  elLiveExercises.querySelectorAll(".ss-break").forEach(btn =>
    btn.addEventListener("click", () => ssBreak(btn.dataset.ss)));
  elLiveExercises.querySelectorAll(".ss-memo").forEach(btn =>
    btn.addEventListener("click", () =>
      ssIsRemembered(btn.dataset.ss) ? ssForget(btn.dataset.ss) : ssRemember(btn.dataset.ss)));

  /* Mode appairage : les cartes deviennent des cibles de sélection.
     On capture le clic AVANT l'accordéon pour ne pas déplier au passage. */
  if (ssPicking) {
    elLiveExercises.classList.add("ss-picking");
    elLiveExercises.querySelectorAll(".live-ex").forEach(carte => {
      const i = parseInt(carte.dataset.i, 10);
      if (ssPickFirst === i) carte.classList.add("ss-sel");
      carte.addEventListener("click", e => {
        e.preventDefault(); e.stopPropagation();
        ssPickTap(i);
      }, true);
    });
  } else {
    elLiveExercises.classList.remove("ss-picking");
  }

  if (typeof seanceIci === "function") seanceIci();             // barre qui se charge, règle, repos (js/seance-ici.js)
  updateProgress();
}

/* Corriger une série déjà validée. Le volume, les stats et les records sont recalculés depuis l'historique, donc
   corriger la série suffit : rien n'est stocké en double. */
let avantCorrection = null, corrigeMin = 0;        // la série telle qu'elle était à l'ouverture
const serieDe = (ex, j, ech) => ((ech ? ex.echauffements : ex.sets) || [])[j];
function ouvreCorrection(i, j, ech) {
  const deja = editingSet && editingSet.i === i && editingSet.j === j && !!editingSet.w === !!ech;
  fermeCorrection();
  const ex = live.exercises[i], s = serieDe(ex, j, ech);
  if (!deja && s) { editingSet = ech ? { i, j, w: true } : { i, j }; avantCorrection = { ex, s, copie: { ...s } }; }
  openNext = -1; notingSet = null;
  renderLiveExercises();
}
/* Appelé à chaque changement d'un champ « ed-… ». Un champ vide garde la valeur d'avant. */
function corrigeSerie() {
  const ex = live && editingSet && live.exercises[editingSet.i], s = ex && serieDe(ex, editingSet.j, editingSet.w); if (!s) return;
  const statique = estStatique(ex), lu = c => { const e = document.getElementById("ed-" + c), v = e ? parseFloat(e.value) : NaN; return Number.isFinite(v) ? v : null; };
  const effort = lu(statique ? "temps" : "reps"), kg = versKg(lu("poids"));
  if (effort >= 1 && effort <= (statique ? 36000 : 500)) s[statique ? "secondes" : "reps"] = Math.round(effort);
  if (kg == null || (kg >= 0 && kg <= 1000)) s.poids = kg;
  if (!editingSet.w) { if (!statique) s.rir = lu("rir"); s.editedAt = Date.now(); }
  const ligne = document.getElementById("ed-sum");
  if (ligne) ligne.textContent = resumeSerie(statique, s.poids, s.reps, s.secondes, s.rir);
  clearTimeout(corrigeMin); corrigeMin = setTimeout(() => { if (live) { recaleMemoire(ex); saveLive(); tick(); } }, 250);
}
function fermeCorrection() {
  const e = editingSet, a = avantCorrection; editingSet = null; avantCorrection = null;
  if (!e || !a || !live) return;
  clearTimeout(corrigeMin); recaleMemoire(a.ex); saveLive();
  if (!["poids", "reps", "secondes", "rir"].some(k => (a.s[k] ?? null) !== (a.copie[k] ?? null))) return;
  const seance = live;
  annulable(`${e.w ? "Échauffement" : "Série"} ${e.j + 1} : ${resumeSerie(estStatique(a.ex), a.s.poids, a.s.reps, a.s.secondes, null)}.`, () => {
    if (live !== seance) return;
    for (const k of Object.keys(a.s)) delete a.s[k];
    Object.assign(a.s, a.copie); recaleMemoire(a.ex); saveLive(); renderLiveExercises(); tick();
  });
}
/* La mémoire des charges se recale sur les séries restantes. */
function recaleMemoire(ex) { ex.sets.forEach((s, k) => rememberSet(memoCle(ex), k, s.poids, s.reps, s.rir, s.secondes)); }
elLiveExercises.addEventListener("input", e => { if (/^ed-(poids|reps|rir|temps)$/.test(e.target.id)) corrigeSerie(); });

/* Retirer une série (erreur de saisie, série non faite) : fait tout de suite, « Annuler » la remet à sa place. */
const ligneSerie = (quoi, i, j) => document.querySelector(`.cb-row[data-ligne="${quoi}"][data-i="${i}"][data-j="${j}"]`);
function unvalidateSet(i, j, k) {
  const ex = live.exercises[i], serie = ex && ex.sets[j], seance = live;
  if (!serie) return;
  editingSet = null; avantCorrection = null;
  ex.sets.splice(j, 1);
  /* Le repos parti de cette série s'arrête avec elle ; parti d'une série suivante, il la suit. */
  let repos = null;
  if (rest && restEx === ex) {
    if (rest.setRef.setIndex === j) { repos = rest; coupeRepos(); } else if (rest.setRef.setIndex > j) rest.setRef.setIndex--;
  }
  recaleMemoire(ex); saveLive(); renderLiveExercises(); tick();
  annulable(`Série ${j + 1} retirée.`, () => {
    if (live !== seance || !live.exercises.includes(ex)) return;
    ex.sets.splice(Math.min(j, ex.sets.length), 0, serie);
    if (rest && restEx === ex && rest.setRef.setIndex >= j) rest.setRef.setIndex++;
    if (repos && !rest) reprendRepos(repos, ex);
    recaleMemoire(ex); saveLive(); renderLiveExercises(); tick(); k?.recolle(ligneSerie("serie", i, j));
  });
}
function retireEchauffement(i, k) {
  const ex = live.exercises[i], w = ex && ex.echauffements && ex.echauffements[k], seance = live;
  if (!w) return;
  editingSet = null; avantCorrection = null;
  ex.echauffements.splice(k, 1); saveLive(); renderLiveExercises();
  annulable(`Échauffement ${k + 1} retiré.`, () => {
    if (live !== seance || !live.exercises.includes(ex)) return;
    ex.echauffements.splice(Math.min(k, ex.echauffements.length), 0, w); saveLive(); renderLiveExercises();
  });
}
/* Le type d'une série validée, ou de la prochaine. Le même, choisi deux fois, redevient « normale ». */
function typeSerie(i, j, type) {
  const ex = live.exercises[i], s = ex.sets[j];
  if (s) { if (s.type === type) delete s.type; else s.type = type; }
  else ex.typeProchaine = ex.typeProchaine === type ? null : type;
  saveLive(); renderLiveExercises();
}

function setCurrentExercise(i) {
  const now = Date.now();
  const prev = live.exercises[live.currentIndex];
  if (prev && prev.startedAt && !prev.endedAt) prev.endedAt = now;
  live.currentIndex = i;
  const ex = live.exercises[i];
  if (!ex.startedAt) ex.startedAt = now;
  else ex.endedAt = null; // on y revient : le chrono repart
  expandedIndex = i;      // l'exercice précédent se replie tout seul (point 3)
  saveLive();
  renderLiveExercises();
}

/* L'exercice en cours, celui qui est ouvert et le maintien se retrouvent par référence : retirer celui d'avant
   ne donne plus la main au voisin. */
function sansPerdreLeFil(changer) {
  const e = live.exercises, courant = e[live.currentIndex], ouvert = e[expandedIndex], tenu = live.holdStart ? e[live.holdIndex] : null, avant = live.currentIndex;
  changer();
  const ou = x => live.exercises.indexOf(x), n = live.exercises.length;
  live.currentIndex = ou(courant) >= 0 ? ou(courant) : Math.min(Math.max(avant, 0), n - 1);
  expandedIndex = ou(ouvert) >= 0 ? ou(ouvert) : live.currentIndex;
  if (tenu) { if (ou(tenu) >= 0) live.holdIndex = ou(tenu); else { live.holdStart = null; live.holdIndex = null; } }
  editingSet = null; avantCorrection = null; notingSet = null; openNext = -1;
  saveLive(); renderLiveExercises(); tick();
}
function removeExercise(i) {
  const ex = live.exercises[i], seance = live, gid = ex && ex.ss; if (!ex) return;
  const paire = gid ? ssMembers(gid).map(k => live.exercises[k]) : [], repos = rest && restEx === ex ? rest : null, enCours = live.currentIndex === i;
  if (repos) coupeRepos();
  const carte = () => document.querySelector(`.live-ex[data-i="${live.exercises.indexOf(ex)}"]`), cartes = () => [...elLiveExercises.querySelectorAll(".live-ex")];
  glisse(carte(), cartes);
  sansPerdreLeFil(() => { live.exercises.splice(i, 1); ssCleanup(); });
  annulable(ex.sets.length ? `« ${ex.nom} » retiré avec ses ${ex.sets.length} série${ex.sets.length > 1 ? "s" : ""}.` : `« ${ex.nom} » retiré.`, () => {
    if (live !== seance || live.exercises.includes(ex)) return;
    const revient = glisseRetour(cartes);
    sansPerdreLeFil(() => {
      live.exercises.splice(Math.min(i, live.exercises.length), 0, ex);
      paire.forEach(e => { if (live.exercises.includes(e)) e.ss = gid; }); ssCleanup();
    });
    if (enCours) live.currentIndex = expandedIndex = live.exercises.indexOf(ex);
    if (repos && !rest) reprendRepos(repos, ex);
    if (enCours || repos) { saveLive(); renderLiveExercises(); tick(); }
    revient(carte());
  });
}

/* Remplacer un exercice : la liste s'ouvre dans sa carte. On choisit parmi SES alternatives enregistrées, les
   suggestions de l'app, ou n'importe quel exercice de la bibliothèque (banc pris : on cherche autre chose de
   similaire). Si des séries sont déjà validées, le nouvel exercice est ajouté à la suite pour ne pas fausser
   l'historique et les records. */
let swapOuvert = null;                       // l'exercice dont la liste de remplacement est ouverte
function remplacantsDe(cur) {
  const biblio = allExercisesForUI(), ref = biblio.find(e => e.id === cur.exId) || cur, dans = new Set(live.exercises.map(e => e.exId));
  const miennes = [...new Set([...(cur.alts || []), ...(cur.remplace ? [cur.remplace.id] : [])])]
    .map(id => biblio.find(e => e.id === id)).filter(e => e && !dans.has(e.id));
  const vues = new Set(miennes.map(e => e.id));
  return { miennes, suggerees: findAlternatives(ref, 6).filter(a => !dans.has(a.id) && !vues.has(a.id)).slice(0, 4) };
}
function remplacerHtml(ex, i) {
  if (swapOuvert !== ex) return "";
  const { miennes, suggerees } = remplacantsDe(ex);
  const rang = (titre, l) => l.length ? `<p class="lr-titre">${titre}</p>${l.map(e => `<button type="button" class="picker-item rem-item" data-rem="${esc(e.id)}" data-i="${i}"><span>${esc(e.nom)}</span><span class="tag">${esc(LABELS.materiel[e.materiel] || "")}</span></button>`).join("")}` : "";
  return `<div class="live-remplace">${rang("Tes alternatives", miennes)}${rang(ex.sets.length ? "À faire ensuite à la place" : "À faire à la place", suggerees)}
        <button type="button" class="btn btn-ghost btn-sm rem-chercher" data-i="${i}">${icon("search")} Chercher un autre exercice</button></div>`;
}
function swapExercise(i) {
  const cur = live.exercises[i]; if (!cur) return;
  swapOuvert = swapOuvert === cur ? null : cur;
  renderLiveExercises();
}
elLiveExercises.addEventListener("click", e => {
  const b = e.target.closest("[data-rem], .rem-chercher"); if (!b || !live) return;
  const i = +b.dataset.i;
  if (b.dataset.rem) appliquerRemplacement(i, allExercisesForUI().find(x => x.id === b.dataset.rem));
  else openPicker(x => appliquerRemplacement(i, x));
});

function appliquerRemplacement(i, alt) {
  const cur = live.exercises[i], seance = live;
  if (!cur || !alt) return;
  if (live.exercises.some(e => e.exId === alt.id)) { toast(`« ${alt.nom} » est déjà dans la séance.`, 3000); return; }
  const fresh = newLiveExercise(alt, cur.paliers ? `${cur.paliers.length} × ${cur.paliers[cur.paliers.length - 1].r}` : cur.target, null, cur.rir, cur.tempo);
  /* On retient l'exercice d'origine : c'est lui qui, à la fin, permettra de proposer d'enregistrer
     le remplaçant dans le programme. */
  fresh.remplace = cur.remplace || { id: cur.exId, nom: cur.nom };
  if (cur.alts) fresh.alts = cur.alts;
  if (cur.targetAvant) fresh.targetAvant = cur.targetAvant;
  const suite = cur.sets.length > 0, enCours = live.currentIndex === i;
  swapOuvert = null;
  sansPerdreLeFil(() => { live.exercises.splice(suite ? i + 1 : i, suite ? 0 : 1, fresh); });
  annulable(suite ? `« ${alt.nom} » ajouté juste après.` : `« ${cur.nom} » devient « ${alt.nom} ».`, () => {
    const k = live === seance ? live.exercises.indexOf(fresh) : -1; if (k < 0) return;
    if (fresh.sets.length) { toast(`« ${alt.nom} » a déjà des séries : il reste.`, 3500); return; }
    sansPerdreLeFil(() => { suite ? live.exercises.splice(k, 1) : live.exercises.splice(k, 1, cur); });
    if (enCours && !suite) { live.currentIndex = expandedIndex = live.exercises.indexOf(cur); saveLive(); renderLiveExercises(); }
  });
}

/* ---------- Point 2 · NOTES DE SÉRIE ----------
   Une série ne dit que des chiffres. « 85 kg × 5 » ne distingue pas la
   série propre de celle où le partenaire a tiré sur les deux dernières
   répétitions — et c'est pourtant la différence qui compte quand on
   relit sa séance trois semaines plus tard.

   La note est COURTE par construction : 100 caractères, et six
   suggestions d'un tap qui couvrent les cas fréquents. Une note qu'on
   met dix secondes à écrire entre deux séries ne sera jamais écrite. */
const NOTE_MAX = 100;
const NOTE_RAPIDES = ["difficile", "très facile", "aidé sur la fin",
                      "bien contrôlé", "technique compromise", "distrait"];
let notingSet = null;   // { i, j, texte } : la série dont on édite la note, et ce qui est déjà tapé

/* `j` = nombre de séries faites : la note attend la prochaine série et part avec elle. */
function openSetNote(i, j) {
  fermeCorrection();                 // les deux éditions s'excluent
  notingSet = { i, j }; openNext = -1;
  expandedIndex = i;
  renderLiveExercises();
  const inp = document.getElementById("note-input");
  if (inp && matchMedia("(hover: hover)").matches) { inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); }
}
function noteSerie(ex, j, texte) {
  const t = String(texte || "").trim().slice(0, NOTE_MAX);
  if (ex.sets[j]) ex.sets[j].note = t; else if (t) ex.noteProchaine = t; else delete ex.noteProchaine;
  saveLive();
}
function saveSetNote(i, j) {
  const inp = document.getElementById("note-input"), ex = live && live.exercises[i];
  if (!inp || !ex) return;
  noteSerie(ex, j, inp.value);
  notingSet = null;
  renderLiveExercises();
}

/* ---------- Point 2B · RÉCAPITULATIF AUTOMATIQUE ----------
   Le récap ne devine RIEN. Il ne lit que les notes réellement écrites,
   les range par thème, et rend la synthèse en français. S'il n'y a pas
   de note, il le dit au lieu d'inventer un ressenti.

   La détection est volontairement faite sur des RACINES et sans
   accents : « aidé », « aide », « aidée » tombent toutes sur « aid ».
   Une négation simple est reconnue (« pas difficile ») parce qu'elle
   inverserait complètement le sens. */
const NOTE_THEMES = [
  { cle: "aide",    sig: "~", racines: ["aid", "assist", "spot", "partenaire", "soutenu"],
    un: "une série avec aide", pl: "séries avec aide" },
  { cle: "dur",     sig: "~", racines: ["difficil", "dur", "galer", "galère", "lourd", "echec", "échec", "limite"],
    un: "une série difficile", pl: "séries difficiles" },
  { cle: "facile",  sig: "+", racines: ["facil", "leger", "léger", "aisé", "aise", "confort"],
    un: "une série facile", pl: "séries faciles" },
  { cle: "propre",  sig: "+", racines: ["control", "contrôl", "propre", "solide", "maitris", "maîtris", "bien"],
    un: "une série bien contrôlée", pl: "séries bien contrôlées" },
  { cle: "tech",    sig: "!", racines: ["technique", "compromis", "degrad", "dégrad", "triche", "triché", "cass", "dos rond"],
    un: "une série à la technique dégradée", pl: "séries à la technique dégradée" },
  { cle: "gene",    sig: "!", racines: ["distrait", "bruit", "interrompu", "derang", "dérang", "attente", "occupe", "occupé", "presse", "pressé"],
    un: "une perturbation", pl: "perturbations" },
  { cle: "douleur", sig: "!", racines: ["douleur", "mal ", "gene", "gêne", "tirail", "pincement", "blocage"],
    un: "une gêne signalée", pl: "gênes signalées" }
];

function sansAccents(t) {
  return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/* Collecte les notes de la séance, avec l'exercice d'où elles viennent. */
function collecteNotes(exercises) {
  const out = [];
  (exercises || []).forEach(ex => (ex.sets || []).forEach((st, j) => {
    if (st.note && st.note.trim())
      out.push({ ex: ex.nom, serie: j + 1, txt: st.note.trim() });
  }));
  return out;
}

function analyseNotes(exercises) {
  const notes = collecteNotes(exercises);
  const total = (exercises || []).reduce((n, ex) => n + (ex.sets || []).length, 0);
  if (!notes.length) {
    return { vide: true, nbNotes: 0, nbSeries: total, points: [],
      texte: "Aucune note prise pendant cette séance. Ajoute une note sur une série "
           + "(bouton ＋ note, sous chaque ligne) pour qu'un récapitulatif apparaisse ici." };
  }
  const compte = {}, exemples = {};
  for (const n of notes) {
    const t = sansAccents(n.txt);
    for (const th of NOTE_THEMES) {
      const trouve = th.racines.some(r => {
        const i = t.indexOf(sansAccents(r));
        if (i < 0) return false;
        /* négation simple : « pas difficile », « sans aide » */
        const avant = t.slice(Math.max(0, i - 12), i);
        return !/\b(pas|sans|aucune?|jamais|plus)\s+\S*\s?$/.test(avant);
      });
      if (!trouve) continue;
      compte[th.cle] = (compte[th.cle] || 0) + 1;
      if (!exemples[th.cle]) exemples[th.cle] = n;
    }
  }
  /* Chaque thème porte SES DEUX libellés, singulier et pluriel. Les
     fabriquer par substitution donnait « 1 série difficiles ». */
  const points = NOTE_THEMES.filter(th => compte[th.cle]).map(th => ({
    sig: th.sig, n: compte[th.cle],
    txt: compte[th.cle] > 1 ? compte[th.cle] + " " + th.pl : th.un,
    ex: exemples[th.cle] ? exemples[th.cle].ex : ""
  }));

  /* Phrase de synthèse : le ton suit ce qui domine, sans surinterpréter. */
  const n = c => compte[c] || 0;
  const bon = n("propre") + n("facile");
  const dur = n("aide") + n("dur");
  const alerte = n("tech") + n("gene") + n("douleur");
  let phrases = [];
  if (bon > dur && bon) phrases.push("Séance bien contrôlée dans l'ensemble.");
  else if (dur > bon && dur) phrases.push("Séance exigeante.");
  else phrases.push("Séance contrastée.");
  if (n("aide")) phrases.push(n("aide") > 1
    ? "Plusieurs séries ont demandé de l'aide en fin de série."
    : "Une série a demandé de l'aide en fin de série.");
  if (n("dur") && !n("aide")) phrases.push("Des séries sont passées près de l'échec.");
  if (n("facile")) phrases.push("Certaines charges sont devenues faciles, de quoi envisager d'augmenter.");
  if (n("gene")) phrases.push(n("gene") > 1 ? "Séance interrompue à plusieurs reprises."
                                            : "Une interruption en cours de séance.");
  if (n("tech")) phrases.push("Attention à la technique sur la fin.");
  if (n("douleur")) phrases.push("Une gêne a été signalée : à surveiller avant la prochaine séance.");
  phrases.push(`${notes.length} note${notes.length > 1 ? "s" : ""} sur ${total} série${total > 1 ? "s" : ""}.`);

  return { vide: false, nbNotes: notes.length, nbSeries: total, points,
           texte: phrases.join(" "), notes };
}

/* ---------- Point 7 · SUPER SETS ----------
   Deux exercices exécutés en paire, sans repos entre eux : A série 1 →
   B série 1 → repos → A série 2 → B série 2 → repos…

   L'appartenance est portée par l'exercice lui-même (`ex.ss`, un
   identifiant de groupe) et NON par une liste d'indices. C'est
   volontaire : retirer, remplacer ou réordonner un exercice décale tous
   les indices, et une liste d'indices deviendrait fausse en silence.
   Une propriété portée par l'objet suit l'objet.

   Le repos du groupe est le PLUS LONG des deux : un super set ne se
   récupère pas plus vite que son exercice le plus exigeant. */
STORAGE_KEYS.supersets = "gymcoach.supersets";

function ssMembers(gid) {
  const out = [];
  if (!gid || !live) return out;
  live.exercises.forEach((e, i) => { if (e.ss === gid) out.push(i); });
  return out;
}

/* Repos partagé : le plus long des membres, pas leur moyenne. */
function ssRest(gid) {
  return ssMembers(gid).reduce((a, i) => Math.max(a, live.exercises[i].restSec || 0), 0);
}

/* Un groupe réduit à un seul membre n'est plus un super set. */
function ssCleanup() {
  const compte = {};
  live.exercises.forEach(e => { if (e.ss) compte[e.ss] = (compte[e.ss] || 0) + 1; });
  live.exercises.forEach(e => { if (e.ss && compte[e.ss] < 2) delete e.ss; });
}

/* Crée le groupe et rend les deux exercices ADJACENTS : « s'enchaînent
   immédiatement » doit être vrai dans la liste comme dans l'exécution. */
function ssCreate(i, j) {
  if (i === j) return;
  const gid = "ss" + Date.now().toString(36);
  const a = live.exercises[i], b = live.exercises[j];
  a.ss = b.ss = gid;
  if (j !== i + 1) {
    live.exercises.splice(j, 1);
    const pos = live.exercises.indexOf(a);
    live.exercises.splice(pos + 1, 0, b);
  }
  live.currentIndex = live.exercises.indexOf(a);
  expandedIndex = live.currentIndex;
  ssCleanup(); saveLive(); renderLiveExercises();
}

function ssBreak(gid) {
  live.exercises.forEach(e => { if (e.ss === gid) delete e.ss; });
  saveLive(); renderLiveExercises();
}

/* Mémorisation : la paire est retenue par identifiants d'exercice et
   réappliquée automatiquement aux séances suivantes. */
function ssRemembered() { return loadJSON(STORAGE_KEYS.supersets, []); }
function ssRemember(gid) {
  const ids = ssMembers(gid).map(i => live.exercises[i].exId);
  if (ids.length < 2) return;
  const all = ssRemembered().filter(p => !(p[0] === ids[0] && p[1] === ids[1]));
  all.push(ids);
  saveJSON(STORAGE_KEYS.supersets, all);
  renderLiveExercises();
}
function ssForget(gid) {
  const ids = ssMembers(gid).map(i => live.exercises[i].exId);
  saveJSON(STORAGE_KEYS.supersets, ssRemembered()
    .filter(p => !(p[0] === ids[0] && p[1] === ids[1])));
  renderLiveExercises();
}
function ssIsRemembered(gid) {
  const ids = ssMembers(gid).map(i => live.exercises[i].exId);
  return ids.length === 2 && ssRemembered().some(p => p[0] === ids[0] && p[1] === ids[1]);
}

/* Réapplique les paires mémorisées au démarrage d'une séance.

   TOUT SE FAIT SUR DES RÉFÉRENCES D'OBJET, jamais sur des indices. Une
   première version manipulait i et j : après avoir retiré B de la liste,
   `live.exercises[i]` ne désignait plus A dès que B se trouvait AVANT lui
   — les indices avaient glissé d'un cran. Résultat, les deux membres
   étaient bien marqués du même groupe mais séparés par un exercice tiers,
   et le super set ne s'enchaînait pas. C'est exactement la raison pour
   laquelle l'appartenance elle-même est portée par l'objet (`ex.ss`) : un
   indice cesse d'être vrai dès qu'on touche à la liste. */
function ssApplyRemembered() {
  if (!live) return;
  for (const [idA, idB] of ssRemembered()) {
    const exA = live.exercises.find(e => e.exId === idA && !e.ss);
    if (!exA) continue;
    const exB = live.exercises.find(e => e !== exA && e.exId === idB && !e.ss);
    if (!exB) continue;
    const gid = "ss" + Math.random().toString(36).slice(2, 8);
    exA.ss = exB.ss = gid;
    live.exercises.splice(live.exercises.indexOf(exB), 1);            // on retire B
    live.exercises.splice(live.exercises.indexOf(exA) + 1, 0, exB);   // juste après A
  }
  ssCleanup();
  if (live.currentIndex < 0 || live.currentIndex >= live.exercises.length)
    live.currentIndex = live.exercises.length ? 0 : -1;
}

/* ---------- Validation d'une série + repos ---------- */
/* Incrémente le champ visé d'un palier.
   Trois précautions qui ne se voient pas mais qui comptent :
   — un champ VIDE ne part pas de zéro mais du pas lui-même (+2,5 kg
     sur un champ vide donne 2,5, pas 0) ;
   — le minimum du groupe est respecté (les reps ne descendent pas
     sous 1, le poids pas sous 0) ;
   — l'arrondi passe par Math.round(x * 100) / 100 : 0.1 + 0.2 vaut
     0.30000000000000004 en flottant, et une charge affichée
     « 42.50000000000001 » aurait fini par arriver. */
function stepValue(btn) {
  const champ = document.getElementById(btn.dataset.target);
  if (!champ) return;
  const grp = btn.closest(".stepper");
  const pas = parseFloat(grp.dataset.step) || 1;
  const min = parseFloat(grp.dataset.min);
  const delta = parseInt(btn.dataset.delta, 10) * pas;
  const actuel = champ.value === "" ? null : parseFloat(champ.value);
  let v = actuel === null || Number.isNaN(actuel)
    ? (delta > 0 ? pas : min)
    : actuel + delta;
  if (Number.isFinite(min)) v = Math.max(min, v);
  const avant = champ.value; champ.value = String(Math.round(v * 100) / 100);
  champ.dispatchEvent(new Event("input", { bubbles: true }));
  rouleChamp(champ, avant, delta);
}

let derniereValidation = 0;
function validateSet(i) {
  /* Un double toucher rapide (iPhone) ne valide qu'une série. */
  const instant = Date.now();
  if (instant - derniereValidation < 700) return;
  const champP = document.getElementById("poids-" + i);
  /* Garde-fous : des valeurs absurdes (poids négatif, 99 999 kg, 5 000 répétitions) fausseraient records et statistiques. */
  const pBrut = champP ? versKg(parseFloat(champP.value)) : NaN;
  if (Number.isFinite(pBrut) && (pBrut < 0 || pBrut > 1000)) { if (typeof toast === "function") toast("Poids : entre 0 et " + fmtPoids(1000, true) + ".", 2500); focusChamp(champP); return; }
  const rChamp = document.getElementById("reps-" + i);
  if (rChamp && rChamp.value !== "" && (parseInt(rChamp.value, 10) > 500)) { if (typeof toast === "function") toast("Répétitions : 500 au maximum.", 2500); focusChamp(rChamp); return; }
  /* Personne ne pense au bouton « échauffement terminé » une barre à
     la main. Valider une série le dit à sa place. */
  if (warmupOn()) endWarmup();
  const ex = live.exercises[i];
  const statique = estStatique(ex);
  const poids = versKg(parseFloat(document.getElementById("poids-" + i).value));
  const rirRaw = (document.getElementById("rir-" + i) || {}).value;
  const rir = rirRaw == null || rirRaw === "" ? null : Math.max(0, parseInt(rirRaw, 10));
  let reps = null, secondes = null;
  if (statique) {
    /* Valider alors que le chrono tourne encore prend le temps en
       cours : personne ne doit avoir à penser à l'arrêter d'abord. */
    if (holdEnCours(i)) {
      secondes = holdSecondes();
      live.holdStart = null; live.holdIndex = null;
    } else {
      secondes = parseInt(document.getElementById("temps-" + i).value, 10);
    }
    if (!secondes || secondes < 1) { reclame(i, "temps"); return; }
  } else {
    reps = parseInt(document.getElementById("reps-" + i).value, 10);
    if (!reps || reps < 1) { reclame(i, "reps"); return; }
  }
  const now = Date.now();
  derniereValidation = now;

  // bascule d'exercice courant + chronos
  if (live.currentIndex !== i) {
    const prev = live.exercises[live.currentIndex];
    if (prev && prev.startedAt && !prev.endedAt) prev.endedAt = now;
    live.currentIndex = i;
  }
  expandedIndex = i;
  if (!ex.startedAt) ex.startedAt = now;
  ex.endedAt = null;

  if (rest) soldeRepos();                       // on enchaîne sans toucher « Passer » : le repos pris est rangé quand même

  /* Échauffement : rangé à part, sans repos ni mémoire de charge. Les valeurs
     tapées sont effacées, la vraie série retrouve ses valeurs habituelles. */
  if (ex.typeProchaine === "echauffement") {
    ex.typeProchaine = null;
    (ex.echauffements = ex.echauffements || []).push({ poids: isNaN(poids) ? null : poids, reps, secondes, doneAt: now });
    const tape = saisieDe(ex); for (const k in tape) if (k.startsWith(ex.sets.length + ":")) delete tape[k];
    openNext = -1;
    vibre([30, 40]);
    const reposW = getReposEchauffement();
    if (reposW > 0) lancerRepos(i, ex, -1, reposW, now, ex.nom + ", échauffement " + ex.echauffements.length + " terminé");
    else { saveLive(); renderLiveExercises(); }
    tick();
    return;
  }
  const set = { poids: isNaN(poids) ? null : poids, reps, rir, secondes, doneAt: now, restAfter: null, note: ex.noteProchaine || "" };
  if (ex.typeProchaine) set.type = ex.typeProchaine;
  ex.typeProchaine = null; delete ex.noteProchaine;
  ex.sets.push(set);
  openNext = -1;
  rememberSet(memoCle(ex), ex.sets.length - 1, set.poids, set.reps, set.rir, set.secondes);
  vibre([30, 40, 70]);       // série validée : deux tapes puis une plus longue, distinctes des pas de valeur (10 à 45 ms)

  /* SUPER SET : tant qu'on n'est pas sur le DERNIER exercice du groupe,
     aucun repos — on bascule directement sur le partenaire. Le repos ne
     s'ouvre qu'une fois la paire bouclée, et il dure le plus long des
     deux repos, pas celui de l'exercice qu'on vient de finir. */
  const membres = ex.ss ? ssMembers(ex.ss) : [];
  const rang = membres.indexOf(i);
  if (membres.length > 1 && rang > -1 && rang < membres.length - 1) {
    const suivant = membres[rang + 1];
    live.currentIndex = suivant;
    expandedIndex = suivant;
    const exSuiv = live.exercises[suivant];
    if (!exSuiv.startedAt) exSuiv.startedAt = now;
    exSuiv.endedAt = null;
    saveLive();
    renderLiveExercises();
    tick();
    return;                       // pas de minuteur : c'est tout l'intérêt
  }

  /* Après un super set, la manche suivante repart sur le PREMIER membre. */
  if (membres.length > 1) { live.currentIndex = membres[0]; expandedIndex = membres[0]; }
  /* Tout est fait : il n'y a plus de série à attendre, donc pas de repos. */
  if (live.exercises.every(e => exerciseProgress(e).fini)) { saveLive(); renderLiveExercises(); tick(); return; }
  const cible = ex.ss ? ssRest(ex.ss) : ex.restSec;
  lancerRepos(i, ex, ex.sets.length - 1, cible, now, ex.ss
    ? "Super set bouclé, repos " + cible + " s"
    : ex.nom + ", série " + ex.sets.length + " terminée");
  tick();
}

/* Lance le repos et redessine la séance. `setIndex` vaut -1 après un échauffement : aucune série n'y range son repos.
   Dans la liste, il se loge sous la série qu'on vient de cocher (js/seance-ici.js) : rien ne recouvre la séance, on
   règle la suivante en soufflant. En plein écran, le grand minuteur s'ouvre comme avant. */
function lancerRepos(i, ex, setIndex, cible, now, titre) {
  rest = { setRef: { exIndex: i, setIndex }, exName: ex.nom, startAt: now, targetSec: cible, beeped: false };
  restEx = ex;
  const grand = typeof pe !== "undefined" && pe.open;
  restMinimized = !grand;
  armeRepos();
  document.getElementById("rest-exercise-name").textContent = titre;
  if (typeof astuceRepos === "function") astuceRepos(ex);          // js/astuces.js
  saveLive();
  renderLiveExercises();
  if (!grand) return;
  /* On laisse l'onde de validation se jouer à l'écran avant que le minuteur ne le recouvre (0,55 s). */
  const ref = rest, delai = typeof estOpale === "function" && estOpale() && typeof opaleOn === "function" && opaleOn() ? 550 : 0;
  if (!delai) elRestOverlay.classList.remove("hidden");
  else setTimeout(() => { if (rest === ref && !restMinimized) elRestOverlay.classList.remove("hidden"); }, delai);
}
/* La notification de reprise et le bip d'arrière-plan : tick() dort quand la page est masquée. */
function armeRepos() {
  if (live && live.pausedAt) return;                                   // séance en pause : la reprise le relancera
  const ref = rest, reste = Math.max(0, ref.targetSec - (nowRef() - ref.startAt) / 1000);
  if (reste > 0 && typeof pushProgrammer === "function") pushProgrammer(Math.max(1, Math.ceil(reste)), ref.exName);
  setTimeout(() => { if (rest === ref && !ref.beeped && nowRef() - ref.startAt >= ref.targetSec * 1000 - 200) { ref.beeped = true; beep(); notifierReprise(ref.exName); } }, reste * 1000 + 100);
}
/* Un repos coupé par une série retirée, qu'on remet : il reprend où il en est, comme si de rien n'était. */
function reprendRepos(r, ex) { rest = r; restEx = ex; restMinimized = true; armeRepos(); }
/* Le repos s'arrête sans rien ranger. */
function coupeRepos() {
  rest = null; restEx = null; restMinimized = false;
  if (typeof pushAnnuler === "function") pushAnnuler();
  elRestOverlay.classList.add("hidden");
}
/* Le repos est fini : sa durée réelle est rangée sur la série qui l'a déclenché. `quand` : l'heure du geste, s'il a été fait
   sur l'écran verrouillé et n'arrive ici qu'au réveil de la page (js/direct.js). */
function soldeRepos(quand = nowRef()) {
  if (!rest) return;
  const s = restEx && restEx.sets[rest.setRef.setIndex];
  if (s) s.restAfter = Math.round((quand - rest.startAt) / 1000);
  coupeRepos();
}
function endRest(quand) {                                            // branchée sur un bouton, elle reçoit un évènement
  if (!rest) return;
  soldeRepos(typeof quand === "number" ? quand : undefined);
  saveLive();
  renderLiveExercises();
}
/* Plus ou moins de repos, sans descendre sous cinq secondes. */
function ajouteRepos(sec, quand = nowRef()) {
  if (!rest) return;
  const reste = rest.targetSec - (quand - rest.startAt) / 1000;
  /* Repos déjà dépassé : « +15 » donne quinze secondes à partir de maintenant, pas quinze de moins de retard. */
  rest.targetSec = sec > 0 && reste < 0 ? Math.round(rest.targetSec - reste + sec) : Math.max(5, rest.targetSec + sec);
  if (rest.targetSec - (nowRef() - rest.startAt) / 1000 > 0) { rest.beeped = false; rest.preavis = 0; }
  armeRepos(); tick();
}

document.getElementById("rest-resume").addEventListener("click", endRest);
/* « Voir la séance » : le grand minuteur se range, le repos continue sous la série. */
document.getElementById("rest-minimize").addEventListener("click", () => {
  restMinimized = true;
  elRestOverlay.classList.add("hidden");
  tick();
});
document.getElementById("rest-plus").addEventListener("click", () => ajouteRepos(15));
document.getElementById("rest-minus").addEventListener("click", () => ajouteRepos(-15));

/* ---------- Sélecteur d'exercice ---------- */
let pickerCallback = null; // si défini, le picker renvoie l'exercice choisi

function openPicker(cb) {
  pickerCallback = (typeof cb === "function") ? cb : null;
  elPicker.classList.remove("hidden");
  // le guidage de séance libre n'a pas de sens en mode sélection simple
  document.querySelector(".picker-suggest").classList.toggle("hidden", !!pickerCallback);
  if (!focusRetour.picker) focusRetour.picker = document.activeElement;
  const input = document.getElementById("picker-search");
  input.value = "";
  renderPickerList("");
  if (!pickerCallback) renderSuggestions();
  input.focus();
}
function closePicker() { elPicker.classList.add("hidden"); if (typeof focusRend === "function") focusRend("picker"); }

function renderPickerList(query) {
  const q = normalize(query.trim());
  let list = allExercisesForUI().filter(ex => !q || exMatches(ex, q));
  // favoris en tête du sélecteur (G1)
  if (typeof favoritesFirst === "function") list = favoritesFirst(list);
  list = list.slice(0, 40);
  document.getElementById("picker-list").innerHTML = list.map(ex => `
    <button class="picker-item" data-exid="${esc(ex.id)}">
      <span>${typeof isFavorite === "function" && isFavorite(ex.id) ? '<span class="pick-fav">' + icon("star", "on") + '</span> ' : ""}${esc(ex.nom)}</span>
      <span class="tag">${LABELS.groupes[ex.groupe]}</span>
    </button>`).join("") || `<p class="video-hint">Aucun exercice trouvé.</p>`;
  document.querySelectorAll(".picker-item").forEach(btn =>
    btn.addEventListener("click", () => {
      const ex = allExercisesForUI().find(e => e.id === btn.dataset.exid);
      if (!ex) return;
      if (pickerCallback) { const cb = pickerCallback; closePicker(); cb(ex); return; }
      if (!live) return;
      live.exercises.push(newLiveExercise(ex, null, getDefaultRest()));
      if (live.currentIndex === -1) live.currentIndex = 0;
      saveLive();
      renderLiveExercises();
      closePicker();
    }));
}

/* Séance libre guidée : à partir des muscles cochés, propose un
   enchaînement cohérent (polyarticulaires d'abord, isolation ensuite,
   gainage pour finir) adapté au niveau et au matériel du profil. */
const suggestState = new Set();

function buildSuggestions() {
  const profil = loadJSON(STORAGE_KEYS.profil, null) || {};
  const levels = { debutant: ["debutant"], intermediaire: ["debutant", "intermediaire"],
                   avance: ["debutant", "intermediaire", "avance"] }[profil.niveau] || null;
  const equip = { salle: null, halteres: ["halteres", "poids-du-corps"],
                  corps: ["poids-du-corps"], rue: ["poids-du-corps"] }[profil.materiel] ?? null;
  const ok = e => (!levels || levels.includes(e.niveau)) && (equip ? faisableAvec(e, profil.materiel) : !e.figure);
  // favoris d'abord, puis les machines : dispo garantie, apprentissage sûr,
  // et ça varie des barres déjà faites
  const fav = (typeof getFavorites === "function") ? new Set(getFavorites()) : new Set();
  const rank = e => (fav.has(e.id) ? 2 : 0) + (e.materiel === "machine" ? 1 : 0);
  const pool = allExercisesForUI().filter(ok).sort((a, b) => rank(b) - rank(a));
  // la liste reste stable même après ajout : les items ajoutés s'affichent cochés
  const pick = (g, type, taken) =>
    pool.find(e => e.groupe === g && e.type === type && !taken.has(e.id));

  const taken = new Set();
  const out = [];
  for (const g of suggestState) {                     // 1. polyarticulaires
    const e = pick(g, "poly", taken);
    if (e) { taken.add(e.id); out.push(e); }
  }
  for (const g of suggestState) {                     // 2. isolation
    const e = pick(g, "iso", taken);
    if (e) { taken.add(e.id); out.push(e); }
  }
  if (suggestState.size && !suggestState.has("abdos")) {  // 3. gainage final
    const e = pick("abdos", "iso", taken) || pick("abdos", "poly", taken);
    if (e) out.push(e);
  }
  return out.slice(0, 8);
}

function renderSuggestions() {
  const zone = document.getElementById("suggest-list");
  if (suggestState.size === 0) { zone.innerHTML = ""; return; }
  const sugg = buildSuggestions();
  const inSession = new Set((live?.exercises || []).map(e => e.exId));
  zone.innerHTML = `
    <p class="video-hint">Enchaînement proposé : chaque exercice s'ajoute d'un tap. Échauffe-toi 5 à 10 min avant.</p>
    ${sugg.map((e, i) => `
      <button class="picker-item suggest-item ${inSession.has(e.id) ? "suggest-added" : ""}" data-exid="${esc(e.id)}">
        <span>${i + 1}. ${esc(e.nom)}</span>
        <span class="tag">${inSession.has(e.id) ? icon("tick") + " Ajouté" : estStatique(e) ? "Maintien" : e.type === "poly" ? "Polyarticulaire" : "Isolation"}</span>
      </button>`).join("")}`;
  zone.querySelectorAll(".suggest-item").forEach(b =>
    b.addEventListener("click", () => {
      const ex = allExercisesForUI().find(e => e.id === b.dataset.exid);
      if (!ex || !live) return;
      if (live.exercises.some(e => e.exId === ex.id)) {   // déjà là : on le retire
        live.exercises = live.exercises.filter(e => e.exId !== ex.id);
      } else {
        live.exercises.push(newLiveExercise(ex, null, null));
      }
      if (live.currentIndex === -1 && live.exercises.length) live.currentIndex = 0;
      if (live.currentIndex >= live.exercises.length) live.currentIndex = live.exercises.length - 1;
      saveLive();
      renderLiveExercises();
      renderSuggestions();
    }));
}

document.querySelectorAll("#suggest-groups .chip").forEach(chip =>
  chip.addEventListener("click", () => {
    const g = chip.dataset.g;
    if (suggestState.has(g)) { suggestState.delete(g); chip.classList.remove("active"); }
    else { suggestState.add(g); chip.classList.add("active"); }
    renderSuggestions();
  }));

document.getElementById("picker-search").addEventListener("input", e => renderPickerList(e.target.value));
document.getElementById("picker-close").addEventListener("click", closePicker);
document.getElementById("picker-backdrop").addEventListener("click", closePicker);
document.getElementById("live-add-ex").addEventListener("click", openPicker);

/* ---------- Point 7 · appairage du super set ---------- */
let ssPicking = false, ssPickFirst = null;

function ssPickStart() {
  if (!live || live.exercises.length < 2) {
    toast("Ajoute au moins deux exercices pour créer un super set.", 3500);
    return;
  }
  ssPicking = true; ssPickFirst = null;
  ssPickBar(true, "Touche le <strong>premier</strong> exercice du super set.");
  renderLiveExercises();
}

function ssPickCancel() {
  ssPicking = false; ssPickFirst = null;
  ssPickBar(false);
  renderLiveExercises();
}

function ssPickBar(on, msg) {
  const bar = document.getElementById("ss-pick-bar");
  if (!bar) return;
  bar.classList.toggle("hidden", !on);
  if (msg) document.getElementById("ss-pick-msg").innerHTML = msg;
}

function ssPickTap(i) {
  if (!ssPicking) return;
  if (live.exercises[i].ss) {          // déjà dans un groupe : on refuse
    ssPickBar(true, "Cet exercice fait déjà partie d'un super set. Dissocie-le d'abord.");
    return;
  }
  if (ssPickFirst == null) {
    ssPickFirst = i;
    ssPickBar(true, "Premier : <strong>" + esc(live.exercises[i].nom)
      + "</strong>. Touche maintenant le <strong>second</strong>.");
    renderLiveExercises();
    return;
  }
  if (i === ssPickFirst) { ssPickFirst = null; ssPickStart(); return; }  // dé-sélection
  const a = ssPickFirst;
  ssPicking = false; ssPickFirst = null;
  ssPickBar(false);
  ssCreate(a, i);
}

document.getElementById("live-superset").addEventListener("click", () => {
  if (reordering) reorderStop();
  ssPicking ? ssPickCancel() : ssPickStart();
});
document.getElementById("ss-pick-cancel").addEventListener("click", ssPickCancel);

/* ==================== RÉORGANISER LA SÉANCE ====================

   L'ordre d'une séance ne survit pas toujours à la salle : le banc est
   pris, la cage est occupée, on garde le mouvement mais on le repousse.
   Jusqu'ici il fallait retirer l'exercice et le rajouter — ce qui perdait
   ses séries déjà validées.

   UN MODE, PAS DES FLÈCHES PARTOUT. Deux boutons de plus sur chaque
   carte, en permanence, c'est deux occasions de plus de se tromper de
   cible entre deux séries. La réorganisation est donc un MODE, comme
   l'appairage du super set : on y entre, les cartes se replient toutes,
   on déplace, on en sort. Les deux modes s'excluent.

   >>> CE QU'ON DÉPLACE, C'EST UN BLOC <<<
   Un super set tient sa promesse — « s'enchaîne sans repos » — par
   l'ADJACENCE de ses membres : ssCreate va jusqu'à déplacer le second
   exercice pour l'obtenir. Laisser une flèche faire sortir un membre du
   groupe casserait cette promesse en silence. L'unité de déplacement est
   donc le bloc : un exercice seul, ou un groupe entier. À l'intérieur
   d'un groupe, les flèches échangent deux membres SANS jamais franchir
   la frontière du bloc. Dans les deux cas l'adjacence est préservée par
   construction, pas par vigilance.

   >>> LES INDICES MENTENT DÈS QU'ON TOUCHE À LA LISTE <<<
   La leçon est déjà écrite plus haut, à ssApplyRemembered, et elle vaut
   ici mot pour mot. Quatre repères de l'écran sont des indices —
   l'exercice en cours, celui qui est déplié, le maintien en cours d'une
   part, la série en cours d'édition d'autre part. Réordonner sans les
   retraduire ferait pointer « en cours » sur un autre exercice et
   attribuerait un chrono de gainage au voisin. appliqueOrdre() les
   capture donc par RÉFÉRENCE D'OBJET avant, et les retrouve après. Les
   deux repères de saisie (édition, note) ne sont pas retraduits mais
   ANNULÉS : on ne réordonne pas en plein milieu d'une correction. */
let reordering = false;

/* Découpe la séance en blocs déplaçables : [début, fin] inclus. */
function reorderBlocks() {
  const out = [];
  if (!live) return out;
  for (let i = 0; i < live.exercises.length; i++) {
    const gid = live.exercises[i].ss;
    if (!gid) { out.push([i, i]); continue; }
    let j = i;
    while (j + 1 < live.exercises.length && live.exercises[j + 1].ss === gid) j++;
    out.push([i, j]);
    i = j;
  }
  return out;
}

/* Rang du bloc qui contient l'exercice i (−1 s'il n'y en a pas). */
function blocIndex(i) {
  return reorderBlocks().findIndex(([a, z]) => i >= a && i <= z);
}

/* Pose un nouvel ordre et retraduit tous les repères. */
function appliqueOrdre(nouvel) {
  const courant  = live.exercises[live.currentIndex] || null;
  const deplie   = expandedIndex >= 0 ? live.exercises[expandedIndex] : null;
  const maintenu = live.holdStart ? live.exercises[live.holdIndex] : null;
  live.exercises = nouvel;
  const pos = o => { const k = live.exercises.indexOf(o); return k < 0 ? null : k; };
  live.currentIndex = courant ? (pos(courant) ?? 0) : 0;
  if (maintenu) {
    const k = pos(maintenu);
    if (k == null) { live.holdStart = null; live.holdIndex = null; }
    else live.holdIndex = k;
  }
  expandedIndex = deplie ? (pos(deplie) ?? -1) : -1;
  editingSet = null; notingSet = null;
  saveLive();
  renderLiveExercises();
}

/* Déplace le bloc qui contient i d'un cran vers le haut (-1) ou le bas. */
function moveBlock(i, dir) {
  const blocs = reorderBlocks();
  const b = blocIndex(i);
  const c = b + dir;
  if (b < 0 || c < 0 || c >= blocs.length) return;
  const seg = ([a, z]) => live.exercises.slice(a, z + 1);
  const nouvel = [];
  blocs.forEach((bl, k) => {
    if (k === b) return;                         // le bloc déplacé se repose ailleurs
    if (k === c && dir < 0) nouvel.push(...seg(blocs[b]));
    nouvel.push(...seg(bl));
    if (k === c && dir > 0) nouvel.push(...seg(blocs[b]));
  });
  vibre(12);
  appliqueOrdre(nouvel);
}

/* Échange deux membres D'UN MÊME super set. La condition `a.ss === b.ss`
   n'est pas une précaution de plus : c'est elle qui interdit à un membre
   de sortir du groupe par les flèches. */
function moveInGroup(i, dir) {
  const j = i + dir;
  const a = live.exercises[i], b = live.exercises[j];
  if (!a || !b || !a.ss || a.ss !== b.ss) return;
  const nouvel = live.exercises.slice();
  nouvel[i] = b; nouvel[j] = a;
  vibre(12);
  appliqueOrdre(nouvel);
}

/* Les deux flèches d'une carte. Un exercice seul déplace son bloc ; un
   membre de super set se déplace à l'intérieur du sien — le groupe
   entier, lui, se déplace depuis son en-tête. */
function moveStrip(i) {
  const ex = live.exercises[i];
  const dedans = !!ex.ss;
  const membres = dedans ? ssMembers(ex.ss) : [i];
  const rang = membres.indexOf(i);
  const b = blocIndex(i);
  const haut = dedans ? rang > 0 : b > 0;
  const bas  = dedans ? rang < membres.length - 1 : b < reorderBlocks().length - 1;
  return moveButtons(i, dedans ? "in" : "blk", haut, bas, ex.nom,
    dedans ? "Dans le super set" : "");
}

function moveButtons(i, quoi, haut, bas, nom, lbl) {
  return `<div class="live-ex-move">
    ${lbl ? `<span class="live-ex-move-lbl">${esc(lbl)}</span>` : ""}
    <button type="button" class="btn btn-ghost btn-sm mv" data-i="${i}" data-mv="${quoi}"
      data-dir="-1" ${haut ? "" : "disabled"} aria-label="Monter ${esc(nom)}">${icon("arrow-up")}</button>
    <button type="button" class="btn btn-ghost btn-sm mv" data-i="${i}" data-mv="${quoi}"
      data-dir="1" ${bas ? "" : "disabled"} aria-label="Descendre ${esc(nom)}">${icon("arrow-down")}</button>
  </div>`;
}

function reorderBar(on) {
  const bar = document.getElementById("reorder-bar");
  if (bar) bar.classList.toggle("hidden", !on);
}

/* ---------- Échange en touchant deux exercices ----------
   Premier toucher : l'exercice est choisi. Second toucher : ils
   échangent leurs places. Deux membres d'un même super set s'échangent
   entre eux ; sinon ce sont les BLOCS (exercice seul ou super set entier)
   qui s'échangent, pour ne jamais casser un groupe. */
let swapSel = null;
let dernierGeste = 0;                 // horodatage d'un glisser / appui long, pour étouffer le clic qui suit

function majMessageOrdre() {
  const m = document.getElementById("reorder-msg");
  if (!m) return;
  m.innerHTML = swapSel
    ? `Touche l'exercice à échanger avec <strong>${esc(swapSel.nom)}</strong>.`
    : `Touche <strong>deux</strong> exercices pour les échanger, ou <strong>fais-les glisser</strong>. Les flèches déplacent d'un cran.`;
}

function toucheEchange(i) {
  const ex = live.exercises[i];
  if (!ex) return;
  if (!swapSel || swapSel === ex) {
    swapSel = swapSel === ex ? null : ex;
    vibre(10); majMessageOrdre(); renderLiveExercises();
    return;
  }
  const a = live.exercises.indexOf(swapSel), b = i;
  swapSel = null;
  if (a < 0) { majMessageOrdre(); renderLiveExercises(); return; }
  const nouvel = live.exercises.slice();
  if (ex.ss && live.exercises[a].ss === ex.ss) {
    nouvel[a] = live.exercises[b]; nouvel[b] = live.exercises[a];        // dans le même groupe
  } else {
    const blocs = reorderBlocks();
    const ba = blocIndex(a), bb = blocIndex(b);
    const seg = ([x, z]) => live.exercises.slice(x, z + 1);
    const ordre = blocs.map((_, k) => k === ba ? bb : k === bb ? ba : k);
    nouvel.length = 0;
    ordre.forEach(k => nouvel.push(...seg(blocs[k])));
  }
  vibre([12, 40, 12]);
  majMessageOrdre();
  appliqueOrdre(nouvel);
}

/* ---------- Glisser-déposer ----------
   Les cartes gigotent (mode réorganisation) ; on attrape l'en-tête d'un
   exercice et on le fait glisser : les autres s'écartent en direct, et au
   lâcher la carte se pose dans son créneau. Un bloc (super set) glisse
   d'un seul tenant. `translate` / `rotate` sont des propriétés
   individuelles : elles se cumulent avec le transform des animations. */
let drag = null;
const SEUIL_DRAG = 7;
const ZONE_DEFILE = 120;          // hauteur (px) des bandes de bord qui font défiler pendant un glisser

function blocsDom() {
  return [...elLiveExercises.children].filter(n => n.matches(".live-ex, .ss-group"));
}

function dragDebut(e) {
  if (!reordering || e.button > 0) return;
  /* Toute la carte (repliée) est une prise, pas seulement son titre. */
  const carte = e.target.closest(".live-ex");
  if (!carte || e.target.closest(".mv, .ss-actions .btn")) return;
  const bloc = carte.closest(".ss-group") || carte;
  drag = { id: e.pointerId, bloc, x0: e.clientX, y0: e.clientY, actif: false };
}

function dragActive() {
  const blocs = blocsDom();
  const d = blocs.indexOf(drag.bloc);
  if (d < 0 || blocs.length !== reorderBlocks().length) { drag = null; return; }
  const rects = blocs.map(b => b.getBoundingClientRect());
  const y = window.scrollY;
  drag.blocs = blocs; drag.d = d; drag.t = d;
  drag.mid = rects.map(r => r.top + y + r.height / 2);
  drag.h = rects.map(r => r.height);
  drag.espace = blocs.length > 1 ? Math.max(0, (d < blocs.length - 1 ? rects[d + 1].top - rects[d].bottom : rects[d].top - rects[d - 1].bottom)) : 8;
  drag.py0 = drag.y0 + y;
  drag.actif = true;
  drag.bloc.classList.add("glisse");
  elLiveExercises.classList.add("en-glisse");
  document.body.classList.add("drag-actif");
  /* `html { scroll-behavior: smooth }` transforme chaque scrollBy d'une image
     en un défilement lissé aussitôt annulé par le suivant : la page ne
     bougeait presque pas. Pendant un glisser, le défilement est direct. */
  document.documentElement.style.scrollBehavior = "auto";
  vibre(15);
  document.body.style.userSelect = "none";
  const defile = () => {
    if (!drag || !drag.actif) return;
    const h = window.innerHeight, c = drag.cy, Z = ZONE_DEFILE;
    /* Plus on s'enfonce dans la zone, plus ça défile vite ; et toujours au
       moins 5 px par image, sinon tenir le doigt au bord ne ferait rien. */
    let v = 0;
    if (c < Z) v = -(3 + 9 * Math.min(1, (Z - c) / Z));
    else if (c > h - Z) v = 3 + 9 * Math.min(1, (c - (h - Z)) / Z);
    /* La vitesse monte et retombe en douceur (pas de à-coup) et reste un
       entier : un défilement fractionnaire fait trembler la page. */
    drag.vLisse = (drag.vLisse || 0) + (v - (drag.vLisse || 0)) * 0.12;
    const pas = Math.abs(drag.vLisse) < 0.5 ? 0 : Math.round(drag.vLisse);
    document.body.classList.toggle("zone-haut", v < 0);
    document.body.classList.toggle("zone-bas", v > 0);
    if (pas) window.scrollBy(0, pas);
    dragPlace();
    drag.raf = requestAnimationFrame(defile);
  };
  drag.raf = requestAnimationFrame(defile);
}

function dragPlace() {
  const dy = drag.cy + window.scrollY - drag.py0;
  drag.bloc.style.translate = `0 ${dy}px`;
  const centre = drag.mid[drag.d] + dy;
  /* Hystérésis : un voisin n'est « dépassé » qu'à 14 px au-delà de son
     milieu, et ne redevient « non dépassé » qu'à 14 px en deçà. Sans ça,
     une carte qui hésite pile sur la frontière fait trembler toute la liste. */
  const HYST = 14;
  let t = 0, m = 0;
  drag.mid.forEach((mid, k) => {
    if (k === drag.d) return;
    const dejaPasse = m < drag.t;
    if (centre > mid + (dejaPasse ? -HYST : HYST)) t++;
    m++;
  });
  drag.t = t;
  const decal = drag.h[drag.d] + drag.espace;
  drag.blocs.forEach((b, k) => {
    if (k === drag.d) return;
    const m = k < drag.d ? k : k - 1;
    b.style.translate = k < drag.d && m >= t ? `0 ${decal}px` : k > drag.d && m < t ? `0 ${-decal}px` : "";
  });
}

function dragBouge(e) {
  if (!drag || e.pointerId !== drag.id) return;
  drag.cy = e.clientY;
  if (!drag.actif) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < SEUIL_DRAG) return;
    dragActive();
    if (!drag) return;
  }
  e.preventDefault();
  dragPlace();
}

function dragFin(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const g = drag; drag = null;
  if (!g.actif) return;
  cancelAnimationFrame(g.raf);
  document.body.style.userSelect = "";
  dernierGeste = Date.now();
  elLiveExercises.classList.remove("en-glisse");
  document.body.classList.remove("drag-actif", "zone-haut", "zone-bas");
  document.documentElement.style.scrollBehavior = "";
  g.bloc.classList.remove("glisse");
  if (e.type === "pointercancel" || g.t === g.d) {            // rien ne change : tout revient en place
    g.blocs.forEach(b => { b.style.translate = ""; });
    return;
  }
  const blocs = reorderBlocks();
  const seg = ([a, z]) => live.exercises.slice(a, z + 1);
  const autres = blocs.filter((_, k) => k !== g.d);
  autres.splice(g.t, 0, blocs[g.d]);
  vibre([12, 40, 12]);
  appliqueOrdre(autres.flatMap(seg));    // le FLIP fait glisser chaque carte de où elle est à où elle va
}

elLiveExercises.addEventListener("pointerdown", dragDebut);
/* Un toucher ailleurs que sur le titre (marge, flèches exclues) compte aussi. */
elLiveExercises.addEventListener("click", e => {
  if (!reordering || e.target.closest(".live-ex-head, .mv, .ss-actions")) return;
  if (Date.now() - dernierGeste < 450) return;
  const carte = e.target.closest(".live-ex");
  if (carte) toucheEchange(+carte.dataset.i);
});
window.addEventListener("pointermove", dragBouge, { passive: false });
window.addEventListener("pointerup", dragFin);
window.addEventListener("pointercancel", dragFin);

/* Appui long sur un exercice : entre en mode réorganisation, comme sur
   l'écran d'accueil d'un iPhone. On lève ensuite le doigt, puis on glisse. */
(function () {
  let minuteur = null, x0 = 0, y0 = 0;
  const annule = () => { clearTimeout(minuteur); minuteur = null; };
  elLiveExercises.addEventListener("pointerdown", e => {
    if (reordering || !live || live.exercises.length < 2) return;
    const tete = e.target.closest(".live-ex-head");
    if (!tete || e.button > 0) return;
    x0 = e.clientX; y0 = e.clientY;
    const i = +tete.dataset.toggle;
    minuteur = setTimeout(() => {
      minuteur = null;
      dernierGeste = Date.now();
      vibre(25);
      reorderStart();
      swapSel = live.exercises[i] || null;       // l'exercice pressé est déjà choisi pour un échange
      majMessageOrdre(); renderLiveExercises();
    }, 520);
  });
  window.addEventListener("pointermove", e => {
    if (minuteur && Math.hypot(e.clientX - x0, e.clientY - y0) > 9) annule();
  });
  window.addEventListener("pointerup", annule);
  window.addEventListener("pointercancel", annule);
  elLiveExercises.addEventListener("contextmenu", e => { if (e.target.closest(".live-ex-head")) e.preventDefault(); });
})();

/* ---------- Rail de défilement (mode réorganisation) ----------
   Deux boutons flottants : un appui bref saute d'un écran, un appui
   maintenu défile en continu. Un second doigt peut s'en servir PENDANT
   qu'un exercice est tenu avec le premier. Les bandes de bord, elles,
   défilent toutes seules quand l'exercice tenu s'en approche. */
function railDefilement(on) {
  let rail = document.getElementById("reorder-rail");
  if (!on) { if (rail) rail.classList.add("hidden"); return; }
  if (!rail) {
    rail = document.createElement("div");
    rail.id = "reorder-rail";
    rail.className = "reorder-rail hidden";
    rail.innerHTML = `
      <button type="button" data-sens="-1" aria-label="Défiler vers le haut">${icon("chevron-up")}</button>
      <button type="button" data-sens="1" aria-label="Défiler vers le bas">${icon("chevron-down")}</button>`;
    document.body.appendChild(rail);
    rail.querySelectorAll("button").forEach(btn => {
      const sens = +btn.dataset.sens;
      let raf = null, debut = 0, long = false;
      const boucle = () => {
        if (Date.now() - debut > 220) { long = true; document.documentElement.style.scrollBehavior = "auto"; window.scrollBy(0, sens * 14); }
        raf = requestAnimationFrame(boucle);
      };
      const stop = () => {
        if (raf == null) return;
        cancelAnimationFrame(raf); raf = null;
        document.documentElement.style.scrollBehavior = "";
        if (!long) window.scrollBy({ top: sens * window.innerHeight * 0.7, behavior: "smooth" });   // appui bref : un écran
      };
      btn.addEventListener("pointerdown", e => { e.preventDefault(); debut = Date.now(); long = false; btn.setPointerCapture(e.pointerId); raf = requestAnimationFrame(boucle); });
      btn.addEventListener("pointerup", stop);
      btn.addEventListener("pointercancel", () => {
        if (raf != null) { cancelAnimationFrame(raf); raf = null; }
        document.documentElement.style.scrollBehavior = "";
      });
    });
  }
  rail.classList.remove("hidden");
}

function reorderStart() {
  if (!live || live.exercises.length < 2) {
    toast("Il faut au moins deux exercices pour changer l'ordre.", 3500);
    return;
  }
  if (ssPicking) ssPickCancel();
  reordering = true;
  railDefilement(true);
  swapSel = null; majMessageOrdre();
  fermeCorrection(); notingSet = null; swapOuvert = null;
  reorderBar(true);
  renderLiveExercises();
}

function reorderStop() {
  reordering = false; swapSel = null;
  railDefilement(false);
  document.documentElement.style.scrollBehavior = "";
  document.body.classList.remove("drag-actif", "zone-haut", "zone-bas");
  if (drag) { cancelAnimationFrame(drag.raf); drag = null; }
  reorderBar(false);
  expandedIndex = live ? live.currentIndex : -1;
  renderLiveExercises();
}

document.getElementById("live-reorder").addEventListener("click", () =>
  reordering ? reorderStop() : reorderStart());
document.getElementById("reorder-done").addEventListener("click", reorderStop);

/* Ce qu'on tape dans le détail ne doit pas s'effacer quand la carte est
   redessinée (ouvrir/fermer le détail, minuteur, etc.). */
elLiveExercises.addEventListener("input", e => {
  const m = /^(poids|reps|rir|temps)-(\d+)$/.exec(e.target.id || "");
  if (!m || !live || !live.exercises[+m[2]]) return;
  const ex = live.exercises[+m[2]];
  saisieDe(ex)[ex.sets.length + ":" + m[1]] = e.target.value;
});

/* ---------- Fin de séance ---------- */
for (const id of ["live-pause", "hdr-pill-pause"])
  document.getElementById(id).addEventListener("click", () => (live && live.pausedAt) ? resumeSession() : pauseSession());
/* Mode compact : chrono seul + cartes réduites à l'essentiel
   (série / reps / poids / repos). Mémorisé. */
document.getElementById("live-compact-toggle").addEventListener("click", () => {
  const on = !elLive.classList.contains("live-compact");
  elLive.classList.toggle("live-compact", on);
  localStorage.setItem("gymcoach.liveCompact", on ? "1" : "0");
});
/* Bascule manuelle grand/compact — l'automatique au scroll reprend ensuite */
/* Un toucher sur la bande (hors boutons) la réduit ; la pilule la rouvre. */
document.getElementById("live-header").addEventListener("click", e => {
  /* composedPath : le bouton pause remplace son icône pendant le clic, la cible n'a alors plus de parent */
  if (e.composedPath().some(n => n.matches && n.matches("button, a, input, select, .lf"))) return;
  if (!headerMinimized()) toggleHeaderManual(true);
});
document.getElementById("hdr-pill-open").addEventListener("click", () => toggleHeaderManual(false));
/* Terminer : garder le doigt appuyé (js/seance-ici.js branche les trois boutons), ou toucher et répondre à la
   question posée en bas. Un toucher de trop ne ferme jamais la séance. */
document.getElementById("live-abort").addEventListener("click", async () => {
  if (!await demande("Abandonner la séance ? Rien ne sera enregistré.", { oui: "Abandonner", non: "Continuer", perte: true }) || !live) return;
  clearLive();              // repos, minuteur, surcouche et mini-barre compris
  showSetup();
});
async function demanderFin() {
  if (!live) return;
  const n = setCount();
  const ok = n ? await demande(`Terminer la séance ? ${n} série${n > 1 ? "s" : ""} validée${n > 1 ? "s" : ""}.`, { oui: "Terminer", non: "Continuer" })
               : await demande("Aucune série validée. Quitter sans rien enregistrer ?", { oui: "Quitter", non: "Rester" });
  if (ok && live) finishSession();
}

function finishSession(auto = false) {
  if (live && live.pausedAt) resumeSession(); // solde la pause avant de figer les temps
  if (warmupOn()) endWarmup();               // idem pour l'échauffement encore ouvert
  if (rest) endRest();
  /* Clôture automatique : l'heure de fin est la DERNIÈRE ACTIVITÉ, pas
     l'instant où on s'en aperçoit. Sinon une séance oubliée mardi et
     découverte jeudi s'enregistrerait comme une séance de 40 heures. */
  const now = (auto && live.autoStopAt) ? live.autoStopAt : Date.now();
  const cur = live.exercises[live.currentIndex];
  if (cur && cur.startedAt && !cur.endedAt) cur.endedAt = now;
  live.endedAt = now;
  if (liveTimer) clearInterval(liveTimer);

  const program = loadJSON(STORAGE_KEYS.program, null);
  const record = {
    id: "seance-" + now,
    nom: nomSeance(live.nom),
    date: now,
    /* DURÉE TOTALE = échauffement + temps de séance. C'est le sens
       ordinaire de « combien de temps j'ai passé à m'entraîner », et
       c'est ce que réclamaient les statistiques : sans l'échauffement,
       le temps affiché était toujours faux, jamais d'une erreur
       aléatoire mais d'un manque systématique. */
    dureeMs: now - live.startedAt - (live.pauseMs || 0),
    /* Borné à la durée : l'échauffement en est une PORTION, il ne peut
       pas la dépasser. Sans cette borne, un échauffement laissé ouvert
       pendant une pause pourrait afficher « 40 min dont 45 min ». */
    echauffementMs: Math.min(live.echauffementMs || 0, now - live.startedAt - (live.pauseMs || 0)),
    reposMs: totalRestMs(),
    statut: "Terminée",
    /* Toute séance — y compris libre — est rattachée au programme actif :
       elle compte dans l'objectif hebdo, l'historique, le calendrier
       et les stats, et peut devenir une séance récurrente (D2). */
    programId: program ? (program.id || null) : null,
    programNom: program ? (program.nom || program.objectifLabel || null) : null,
    libre: !/^Séance \d+/.test(live.nom),
    /* Les exercices de la séance, dans l'ordre, y compris ceux sans série :
       sert à proposer de mettre le programme à jour (js/maj-programme.js). */
    structure: live.exercises.map(e => e.exId),
    remplacements: live.exercises.filter(e => e.remplace && e.sets.length).map(e => [e.remplace.id, e.exId]),   // exercices choisis à la place d'un autre
    liens: liensDeLaSeance(),                 // super sets réalisés : [[idA, idB], …]
    objectifLabel: program ? program.objectifLabel : null,
    ...(live.deload ? { deload: true } : {}),   // séance allégée : ni plateau, ni proposition de retirer des séries du programme
    rpe: null,   // renseigné depuis l'écran de résumé
    notes: "",
    /* Marque la séance close par le minuteur d'oubli : sa fin est une
       déduction, pas un geste. L'historique doit pouvoir le dire. */
    autoClos: !!auto,
    /* Récap automatique : calculé À LA FIN, une fois pour toutes, et
       stocké tel quel. Le recalculer à l'affichage donnerait un texte
       qui change quand l'analyseur évolue — un compte rendu daté ne
       doit pas se réécrire tout seul. `recap` est la version que
       l'utilisateur peut corriger ; `recapAuto` garde l'originale. */
    recapAuto: null,
    recap: "",
    ...(live.salle ? { salle: live.salle } : {}),
    exercises: live.exercises
      .filter(ex => ex.sets.length > 0)
      .map(ex => ({
        exId: ex.exId, nom: ex.nom, groupe: ex.groupe, ...(ex.lieu ? { lieu: ex.lieu } : {}),
        dureeMs: exerciseElapsed(ex),
        sets: ex.sets,
        ...(ex.echauffements && ex.echauffements.length ? { echauffements: ex.echauffements } : {}),
        ...(ex.rang ? { rang: ex.rang } : {}), ...(ex.onde ? { onde: ex.onde, sem: ex.semaine, ...(ondeManque(ex) ? { manque: 1 } : {}) } : {})
      }))
  };
  record.recapAuto = analyseNotes(record.exercises);
  record.recap = record.recapAuto.vide ? "" : record.recapAuto.texte;
  record.nbSeries = record.exercises.reduce((n, e) => n + e.sets.length, 0);
  record.volume = record.exercises.reduce((v, e) =>
    v + e.sets.reduce((s, x) => s + (x.poids || 0) * (x.reps || 0), 0), 0);

  /* Aucune série : rien à enregistrer (demanderFin a déjà posé la question). */
  if (record.nbSeries === 0) { clearLive(); showSetup(); return; }

  const maxs = ondeBilan(Number((/^Séance (\d+)/.exec(live.nom) || [])[1]), live.exercises, program); if (maxs.length) record.maxs = maxs;
  const history = loadJSON(STORAGE_KEYS.history, []);
  history.unshift(record);
  saveJSON(STORAGE_KEYS.history, history);
  clearLive();
  showSummary(record);
}

/* Bloc de récapitulatif, réutilisé par l'écran de bilan et l'historique.
   `editable` n'est vrai qu'à la fin de la séance : dans l'historique on
   relit, on ne réécrit pas. */
function recapHtml(r, editable) {
  const a = r.recapAuto;
  if (!a || a.vide) return "";          // séance d'avant cette version, ou sans note : rien à récapituler
  const puces = (a.points || []).map(p => `
    <li class="recap-pt recap-${p.sig === "+" ? "ok" : p.sig === "!" ? "warn" : "mid"}">
      <span class="recap-sig" aria-hidden="true">${p.sig === "+" ? icon("tick") : p.sig === "!" ? icon("alert") : "~"}</span>
      <span>${esc(p.txt)}${p.ex ? ` <span class="recap-ex">(${esc(p.ex)})</span>` : ""}</span>
    </li>`).join("");
  return `
    <div class="card recap-card">
      <p class="chrono-label">Récapitulatif de la séance</p>
      ${editable
        ? `<textarea id="recap-edit" class="recap-edit" rows="5" maxlength="400"
                  aria-label="Récapitulatif de la séance, modifiable">${esc(r.recap || a.texte)}</textarea>
                <p class="video-hint">Généré à partir de tes notes de série. Tu peux le corriger.</p>`
             : `<p class="recap-txt">${esc(r.recap || a.texte)}</p>`}
           ${puces ? `<ul class="recap-list">${puces}</ul>` : ""}
           ${disclosure("recap.notes." + r.id, {
             summary: `<span class="disc-meta">${a.nbNotes} note${a.nbNotes > 1 ? "s" : ""} sur ${a.nbSeries} série${a.nbSeries > 1 ? "s" : ""}</span>`,
             label: "Notes",
             detail: `<ul class="recap-notes">${(a.notes || []).map(n =>
               `<li><strong>${esc(n.ex)}</strong>, série ${n.serie} : ${esc(n.txt)}</li>`).join("")}</ul>`
           })}
    </div>`;
}

/* Correction de l'échauffement APRÈS coup.
   La durée totale est recomposée à chaque fois depuis la durée hors
   échauffement — jamais incrémentée. Cinq corrections d'affilée ne
   peuvent donc pas dériver, et remettre à 0 revient exactement au
   temps de séance seul. */
function renderWarmupFix(r) {
  const el = document.getElementById("warmup-fix");
  if (!el) return;
  const ech = r.echauffementMs || 0;
  const total = r.dureeMs || 0;
  el.innerHTML = `
    <div class="wf-head">
      <span class="wf-lab">Dont échauffement</span>
      <span class="wf-val" id="wf-val">${fmtClock(ech)}</span>
    </div>
    <div class="wf-row">
      <button class="btn btn-ghost btn-sm" data-wf="-5" ${ech <= 0 ? "disabled" : ""}>− 5 min</button>
      <button class="btn btn-ghost btn-sm" data-wf="-1" ${ech <= 0 ? "disabled" : ""}>− 1 min</button>
      <button class="btn btn-ghost btn-sm" data-wf="1" ${ech >= total ? "disabled" : ""}>+ 1 min</button>
      <button class="btn btn-ghost btn-sm" data-wf="5" ${ech >= total ? "disabled" : ""}>+ 5 min</button>
    </div>
    <p class="wf-sub">Durée totale inchangée : ${fmtClock(total)}.</p>`;
  el.querySelectorAll("[data-wf]").forEach(b => b.addEventListener("click", () => {
    /* CE QUI A CHANGÉ : l'échauffement ne s'AJOUTE plus à la durée, il
       la DÉCOUPE. Corriger le partage ne peut donc pas allonger la
       séance — et le curseur est borné à [0, durée] : déclarer trente
       minutes d'échauffement sur une séance de vingt n'a aucun sens. */
    const nouveau = Math.max(0, Math.min(total,
      (r.echauffementMs || 0) + parseInt(b.dataset.wf, 10) * 60000));
    r.echauffementMs = nouveau;
    const h = getHistory();
    const i = h.findIndex(s => s.id === r.id);
    if (i >= 0) { h[i].echauffementMs = nouveau; setHistory(h); }
    renderWarmupFix(r);
  }));
}

function showSummary(r) {
  elLive.classList.add("hidden");
  elSetup.classList.add("hidden");
  elSummary.classList.remove("hidden");
  const pierre = pierreSeance(r);
  if (pierre) majEclat(pierre.apres);
  /* Palier : quelques étincelles. Nouvel état : la grande fête. Après le polissage, pour qu'on le voie arriver. */
  if (pierre && pierre.palier) setTimeout(() => {
    const gem = elSummary.querySelector(".op-gem-recompense"); if (!gem || !gem.offsetParent) return;
    if (pierre.monte && typeof aurore === "function") aurore();
    if (typeof sonDoux === "function") sonDoux(pierre.monte ? "deblocage" : "defi");
    if (typeof haptique === "function") haptique(pierre.monte ? "succes" : "leger");
    if (typeof jaillit === "function" && !reduitMouvement()) { const g = gem.getBoundingClientRect(); jaillit(document.body, g.left + g.width / 2, g.top + g.height / 2, pierre.monte ? 24 : 10, g.width * 0.9, true); }
  }, 2200);
  elSummary.innerHTML = `
    <div class="card summary-card">
      <div class="op-gem op-gem-recompense" ${pierre ? `style="--poli-de:${pierre.avant.poli.toFixed(4)};--poli:${pierre.apres.poli.toFixed(4)}"` : ""} aria-hidden="true"></div>
      ${pierreGainHtml(pierre)}
      <p class="kicker">Séance terminée</p>
      <h2>Bien joué ${icon("party")}</h2>
      <p class="program-meta">${esc(nomSeance(r.nom))}, ${new Date(r.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
      <div class="live-chronos summary-stats">
        <div class="chrono-block"><span class="chrono-label">Durée totale</span><span class="chrono-value" id="sum-duree">${fmtClock(r.dureeMs)}</span></div>
        ${r.circuit ? `<div class="chrono-block"><span class="chrono-label">Tours</span><span class="chrono-value">${r.circuit.tours}</span></div>` : `<div class="chrono-block"><span class="chrono-label">Repos cumulé</span><span class="chrono-value">${fmtClock(r.reposMs)}</span></div>`}
        <div class="chrono-block"><span class="chrono-label">Séries</span><span class="chrono-value">${r.nbSeries}</span></div>
        ${r.circuit ? "" : `<div class="chrono-block"><span class="chrono-label">Volume total</span><span class="chrono-value">${fmtPoids(r.volume, true)}</span></div>`}
      </div>
      <!-- Rattrapage de l'échauffement : le chrono d'avant-séance sert à
           ceux qui y pensent, ce bloc à ceux qui n'y ont pas pensé. Sans
           lui, oublier de lancer le chrono rendait la correction
           impossible et la durée définitivement fausse. -->
      ${r.circuit ? "" : `<details class="wf-det"><summary>Corriger l'échauffement ${icon("chevron-down", "day-chev")}</summary><div class="warmup-fix" id="warmup-fix"></div></details>`}

      ${r.libre && r.programNom && !r.circuit ? `
      <div class="adjust-card">
        <p>Cette séance libre est déjà comptée dans <strong>${esc(r.programNom)}</strong>
          (objectif de la semaine, calendrier, statistiques). Tu veux la refaire régulièrement ?</p>
        <button class="btn btn-primary btn-sm" id="add-to-program">+ L'ajouter comme séance du programme</button>
        <p class="feedback" id="add-to-program-feedback"></p>
      </div>` : ""}

      ${figuresGainHtml(r)}
      ${ondeBilanHtml(r)}
      ${r.circuit ? `<div class="ci-bilan">${r.circuit.avant && r.circuit.tours > r.circuit.avant ? `<p><b>Record battu</b>, tu étais à ${r.circuit.avant} tour${r.circuit.avant > 1 ? "s" : ""}.</p>` : ""}${renderSessionDetail(r)}</div>` : ""}
      ${r.circuit ? "" : typeof majProgrammeCarte === "function" ? majProgrammeCarte(r) : ""}

      ${recapHtml(r, true)}

      <!-- Bilan : difficulté -> proposition d'ajustement du programme -->
      <div class="rpe-block">
        <p class="chrono-label">La séance était…</p>
        <div class="diff-row" id="summary-diff">
          <button type="button" class="btn btn-ghost diff-btn" data-d="facile">Trop facile</button>
          <button type="button" class="btn btn-ghost diff-btn" data-d="correcte">Correcte</button>
          <button type="button" class="btn btn-ghost diff-btn" data-d="dure">Trop dure</button>
        </div>
        <div id="summary-adjust"></div>
        <p class="chrono-label">Ressenti de la séance (RPE)</p>
        <div class="rpe-row" id="summary-rpe">
          ${Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
            `<button type="button" class="rpe-chip" data-rpe="${n}">${n}</button>`).join("")}
        </div>
        <textarea id="summary-notes" rows="2" placeholder="Notes libres (sensations, douleurs, contexte…)"></textarea>
        <p class="feedback" id="summary-feel-feedback"></p>
      </div>
      ${r.circuit ? "" : renderSessionDetail(r)}
      <button class="btn btn-ghost btn-lg" id="summary-share">Partager en image</button>
      <button class="btn btn-primary btn-lg" id="summary-back">${icon("undo")} Retour aux séances</button>
    </div>`;

  renderWarmupFix(r);
  if (typeof majProgrammeLier === "function") majProgrammeLier(r);

  /* Séance libre -> séance récurrente du programme actif (D2) */
  const addBtn = document.getElementById("add-to-program");
  if (addBtn) addBtn.addEventListener("click", () => {
    const pr = loadJSON(STORAGE_KEYS.program, null);
    if (!pr) return;
    const day = {
      numero: pr.days.length + 1,
      titre: titreSeul(r.nom),
      focus: listeMuscles([...new Set(r.exercises.map(e => LABELS.groupes[e.groupe]))].slice(0, 4).join(" · ")),
      exercices: r.exercises.map(ex => {
        const ref = allExercisesForUI().find(e => e.id === ex.exId) ||
          { id: ex.exId, nom: ex.nom, groupe: ex.groupe, materiel: "halteres", niveau: "intermediaire", type: "iso" };
        const reps = ex.sets.map(s => s.reps);
        const lo = Math.min(...reps), hi = Math.max(...reps);
        return {
          exercice: { id: ref.id, nom: ref.nom, groupe: ref.groupe, materiel: ref.materiel,
                      niveau: ref.niveau, type: ref.type, videoQuery: ref.videoQuery },
          series: ex.sets.length,
          reps: lo === hi ? String(lo) : `${lo}-${hi}`,
          repos: (ref.type ? smartRest(ref) : getDefaultRest()) + " s",
          note: "", superset: false, prioritaire: false
        };
      })
    };
    if (typeof programmeAppliquerLiens === "function") programmeAppliquerLiens(day.exercices, r.liens);
    pr.days.push(day);
    pr.jours = pr.days.length;
    if (typeof setActiveProgram === "function") setActiveProgram(pr);
    else saveJSON(STORAGE_KEYS.program, pr);
    if (typeof renderProgram === "function") renderProgram(pr);
    if (typeof renderProgramsPanel === "function") renderProgramsPanel();
    addBtn.disabled = true;
    document.getElementById("add-to-program-feedback").textContent =
      `Ajoutée à « ${pr.nom || "ton programme"} » comme séance ${day.numero}.`;
  });

  let summaryRpe = null;
  let summaryDiff = null;
  const saveFeel = () => {
    const history = loadJSON(STORAGE_KEYS.history, []);
    const rec = history.find(s => s.id === r.id);
    if (!rec) return;
    rec.rpe = summaryRpe;
    rec.difficulte = summaryDiff;
    rec.notes = document.getElementById("summary-notes").value.trim();
    saveJSON(STORAGE_KEYS.history, history);
  };

  /* Difficulté -> proposition d'ajustement appliquée aux prochaines séances */
  elSummary.querySelectorAll(".diff-btn").forEach(b =>
    b.addEventListener("click", () => {
      summaryDiff = b.dataset.d;
      elSummary.querySelectorAll(".diff-btn").forEach(x =>
        x.classList.toggle("btn-primary", x === b));
      saveFeel();
      const zone = document.getElementById("summary-adjust");
      const program = loadJSON(STORAGE_KEYS.program, null);
      if (!program || summaryDiff === "correcte") {
        zone.innerHTML = summaryDiff === "correcte"
          ? '<p class="video-hint">Parfait, on ne change rien : la difficulté est bien calibrée.</p>' : "";
        return;
      }
      const dure = summaryDiff === "dure";
      /* Un ressenti global de séance est un signal faible et bruité : la
         fatigue est locale et propre au jour. On ne modifie plus le volume
         du programme entier ici. Le pilotage jour à jour se fait par la
         suggestion de progression affichée sur chaque exercice pendant la
         séance ; le volume hebdo se règle dans l'éditeur de programme. */
      zone.innerHTML = `
        <div class="adjust-card">
          <p>${dure
            ? "Reprends la même charge à la prochaine séance, ou 5 % de moins sur les exercices qui t'ont posé problème. La suggestion de progression affichée sur chaque exercice te reproposera d'avancer dès que les séries repassent proprement."
            : "Laisse la suggestion de progression faire son travail : elle te fait monter en reps puis en charge, exercice par exercice. Si c'est trop facile depuis plusieurs séances, ajoute une série sur un ou deux gros mouvements dans l'éditeur de programme."}</p>
        </div>`;
    }));
  elSummary.querySelectorAll(".rpe-chip").forEach(c =>
    c.addEventListener("click", () => {
      const v = parseInt(c.dataset.rpe, 10);
      summaryRpe = (summaryRpe === v) ? null : v;
      elSummary.querySelectorAll(".rpe-chip").forEach(x =>
        x.classList.toggle("active", parseInt(x.dataset.rpe, 10) === summaryRpe));
      saveFeel();
      document.getElementById("summary-feel-feedback").textContent = summaryRpe ? "Ressenti enregistré" : "";
    }));
  const recapEdit = document.getElementById("recap-edit");
  if (recapEdit) recapEdit.addEventListener("change", () => {
    const h = loadJSON(STORAGE_KEYS.history, []);
    const rec = h.find(x => x.id === r.id);
    if (rec) { rec.recap = recapEdit.value.trim().slice(0, 400); saveJSON(STORAGE_KEYS.history, h); }
  });

  document.getElementById("summary-notes").addEventListener("change", () => {
    saveFeel();
    document.getElementById("summary-feel-feedback").textContent = "Notes enregistrées";
  });
  document.getElementById("summary-back").addEventListener("click", showSetup);
  document.getElementById("summary-share").addEventListener("click", e => partagerSeance(r, e.currentTarget));
}

function renderSessionDetail(r) {
  if (r.circuit) return `<div class="session-detail"><p class="set-sub-line">${[r.circuit.tours && `${r.circuit.tours} tour${r.circuit.tours > 1 ? "s" : ""}`, r.circuit.reste && `${r.circuit.reste} exercice${r.circuit.reste > 1 ? "s" : ""}`].filter(Boolean).join(" et ")}, ${CI_MODES.find(m => m[0] === r.circuit.mode)?.[1].toLowerCase() || "circuit"}</p><ul class="ci-fait">${r.exercises.map(ex => { const s = ex.sets[0]; return `<li><span>${esc(ex.nom)}</span><b>${ex.sets.length} × ${s.secondes != null ? fmtSec(s.secondes) : s.reps}</b></li>`; }).join("")}</ul></div>`;
  return `<div class="session-detail">${r.exercises.map(ex => {
    const stat = estStatique(ex);
    return `
    <div class="session-ex">
      <h4><span class="ico">${GROUP_ICONS[ex.groupe] || icon("dumbbell")} </span>${esc(ex.nom)} <span class="ex-chrono">${fmtClock(ex.dureeMs)}</span></h4>
      ${ex.echauffements && ex.echauffements.length ? `<p class="set-sub-line">Échauffement : ${esc(echauffementsTexte(ex, stat))}</p>` : ""}
      <table class="sets-table">
        <thead><tr><th>Série</th>${stat
          ? `<th>Temps</th><th>Lest</th>`
          : `<th>Poids</th><th>Reps</th><th>Réserve</th>`}<th>Repos</th></tr></thead>
        <tbody>${ex.sets.map((s, j) => `
          <tr class="${s.note ? "set-noted" : ""}"><td>${j + 1}${s.type ? ` <span class="cb-type">${typeNom(s.type)}</span>` : ""}</td>${stat
            ? `<td>${s.secondes != null ? fmtSec(s.secondes) : ""}</td><td>${s.poids != null ? fmtPoids(s.poids) : ""}</td>`
            : `<td>${s.poids != null ? fmtPoids(s.poids) : ""}</td><td>${s.reps ?? ""}</td><td>${s.rir != null ? s.rir : ""}</td>`}
          <td>${s.restAfter != null ? fmtSec(s.restAfter) : ""}</td></tr>
          ${s.note ? `<tr class="set-note-line"><td colspan="${stat ? 4 : 5}">${icon("message")} ${esc(s.note)}</td></tr>` : ""}`).join("")}
        </tbody>
      </table>
    </div>`; }).join("")}</div>`;
}

/* ---------- Historique ---------- */
function renderHistory() {
  const container = document.getElementById("seance-history");
  const history = loadJSON(STORAGE_KEYS.history, []);
  if (history.length === 0) { container.innerHTML = ""; return; }
  if (typeof seLigneHtml !== "function") return;                                // js/tracking.js se charge après : redessiné à l'arrivée sur l'onglet
  /* Les 3 dernières, sur les mêmes lignes que dans « Suivi » : toucher ouvre la séance, avec sa modification et sa suppression. */
  const gains = caratsParSeance();
  container.innerHTML = `
    <div class="sv-titre"><h2>Dernières séances</h2><button type="button" class="sv-lien" id="history-see-all" aria-label="Tout voir dans Suivi">Tout voir, ${history.length}</button></div>
    <ul class="se-liste">${history.slice(0, 3).map(r => seLigneHtml(r, gains, false)).join("")}</ul>`;
  document.getElementById("history-see-all").addEventListener("click", () => {
    activateView("suivi");
    document.querySelector('.seg[data-panel="seances"]').click();
  });
}
document.getElementById("seance-history").addEventListener("click", e => { const l = e.target.closest(".session-open"); if (l) openSessionModal(l.dataset.id); });
document.getElementById("seance-history").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".session-open")) openSessionModal(e.target.dataset.id); });
document.getElementById("start-sport").addEventListener("click", () => ouvrirSport());

/* ---------- Écran d'accueil séance ---------- */
function showSetup() {
  elLive.classList.add("hidden");
  elSummary.classList.add("hidden");
  elSetup.classList.remove("hidden");
  renderProgramDayButtons();
  renderHistory();
}

/* Rafraîchit l'écran séance à chaque visite de l'onglet
   (le programme a pu être généré ou modifié entre-temps) */
document.querySelectorAll('.tab[data-view="seance"]').forEach(tab =>
  tab.addEventListener("click", () => {
    if (live) showLive();
    else showSetup();
  }));

/* ---------- Initialisation ---------- */
(function initWorkout() {
  // dashoffset initial de l'anneau
  const ring = document.getElementById("rest-ring");
  if (ring) ring.style.strokeDasharray = RING_CIRC;

  const saved = loadJSON(STORAGE_KEYS.live, null);
  if (saved && saved.startedAt && !saved.endedAt) {
    live = saved;
    /* LE CAS QUI COMPTE VRAIMENT. Un setInterval ne tourne pas quand
       l'app est fermée : la séance oubliée hier soir n'a été surveillée
       par personne. C'est donc ICI, à la réouverture, que le rattrapage
       a lieu — avant même d'afficher l'écran de séance. */
    if (seancePerimee()) {
      /* Une fois tous les fichiers lus : le résumé a besoin de l'historique, de l'objectif et de la pierre. */
      const clore = () => {
        const min = autoStopMin();
        autoStopSession();
        toast(`Séance close automatiquement : plus rien de validé depuis ${min} min. La durée s'arrête à ta dernière série.`);
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", clore); else clore();
      return;
    }
    // reprendre le repos en cours, s'il y en avait un (mise à jour, rechargement)
    const rs = saved.restSauve;
    if (rs && rs.setRef && rs.startAt && Date.now() - rs.startAt < (rs.targetSec + 600) * 1000) {
      const { min, ...r } = rs;
      rest = r; restMinimized = !!min;
      const ex = restEx = live.exercises[r.setRef.exIndex] || null;
      restSigSauve = [rest.startAt, rest.targetSec, rest.beeped, restMinimized].join();
      document.getElementById("rest-exercise-name").textContent = ex ? ex.nom + (r.setRef.setIndex < 0 ? ", échauffement terminé" : ", série " + (r.setRef.setIndex + 1) + " terminée") : "";
      if (!restMinimized && elRestOverlay) elRestOverlay.classList.remove("hidden");
      armeRepos();
    }
    // reprendre la séance interrompue (rafraîchissement de page)
    activateView("seance");
    showLive();
  } else {
    showSetup();
  }
})();
