/* =========================================================
   Ciselé — le tableau de bord du Suivi, sans fenêtres
   Quatre zones posées à même la page : Rythme (un graphique pour toutes les mesures ; sur l'année, ta pierre ouverte
   en tranches, js/strates.js), Corps (un muscle à toucher), Force (une rangée de mouvements, une courbe), Mesures. Tout vient de l'historique (js/tracking.js).
   ========================================================= */
const SV_MESURES = {
  seances: { nom: "Séances", un: "séance", des: "séances", de: () => 1 },
  volume: { nom: "Volume", de: r => r.volume || 0, fmt: v => fmtPoids(v, true) },
  temps: { nom: "Temps", de: r => r.dureeMs || 0, fmt: v => { const m = Math.round(v / 6e4); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); } },
  series: { nom: "Séries", un: "série", des: "séries", de: r => r.nbSeries || 0 },
  reps: { nom: "Répétitions", un: "répétition", des: "répétitions", de: r => (r.exercises || []).reduce((n, e) => n + (e.sets || []).reduce((a, s) => a + (s.reps || 0), 0), 0) }
};
const SV_PERIODES = [["semaine", "Semaine"], ["trimestre", "3 mois"], ["annee", "Année"], ["tout", "Tout"]];
const svEtat = { mesure: "seances", periode: "trimestre", i: -1, corps: "volume", muscle: "", liste: false, ex: "", mens: "poids" };
const svNombre = v => v.toLocaleString("fr-FR");
const svPl = (n, un, des = un + "s") => n > 1 ? des : un;
const svMaj = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Les tranches du graphique : { t, fin, lab (sous la barre), nom (au doigt) } ---------- */
function svTranches(periode, h) {
  const now = new Date(), jour = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), out = [], f = (d, o) => d.toLocaleDateString("fr-FR", o);
  if (periode === "semaine") {
    const l = mondayOf(Date.now());
    for (let i = 0; i < 7; i++) { const d = new Date(l.getFullYear(), l.getMonth(), l.getDate() + i); out.push({ t: +d, fin: +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), lab: "LMMJVSD"[i], nom: svMaj(f(d, { weekday: "long", day: "numeric", month: "long" })) }); }
  } else if (periode === "trimestre") {
    const l = mondayOf(Date.now()); let mois = -1;
    for (let i = 12; i >= 0; i--) {
      const d = new Date(l.getFullYear(), l.getMonth(), l.getDate() - 7 * i), neuf = d.getMonth() !== mois; mois = d.getMonth();
      out.push({ t: +d, fin: +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7), lab: neuf && (i < 12 || new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14).getMonth() === mois) ? f(d, { month: "short" }) : "", nom: i ? "Semaine du " + f(d, { day: "numeric", month: "long" }) : "Cette semaine" });
    }
  } else if (periode === "annee") {
    for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push({ t: +d, fin: +new Date(d.getFullYear(), d.getMonth() + 1, 1), lab: f(d, { month: "narrow" }).toUpperCase(), nom: svMaj(f(d, { month: "long", year: "numeric" })), court: svMaj(f(d, { month: "short" })) }); }
  } else {
    const p = jour(new Date(h.length ? Math.min(...h.map(r => r.date)) : Date.now())), mois = (now.getFullYear() - p.getFullYear()) * 12 + now.getMonth() - p.getMonth() + 1;
    const pas = mois <= 12 ? 1 : mois <= 42 ? 3 : 12, d0 = new Date(p.getFullYear(), Math.floor(p.getMonth() / pas) * pas, 1); let an = 0;
    for (let d = d0; d <= now; d = new Date(d.getFullYear(), d.getMonth() + pas, 1)) {
      const neuf = d.getFullYear() !== an; an = d.getFullYear();
      out.push({ t: +d, fin: +new Date(an, d.getMonth() + pas, 1), lab: pas === 1 ? f(d, { month: "narrow" }).toUpperCase() : neuf ? String(an) : "", nom: pas === 1 ? svMaj(f(d, { month: "long", year: "numeric" })) : pas === 3 ? `${Math.floor(d.getMonth() / 3) + 1}${d.getMonth() < 3 ? "er" : "e"} trimestre ${an}` : String(an) });
    }
  }
  return out;
}
const svSomme = (h, m, a, b) => h.reduce((s, r) => r.date >= a && r.date < b ? s + SV_MESURES[m].de(r) : s, 0);
function svRythme(h = getHistory()) {
  const { mesure, periode } = svEtat, m = SV_MESURES[mesure], tr = svTranches(periode, h);
  for (const x of tr) x.v = svSomme(h, mesure, x.t, x.fin);
  const total = tr.reduce((s, x) => s + x.v, 0), debut = tr[0].t, now = new Date();
  /* À comparer : la même durée juste avant, arrêtée au même moment (un mercredi se compare à un mercredi). */
  const recule = d => periode === "semaine" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7, d.getHours(), d.getMinutes())
    : periode === "trimestre" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 91, d.getHours(), d.getMinutes()) : new Date(d.getFullYear() - 1, d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
  const avant = periode === "tout" ? 0 : svSomme(h, mesure, +recule(new Date(debut)), +recule(now));
  return { m, tr, total, avant, ecart: avant ? Math.round((total - avant) / avant * 100) : null };
}
const svValeur = (m, v) => m.fmt ? [m.fmt(v), ""] : [svNombre(v), svPl(v, m.un, m.des)];

