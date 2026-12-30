/* =========================================================
   Cisele : vues 3D d'un exercice (205 exercices)
   Deux rendus du même mannequin et du même mouvement, à comparer :
   - « 3D »    : en direct (three.js), on tourne autour au doigt ;
   - « Vidéo » : images calculées dans Blender, angle fixe.
   Le schéma 2D reste la vue par défaut. Rien n'est téléchargé tant
   qu'on n'a pas ouvert l'onglet : le moteur (js/vue3d-moteur.js), le
   mannequin (3d/mannequin.glb) et le geste (3d/ex/<exercice>.glb)
   viennent à la demande, avec la molette du mouvement (js/geste.js).
   Fabrication : outils/3d (voir outils/3d/LISEZMOI.md).
   ========================================================= */
const VUE3D_EXERCICES = [
  "developpe-couche-barre", "souleve-de-terre", "curl-barre", "tirage-vertical", "tirage-vertical-prise-serree",
  "tirage-horizontal-poulie", "tirage-bras-tendus", "face-pull", "extension-poulie", "extension-corde-poulie-haute",
  "curl-poulie-basse", "curl-marteau-corde", "ecarte-poulie-vis-a-vis", "ecarte-poulie-basse", "elevations-laterales-poulie",
  "extension-un-bras-poulie", "extension-corde-nuque-poulie", "curl-poulie-incline", "kickback-fessier-poulie", "crunch-poulie",
  "pallof-press", "pull-through-poulie", "abduction-hanche-poulie", "adduction-hanche-poulie", "flexion-hanche-poulie",
  "squat-barre", "front-squat", "squat-sumo", "good-morning", "mollets-debout-barre",
  "souleve-terre-roumain", "rack-pull", "souleve-terre-sumo", "souleve-de-terre-barre-hexagonale", "shrugs-barre",
  "rowing-menton", "rowing-barre", "rowing-pendlay", "developpe-militaire", "clean-and-press",
  "developpe-couche-prise-serree", "developpe-incline-barre", "developpe-decline-barre", "barre-au-front", "barre-au-front-incline",
  "hip-thrust", "curl-inverse", "developpe-incline-halteres", "developpe-couche-halteres", "developpe-semi-incline-halteres",
  "developpe-halteres-assis", "developpe-arnold", "rowing-haltere", "kickback-triceps", "elevations-laterales",
  "elevations-frontales", "oiseau-halteres", "elevation-laterale-egyptienne", "elevation-y-incline-halteres", "ecarte-halteres",
  "ecarte-incline-halteres", "pull-over", "curl-incline", "curl-incline-marteau", "curl-incline-bas",
  "curl-marteau", "curl-marteau-triche", "curl-halteres-alterne", "curl-concentration", "curl-spider",
  "extension-nuque-haltere", "extension-triceps-allongee-halteres", "fentes-marchees", "fentes-bulgares", "fentes-arriere",
  "fente-croisee", "step-ups", "squat-gobelet", "souleve-terre-jambes-tendues", "souleve-terre-unijambiste",
  "kettlebell-swing", "hip-thrust-unilateral", "shrugs-halteres", "farmer-walk", "mollets-debout-halteres",
  "rowing-t-bar", "curl-pupitre", "presse-a-cuisses", "leg-extension", "leg-curl",
  "mollets-debout", "mollets-assis", "extension-lombaire-banc", "pec-deck", "developpe-machine-convergente",
  "rowing-machine-assis", "developpe-epaules-machine", "developpe-epaules-convergent", "developpe-militaire-guide", "pec-deck-inverse",
  "presse-cuisses-pieds-hauts", "presse-cuisses-pieds-bas", "presse-cuisses-pieds-ecartes", "presse-cuisses-pieds-serres", "presse-cuisses-horizontale",
  "presse-cuisses-verticale", "curl-machine", "dips-machine", "hack-squat", "presse-unilaterale",
  "leg-curl-assis", "abduction-machine", "mollets-presse", "hyperextension-inversee", "hip-thrust-machine",
  "adduction-machine", "kickback-fessier-machine", "extension-lombaire-prisonnier", "leg-curl-debout", "elevations-laterales-machine",
  "crunch-machine", "extension-lombaire-lestee", "mollets-ane", "mollets-debout-machine-unilateral", "mollets-smith",
  "mollets-debout-pointes-ecartees", "mollets-debout-pointes-rentrees", "pompes", "dips-pectoraux", "tractions",
  "dips-banc", "squat-poids-du-corps", "pont-fessier", "planche", "crunch",
  "releve-jambes-suspendu", "russian-twist", "roulette-abdos", "superman", "rowing-inverse",
  "pompes-pike", "burpees", "mountain-climbers", "pompes-declinees", "tractions-supination",
  "tractions-lestees", "handstand-pushup", "pompes-diamant", "sissy-squat", "wall-sit",
  "squat-jump", "nordic-curl", "mollets-unijambiste", "gainage-lateral", "hollow-hold",
  "releve-jambes-sol", "v-ups", "dead-bug", "dragon-flag", "sit-ups",
  "bird-dog", "frog-pumps", "donkey-kicks", "fire-hydrant", "clamshell",
  "marche-laterale-elastique", "extension-hanche-banc", "l-sit-leste", "l-sit-jambes-tendues", "l-sit-groupe",
  "planche-genoux", "planche-long-levier", "gainage-lateral-jambe", "hollow-hold-groupe", "wall-sit-une-jambe",
  "pompes-genoux", "pompes-inclinees", "pistol-squat", "jumping-jacks", "muscle-up",
  "crunch-inverse", "fentes-laterales",
  "suspension-barre", "tractions-negatives", "tractions-explosives", "tractions-archer", "traction-un-bras",
  "front-lever-groupe", "front-lever-avance", "front-lever-une-jambe", "front-lever", "back-lever-groupe",
  "back-lever", "appui-planche", "planche-tendue-groupee", "planche-tendue-ecartee", "planche-tendue",
  "equilibre-mur", "equilibre", "pompes-claquees", "pompes-archer", "pompes-un-bras",
  "v-sit", "drapeau-groupe", "drapeau"];
