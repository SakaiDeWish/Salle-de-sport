/* v204 : la séance sans fenêtres, première partie : repos, charge, correction, défaire, menu */
const { chromium, servir, EXE } = require('./lib.js');
(async () => {
  const nav = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] }), c = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: true, isMobile: true }), p = await c.newPage(), err = [];
  p.on('pageerror', e => err.push(String(e))); p.setDefaultTimeout(8000);
  await p.addInitScript(q => { try { localStorage.setItem('gymcoach.onboarded', '1'); sessionStorage.setItem('gymcoach.intro', '1'); if (q) localStorage.setItem('gymcoach.coque', '1'); } catch (e) {} }, !!process.env.COQUE);
  await p.goto(await servir()); await p.waitForTimeout(500);
  const cdp = await c.newCDPSession(p), doigt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const pb = [], ok = (v, nom, d = '') => { if (!v) pb.push(nom + (d !== '' ? ' : ' + JSON.stringify(d) : '')); }, ev = f => p.evaluate(f), dodo = ms => p.waitForTimeout(ms);
  const bas = () => ev(() => document.getElementById('bas').classList.contains('on') ? document.getElementById('bas-texte').textContent : null), defaire = async () => { await p.click('#bas [data-bas="1"]'); await dodo(300); };
  const centre = async s => { await p.evaluate(x => document.querySelector(x).scrollIntoView({ block: 'center', behavior: 'instant' }), s); let a, r; for (let k = 0; k < 25; k++) { await dodo(100); r = await p.locator(s).first().boundingBox(); if (a && Math.abs(a.y - r.y) < .5) break; a = r; } return [r.x + r.width / 2, r.y + r.height / 2]; };      /* l'en-tête se replie en défilant : on vise quand plus rien ne bouge */
  const lu = () => ev(() => document.querySelector('.ri b').textContent), long = async s => { const [x, y] = await centre(s); await doigt('touchStart', x, y); await dodo(520); await doigt('touchEnd'); await dodo(300); };
  await p.evaluate(() => { const t = allExercisesForUI(), l = ['squat-barre', 'developpe-couche-barre', 'gainage'].map((id, i) => t.find(e => e.id === id) || t.find(e => e.materiel === ['barre', 'halteres', 'poids-du-corps'][i] && e.id !== 'squat-barre')); startSession('Jambes', l.map((e, i) => newLiveExercise(e, i === 2 ? '3 × 45 s' : '4 × 8-10', 150, '1-2', null))); live.exercises[0].sets.push({ poids: 80, reps: 8, rir: 1, secondes: null, doneAt: Date.now() - 60000, restAfter: 120, note: '' }); saveLive(); showLive(); activateView('seance'); }); await dodo(500);
  /* 1. cocher lance le repos sous la série */
  await p.click('.cb[data-check="0"]'); await dodo(500);
  let r = await ev(() => { const l = [...document.querySelectorAll('.live-ex-open .cb-list > li')].map(e => e.dataset.cle.replace(/\d{6,}/, '') + (e.classList.contains('live-detail-off') ? '(fermé)' : '')); return { l, grand: document.getElementById('rest-overlay').classList.contains('hidden'), n: live.exercises[0].sets.length }; });
  ok(r.n === 2 && r.grand && r.l[2] === 'repos', 'repos sous la série', r);
  const cible = () => ev(() => rest.targetSec), a = await cible(); await p.click('[data-repos="15"]'); await dodo(150); const b = await cible(); await p.click('[data-repos="-15"]'); await dodo(100); await p.click('[data-repos="-15"]'); await dodo(150); const d = await cible();
  ok(b === a + 15 && d === a - 15, '+15 / -15', [a, b, d]); ok(await ev(() => { const m = /(\d+):(\d+)/.exec(document.querySelector('.ri b').textContent); return Math.abs(+m[1] * 60 + +m[2] - (rest.targetSec - (nowRef() - rest.startAt) / 1000)) <= 1.5; }), 'temps affiché', await lu());
  ok(await ev(() => document.querySelector('.ri-astuce .rt-txt').textContent.length > 10), 'astuce');
  const t1 = await ev(() => document.querySelector('.ri-astuce .rt-txt').textContent); await p.click('.ri-astuce'); await dodo(200); ok(t1 !== await ev(() => document.querySelector('.ri-astuce .rt-txt').textContent), 'astuce suivante');
  await p.click('.ri-temps'); await dodo(300); ok(await ev(() => !document.getElementById('rest-overlay').classList.contains('hidden')), 'grand minuteur'); await p.click('#rest-minimize'); await dodo(400); ok(await ev(() => document.getElementById('rest-overlay').classList.contains('hidden') && !!document.querySelector('.ri')), 'retour à la ligne');
  /* 2. la charge : règle, boutons, disques */
  await p.click('.cb-row.next .cb-main'); await dodo(500);
  const dis = () => ev(() => [...document.querySelectorAll('.next-edit .ch-disques i')].map(e => +e.dataset.d)), val = () => ev(() => document.getElementById('poids-0').value);
  ok((await val()) === '80' && String(await dis()) === '25,5', 'disques de 80', [await val(), await dis()]);
  await p.click('.next-edit .charge .step-btn[data-delta="1"]'); await dodo(500); ok((await val()) === '82.5' && String(await dis()) === '25,5,1.25', 'plus un cran', [await val(), await dis()]);
  const [x, y] = await centre('.next-edit .regle-vue'); await doigt('touchStart', x, y); for (let k = 1; k <= 8; k++) { await doigt('touchMove', x - k * 13, y); await dodo(16); } await dodo(80); await doigt('touchEnd'); await dodo(900);
  const v2 = await val(); ok(+v2 > 90 && +v2 % 2.5 === 0, 'règle au doigt', v2); ok(await ev(() => document.getElementById('cb-sum-0').textContent.includes(fmtPoids(+document.getElementById('poids-0').value))), 'le résumé suit');
  /* valider pendant le repos : le précédent est rangé */
  await dodo(800); await p.click('.cb[data-check="0"]'); await dodo(500);
  r = await ev(() => live.exercises[0].sets.map(s => [s.poids, s.restAfter])); ok(r.length === 3 && r[1][1] >= 1 && r[2][0] === +v2, 'repos soldé en enchaînant', r);
  /* 3. corriger une série */
  await p.click('.cb-row.done [data-open-j="0"]'); await dodo(400); ok(!!await p.$('#ed-poids'), 'correction ouverte');
  await p.click('[data-target="ed-reps"][data-delta="1"]'); await dodo(120); ok((await ev(() => live.exercises[0].sets[0].reps)) === 9 && (await ev(() => document.getElementById('ed-sum').textContent)).includes('× 9'), 'correction en direct');
  await p.click('.set-edit-ok'); await dodo(300); ok(/Série 1/.test(await bas() || ''), 'défaire proposé', await bas()); await defaire(); ok((await ev(() => live.exercises[0].sets[0].reps)) === 8, 'correction défaite');
  /* 4. décocher, remettre */
  const avant = await ev(() => JSON.stringify(live.exercises[0].sets)); await p.click('.cb.on[data-undo-j="1"]'); await dodo(300); ok((await ev(() => live.exercises[0].sets.length)) === 2 && /retirée/.test(await bas()), 'série retirée', await bas()); await defaire(); ok((await ev(() => JSON.stringify(live.exercises[0].sets))) === avant, 'série remise');
  /* 5. menu au doigt */
  await long('.cb-row.done[data-j="0"] .cb-main'); r = await ev(() => { const m = document.querySelector('.mi-boite'); if (!m) return null; const b = m.getBoundingClientRect(); return { nom: m.querySelector('p').textContent, t: [...m.querySelectorAll('button')].map(e => e.textContent.trim()), dedans: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight }; });
  ok(r && r.nom === 'Série 1' && r.t.length === 4 && r.dedans, 'menu sous le doigt', r); ok(!await p.$('#ed-poids'), 'la ligne ne s’ouvre pas en plus');
  await p.tap('.mi:not(.sort) .mi-boite [data-act="note"]'); await dodo(400); ok(!!await p.$('#note-input'), 'note'); await p.click('.note-chip'); await dodo(100); await p.focus('#note-input'); await p.keyboard.press('End'); await p.keyboard.type(' ok'); const ecrit = await ev(() => document.getElementById('note-input').value); await ev(() => endRest()); ok((await ev(() => document.getElementById('note-input').value + '|' + document.activeElement.id)) === ecrit + '|note-input' && / ok$/.test(ecrit), 'note en cours perdue quand le repos se ferme', ecrit); await p.click('.note-save'); await dodo(300); ok((await ev(() => live.exercises[0].sets[0].note)).length > 2, 'note gardée');
  await long('.cb-row.done[data-j="1"] .cb-main'); await p.tap('.mi:not(.sort) .mi-boite [data-act="echec"]'); await dodo(300); ok((await ev(() => live.exercises[0].sets[1].type)) === 'echec', 'à l’échec');
  await long('.cb-row.next .cb-main'); await p.tap('.mi:not(.sort) .mi-boite [data-act="echauffement"]'); ok((await ev(() => live.exercises[0].typeProchaine)) === 'echauffement', 'échauffement prévu'); await p.tap('.cb[data-check="0"]');  /* cocher juste après le menu : ce toucher compte */ await dodo(900); ok((await ev(() => live.exercises[0].echauffements.length)) === 1, 'échauffement fait');
  await long('.cb-row.warm .cb-main'); await p.tap('.mi:not(.sort) .mi-boite [data-act="oter"]'); await dodo(300); ok((await ev(() => live.exercises[0].echauffements.length)) === 0, 'échauffement retiré'); await defaire(); ok((await ev(() => live.exercises[0].echauffements.length)) === 1, 'échauffement remis');
  await long('.cb-row.next .cb-main'); await p.touchscreen.tap(195, 40); await dodo(400); ok(!await p.$('.mi:not(.sort)'), 'menu refermé en touchant ailleurs');
  /* 6. une note commencée avant de cocher suit sa série */
  await long('.cb-row.next .cb-main'); await p.tap('.mi:not(.sort) [data-act="note"]'); await dodo(300); await p.focus('#note-input'); await p.keyboard.type('Genou ok'); await p.tap('.cb[data-check="0"]'); await dodo(500);
  ok((await ev(() => (document.getElementById('note-input') || {}).value)) === 'Genou ok', 'note perdue en cochant'); await p.click('.note-save'); await dodo(200); r = await ev(() => live.exercises[0].sets.map(s => s.note)); ok(r.length === 4 && r[3] === 'Genou ok', 'note gardée sur la bonne série', r);
  console.log(pb.length ? 'PROBLÈMES ' + pb.length + '\n- ' + pb.join('\n- ') : 'PROBLÈMES 0', '| erreurs :', err.length ? err : 'aucune');
  await nav.close();
})().catch(e => { console.log('ERR ' + e.message.slice(0, 500)); process.exit(1); });
