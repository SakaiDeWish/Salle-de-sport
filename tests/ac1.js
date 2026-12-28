/* Accueil personnalisé : les défis de la semaine se déplacent et se masquent comme les autres cartes ; le bouton de séance est droit. */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), err = [], pb = [], verif = (c, m) => { if (!c) pb.push(m); }, u = await servir();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); p.on('pageerror', e => err.push(String(e)));
  await p.addInitScript(coque => { sessionStorage.setItem('gymcoach.intro', '1'); localStorage.setItem('gymcoach.onboarded', '1'); localStorage.setItem('gymcoach.exemple', '"non"'); if (coque) localStorage.setItem('gymcoach.coque', '1'); }, !!process.env.COQUE);
  await p.goto(u); await p.waitForTimeout(500); await p.evaluate(() => { registerGeneratedProgram(generateProgram({ prenom: 'T', objectif: 'masse', niveau: 'debutant', jours: 3, materiel: 'salle', priorite: null, split: 'auto' })); renderHome(); }); await p.waitForTimeout(700);
  const ou = () => p.evaluate(() => { const d = document.querySelectorAll('#home-content .op-defis'), c = document.querySelector('.home-cta').getBoundingClientRect(); return { n: d.length, lignes: document.querySelectorAll('.op-defis .defi').length, hero: !!document.querySelector('.op-hero .op-defis'), avant: d[0] ? d[0].getBoundingClientRect().top < c.top : null }; });
  let o = await ou(); verif(o.n === 1 && o.lignes === 4 && !o.hero && o.avant === false, 'par défaut ' + JSON.stringify(o));
  verif(await p.evaluate(() => { const c = document.querySelector('.home-cta'), r = c.getBoundingClientRect(); return getComputedStyle(c).transform === 'none' && Math.abs(r.height - c.offsetHeight) < 1; }), 'bouton penché');
  /* par les réglages : monter en tête (dans le bloc de la pierre), redescendre, puis masquer */
  await p.evaluate(() => openSettings()); await p.waitForTimeout(500); verif(await p.evaluate(() => document.querySelectorAll('.hc-list .hc-item')[1].textContent.includes('Défis')), 'absent des réglages');
  await p.evaluate(() => document.querySelector('.hc-up[data-key="defis"]').click()); await p.waitForTimeout(500); o = await ou(); verif(o.n === 1 && o.lignes === 4 && o.hero && o.avant, 'en tête ' + JSON.stringify(o));
  await p.evaluate(() => document.querySelector('.hc-down[data-key="defis"]').click()); await p.waitForTimeout(500); o = await ou(); verif(o.n === 1 && o.lignes === 4 && !o.hero && o.avant === false, 'descendu ' + JSON.stringify(o));
  await p.evaluate(() => { document.querySelector('.hc-up[data-key="defis"]').click(); }); await p.waitForTimeout(500); o = await ou(); verif(o.hero && o.n === 1, 'remonté ' + JSON.stringify(o));
  await p.evaluate(() => { const c = document.querySelector('.hc-on[data-key="defis"]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(500); o = await ou(); verif(o.n === 0, 'masqué ' + JSON.stringify(o));
  /* un accueil déjà personnalisé avant cette version garde les défis en haut */
  await p.evaluate(() => { saveHomeCards([{ key: 'next', on: true }, { key: 'pr', on: true }]); closeViewPanel(true); renderHome(); }); await p.waitForTimeout(500); o = await ou(); verif(o.n === 1 && o.hero, 'ancien réglage ' + JSON.stringify(o));
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(pb.length || err.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