/* Les plus connus restent gratuits ; la 3D des autres est réservée au premium (js/premium.js). */
const VUE3D_GRATUITS = ["developpe-couche-barre", "squat-barre", "souleve-de-terre", "developpe-militaire", "rowing-barre",
  "tractions", "tirage-vertical", "curl-barre", "pompes", "presse-a-cuisses"];
const vue3dOuverte = id => VUE3D_GRATUITS.includes(id) || typeof estPremium !== "function" || estPremium();
const VUE3D_VIDEOS = [];                                            // option écartée (la 3D est préférée) ; y remettre un exercice si sa vidéo est dans 3d/
const VUE3D_CLE = "gymcoach.vueExercice";                           // schema | 3d | video : le dernier choix est gardé
const VUE3D_ANGLES = [["depart", "3/4"], ["profil", "Profil"], ["face", "Face"], ["dos", "Dos"]];
let vue3dMoteur = null, vue3dActive = null, vue3dTour = 0;

function vue3dChoix(id) {
  let c = "schema"; try { c = localStorage.getItem(VUE3D_CLE) || c; } catch { /* stockage indisponible */ }
  if (c !== "schema" && !vue3dOuverte(id)) return "schema";         // exercice réservé : la fiche s'ouvre sur le schéma
  return c === "video" && !VUE3D_VIDEOS.includes(id) ? "3d" : c;
}