/* ---------- La phrase du haut : ce qui compte maintenant, en une ligne ---------- */
function svPhrase(gs) {
  const reste = gs.goal - gs.doneThisWeek, n = gs.streak + (gs.achievedThisWeek ? 0 : 1);
  if (gs.semainePause) return "Mode vacances : ta série t'attend, rien ne se perd.";
  if (gs.achievedThisWeek) return gs.streak > 1 ? `Objectif tenu. <b>${gs.streak} semaines</b> d'affilée.` : "Objectif tenu. Ta série commence ici.";
  return `Encore <b>${reste} ${svPl(reste, "séance")}</b> avant dimanche ${n > 1 ? `pour ta <b>${n}e semaine</b> d'affilée` : "pour lancer ta série"}.`;
}
function svRythmeHtml(gs) {
  return `<section class="sv-zone sv-rythme" aria-label="Rythme">
    <div class="sv-obj goal-card"><span class="sv-pips" role="img" aria-label="${gs.doneThisWeek} ${svPl(gs.doneThisWeek, "séance")} sur ${gs.goal} cette semaine">${Array.from({ length: Math.min(7, Math.max(gs.goal, gs.doneThisWeek)) }, (_, i) => `<i class="${i < gs.doneThisWeek ? "on" : ""}"></i>`).join("")}</span><p>${svPhrase(gs)}</p>${statInfo("streak")}</div>
    <div class="sv-bloc"><div class="sv-lecture"><div class="sv-tete"><p class="sv-quand" id="sv-quand"></p><p class="sv-gros"><strong id="sv-n"></strong> <span id="sv-u"></span><span id="sv-i"></span></p><p class="sv-ecart" id="sv-ecart"></p></div>
    <div class="sv-cadre"><div class="sv-graph" id="sv-graph" role="slider" tabindex="0" aria-label="Graphique : glisse pour lire chaque barre"></div></div></div>
    <div class="sv-per" role="group" aria-label="Période">${SV_PERIODES.map(([k, nom]) => `<button type="button" data-sv-per="${k}">${nom}${k === "annee" && !estPremium() ? icon("gem") : ""}</button>`).join("")}</div>
    <div class="sv-mes" role="group" aria-label="Mesure">${Object.entries(SV_MESURES).map(([k, m]) => `<button type="button" class="chip" data-sv-mes="${k}">${m.nom}</button>`).join("")}</div>
    <div class="sv-bilans" hidden>${bilanLiensHtml()}</div></div>
  </section>`;
}
let svData = null;
/* Sans premium : la vraie courbe est là, floutée, avec la raison et le bouton par-dessus. */
const svVerrou = texte => `<div class="sv-verrou an-verrou"><span class="prem-pastille">${icon("gem")} Premium</span><p>${texte}</p><button class="btn btn-primary btn-sm" type="button" data-premium-pour="analyses">Débloquer</button></div>`;
const svFerme = () => svEtat.periode === "annee" && !estPremium();

/* ---------- L'année : ta pierre s'ouvre, une tranche par mois ----------
   Épaisse, le mois était chargé (mesure choisie) ; brute, l'objectif n'était pas tenu ; une lumière par séance.
   Sans carte graphique, les douze barres restent. */
const svEnPierre = () => svEtat.periode === "annee" && !!window.pierre3dOk && pierre3dOk();
/* Le record du mois : la série la plus lourde parmi celles qui ont battu l'ancien meilleur (mêmes règles que les carats). */
function svRecords(h) {
  const best = new Map(), mois = new Map();
  for (const r of [...h].sort((a, b) => a.date - b.date)) {
    const d = new Date(r.date), cle = d.getFullYear() * 12 + d.getMonth(), ici = new Map();
    for (const ex of r.exercises || []) for (const x of ex.sets || []) { const v = x && valeurSerie(x), k = v && exoCle(ex) + "|" + v[0]; if (v && v[1] > (ici.get(k)?.v || 0)) ici.set(k, { v: v[1], u: v[0], nom: ex.nom, x }); }
    for (const [k, o] of ici) {
      const avant = best.get(k), m = mois.get(cle);
      if (avant != null && o.v > avant + 1e-6 && (!m || (o.u === "kg") > (m.u === "kg") || (o.u === "kg") === (m.u === "kg") && o.v >= m.v)) mois.set(cle, o);
      if (o.v > (avant || 0)) best.set(k, o.v);
    }
  }
  return (t, d = new Date(t), o = mois.get(d.getFullYear() * 12 + d.getMonth())) => !o ? "" : `${o.nom}, ${o.u === "kg" ? `${fmtPoids(o.x.poids)} × ${o.x.reps}` : o.u === "reps" ? o.x.reps + " répétitions" : fmtSec(o.x.secondes)}`;
}
/* L'éclat d'un mois : la part de l'objectif tenue, semaine par semaine (une semaine compte dans le mois de son jeudi).
   Les vacances ne ternissent rien, la semaine en cours ne compte que si elle est déjà tenue. */
function svEclat(a, b, gs, premiere) {
  const ici = weekKey(Date.now()); let s = 0, n = 0;
  for (let w = weekKey(a - 3 * 864e5); w < b; w = semaineSuivante(w)) {
    const jeudi = w + 3.5 * 864e5, fait = gs.perWeek.get(w) || 0; if (jeudi < a || jeudi >= b || w < premiere || w > ici) continue;
    if (w === ici && !gs.tenue(w) || !fait && gs.enPause(w)) continue;
    s += Math.min(1, fait / Math.max(1, gs.objectif(w))); n++;
  }
  return n ? s / n : null;
}
function svMois(d) {
  const h = getHistory(), premiere = Math.min(...h.map(r => r.date)), gains = caratsParSeance(), gs = goalStatus(), record = svRecords(h);
  return d.tr.slice(Math.max(0, d.tr.findIndex(x => x.fin > premiere))).map(x => {
    const l = h.filter(r => r.date >= x.t && r.date < x.fin).sort((a, b) => a.date - b.date), top = Math.max(1, ...l.map(r => r.volume || 0)), e = svEclat(x.t, x.fin, gs, weekKey(premiere));
    return { ...x, n: l.length, volume: l.reduce((a, r) => a + (r.volume || 0), 0), record: record(x.t), poli: e ?? (l.length ? 1 : .3), seances: l.map(r => ({ jour: new Date(r.date).getDate(), part: (r.volume || 0) / top, record: !!gains.get(r.id ?? r.date)?.progres })) };
  });
}
/* La valeur courte, au bout du fil : « 14 », « 12,4 t », « 9 h ». */
const svCourt = v => svEtat.mesure === "volume" ? (enLb() ? svNombre(Math.round(versAff(v) / 1000)) + " k" : fmtNb(Math.round(v / 100) / 10) + " t") : svEtat.mesure === "temps" ? (v < 36e5 ? Math.round(v / 6e4) + " min" : Math.round(v / 36e5) + " h") : svNombre(v);

