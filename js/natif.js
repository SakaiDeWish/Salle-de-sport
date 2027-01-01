/* Cisele — pont vers l'application native (Capacitor).
   Dans le navigateur, rien ne change : estNatif() est faux et chaque fonction rend la main.
   Dans l'enveloppe iOS / Android, les retours tactiles et les notifications de fin de repos passent
   par les plugins natifs (Haptics, LocalNotifications), à la place du Web Push et de l'astuce iPhone. */
const Natif = (function () {
  const cap = () => window.Capacitor;
  const estNatif = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
  const plugin = nom => (cap() && cap().Plugins && cap().Plugins[nom]) || null;
  const ID_REPOS = 4201;
  let permission = null;

  /* Un son de fin de repos par le lecteur de l'iPhone (il passe le mode silencieux) : rend vrai s'il est là. */
  function son(nom, volume) {
    const S = plugin("Son");
    if (!estNatif() || !S) return false;
    S.jouer({ nom, volume }).catch(e => console.warn("son natif", e));
    return true;
  }

  /* Retour tactile : rend vrai si le plugin l'a joué. */
  function haptique(type) {
    const H = plugin("Haptics");
    if (!estNatif() || !H) return false;
    try {
      if (type === "repos") H.vibrate({ duration: 600 });   // fin de repos : une seule longue secousse
      else if (type === "decompte") H.vibrate({ duration: 150 });
      else if (type === "succes") H.notification({ type: "SUCCESS" });
      else if (type === "erreur") H.notification({ type: "ERROR" });
      else if (type === "seuil" || type === "moyen") H.impact({ style: "MEDIUM" });
      else if (type === "leger") H.impact({ style: "LIGHT" });
      else H.selectionChanged();
      return true;
    } catch { return false; }
  }

  async function notifPermission() {
    const N = plugin("LocalNotifications");
    if (!estNatif() || !N) return false;
    try {
      const r = await N.checkPermissions();
      permission = r.display === "granted" ? r : await N.requestPermissions();
      return permission.display === "granted";
    } catch { return false; }
  }

  /* Notification locale à l'heure exacte : fonctionne app fermée, sans serveur. */
  async function notifProgrammer(delaiSec, texte) {
    const N = plugin("LocalNotifications");
    if (!estNatif() || !N) return false;
    try {
      if (!(await notifPermission())) return false;
      await N.cancel({ notifications: [{ id: ID_REPOS }] });
      await N.schedule({ notifications: [{ id: ID_REPOS, title: "Repos terminé, on reprend", body: texte || "",
        schedule: { at: new Date(Date.now() + delaiSec * 1000 + 1000), allowWhileIdle: true }, sound: "defaut.caf" }] });   // sans « sound », l'iPhone verrouillé ne vibre pas
      return true;
    } catch { return false; }
  }
  async function notifAnnuler() {
    const N = plugin("LocalNotifications");
    if (!estNatif() || !N) return;
    try { await N.cancel({ notifications: [{ id: ID_REPOS }] }); } catch { /* rien à annuler */ }
  }

  /* Exports (sauvegarde, CSV, programme, carte de séance). Une app native n'a pas de téléchargement : le fichier est
     préparé dans son dossier temporaire, puis le menu de partage du téléphone s'ouvre (Fichiers, Mail, AirDrop…).
     Dans le navigateur, c'est un téléchargement ordinaire. */
  async function partagerFichier(nom, blob) {
    const F = plugin("Filesystem"), P = plugin("Share");
    try {
      if (!F || !P) throw new Error("plugins absents");
      const data = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
      try { await F.rmdir({ path: "partage", directory: "CACHE", recursive: true }); } catch { /* premier export */ }
      const { uri } = await F.writeFile({ path: "partage/" + nom, directory: "CACHE", recursive: true, data });
      await P.share({ files: [uri], dialogTitle: "Enregistrer ou envoyer" });
      return true;
    } catch (e) {
      if (!/cancel|in progress/i.test(String(e && e.message)) && typeof toast === "function") toast("L'export n'a pas pu se faire. Réessaie.", 3500);
      return false;                                                  // annulé par la personne : rien à dire
    }
  }
  function exporterFichier(nom, blob) {
    if (estNatif()) return partagerFichier(nom, blob);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return Promise.resolve(true);
  }

  /* Lien de programme : menu de partage du téléphone. true : envoyé ; false : annulé ; null : pas de menu ici, à copier. */
  async function partagerLien(o) {
    const P = plugin("Share");
    try {
      if (estNatif() && P) await P.share({ ...o, dialogTitle: o.title });
      else if (navigator.share) await navigator.share(o);
      else return null;
      return true;
    } catch (e) { return (e && e.name === "AbortError") || /cancel/i.test(String(e && e.message)) ? false : null; }
  }

  /* La barre d'état prend la couleur du thème, et son heure reste lisible : chiffres blancs sur un thème sombre, noirs sur un clair.
     Appelée à chaque changement de thème (applyTheme), et deux fois au lancement : le réglage de départ de l'enveloppe s'applique
     quand l'écran apparaît, parfois après la page. */
  function barre(couleur) {
    const S = plugin("StatusBar"); if (!estNatif() || !S || !/^#[0-9a-f]{6}$/i.test(couleur || "")) return;
    const [r, v, b] = [1, 3, 5].map(i => parseInt(couleur.slice(i, i + 2), 16)), clair = 0.299 * r + 0.587 * v + 0.114 * b > 140;
    try { Promise.resolve(S.setBackgroundColor({ color: couleur })).catch(() => {}); Promise.resolve(S.setStyle({ style: clair ? "LIGHT" : "DARK" })).catch(() => {}); } catch { /* facultatif */ }
  }
  function demarrer() {
    if (!estNatif()) return;
    document.documentElement.setAttribute("data-natif", "");         // attribut : changer de thème réécrit les classes
    /* Une page de l'app ne s'ouvre pas dans Safari : le lien mène à la version en ligne. */
    document.addEventListener("click", e => {
      const l = e.target.closest && e.target.closest('a[href^="confidentialite.html"], a[href^="assistance.html"]');
      if (l) l.href = "https://sakaidewish.github.io/Salle-de-sport/" + l.getAttribute("href");
    }, true);
    const meta = () => barre(document.querySelector('meta[name="theme-color"]')?.content);
    window.addEventListener("load", () => { meta(); setTimeout(meta, 1200); });
  }
  return { estNatif, son, haptique, notifPermission, notifProgrammer, notifAnnuler, exporterFichier, partagerLien, barre, demarrer };
})();
Natif.demarrer();
