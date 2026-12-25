/* ==================== VOLUME PAR MUSCLE ====================

   Combien de séries chaque muscle a reçues ces 7 derniers jours, placées
   contre des repères de volume hebdomadaire : sous le minimum (MEV, le moins
   qui fasse encore progresser), suffisant, zone idéale (à partir du bas de la
   fourchette MAV), et au-dessus du maximum récupérable (MRV).

   Les repères viennent de la littérature d'entraînement en hypertrophie
   (Renaissance Periodization et reprises). Les sources ne donnent pas les mêmes
   chiffres : ce sont des points de départ à ajuster, pas des normes. Le
   comptage se fait sur le groupe principal de chaque exercice, sans les
   muscles secondaires : un développé couché compte pour les pectoraux seuls.

   Même données que le reste du suivi (l'historique), rien de nouveau à saisir. */

const VOLUME_REPERES = {
  "pectoraux": { mev: 8, mav: 12, mrv: 22 },
  "dos": { mev: 8, mav: 14, mrv: 25 },
  "epaules": { mev: 6, mav: 10, mrv: 22 },
  "biceps": { mev: 6, mav: 10, mrv: 20 },
  "triceps": { mev: 6, mav: 10, mrv: 18 },
  "quadriceps": { mev: 6, mav: 10, mrv: 20 },
  "ischios-fessiers": { mev: 4, mav: 8, mrv: 16 },
  "mollets": { mev: 6, mav: 10, mrv: 20 },
  "abdos": { mev: 4, mav: 8, mrv: 20 },
  "lombaires": { mev: 2, mav: 4, mrv: 10 }
};
const VOLUME_ZONES = ["Pas travaillé", "Sous le minimum", "Suffisant", "Zone idéale", "Trop"];

/* Séries par groupe sur les 7 derniers jours (fenêtre glissante). */
function volumeSemaine(maintenant = Date.now()) {
  const depuis = maintenant - 7 * 86400000;
  const n = {};
  for (const g of Object.keys(VOLUME_REPERES)) n[g] = 0;
  for (const r of getHistory()) {
    if (r.date < depuis || r.date > maintenant) continue;
    for (const ex of (r.exercises || [])) if (ex.groupe in n) n[ex.groupe] += (ex.sets || []).length;
  }
  return n;
}

/* 0 pas travaillé, 1 sous le minimum, 2 suffisant, 3 zone idéale, 4 trop. */
function volumeZone(groupe, series) {
  const r = VOLUME_REPERES[groupe];
  if (!r || series <= 0) return 0;
  return series < r.mev ? 1 : series < r.mav ? 2 : series <= r.mrv ? 3 : 4;
}

function volumeJaugesHTML(n) {
  return `<div class="vc-liste">${Object.keys(VOLUME_REPERES).sort((a, b) => n[b] - n[a]).map(g => {
    const r = VOLUME_REPERES[g], max = r.mrv * 1.3, pc = v => Math.min(100, v / max * 100).toFixed(1) + "%";
    const zone = volumeZone(g, n[g]);
    return `<div class="vc-row" role="img" aria-label="${esc(LABELS.groupes[g])} : ${n[g]} séries, ${VOLUME_ZONES[zone].toLowerCase()}">
      <span class="vc-nom">${esc(LABELS.groupes[g])}</span>
      <div class="vc-jauge" style="--mev:${pc(r.mev)};--mav:${pc(r.mav)};--mrv:${pc(r.mrv)}"><i class="vc-fill" data-z="${zone}" style="width:${pc(n[g])}"></i></div>
      <span class="vc-n">${n[g]}</span>
    </div>`;
  }).join("")}</div>`;
}

/* ==================== CARTE DE SÉANCE À PARTAGER ====================

   Une image 1080 × 1350 dessinée dans un canvas, avec les couleurs du thème
   actif : durée, volume, séries et les meilleures séries de chaque exercice.
   Le menu de partage du téléphone la propose aux autres applis (Web Share) ;
   sans lui, elle est téléchargée. Rien ne quitte l'appareil de lui-même : c'est
   la personne qui choisit où l'envoyer. Aucun nom ni donnée de profil dedans. */
function meilleureSerieTexte(ex) {
  const s = ex.sets.filter(x => x.reps || x.secondes);
  if (!s.length) return "";
  if (!s.some(x => x.reps)) {
    const t = s.reduce((m, x) => (x.secondes > m.secondes ? x : m));
    return `${t.secondes} s${t.poids ? ` + ${fmtPoids(t.poids)}` : ""}`;
  }
  const b = s.filter(x => x.reps).reduce((m, x) => ((x.poids || 0) * x.reps > (m.poids || 0) * m.reps ? x : m));
  const fr = v => String(v).replace(".", ",");
  return b.poids ? `${fmtPoids(b.poids)} × ${b.reps}` : `${b.reps} reps`;
}