let svPierre = null;                                                          // { zone, vue, mois, cle, choix }
function svRangePierre() {
  const p = svPierre; if (!p) return; svPierre = null; p.vue?.detruire(); clearTimeout(p.ouvre);
  p.zone.classList.add("part"); setTimeout(() => p.zone.remove(), 260);
}
function svPosePierre(d) {
  const cadre = document.querySelector(".sv-cadre"), M = svMois(d), N = M.length, libre = svFerme() ? Math.max(0, N - 3) : 0, pal = palettePierre(document.documentElement);
  const cle = JSON.stringify([libre, pal, M.map(m => [m.t, m.poli, m.seances])]);
  if (svPierre && svPierre.cle === cle) {                                     // même année : on garde la pierre telle quelle, seule l'épaisseur suit la mesure
    svPierre.mois = M; if (svPierre.zone.parentNode !== cadre) cadre.append(svPierre.zone); svPierre.vue.mesure(M.map(m => m.v)); svPierre.dit(); return;
  }
  const avant = svPierre; svPierre = null;
  if (avant) { avant.vue?.detruire(); avant.zone.remove(); }
  const zone = document.createElement("div"); zone.className = "sv-scene"; zone.setAttribute("role", "group"); zone.setAttribute("aria-label", "Ta pierre, une tranche par mois");
  zone.innerHTML = `<canvas aria-hidden="true"></canvas><svg class="sv-fils" aria-hidden="true"><path/></svg>
    <div class="sv-noms">${M.map((m, i) => `<button type="button" data-i="${i}"${i < libre ? ' class="cache" tabindex="-1" aria-hidden="true"' : ""}><span>${m.court}</span><b></b></button>`).reverse().join("")}</div>
    <p class="sv-dit">${N > 1 ? "Épaisse : mois chargé. Brute : mois creux." : "Une tranche de plus chaque mois."}</p>
    <div class="sv-fiche" hidden><p class="sv-or"></p><p class="sv-lum">Une lumière par séance, dorée quand tu bats un record.</p>
      <button type="button" class="btn btn-ghost btn-sm" data-va="voir">Voir les séances</button>
      <div>${N - libre > 1 ? `<button type="button" data-va="-1" aria-label="Mois précédent">${icon("chevron-left")}</button><button type="button" data-va="1" aria-label="Mois suivant">${icon("chevron-right")}</button>` : ""}<button type="button" data-va="0">Toute la pierre</button></div></div>`;
  cadre.append(zone);
  const B = [...zone.querySelectorAll(".sv-noms button")].reverse(), fils = zone.querySelector("path"), noms = zone.querySelector(".sv-noms"), fiche = zone.querySelector(".sv-fiche"), mot = zone.querySelector(".sv-dit");
  const p = svPierre = { zone, mois: M, cle, choix: avant && avant.choix < N ? avant.choix : -1, vue: null,
    dit() { p.mois.forEach((m, i) => { B[i].lastChild.textContent = svCourt(m.v); B[i].setAttribute("aria-label", `${m.nom} : ${svValeur(svData.m, m.v).join(" ")}`); }); svLit(p.choix); } };
  const montre = i => {
    p.choix = i; zone.classList.toggle("choisi", i >= 0); fiche.hidden = i < 0; svLit(i); if (i < 0) { noms.style.visibility = "visible"; return; } const m = p.mois[i];
    fiche.querySelector(".sv-or").textContent = m.record ? "Record : " + m.record : m.n ? "Aucun record ce mois-ci" : "Aucune séance ce mois-ci"; fiche.querySelector(".sv-or").classList.toggle("sans", !m.record);
    fiche.querySelector(".sv-lum").hidden = !m.n; const v = fiche.querySelector("[data-va=voir]"); v.hidden = !m.n; v.textContent = m.n > 1 ? `Voir les ${m.n} séances` : "Voir la séance";
  };
  p.vue = Strates.monter(zone.querySelector("canvas"), { mois: M, palette: pal, libre, choix: p.choix, ouverte: !!avant,
    auChoix(i, ouverte) { haptique(ouverte ? "selection" : "leger"); montre(i); },
    auFerme() { const b = document.querySelector(".sv-rythme .sv-verrou .btn"); if (b) rebond(b, 1, 1.08, 300); },
    auPerdu() { if (svPierre === p) { svPierre = null; zone.remove(); const refait = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", refait); if (svEnPierre() && document.querySelector(".sv-cadre")) svDessineRythme(); }; document.addEventListener("visibilitychange", refait); setTimeout(refait, 400); } },
    /* À chaque image, les noms et leurs fils suivent les tranches. */
    auCadre({ ouvert, detail, lieux, w }) {
      const o = Math.min(1, Math.max(0, ouvert * 1.6 - .6)) * (1 - Math.min(1, detail * 2)), X = w - 134; mot.style.opacity = N > 1 ? o : 1 - Math.min(1, detail * 2); noms.style.visibility = o > .02 || p.choix < 0 && ouvert > .3 ? "visible" : "hidden"; noms.style.opacity = fils.style.opacity = o; if (o <= .02) return; let t = "";
      lieux.forEach((l, i) => { B[i].style.transform = `translate(${X}px,${l.y.toFixed(1)}px)`; t += `M${(l.bord + 5).toFixed(1)} ${l.y.toFixed(1)}H${X + 2}`; }); fils.setAttribute("d", t);
    } });
  if (!p.vue) { svPierre = null; zone.remove(); return false; }
  zone.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.i) { p.vue.choisir(+b.dataset.i); if (!e.detail) fiche.querySelector("[data-va='1'], [data-va='0']").focus(); }                            // au clavier, on continue dans la fiche
    else if (b.dataset.va === "voir") { const d = new Date(p.mois[p.choix].t); calState.y = d.getFullYear(); calState.m = d.getMonth(); document.querySelector('.seg[data-panel="calendrier"]').click(); scrollTo({ top: 0 }); }
    else { const pas = +b.dataset.va, n = N - libre, k = p.choix; p.vue.choisir(pas ? libre + (k - libre + pas + n) % n : -1); if (!pas && !e.detail) B[k].focus(); }
  });
  zone.addEventListener("keydown", e => { if (e.key === "Escape" && p.choix >= 0) { const k = p.choix; p.vue.choisir(-1); B[k].focus(); } });
  p.dit(); montre(p.choix);
  if (!avant && N > 1) p.ouvre = setTimeout(() => p.vue.ouvrir(true), 520);  // elle se montre entière un instant, puis s'ouvre
  return true;
}
document.addEventListener("pierre-couleurs", () => { if (svPierre) svPierre.vue.couleurs(palettePierre(document.documentElement)); });
/* Les onglets que le doigt vient de toucher (et les mesures) restent à l'écran pendant que la pierre prend sa place,
   jusqu'au bout du mouvement, même quand le téléphone traîne. */