/* Le schéma, précédé du choix de la vue si l'exercice existe en 3D. */
function vue3dBloc(ex) {
  const schema = motionSVG(ex);
  if (!VUE3D_EXERCICES.includes(ex.id)) return schema;
  const c = vue3dChoix(ex.id), reserve = !vue3dOuverte(ex.id);
  return `<div class="v3" data-v3="${esc(ex.id)}">
    <div class="segmented v3-choix" role="tablist" aria-label="Vue du mouvement">
      ${[["schema", "Schéma"], ["3d", "3D"], ["video", "Vidéo"]].filter(([k]) => k !== "video" || VUE3D_VIDEOS.includes(ex.id)).map(([k, l]) =>
        `<button type="button" class="seg${c === k ? " active" : ""}" role="tab" aria-selected="${c === k}" data-v3-vue="${k}"${reserve && k !== "schema" ? ` aria-label="${l} (premium)"` : ""}>${l}${reserve && k !== "schema" ? ` ${icon("gem")}` : ""}</button>`).join("")}
    </div>
    <div class="v3-schema${c === "schema" ? "" : " hidden"}">${schema}</div>
    <div class="v3-scene${c === "schema" ? " hidden" : ""}"></div>
  </div>`;
}

/* Exemple montré à la place de la 3D réservée (fiche et fenêtre Premium) : vraie image du mannequin, réglages floutés. */
function vue3dExemple() {
  const sombre = !document.documentElement.classList.contains("theme-epure");
  return {
    vu: `<div class="v3-cadre v3-exemple${sombre ? " v3-sombre" : ""}"><img src="3d/apercu.webp" alt="" width="644" height="630"></div>`,
    cache: `<div class="motion-cap"><span class="mo-legend"><span class="mo-leg-item">Quadriceps</span><span class="mo-leg-item">Fessiers</span></span>
      <span class="mo-ctl"><span class="mo-btn">3/4</span><span class="mo-btn">${icon("pause")}</span><span class="mo-btn">${icon("rotate")}</span><span class="mo-btn">1×</span></span></div>`
  };
}

/* Exercice réservé : son propre mannequin, en mouvement mais flouté et sans commande, puis le bouton pour débloquer.
   Hors ligne la première fois, l'image d'exemple prend sa place. */
function vue3dReservee(scene, id) {
  vue3dArreter();
  scene.innerHTML = premiumApercu("vue3d", { vu: `<div class="v3-flou"></div>`, cache: "", reel: true,
    texte: `Vois ce mouvement net et sous tous les angles. ${VUE3D_GRATUITS.length} exercices gratuits, ${VUE3D_EXERCICES.length} avec le premium.` });
  const f = scene.querySelector(".v3-flou");
  vue3dFigure(f, id, "3d", { integree: true, geste: false, siPanne: () => { f.innerHTML = `<p class="prem-ap-ex">Exemple</p>${vue3dExemple().vu}`; } });
}

/* Plein écran. L'iPhone ne l'accorde qu'aux vidéos : la figure (toile et boutons) passe donc dans une couche posée sur
   toute la page, puis revient à sa place. La 3D continue sans être rechargée, avec le même angle. */
let vue3dRetour = null;                                             // repère laissé dans la fiche pendant le plein écran
function vue3dPlein(ouvrir) {
  const b = document.querySelector('.v3-fig [data-v3-act="plein"]'), fig = b && b.closest(".v3-fig");
  if (!fig || ouvrir === !!vue3dRetour) return;
  vue3dActive?.replacer?.();                                        // déplacée, la molette repart de zéro : on la remet où elle était, sans qu'elle le prenne pour un geste
  if (ouvrir) {
    const c = document.createElement("div"); c.id = "v3-plein"; c.className = "v3-plein" + (fig.querySelector(".v3-sombre") ? " v3-sombre" : "");
    c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true"); c.setAttribute("aria-label", "Vue 3D en plein écran");
    vue3dRetour = document.createComment("3d"); fig.before(vue3dRetour);
    c.innerHTML = `<p class="v3-titre">${esc(fig.dataset.nom)}</p>`; c.append(fig); document.body.append(c);
  } else {
    const c = document.getElementById("v3-plein"); vue3dRetour.replaceWith(fig); vue3dRetour = null; c.remove();
  }
  b.innerHTML = icon(ouvrir ? "x" : "expand"); b.setAttribute("aria-label", ouvrir ? "Quitter le plein écran" : "Voir en plein écran");
  vue3dActive?.replacer?.(); b.focus({ preventScroll: true });
}
document.addEventListener("keydown", e => {                         // avant les autres : Échap ne ferme que cette couche ; Tab reste dedans
  if (!vue3dRetour) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); vue3dPlein(false); }
  else if (e.key === "Tab") { const l = [...document.querySelectorAll('#v3-plein button, #v3-plein [tabindex="0"]')].filter(x => x.offsetParent), i = l.indexOf(document.activeElement); e.preventDefault(); e.stopImmediatePropagation(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); }
}, true);

