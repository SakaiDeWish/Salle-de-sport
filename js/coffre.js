/* GymCoach — « coffre » : copie de secours des données dans l'application native (iPhone, Android).

   L'app range tout dans le stockage de la page (localStorage, et IndexedDB pour les photos). Dans une
   application native, le système peut vider ce stockage quand l'appareil manque de place. Le coffre en garde
   une copie dans les fichiers de l'application, que le système n'efface pas tout seul :
     coffre/donnees-a.json et donnees-b.json   toutes les clés gymcoach.*, écrites à tour de rôle : une écriture
                                               coupée en plein milieu laisse toujours l'autre copie intacte ;
     coffre/photos/<id>_<date>.<ext>           les photos de progression.
   Au démarrage, si le stockage a été vidé, la copie la plus récente est remise en place avant l'affichage.
   Chargé avant le reste de l'app. Dans un navigateur, ce fichier ne fait rien. */
window.Coffre = (function () {
  const cap = window.Capacitor, F = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem;
  if (!F) return { actif: false, photos: () => Promise.resolve(), oublierPhoto() {}, ecrire: () => Promise.resolve() };

  const DIR = "DATA", TOUR = "coffre.tour", OUBLI = "coffre.oubli";   // hors du préfixe gymcoach. : ni copiés, ni exportés
  const fichier = t => `coffre/donnees-${t}.json`;
  const racine = document.documentElement;
  let pret = false, fige = false, minuteur = 0, premier = 0, enCours = Promise.resolve(), filePhotos = Promise.resolve();

  /* ---------- Données ---------- */
  function releve() {
    const d = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("gymcoach.")) d[k] = localStorage.getItem(k); }
    return d;
  }
  function ecrire() {
    clearTimeout(minuteur); minuteur = 0; premier = 0;
    if (!pret || fige) return enCours;
    return enCours = enCours.then(async () => {
      const t = localStorage.getItem(TOUR) === "a" ? "b" : "a";
      try {
        await F.writeFile({ path: fichier(t), directory: DIR, encoding: "utf8", recursive: true, data: JSON.stringify({ v: 1, date: Date.now(), donnees: releve() }) });
        poser.call(localStorage, TOUR, t);
      } catch { /* disque plein : l'autre copie reste valable, on réessaie au prochain changement */ }
    });
  }
  /* Regroupe les changements : 2 s de calme, 10 s au plus pendant une séance. */
  function change() {
    if (!pret || fige) return;
    premier ||= Date.now(); clearTimeout(minuteur);
    minuteur = setTimeout(ecrire, Math.max(0, Math.min(2000, premier + 10000 - Date.now())));
  }
  async function lire(t) {
    try {
      const o = JSON.parse((await F.readFile({ path: fichier(t), directory: DIR, encoding: "utf8" })).data);
      return o && o.date > 0 && o.donnees && typeof o.donnees === "object" && Object.keys(o.donnees).length ? { ...o, t } : null;
    } catch { return null; }                                         // absente ou coupée en cours d'écriture
  }

  const poser = Storage.prototype.setItem, oter = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) { if (this !== localStorage) return poser.call(this, k, v); if (fige) return; poser.call(this, k, v); change(); };
  Storage.prototype.removeItem = function (k) { if (this !== localStorage) return oter.call(this, k); if (fige) return; oter.call(this, k); change(); };

  async function demarrer() {
    if (!localStorage.getItem(TOUR)) {                               // premier lancement, ou stockage vidé par le système
      racine.style.visibility = "hidden";
      const secours = setTimeout(() => { racine.style.visibility = ""; }, 4000);
      const copie = (await Promise.all([lire("a"), lire("b")])).filter(Boolean).sort((x, y) => y.date - x.date)[0];
      if (copie) {
        fige = true;                                                 // plus aucune écriture de l'app avant le rechargement
        for (const k of Object.keys(releve())) oter.call(localStorage, k);
        for (const [k, v] of Object.entries(copie.donnees)) poser.call(localStorage, k, v);
        poser.call(localStorage, TOUR, copie.t);
        try { sessionStorage.setItem("coffre.retour", "1"); } catch { /* message facultatif */ }
        location.reload(); return;
      }
      clearTimeout(secours); racine.style.visibility = "";
    }
    pret = true; change();
    if (document.readyState !== "complete") await new Promise(ok => addEventListener("load", ok, { once: true }));
    if (sessionStorage.getItem("coffre.retour")) { sessionStorage.removeItem("coffre.retour"); if (typeof toast === "function") toast("Tes données ont été retrouvées.", 4000); }
    photos();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && minuteur) ecrire(); });
  addEventListener("pagehide", () => { if (minuteur) ecrire(); });

  /* ---------- Photos ----------
     Rapproche les deux côtés : une photo sans fichier est copiée, un fichier sans photo est remis dans l'app.
     Seule une suppression demandée par l'utilisateur (oublierPhoto) efface un fichier. */
  const oublis = () => { try { return JSON.parse(localStorage.getItem(OUBLI)) || []; } catch { return []; } };
  const oublierPhoto = id => poser.call(localStorage, OUBLI, JSON.stringify([...new Set([...oublis(), id])]));
  const enBase64 = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
  const enBlob = (b64, type) => { const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return new Blob([o], { type }); };
  async function rapprocher() {
    let noms = [];
    try { noms = (await F.readdir({ path: "coffre/photos", directory: DIR })).files.map(f => typeof f === "string" ? f : f.name); } catch { /* aucun dossier : aucune photo copiée */ }
    const fichiers = noms.map(n => ({ n, m: /^(\d+)_(\d+)\.(\w+)$/.exec(n) })).filter(x => x.m).map(({ n, m }) => ({ n, id: +m[1], date: +m[2], type: "image/" + m[3] }));
    const oubli = oublis(), reste = [];
    for (const id of oubli) for (const f of fichiers.filter(x => x.id === id)) {
      try { await F.deleteFile({ path: "coffre/photos/" + f.n, directory: DIR }); } catch { reste.push(id); }
    }
    /* Une suppression demandée pendant ce temps reste dans la liste. */
    poser.call(localStorage, OUBLI, JSON.stringify(oublis().filter(id => !oubli.includes(id) || reste.includes(id))));
    const app = await photosTout(), ids = new Set(app.map(p => p.id));
    for (const p of app) if (!fichiers.some(f => f.id === p.id) && !oublis().includes(p.id)) {
      const ext = (/^image\/(\w+)/.exec(p.blob.type) || [])[1] || "jpeg";
      await F.writeFile({ path: `coffre/photos/${p.id}_${Math.round(p.date)}.${ext}`, directory: DIR, recursive: true, data: await enBase64(p.blob) });
    }
    let revenues = 0;
    for (const f of fichiers) if (!ids.has(f.id) && !oubli.includes(f.id) && !oublis().includes(f.id)) {
      const { data } = await F.readFile({ path: "coffre/photos/" + f.n, directory: DIR });
      await photosTx("readwrite", s => s.put({ id: f.id, date: f.date, blob: enBlob(data, f.type) })); revenues++;
    }
    if (revenues && !document.getElementById("panel-photos")?.classList.contains("hidden")) renderPhotos();
  }
  const photos = () => filePhotos = filePhotos.then(rapprocher).catch(() => { /* on réessaie au prochain démarrage */ });

  demarrer();
  return { actif: true, ecrire, photos, oublierPhoto };
})();
