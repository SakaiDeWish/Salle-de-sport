/* Cisele — service worker : RÉSEAU D'ABORD, cache en secours.
   En ligne : le site est toujours à jour (chaque réponse rafraîchit le cache).
   Hors ligne : tout est servi depuis le cache (usage en salle).

   >>> CE NUMÉRO VA PAR PAIRE AVEC APP_VERSION, dans js/shell.js <<<
   L'un vit dans le service worker, l'autre dans la page. Les tenir
   ensemble n'est pas qu'une discipline d'écriture : leur ÉCART est ce
   qui permet à l'app de détecter qu'une page tourne encore sur l'ancien
   code pendant qu'un service worker plus récent a déjà pris la main. */
const CACHE = "gymcoach-v255";
const ASSETS = [
  "./",
  "index.html",
  "css/style.css",
  "css/pc.css",
  "css/parcours.css",
  "js/data.js",
  "js/data-extra.js",
  "js/icons.js",
  "js/motion.js",
  "js/motion-ex.js",
  "js/data-rue.js",
  "js/vue3d.js",
  "3d/apercu.webp",
  "js/program.js",
  "js/conseils.js",
  "js/app.js",
  "js/unite.js",
  "js/ressort.js",
  "js/ui.js",
  "js/stats-info.js",
  "js/annuler.js",
  "js/pave.js",
  "js/salles.js",
  "js/figures.js",
  "js/circuit.js",
  "js/regle.js",
  "js/cycle.js",
  "js/paliers.js",
  "js/workout.js",
  "js/plein-ecran.js",
  "js/seance-ici.js",
  "js/vacances.js",
  "js/sauvegarde.js",
  "js/sport.js",
  "js/decouvrir.js",
  "js/polissage.js",
  "js/tracking.js",
  "js/badges.js",
  "js/photos.js",
  "js/photos-infos.js",
  "js/volume.js",
  "js/parcours.js",
  "js/corps.js",
  "js/exemple.js",
  "js/corps-traces.js",
  "images/corps/face.webp",
  "images/corps/dos.webp",
  "js/direct.js",
  "js/completer.js",
  "js/home.js",
  "js/push.js",
  "js/shell.js",
  "js/pc.js",
  "js/haptique.js",
  "js/transitions.js",
  "js/appui.js",
  "js/petits.js",
  "js/opale.js",
  "js/vivant.js",
  "js/defis.js",
  "js/atelier.js",
  "js/astuces.js",
  "js/pierre.js",
  "js/exercice-nouveau.js",
  "js/import-programme.js",
  "js/partage.js",
  "js/compte.js",
  "js/programmes-connus.js",
  "js/club.js",
  "js/club-gens.js",
  "js/club-serveur.js",
  "js/createur.js",
  "js/import-seances.js",
  "js/programs.js",
  "js/depuis-seances.js",
  "js/retrouver.js",
  "js/maj-programme.js",
  "js/coffre.js",
  "js/signaler.js",
  "js/coque.js",
  "js/natif.js",
  "js/ancrage.js",
  "js/premium.js",
  "js/paiement.js",
  "js/achats.js",
  "js/analyses.js",
  "js/taille.js",
  "js/strates.js",
  "js/suivi.js",
  "js/salle.js",
  "js/bilan.js",
  "manifest.webmanifest",
  "icon.svg",
  "sons/3.wav",
  "sons/2.wav",
  "sons/1.wav",
  "fonts/polices.css",
  "fonts/barlow-400-latin-ext.woff2",
  "fonts/barlow-400-latin.woff2",
  "fonts/barlow-500-latin-ext.woff2",
  "fonts/barlow-500-latin.woff2",
  "fonts/barlow-600-latin-ext.woff2",
  "fonts/barlow-600-latin.woff2",
  "fonts/barlow-700-latin-ext.woff2",
  "fonts/barlow-700-latin.woff2",
  "fonts/besley-600-latin.woff2",
  "fonts/archivo-large-latin.woff2",
  "fonts/anton-latin-75f46c.woff2",
  "fonts/anton-latin-ext-1d324d.woff2",
  "fonts/b612-400-latin.woff2",
  "fonts/b612-700-latin.woff2",
  "confidentialite.html",
  "assistance.html",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && k !== "gymcoach-polices").map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Deux questions que la page peut poser :
   — « quelle version es-tu ? », pour la comparer à la sienne ;
   — « passe devant tout de suite », quand l'utilisateur demande la mise
     à jour depuis les Réglages et qu'une version attend son tour. */
self.addEventListener("message", e => {
  const t = e.data && e.data.type;
  if (t === "version" && e.ports && e.ports[0]) e.ports[0].postMessage(CACHE.replace("gymcoach-", ""));
  if (t === "skip") self.skipWaiting();
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  /* Polices Google : mises en cache à la première visite pour que l'app garde son look hors ligne. */
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open("gymcoach-polices").then(c => c.match(e.request).then(hit =>
      hit || fetch(e.request).then(res => { if (res.ok || res.type === "opaque") c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return; // YouTube, etc. : réseau direct
  /* Vidéos : Safari les lit par morceaux (réponses 206), que le cache ne sait pas garder. Réseau direct. */
  if (url.pathname.endsWith(".mp4")) return;
  if (url.searchParams.has("code")) return;     // retour de connexion : un code à usage unique ne se garde pas
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(hit => hit || caches.match("index.html"))
      )
  );
});

/* Web Push : le serveur réveille ce service worker, même app fermée. */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* charge illisible : message par défaut */ }
  e.waitUntil(self.registration.showNotification(d.titre || "Repos terminé, on reprend", {
    body: d.texte || "", tag: "gymcoach-reprise", renotify: true,
    icon: "icon-192.png", vibrate: [200, 100, 200] }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l =>
    l.length ? l[0].focus() : self.clients.openWindow("./")));
});
