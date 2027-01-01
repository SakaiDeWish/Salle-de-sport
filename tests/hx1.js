/* Fin de repos dans l'app iPhone (simulée) : une secousse, trois sur 3, 2, 1 si on les demande, rien si la vibration est coupée, notification avec son. */
const { servir, chromium, EXE } = require('./lib.js');
(async () => {
  const url = await servir(), b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  const cx = await b.newContext({ serviceWorkers: 'block' });
  await cx.addInitScript(() => {
    window.vus = [];
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {
      Son: { jouer: async o => vus.push(['son', o.nom]) },
      Haptics: { vibrate: o => vus.push(['vib', o.duration]), notification() {}, impact() {}, selectionChanged() {} },
      LocalNotifications: { checkPermissions: async () => ({ display: 'granted' }), cancel: async () => vus.push(['annule']), schedule: async o => vus.push(['notif', o.notifications[0]]) } } };
  });
  const p = await cx.newPage(), err = []; p.on('pageerror', e => err.push(String(e))); await p.goto(url); await p.waitForTimeout(1200);
  await p.evaluate(() => { vus.length = 0; beep(); }); await p.waitForTimeout(1600);
  verif(await p.evaluate(() => vus.filter(v => v[0] === 'vib' && v[1] === 400).length) === 0, 'secousse d\'une autre durée');
  verif(await p.evaluate(() => vus.filter(v => v[0] === 'vib' && v[1] === 600).length) === 1, 'pas une seule secousse à la fin');
  await p.evaluate(() => { vus.length = 0; vibreDecompte(); });
  verif(await p.evaluate(() => !vus.some(v => v[0] === 'vib')), 'vibration sur le décompte sans l\'avoir demandée');
  await p.evaluate(() => { localStorage.setItem('gymcoach.restVibre321', '1'); vus.length = 0; vibreDecompte(); });
  verif(await p.evaluate(() => vus.filter(v => v[0] === 'vib' && v[1] === 150).length) === 1, 'pas de vibration sur le décompte');
  await p.evaluate(() => { localStorage.setItem('gymcoach.restVibrate', '0'); vus.length = 0; beep(); }); await p.waitForTimeout(1600);
  verif(await p.evaluate(() => !vus.some(v => v[0] === 'vib')), 'secousses malgré le réglage coupé');
  await p.evaluate(async () => { localStorage.setItem('gymcoach.restNotif', '1'); vus.length = 0; await Natif.notifProgrammer(30, 'x'); await notifierReprise('x'); });
  verif(await p.evaluate(() => !!vus.find(v => v[0] === 'notif')?.[1].sound && vus.at(-1)[0] === 'annule'), 'notification sans son ou pas annulée');
  await p.evaluate(() => { vus.length = 0; beep(true); annonce(3, true); });
  verif(await p.evaluate(() => !vus.some(v => v[0] === 'son')), 'lecteur natif sans l\'avoir demandé');
  await p.evaluate(() => { localStorage.setItem('gymcoach.sonSilencieux', '1'); vus.length = 0; beep(true); annonce(3, true); });
  verif(await p.evaluate(() => vus.filter(v => v[0] === 'son').map(v => v[1]).join() === 'bip,3'), 'bip et voix pas joués par l\'iPhone');
  await p.evaluate(() => openSettings('sons')); await p.waitForTimeout(500);
  verif(await p.evaluate(() => !!document.getElementById('set-silencieux')?.checked), 'réglage silencieux absent');
  verif(!err.length, err.join(' '));
  console.log(pb.length ? 'ECHEC ' + pb.join(' ; ') : 'ok'); await b.close(); process.exit(pb.length ? 1 : 0);
})();
