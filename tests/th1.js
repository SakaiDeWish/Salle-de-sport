/* Thème : Labradorite par défaut et gratuit, Citrine et Onyx réservés, choix gardé, icônes présentes aux bonnes tailles. */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), err = [], pb = [], verif = (c, m) => { if (!c) pb.push(m); };
  p.on('pageerror', e => err.push(String(e))); await p.addInitScript(() => { sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('gymcoach.onboarded', '1'); localStorage.setItem('gymcoach.verrou', '1'); });
  const u = await servir(), th = () => p.evaluate(() => [currentTheme(), document.documentElement.classList.contains('theme-opale')].join()); await p.goto(u); await p.waitForTimeout(900);
  verif(await th() === 'opale,true', 'défaut ' + await th()); verif(await p.evaluate(() => !estPremium()), 'verrou inactif');
  const clic = t => p.evaluate(t => { openSettings(); document.querySelector(`[data-theme="${t}"]`).click(); const x = currentTheme(); closeSheet(); return x; }, t);
  verif(await clic('gamifie') === 'gamifie' && await clic('mono') === 'gamifie' && await clic('figma') === 'gamifie' && await clic('opale') === 'opale' && await clic('epure') === 'epure', 'choix du thème');
  verif(await p.evaluate(() => { let t = 'opale', s = []; for (let i = 0; i < 3; i++) s.push(t = themeSuivant(t)); return s.join(); }) === 'gamifie,epure,opale', 'bascule');
  await p.reload(); await p.waitForTimeout(700); verif(await th() === 'epure,false', 'choix non gardé'); await p.evaluate(() => { localStorage.setItem('gymcoach.theme', 'mono'); }); await p.reload(); await p.waitForTimeout(700); verif(await th() === 'opale,true', 'retour sans premium ' + await th());
  const T = await p.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(), l = [...m.icons.map(i => [i.src, i.sizes]), ['apple-touch-icon.png', '180x180']], o = []; for (const [s, t] of l) { const i = new Image(); i.src = s; await i.decode(); if (/\d/.test(t) && t !== `${i.naturalWidth}x${i.naturalHeight}`) o.push(s + ' ' + i.naturalWidth); } return o; });
  verif(!T.length, 'icônes ' + T); console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close();
})();