function vue3dArreter() {
  vue3dTour++; vue3dPlein(false);
  if (vue3dActive) { vue3dActive.detruire(); vue3dActive = null; }
}
function vue3dChargerMoteur() {
  if (window.Vue3D) return Promise.resolve();
  return vue3dMoteur || (vue3dMoteur = new Promise((ok, ko) => {
    const s = document.createElement("script"); s.src = "js/vue3d-moteur.js";
    s.onload = () => window.Vue3D ? ok() : ko(new Error("moteur 3D illisible")); s.onerror = () => { s.remove(); ko(new Error("moteur 3D introuvable")); };
    document.head.appendChild(s);
  }).catch(e => { vue3dMoteur = null; throw e; }));
}
/* La molette, les angles et les consignes. S'ils manquent, la vue 3D marche quand même. */
let vue3dGestes = null;
const vue3dChargerGeste = () => window.gesteMonter ? Promise.resolve() : vue3dGestes || (vue3dGestes = new Promise(ok => {
  const s = document.createElement("script"); s.src = "js/geste.js"; s.onload = ok; s.onerror = () => { s.remove(); vue3dGestes = null; ok(); }; document.head.appendChild(s);
}));
function vue3dLegende(id) {
  const spec = EXERCISE_MOTIONS[id];
  return (spec.muscles || []).map(m => m.nom).concat(collectPartMuscleNames(spec.parts || [])).filter(Boolean)
    .map(n => `<span class="mo-leg-item">${esc(n)}</span>`).join("");
}

/* Affiche la vue choisie dans la fiche ouverte. */
function vue3dMonter(racine) {
  vue3dArreter();
  const bloc = racine && racine.querySelector(".v3"); if (!bloc) return;
  const scene = bloc.querySelector(".v3-scene"), id = bloc.dataset.v3, c = vue3dChoix(id);
  scene.innerHTML = ""; if (c === "schema") return;
  const pret = vue3dFigure(scene, id, c);
  if (racine.closest("#modal") && scene.firstElementChild && sheetSnap !== "full") applySheetSnap("full");   // la fiche s'ouvre en grand, avant de s'envoler : le mannequin et sa molette tiennent ensemble
  return pret;
}
/* Préparer la 3D occupe le téléphone un instant : on attend que la fenêtre soit posée, sinon elle se fige en chemin. */
async function vue3dPosee(el) {
  const box = el.closest(".sheet-box"), t = performance.now(), pause = ms => new Promise(ok => setTimeout(ok, ms)); if (!box) return;
  do await pause(16); while (performance.now() - t < 1400 && box.getAnimations().some(a => a.playState === "running"));
}

/* Monte la figure dans `scene` (une fiche, ou le plein écran de la séance). `integree` : déjà en plein écran, pas de
   bouton pour agrandir ; `geste` : avec la molette, l'angle et les consignes ; `siPanne` remplace le message quand la 3D
   ne peut pas s'afficher. Une seule vue vit à la fois. */