async function carteSeanceBlob(r) {
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch { /* police par défaut */ }
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d"), css = getComputedStyle(document.documentElement);
  const col = (n, d) => css.getPropertyValue(n).trim() || d;
  const bg = col("--bg", "#12110f"), txt = col("--text", "#f4f1ea"), soft = col("--text-soft", "#9aa1ad"), acc = col("--accent", "#ceff00");
  const disp = col("--font-display", "Impact, sans-serif"), corps = getComputedStyle(document.body).fontFamily;
  const rogne = (t, max) => { while (t.length > 1 && g.measureText(t).width > max) t = t.slice(0, -2) + "…"; return t; };
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = acc; g.fillRect(0, 0, W, 14);
  g.textBaseline = "alphabetic";
  g.fillStyle = soft; g.font = `600 40px ${corps}`;
  g.fillText(new Date(r.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), 72, 130);
  g.fillStyle = txt; g.font = `110px ${disp}`;
  g.fillText(rogne((r.nom || "Séance").toUpperCase(), W - 144), 72, 270);
  const stats = [[fmtClock(r.dureeMs), "durée"], [fmtPoids(r.volume || 0, true), "volume"], [String(r.nbSeries || 0), "séries"]];
  stats.forEach(([v, l], i) => {
    const x = [72, 360, 790][i];
    g.fillStyle = i === 1 ? acc : txt; g.font = `96px ${disp}`; g.fillText(v, x, 470);
    g.fillStyle = soft; g.font = `600 36px ${corps}`; g.fillText(l, x, 520);
  });
  const lignes = (r.exercises || []).filter(e => e.sets && e.sets.length).slice(0, 7);
  lignes.forEach((e, i) => {
    const y = 650 + i * 78;
    g.fillStyle = txt; g.font = `600 40px ${corps}`; g.textAlign = "left";
    g.fillText(rogne(e.nom, 600), 72, y);
    g.fillStyle = acc; g.textAlign = "right"; g.fillText(meilleureSerieTexte(e), W - 72, y);
    g.textAlign = "left";
  });
  if ((r.exercises || []).length > lignes.length) {
    g.fillStyle = soft; g.font = `600 34px ${corps}`;
    g.fillText(`et ${(r.exercises || []).length - lignes.length} autre${(r.exercises || []).length - lignes.length > 1 ? "s" : ""}`, 72, 650 + lignes.length * 78);
  }
  g.fillStyle = soft; g.font = `600 36px ${corps}`; g.textAlign = "left";
  const p = maPierre();
  FACETTES.forEach(([pts, o], i) => {                               // la mini-pierre, à ton état du moment
    const f = new Path2D(); pts.split(" ").map(q => q.split(",").map(Number)).forEach(([x, y], k) => f[k ? "lineTo" : "moveTo"](W - 72 - 88 + x * 4, H - 146 + y * 4)); f.closePath();
    g.globalAlpha = i <= p.etape ? o : 0.14; g.fillStyle = i <= p.etape ? acc : soft; g.fill(f);
  });
  g.globalAlpha = 1; g.fillStyle = soft;
  g.fillText(`Carat · pierre ${p.nom.toLowerCase()}, ${enCarats(p.carats)}`, 72, H - 72);
  return new Promise(ok => c.toBlob(ok, "image/png"));
}

/* Le menu de partage du téléphone ; sans lui, l'image est téléchargée. Rend vrai si l'image est partie. */
async function partagerImage(blob, nom, titre) {
  if (!blob) return false;
  try {
    const fichier = new File([blob], nom, { type: "image/png" });
    if (!Natif.estNatif() && navigator.canShare && navigator.canShare({ files: [fichier] })) { await navigator.share({ files: [fichier], title: titre }); return true; }
    return await Natif.exporterFichier(nom, blob);
  } catch (e) {
    if (e && e.name === "AbortError") return false;                          // annulé par la personne : rien à dire
    console.info("Carat : partage impossible", e && e.name);
    return Natif.exporterFichier(nom, blob).catch(() => false);              // refus du système (image longue à préparer) : elle s'enregistre
  }
}
/* Un bouton « Partager » : l'image se prépare, part, et le bouton le montre (js/petits.js). */
async function partageBouton(bouton, image, nom, titre) {
  if (bouton?.getAttribute("aria-busy")) return;                            // double appui
  const j = jauge(bouton); let parti = false;
  try { j.va(.3); const blob = await image(); j.va(1); parti = await partagerImage(blob, nom, titre); }
  finally { if (parti) j.fini(); else j.rate(); }
}
const partagerSeance = (r, bouton) => partageBouton(bouton, () => carteSeanceBlob(r), "seance-carat.png", r.nom || "Séance");
