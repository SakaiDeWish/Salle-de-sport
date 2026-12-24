/* Entrée : la roche éclate, le logo rejoint la pierre de l'écran d'arrivée ; première page où l'on taille la pierre soi-même. */
const { chromium, EXE, servir } = require('./lib.js');
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), pb = [], err = [], verif = (c, m) => { if (!c) pb.push(m); }, url = await servir();
  const page = async (avant, opt = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...opt }), p = await c.newPage(); p.on('pageerror', e => err.push(String(e))); await p.addInitScript(avant); return p; };
  const premiere = async () => { const p = await page(() => {}); await p.goto(url); await p.waitForSelector('#intro .in-eclat', { state: 'attached' });
    const d = await p.evaluate(() => { const r = document.querySelector('.in-pierre').getBoundingClientRect(); return { eclats: document.querySelectorAll('.in-eclat').length, mot: document.querySelector('.in-nom').textContent, devise: document.querySelector('.in-devise').textContent, x: Math.abs(r.left + r.width / 2 - innerWidth / 2) }; });
    verif(d.eclats >= 6 && d.mot === 'CARAT' && d.devise === 'Tu es ta propre pierre.' && d.x < 2, 'logo ' + JSON.stringify(d));
    await p.waitForSelector('.of-pierre'); await p.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 15000 }); verif(await p.evaluate(() => !document.body.classList.contains('intro-on')), 'app encore figée');
    await p.waitForTimeout(900); const noms = []; for (let k = 0; k < 6; k++) { await p.click('.of-pierre'); noms.push(await p.innerText('.of-etat strong')); }
    verif(noms.join() === 'Dégrossie,Taillée,Polie,Éclatante,Parfaite,Parfaite', 'états ' + noms); verif(await p.locator('.of-coups .fait').count() === 5 && /3 ans/.test(await p.innerText('.of-etat')) && await p.evaluate(() => document.querySelector('.op-gem-parcours').style.getPropertyValue('--poli') === '1'), 'pierre parfaite');
    await p.waitForTimeout(1100); verif(await p.locator('.of-eclat').count() === 0, 'éclats oubliés'); await p.close(); };
  /* Un habitué : la phrase parle de sa pierre, le logo vole vers elle, un toucher passe l'animation. */
  const habitue = async () => { const p = await page(() => { localStorage.setItem('gymcoach.onboarded', '1'); localStorage.setItem('gymcoach.history', JSON.stringify([{ id: 'a', nom: 'S', date: Date.now() - 864e5, dureeMs: 1, nbSeries: 1, volume: 1, exercises: [{ exId: 'squat-barre', nom: 'Squat', groupe: 'quadriceps', sets: [{ poids: 50, reps: 5 }] }] }])); });
    await p.goto(url); const t = await p.evaluate(() => document.querySelector('.in-devise')?.textContent); verif(/Ta pierre : brute, \d+ carat|Tu es ta propre pierre/.test(t), 'phrase ' + t);
    const vol = await p.evaluate(() => { const i = document.getElementById('intro'); if (!i) return null; i.click(); const s = document.querySelector('.in-pierre').style; return [i.classList.contains('part'), s.getPropertyValue('--vy'), s.getPropertyValue('--ve')]; }); verif(vol && vol[0] && parseFloat(vol[1]) < -50 && parseFloat(vol[2]) > 0, 'vol ' + vol);
    await p.waitForTimeout(1100); verif(await p.evaluate(() => !document.getElementById('intro') && getComputedStyle(document.querySelector('#view-accueil')).opacity === '1'), 'accueil après un toucher');
    await p.reload(); verif(await p.evaluate(() => !document.getElementById('intro')), 'rejouée au rechargement'); await p.close(); };
  const calme = async () => { const p = await page(() => {}, { reducedMotion: 'reduce' }); await p.goto(url); verif(await p.evaluate(() => !document.getElementById('intro')), 'jouée malgré la réduction des animations'); await p.waitForSelector('.of-pierre'); await p.waitForTimeout(700); await p.click('.of-pierre'); verif(await p.innerText('.of-etat strong') === 'Dégrossie' && await p.locator('.of-eclat').count() === 0, 'taille sans animation'); await p.close(); };
  const seance = async () => { const p = await page(() => { localStorage.setItem('gymcoach.onboarded', '1'); localStorage.setItem('gymcoach.liveSession', 'null'); }); await p.goto(url); verif(await p.evaluate(() => !document.getElementById('intro')), 'jouée pendant une séance'); await p.close(); };
  await Promise.all([premiere(), habitue(), calme(), seance()]);
  console.log('PROBLÈMES', pb.length, pb.join(' | ')); console.log('ERR', JSON.stringify(err)); await b.close(); process.exit(0);
})();