async function vue3dFigure(scene, id, c, { integree = false, geste = c === "3d", siPanne } = {}) {
  const tour = vue3dTour, tenue = !!EXERCISE_MOTIONS[id]?.isometrique && id !== "farmer-walk";   // un maintien n'a rien à faire défiler (la marche du fermier, elle, avance)
  const nom = allExercisesForUI().find(x => x.id === id)?.nom || "", alt = `${nom}. ${EXERCISE_MOTIONS[id].alt || EXERCISE_MOTIONS[id].vue2?.alt || ""}`;
  const sombre = !document.documentElement.classList.contains("theme-epure");      // Saphir et Citrine sont clairs
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  scene.innerHTML = `<figure class="motion-wrap v3-fig" data-v3-type="${c}" data-nom="${esc(nom)}">
    <div class="v3-cadre${sombre && c === "3d" ? " v3-sombre" : ""}">${c === "3d" ? `<canvas class="v3-toile" role="img" aria-label="Mannequin 3D : ${esc(alt)}"></canvas>${geste ? `<svg class="v3-calque" aria-hidden="true"></svg>` : ""}<p class="v3-etat" role="status">Chargement…</p>${integree ? "" : `<button type="button" class="v3-agrandir" data-v3-act="plein" aria-label="Voir en plein écran">${icon("expand")}</button>`}`
      : `<video class="v3-video" src="3d/${id}.mp4" poster="3d/${id}.jpg" muted loop playsinline ${calme ? "" : "autoplay"} preload="auto" aria-label="Vidéo 3D : ${esc(alt)}"></video><p class="v3-etat hidden" role="status"></p>`}</div>
    ${geste ? `<div class="v3-geste"><p class="v3-repere"></p><div class="v3-regle${tenue ? " hidden" : ""}"></div></div>` : ""}
    <figcaption class="motion-cap"><span class="mo-legend">${vue3dLegende(id)}</span>
      <span class="mo-ctl">
        ${c === "3d" ? `<button type="button" class="mo-btn v3-angle" data-v3-act="angle" aria-label="Changer d'angle">3/4</button>` : ""}
        ${c === "3d" && tenue ? "" : `<button type="button" class="mo-btn" data-v3-act="play" aria-label="${calme ? "Lancer" : "Mettre en pause"}">${icon(calme ? "play" : "pause")}</button>
        ${geste ? "" : `<button type="button" class="mo-btn" data-v3-act="replay" aria-label="Rejouer">${icon("rotate")}</button>`}
        <button type="button" class="mo-btn mo-speed" data-v3-act="speed" aria-label="Vitesse">1×</button>`}
      </span></figcaption></figure>`;
  const fig = scene.firstElementChild, etat = fig.querySelector(".v3-etat");         // fig : elle quitte la fiche en plein écran
  const panne = txt => { etat.textContent = txt; etat.classList.remove("hidden"); };
  const boutonLecture = joue => { const b = fig.querySelector('[data-v3-act="play"]'); if (b) { fonduLecture(b, joue ? "pause" : "play"); b.setAttribute("aria-label", joue ? "Mettre en pause" : "Lancer"); } };

  if (c === "video") {
    const v = scene.querySelector("video"); v.muted = true;          // iOS n'accepte la lecture automatique que muette
    v.addEventListener("play", () => boutonLecture(true)); v.addEventListener("pause", () => boutonLecture(false));
    v.addEventListener("error", () => panne("Vidéo indisponible. Elle demande une connexion."));
    if (!calme) v.play().catch(() => boutonLecture(false));          // mode économie d'énergie : on lance à la main
    vue3dActive = { joue: () => !v.paused, lecture: x => x ? v.play().catch(() => {}) : v.pause(), vitesse: k => { v.playbackRate = k; },
      rejouer: () => { v.currentTime = 0; v.play().catch(() => {}); }, detruire: () => { v.pause(); v.removeAttribute("src"); v.load(); } };
    return;
  }
  try {
    await vue3dPosee(scene); if (tour !== vue3dTour) return;
    await Promise.all([vue3dChargerMoteur(), geste && vue3dChargerGeste()]); if (tour !== vue3dTour) return;
    const m = await Vue3D.monter(fig.querySelector("canvas"), { exercice: id, url: "3d/mannequin.glb", enLecture: !calme, balance: !calme, sombre,
      auGeste: () => { const b = fig.querySelector(".v3-angle"); if (b) { b.textContent = "Vue"; delete b.dataset.i; } } });
    if (!m) return;
    if (tour !== vue3dTour) { m.detruire(); return; }
    fig.style.setProperty("--v3-muscle", m.teinte);   // la légende prend la couleur du muscle
    let joue = !calme, g = null;
    if (geste && window.gesteMonter) try { g = gesteMonter(fig, m, id, { joue, auDoigt: () => { joue = false; boutonLecture(false); } }); } catch (e) { console.error("Molette du geste", id, e); }
    if (geste && !g) fig.querySelectorAll(".v3-geste, .v3-calque").forEach(x => x.remove());
    vue3dActive = { ...m, joue: () => joue, lecture: x => { joue = x; g?.joue(x); m.lecture(x); boutonLecture(x); }, rejouer: () => { m.figer(0); vue3dActive.lecture(true); }, geste: () => g?.etat() || null, replacer: () => g?.replacer(), detruire: () => { g?.retirer(); m.detruire(); } };
    etat.classList.add("hidden");
  } catch (e) {
    if (tour === vue3dTour && siPanne) siPanne(e); else if (tour === vue3dTour) panne(navigator.onLine === false ? "La vue 3D demande une connexion la première fois." : "La vue 3D ne peut pas s'afficher ici. Le schéma reste disponible.");
  }
}