function svGardeOnglets() {
  const per = document.querySelector(".sv-mes"), tete = document.querySelector(".sv-tete"), cadre = document.querySelector(".sv-cadre"), t0 = performance.now(); let stop = false; const lache = () => { stop = true; };
  addEventListener("touchstart", lache, { once: true, passive: true }); addEventListener("wheel", lache, { once: true, passive: true });
  const pas = t => {
    if (stop || !per.isConnected) return; const barre = document.querySelector(".bottom-nav"), bas = (barre && barre.offsetHeight ? barre.getBoundingClientRect().top : innerHeight) - 6, m = Math.min(per.getBoundingClientRect().bottom - bas, tete.getBoundingClientRect().top - 10);
    if (m > 0) scrollBy({ top: m, behavior: "instant" }); if (t - t0 < 560 || t - t0 < 3000 && cadre.getAnimations().length) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

function svDessineRythme() {
  const g = document.getElementById("sv-graph"); if (!g) return;
  const enPierre = svEnPierre(), d = svData = svRythme(), but = svEtat.mesure === "seances" && svEtat.periode === "trimestre" ? getWeeklyGoal() : 0, max = Math.max(1e-9, but, ...d.tr.map(x => x.v)), n = d.tr.length;
  const lect = g.closest(".sv-lecture"), change = lect.classList.contains("pierre") !== enPierre; lect.classList.toggle("pierre", enPierre);
  if (!enPierre) svRangePierre();
  /* Les barres restent en place d'une mesure à l'autre : elles se déforment au lieu de clignoter. */
  if (g.dataset.n !== String(n) || g.dataset.per !== svEtat.periode) {
    g.innerHTML = `<i class="sv-but"></i>${d.tr.map(() => `<span class="sv-col"><i style="height:0"></i><em></em></span>`).join("")}`;
    g.dataset.n = n; g.dataset.per = svEtat.periode; void g.offsetWidth;
  }
  const cols = g.querySelectorAll(".sv-col");
  d.tr.forEach((x, i) => {
    cols[i].firstChild.style.height = x.v ? Math.max(3, x.v / max * 100) + "%" : "0"; cols[i].style.setProperty("--k", i);
    cols[i].className = "sv-col" + (x.v ? "" : " vide") + (i === n - 1 && svEtat.periode !== "semaine" || svEtat.periode === "semaine" && Date.now() >= x.t && Date.now() < x.fin ? " la" : "") + (but && x.v < but ? " bas" : "");
    cols[i].lastChild.textContent = x.lab;
  });
  const lb = g.querySelector(".sv-but"); lb.style.bottom = `calc(22px + (100% - 22px) * ${but / max})`; lb.classList.toggle("on", !!but); lb.dataset.but = but ? `Objectif ${but}` : "";
  document.querySelectorAll("[data-sv-per]").forEach(b => { const on = b.dataset.svPer === svEtat.periode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  document.querySelector(".sv-bilans").hidden = svEtat.periode !== "annee";
  document.querySelectorAll("[data-sv-mes]").forEach(b => { const on = b.dataset.svMes === svEtat.mesure; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  document.getElementById("sv-i").innerHTML = statInfo(svEtat.mesure);
  const z = lect, ferme = svFerme(); z.classList.toggle("ferme", ferme); z.classList.remove("net"); z.querySelector(".sv-verrou")?.remove();
  g.setAttribute("aria-hidden", ferme || enPierre); g.tabIndex = ferme || enPierre ? -1 : 0; document.querySelector(".sv-gros").setAttribute("aria-hidden", ferme); document.getElementById("sv-ecart").setAttribute("aria-hidden", ferme);
  if (ferme) z.insertAdjacentHTML("beforeend", svVerrou("Ton année entière, mois par mois."));
  g.setAttribute("aria-valuemin", 0); g.setAttribute("aria-valuemax", n - 1);
  if (enPierre && svPosePierre(d) !== false) { if (change && g.dataset.vu) svGardeOnglets(); }
  else { if (enPierre) lect.classList.remove("pierre"); svLit(-1); }
  g.dataset.vu = 1;
}
/* Le grand chiffre : le total de la période, ou la barre sous le doigt. */
function svLit(i) {
  const g = document.getElementById("sv-graph"); if (!g || !svData || (i >= 0 && svFerme() && !svPierre)) return;
  const d = svData, x = svPierre ? svPierre.mois[i] : d.tr[i], [v, u] = svValeur(d.m, x ? x.v : d.total); svEtat.i = x ? i : -1;
  g.closest(".sv-lecture").classList.toggle("net", !!x && !!svPierre); g.classList.toggle("lu", !!x); g.querySelectorAll(".sv-col").forEach((c, k) => c.classList.toggle("ici", k === i));
  document.getElementById("sv-n").textContent = v; document.getElementById("sv-u").textContent = u;
  document.getElementById("sv-quand").textContent = x ? x.nom : { semaine: "Cette semaine", trimestre: "Ces 3 derniers mois", annee: "Ces 12 derniers mois", tout: "Depuis le début" }[svEtat.periode];
  const e = document.getElementById("sv-ecart"), sem = Math.max(1, (Date.now() - Math.max(d.tr[0].t, Math.min(...getHistory().map(r => r.date)))) / 6048e5);
  e.innerHTML = x && svPierre ? (!x.n ? "&nbsp;" : svEtat.mesure === "volume" ? `<b>${x.n}</b> ${svPl(x.n, "séance")}` : `<b>${fmtPoids(x.volume, true)}</b> soulevés`) : x ? "&nbsp;" : d.ecart != null ? `<b class="${d.ecart >= 0 ? "haut" : ""}">${d.ecart > 0 ? "+" : d.ecart < 0 ? "−" : ""}${Math.abs(d.ecart)} %</b> par rapport ${{ semaine: "à la semaine d'avant", trimestre: "aux 3 mois d'avant", annee: "à l'année d'avant" }[svEtat.periode]}`
    : svEtat.periode === "semaine" ? "&nbsp;" : `${(d.m.fmt ? d.m.fmt(d.total / sem) : svNombre(Math.round(d.total / sem * 10) / 10))} par semaine en moyenne`;
  g.setAttribute("aria-valuenow", x ? i : d.tr.length - 1); g.setAttribute("aria-valuetext", `${document.getElementById("sv-quand").textContent} : ${v} ${u}`);
}

/* ---------- Corps : le mannequin, un muscle à toucher ---------- */
const SV_CORPS = [["volume", "Volume"], ["recup", "Récupération"], ["repart", "Répartition"]];
const svDuree = ms => ms >= 36 * 36e5 ? Math.round(ms / 864e5) + " j" : Math.max(1, Math.round(ms / 36e5)) + " h";
function svMuscles() {
  const n = volumeSemaine(), r = recuperationMuscles(), p = globalStats().parGroupe, tot = Object.values(p).reduce((a, b) => a + b, 0) || 1, top = Math.max(1, ...Object.values(p)), out = {};
  for (const g of Object.keys(VOLUME_REPERES)) {
    const z = volumeZone(g, n[g]), x = r[g], pret = !x || x.pc >= 1, part = (p[g] || 0) / tot;
    out[g] = { z, series: n[g], pret, x, part,
      volume: { force: [0, .3, .6, 1, 1][z], chaud: z === 4, dit: `${n[g]} ${svPl(n[g], "série")} en 7 jours`, mot: VOLUME_ZONES[z] },
      recup: { force: pret ? .16 : 1 - x.pc * .5, chaud: !pret, dit: !x ? "Jamais travaillé" : pret ? "Prêt" : "Prêt dans " + svDuree(x.reste), mot: !x ? "" : pret ? "Récupéré" : Math.round(x.pc * 100) + " % récupéré" },
      repart: { force: (p[g] || 0) / top, chaud: false, dit: "de tes séries", mot: `${Math.round(part * 100)} %` } };
  }
  return out;
}
function svCorpsResume(M) {
  const l = Object.keys(M), noms = a => a.map(g => LABELS.groupes[g].toLowerCase()).join(", ");
  if (svEtat.corps === "recup") { const f = l.filter(g => !M[g].pret); return f.length ? `<b>${l.length - f.length} muscles sur ${l.length}</b> prêts. Encore fatigués : ${noms(f)}.` : "<b>Tout est prêt.</b> Tu peux travailler n'importe quel muscle."; }
  if (svEtat.corps === "repart") { const t = l.slice().sort((a, b) => M[b].part - M[a].part), bas = t[t.length - 1]; return `Le plus travaillé : <b>${noms([t[0]])}</b>. Le moins : <b>${noms([bas])}</b>.`; }
  const ideal = l.filter(g => M[g].z === 3).length, trop = l.filter(g => M[g].z === 4), rien = l.filter(g => M[g].z === 0);
  return `${ideal ? `<b>${ideal} ${svPl(ideal, "muscle")}</b> en zone idéale cette semaine.` : "Aucun muscle en zone idéale pour l'instant."}${trop.length ? ` Trop : ${noms(trop)}.` : rien.length && rien.length <= 4 ? ` Oublié${rien.length > 1 ? "s" : ""} : ${noms(rien)}.` : ""}`;
}
/* La légende des couleurs, sous le corps : [force, orange ?, mot]. Mêmes teintes que les muscles, celle du muscle touché ressort. */
const SV_LEGENDE = {
  volume: [[0, 0, "Rien"], [.3, 0, "Trop peu"], [.6, 0, "Suffisant"], [1, 0, "Idéal"], [1, 1, "Trop"]],
  recup: [[.16, 0, "Prêt"], [.55, 1, "Bientôt prêt"], [1, 1, "Fatigué"]],
  repart: [[0, 0, "Peu travaillé"], [1, 0, "Très travaillé"]]
};
function svLegende(k, m) {
  if (svEtat.liste && k !== "volume") return "";                               // en liste, ces deux lectures écrivent déjà leur valeur
  const ici = !m || k === "repart" ? -1 : k === "volume" ? m.z : m.pret ? 0 : m.x.pc >= .5 ? 1 : 2;
  return SV_LEGENDE[k].map(([f, c, mot], i) => `<li class="${c ? "chaud" : ""}${i === ici ? " ici" : ""}" style="--f:${f}"><i${svEtat.liste ? ` class="vc-fill" data-z="${i}"` : ""}></i>${mot}</li>`).join("");
}
function svCorpsHtml() {
  const M = svMuscles(), k = svEtat.corps;
  const fig = f => `<div class="sv-fig"><img src="images/corps/${f}.webp" alt="" width="600" height="1290"><svg viewBox="0 0 200 430">${Object.entries(CORPS_TRACES[f]).map(([g, d]) =>
    `<path d="${d}" fill-rule="evenodd" data-sv-muscle="${g}" role="button" tabindex="${f === "face" || !CORPS_TRACES.face[g] ? 0 : -1}" aria-label="${esc(LABELS.groupes[g])} : ${esc(M[g][k].mot + " " + M[g][k].dit)}"></path>`).join("")}</svg></div>`;
  return `<section class="sv-zone sv-corps" aria-label="Corps">
    <div class="sv-titre"><h2>Corps</h2><button type="button" class="sv-lien" data-sv-liste aria-pressed="${svEtat.liste}">${svEtat.liste ? "Le corps" : "En liste"}</button></div>
    <div class="sv-onglets" role="group" aria-label="Ce que montre le corps">${SV_CORPS.map(([c, nom]) => `<button type="button" data-sv-corps="${c}" class="${c === k ? "on" : ""}" aria-pressed="${c === k}">${nom}</button>`).join("")}</div>
    ${svEtat.liste ? svCorpsListe(M) : `<div class="sv-figs">${fig("face")}${fig("dos")}</div>`}
    <ul class="sv-legende" id="sv-legende" aria-label="Couleurs"></ul>
    <div class="sv-muscle" id="sv-muscle" aria-live="polite"></div>
  </section>`;
}
function svCorpsListe(M) {
  const k = svEtat.corps, v = g => k === "volume" ? M[g].series : k === "recup" ? (M[g].pret ? 2 : M[g].x.pc) : M[g].part, l = Object.keys(M).sort((a, b) => k === "recup" ? v(a) - v(b) : v(b) - v(a));
  if (k === "volume") return volumeJaugesHTML(volumeSemaine());
  return `<div class="vc-liste">${l.map(g => { const m = M[g][k], w = k === "recup" ? (M[g].x ? M[g].x.pc : 1) : m.force;
    return `<div class="rec-row" role="img" aria-label="${esc(LABELS.groupes[g])} : ${esc(m.mot + " " + m.dit)}"><span class="vc-nom">${esc(LABELS.groupes[g])}</span><div class="vc-jauge rec-jauge"><i class="vc-fill" data-z="${k === "recup" && M[g].pret ? 1 : 3}" style="width:${Math.round(w * 100)}%"></i></div><span class="rec-etat">${k === "recup" ? (!M[g].x ? "jamais" : M[g].pret ? "prêt" : svDuree(M[g].x.reste)) : Math.round(M[g].part * 100) + " %"}</span></div>`; }).join("")}</div>`;
}
function svPeintCorps() {
  const z = document.querySelector(".sv-corps"); if (!z) return;
  const M = svMuscles(), k = svEtat.corps, sel = svEtat.muscle;
  z.querySelectorAll("path[data-sv-muscle]").forEach(p => { const g = p.dataset.svMuscle, m = M[g][k]; p.style.setProperty("--f", m.force.toFixed(2)); p.classList.toggle("chaud", m.chaud); p.classList.toggle("ici", g === sel); p.setAttribute("aria-label", `${LABELS.groupes[g]} : ${m.mot} ${m.dit}`); });
  z.classList.toggle("choisi", !!sel);
  z.querySelectorAll("[data-sv-corps]").forEach(b => { const on = b.dataset.svCorps === k; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  const m = sel && M[sel], leg = document.getElementById("sv-legende");
  leg.className = "sv-legende " + k; leg.innerHTML = svLegende(k, m);
  document.getElementById("sv-muscle").innerHTML = !m ? `<p>${svCorpsResume(M)}</p>${statInfo(k === "repart" ? "muscles" : k === "volume" ? "series" : "") || ""}`
    : `<div class="sv-m-tete"><strong>${esc(LABELS.groupes[sel])}</strong><button type="button" class="sv-lien" data-sv-muscle="">Fermer</button></div>
      <dl class="sv-m-faits">${SV_CORPS.map(([c]) => `<div class="${c === k ? "on" : ""}"><dt>${esc(M[sel][c].mot || M[sel][c].dit)}</dt><dd>${M[sel][c].mot ? esc(M[sel][c].dit) : ""}</dd></div>`).join("")}</dl>`;
}

/* ---------- Force : une rangée de mouvements, une courbe ---------- */
function svForceDonnees() {
  const { parEx } = analysesDonnees(), stables = new Set(analysesPlateaux(parEx).map(p => p.id));
  return computePRs().map(p => ({ ...p, rm: parEx.get(p.cle)?.pts || [], stable: stables.has(p.cle) })).sort((a, b) => b.points.length - a.points.length).slice(0, 14);
}
function svForceHtml() {
  const l = svForceDonnees(); if (!l.length) return "";
  if (!l.some(e => e.cle === svEtat.ex)) svEtat.ex = (l.find(e => e.id === svEtat.ex) || l[0]).cle;
  return `<section class="sv-zone sv-force" aria-label="Force">
    <div class="sv-titre"><h2>Force</h2>${statInfo("rm1")}</div>
    <div class="sv-lifts">${l.map((e, i) => `<button type="button" class="sv-lift" data-sv-ex="${esc(e.cle)}"><span class="sv-l-nom">${esc(e.nom)}</span>${i && !estPremium() ? icon("gem") : ""}<span class="sv-l-val">${fmtPoids(e.best.poids)}<small> × ${e.best.reps}</small></span>${sparkline(e.points, 120, 34) || `<span class="sv-l-un">1 séance</span>`}</button>`).join("")}</div>
    <div class="sv-courbe" id="sv-courbe"></div></section>`;
}
function svPeintForce() {
  const z = document.getElementById("sv-courbe"); if (!z) return;
  const l = svForceDonnees(), e = l.find(x => x.cle === svEtat.ex) || l[0], prem = estPremium(), ferme = !prem && e !== l[0], st = l.find(x => x.stable) || l[1] || l[0];       // gratuit : la courbe du mouvement le plus suivi
  document.querySelectorAll("[data-sv-ex]").forEach(x => { const on = x.dataset.svEx === e.cle; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
  const rm = e.rm.length ? e.rm[e.rm.length - 1].poids : 0;
  const conseil = "<b>Stable depuis 3 séances</b> : allège de 10 % pendant une semaine, ou change le nombre de répétitions.";
  z.innerHTML = `<div class="sv-lecture${ferme ? " ferme" : ""}"><div class="sv-flou"${ferme ? " inert aria-hidden=\"true\"" : ""}><p class="sv-c-tete"><strong>${rm ? fmtPoids(rm, true) : fmtPoids(e.best.poids)}</strong> <span>${rm ? "sur une seule répétition (estimé)" : "record"}</span></p>
    ${e.rm.length > 1 ? evolutionChart(e.rm, { w: 340 }) : `<p class="video-hint">Encore une séance avec ce mouvement et sa courbe apparaît.</p>`}</div>${ferme ? svVerrou("La courbe de chacun de tes mouvements.") : ""}</div>
    <p class="sv-c-pied">Record : ${fmtPoids(e.best.poids)} × ${e.best.reps}, le ${new Date(e.best.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.${prem && e.stable ? " " + conseil : ""}</p>${lieuxHtml(e.id, e.lieu)}
    ${prem || ferme ? "" : `<div class="sv-lecture ferme sv-conseil"><p class="sv-c-pied sv-flou" inert aria-hidden="true">${esc(st.nom)}. ${conseil} Reprends ensuite ta charge habituelle, une répétition de plus à chaque séance.</p>${svVerrou("Les mouvements qui ne progressent plus, et quoi changer.")}</div>`}`;
}

/* ---------- Mesures : poids et tours, une ligne chacun ---------- */
function svMesuresHtml() {
  const poids = loadJSON(STORAGE_KEYS.weights, []).slice().sort((a, b) => a.date - b.date), prem = estPremium(), liste = getMensurations(), res = mensurationsResume(liste);
  const fr = v => String(Math.round(v * 10) / 10).replace(".", ","), signe = (d, u) => d == null ? "" : !d ? "stable" : (d > 0 ? "+" : "−") + fr(Math.abs(d)) + " " + u;
  const L = [];
  if (poids.length) { const a = poids[poids.length - 1], p = poids[poids.length - 2]; L.push({ k: "poids", nom: "Poids", val: fmtPoids(a.kg), delta: p ? signe(versAff(a.kg) - versAff(p.kg), uPoids()) : "", pts: poids.map(w => ({ date: w.date, poids: w.kg })), unit: "kg" }); }
  if (prem) for (const [k, nom] of MENSURATIONS) if (res[k]) L.push({ k, nom, val: fr(res[k].dernier.poids) + " cm", delta: signe(res[k].delta, "cm"), pts: res[k].pts, unit: "cm" });
  const der = Math.max(0, poids.length ? poids[poids.length - 1].date : 0, prem && liste.length ? liste[liste.length - 1].date : 0);
  const ligne = x => `<button type="button" class="sv-mrow" data-sv-mens="${x.k}" aria-expanded="${svEtat.mens === x.k && x.pts.length > 1}"><span class="mens-nom">${x.nom}</span>${x.pts.length > 1 ? sparkline(x.pts, 90, 26) : "<i></i>"}<span class="mens-val">${x.val}</span><span class="mens-delta">${x.delta}</span></button>${svEtat.mens === x.k && x.pts.length > 1 ? evolutionChart(x.pts, { w: 340, unit: x.unit }) : ""}`;
  const champ = (nom, attrs, ph) => `<label class="mens-champ">${nom}<input type="number" inputmode="decimal" step="0.1" ${attrs} placeholder="${ph}"></label>`;
  return `<section class="sv-zone sv-mesures" id="mens-carte" aria-label="Mesures">
    ${disclosure("dash.mens", {
      summary: `<span class="disc-title">Mesures</span><span class="disc-meta">${der ? "relevé du " + new Date(der).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "aucun relevé"}</span>`,
      label: "Relever", what: (prem ? "Le matin à jeun, toujours au même endroit. Laisse vide ce que tu ne mesures pas." : "Le matin à jeun.") + " " + statInfo("poidsCorps"),
      detail: `<form id="mens-form" class="mens-form" autocomplete="off">${champ("Poids", `name="poids" id="weight-input" min="${enLb() ? 44 : 20}" max="${enLb() ? 660 : 300}"`, uPoids())}${prem ? MENSURATIONS.map(([k, nom]) => champ(nom, `name="${k}" min="5" max="250"`, "cm")).join("") : ""}
        <button class="btn btn-ghost mens-ok" type="submit" id="weight-add">Enregistrer</button></form>` })}
    ${L.length ? `<div class="sv-mliste">${L.map(ligne).join("")}</div>` : ""}
    ${prem ? "" : premiumApercu("mensurations", { vu: `<div class="sv-mliste">${ligne({ k: "x", nom: "Bras", val: "38,5 cm", delta: "+0,5 cm", pts: [37, 37.4, 37.8, 38.5].map((poids, i) => ({ date: i, poids })) })}</div>`,
      cache: `<div class="sv-mliste">${["Taille", "Cuisse"].map((nom, i) => ligne({ k: "x", nom, val: ["82 cm", "58 cm"][i], delta: ["−1 cm", "+1 cm"][i], pts: [2, 1, 1.4, i].map((poids, j) => ({ date: j, poids })) })).join("")}</div>`, texte: "Bras, taille, cuisses, avec la courbe de chacun." })}
  </section>`;
}
document.addEventListener("submit", e => {
  if (e.target.id !== "mens-form") return;
  e.preventDefault();
  const lu = n => parseFloat(String(n.value).replace(",", ".")), F = e.target.elements, v = {}, kg = versKg(lu(F.poids)), poidsOk = kg >= 20 && kg <= 300;
  if (estPremium()) for (const [k] of MENSURATIONS) { const x = lu(F[k]); if (x >= 5 && x <= 250) v[k] = Math.round(x * 10) / 10; }
  if (!poidsOk && !Object.keys(v).length) { toast(estPremium() ? "Entre ton poids, ou une mesure entre 5 et 250 cm." : "Entre ton poids.", 3500); return; }
  if (poidsOk) saveJSON(STORAGE_KEYS.weights, [...loadJSON(STORAGE_KEYS.weights, []), { date: Date.now(), kg }].sort((a, b) => a.date - b.date));
  if (Object.keys(v).length) {
    const liste = getMensurations(), jour = new Date().toDateString(), meme = liste.find(x => new Date(x.date).toDateString() === jour);   // un relevé par jour : on complète
    if (meme) Object.assign(meme.v, v); else liste.push({ date: Date.now(), v });
    saveJSON(STORAGE_KEYS.mensurations, liste);
  }
  haptique("succes"); renderDashboard();
});

/* ---------- La page ---------- */
function svPierreHtml(gs) {
  const pierre = maPierre(), badges = computeBadges(), ok = badges.filter(b => b.ok).length;
  return `<section class="sv-zone xp-card" aria-label="Ta pierre et tes badges">${disclosure("dash.xp", {
    summary: `<span class="xp-level">${miniPierre(pierre.etape)} ${pierre.nom}</span><span class="disc-meta">${enCarats(pierre.carats)}</span>`,
    label: `Badges ${ok}/${badges.length}`, what: `Tes séances polissent ta pierre. ${statInfo("carats")}`, detail: `${pierreFriseHtml(pierre, gs)}<div class="badges-zone">${badgesPanneau(badges)}</div>` })}</section>`;
}
function renderDashboard() {
  const p = document.getElementById("panel-dashboard"), vide = !getHistory().length;
  if (vide) return fantomeSuivi(p);                                           // js/exemple.js : les mêmes cases, éteintes
  const gs = goalStatus();
  svPierre?.zone.remove();                                                    // la pierre ouverte survit au nouveau dessin de la page
  p.innerHTML = svRythmeHtml(gs) + svCorpsHtml() + svForceHtml() + svLibreHtml() + svPierreHtml(gs) + svMesuresHtml();
  svDessineRythme(); svPeintCorps(); svPeintForce();
  rallume("suivi", p.querySelectorAll(".sv-bloc, .sv-corps, .sv-force"));
  svCle = cleEcran(); svPret = JSON.stringify(svEtat);
}
/* Le tableau de bord déjà dessiné est-il encore juste ? Rien n'a changé, et on l'avait quitté tel qu'il s'ouvre. */
let svCle = "", svPret = "";
function suiviAJour() {
  const oui = svCle === cleEcran() && !document.getElementById("panel-dashboard").classList.contains("hidden") && !!document.getElementById("sv-graph");
  if (oui) Object.assign(svEtat, JSON.parse(svPret)); return oui;
}
document.addEventListener("click", e => {
  const c = e.target.closest && e.target.closest("[data-sv-per],[data-sv-mes],[data-sv-corps],[data-sv-liste],[data-sv-muscle],[data-sv-ex],[data-sv-mens]"); if (!c) return;
  const d = c.dataset;
  if (d.svPer) { svEtat.periode = d.svPer; svDessineRythme(); }
  else if (d.svMes) { svEtat.mesure = d.svMes; svDessineRythme(); c.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }
  else if (d.svCorps) { svEtat.corps = d.svCorps; if (svEtat.liste) svRefaitCorps(); else svPeintCorps(); }
  else if ("svListe" in d) { svEtat.liste = !svEtat.liste; svEtat.muscle = ""; svRefaitCorps(); }
  else if ("svMuscle" in d) { svEtat.muscle = svEtat.muscle === d.svMuscle ? "" : d.svMuscle; svPeintCorps(); }
  else if (d.svEx) { svEtat.ex = d.svEx; svPeintForce(); c.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }
  else if (d.svMens) { svEtat.mens = svEtat.mens === d.svMens ? "" : d.svMens; const y = document.querySelector(".sv-mesures"); y.outerHTML = svMesuresHtml(); }
  haptique("selection");
});
function svRefaitCorps() { document.querySelector(".sv-corps").outerHTML = svCorpsHtml(); svPeintCorps(); }
/* Lecture au doigt : la barre sous le doigt remplit le grand chiffre, le total revient quand on lâche. */
(function () {
  let actif = false;
  const sous = (g, x) => { const c = g.querySelectorAll(".sv-col"), a = c[0].getBoundingClientRect().left, b = c[c.length - 1].getBoundingClientRect().right; return Math.max(0, Math.min(c.length - 1, Math.floor((x - a) / (b - a) * c.length))); };
  const va = e => { const g = document.getElementById("sv-graph"), i = sous(g, e.clientX); if (i !== svEtat.i) { svLit(i); haptique("selection"); } };
  document.addEventListener("pointerdown", e => { const g = e.target.closest && e.target.closest("#sv-graph"); if (!g) return; actif = true; va(e); });
  document.addEventListener("pointermove", e => { const g = e.target.closest && e.target.closest("#sv-graph"); if (actif || (g && e.pointerType === "mouse")) va(e); else if (e.pointerType === "mouse" && svEtat.i >= 0 && !g) svLit(-1); });
  for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, () => { if (actif) { actif = false; svLit(-1); } });
  document.addEventListener("keydown", e => {
    const c = e.target;
    if (c.id === "sv-graph" && /^Arrow(Left|Right)$|^Escape$/.test(e.key)) { e.preventDefault(); const n = svData.tr.length, i = svEtat.i < 0 ? n : svEtat.i; svLit(e.key === "Escape" ? -1 : Math.max(0, Math.min(n - 1, i + (e.key === "ArrowLeft" ? -1 : 1)))); }
    else if (c.matches && c.matches("path[data-sv-muscle]") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); c.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
  });
  /* En quittant la page, tout revient à l'état de départ. */
  document.addEventListener("remballe", e => { if (e.target.id !== "view-suivi" && e.target.id !== "panel-dashboard") return; if (JSON.stringify(svEtat) !== svPret) svCle = ""; svRangePierre(); Object.assign(svEtat, { mesure: "seances", periode: "trimestre", i: -1, corps: "volume", muscle: "", liste: false, ex: "", mens: "poids" }); sessionsState.n = 2; });
})();