document.addEventListener("click", e => {
  const o = e.target.closest && e.target.closest("[data-v3-vue]");
  if (o) {
    const bloc = o.closest(".v3"), k = o.dataset.v3Vue, reserve = k !== "schema" && !vue3dOuverte(bloc.dataset.v3);
    if (!reserve) try { localStorage.setItem(VUE3D_CLE, k); } catch { /* stockage indisponible */ }
    bloc.querySelectorAll("[data-v3-vue]").forEach(b => { const a = b === o; b.classList.toggle("active", a); b.setAttribute("aria-selected", a); });
    bloc.querySelector(".v3-schema").classList.toggle("hidden", k !== "schema"); bloc.querySelector(".v3-scene").classList.toggle("hidden", k === "schema");
    if (reserve) { vue3dReservee(bloc.querySelector(".v3-scene"), bloc.dataset.v3); return; }
    vue3dMonter(bloc.parentElement); return;
  }
  const b = e.target.closest && e.target.closest("[data-v3-act]"); if (!b) return;
  const act = b.dataset.v3Act;
  if (act === "plein") { vue3dPlein(!vue3dRetour); return; }        // possible aussi pendant le chargement
  if (!vue3dActive) return;
  if (act === "play") vue3dActive.lecture(!vue3dActive.joue());
  else if (act === "replay") vue3dActive.rejouer();
  else if (act === "speed") { const c = [1, .75, .5], k = c[(c.indexOf(parseFloat(b.dataset.k || "1")) + 1) % 3]; b.dataset.k = k; vue3dActive.vitesse(k); b.textContent = String(k).replace("0.", "0,") + "×"; }
  else if (act === "angle") { const i = b.dataset.i === undefined ? (b.textContent === "Vue" ? 0 : 1) : (Number(b.dataset.i) + 1) % VUE3D_ANGLES.length; b.dataset.i = i; vue3dActive.vue(VUE3D_ANGLES[i][0]); b.textContent = VUE3D_ANGLES[i][1]; }
});
