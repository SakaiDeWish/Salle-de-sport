/* Textes d'import de programme tels qu'on les colle : chaque cas donne le nombre de lignes par jour (jours),
   éventuellement series et reps de chaque ligne dans l'ordre (sets). Tous les exercices doivent être reconnus. */
const NB = '\u00a0', NNB='\u202f';
const CAS1 = [
{ nom:'fr simple', t:`Jour 1 - Pectoraux
Développé couché 4x8
Développé incliné haltères 3x10
Écartés poulie 3x12
Jour 2 - Dos
Tractions 4x8
Rowing barre 3x10
Tirage vertical 3x12`, jours:[3,3], sets:[[4,'8'],[3,'10'],[3,'12'],[4,'8'],[3,'10'],[3,'12']] },
{ nom:'jours de semaine', t:`Lundi : Pecs / Triceps
Développé couché 4x8
Dips 3x10
Mardi : Dos / Biceps
Tractions 4x8
Curl barre 3x10
Jeudi : Jambes
Squat 4x6
Presse à cuisses 3x12`, jours:[2,2,2] },
{ nom:'markdown notion', t:`## Jour 1 : Push
- Développé couché : 4 x 8
- Développé militaire : 3 x 10
- Élévations latérales : 4 x 15
## Jour 2 : Pull
- Tractions : 4 x 8
- Rowing haltère : 3 x 10`, jours:[3,2], sets:[[4,'8'],[3,'10'],[4,'15'],[4,'8'],[3,'10']] },
{ nom:'gras markdown', t:`**Séance A**
1. Squat – 4×6 (repos 2 min)
2. Développé couché – 4×8
3. Rowing barre – 4×8
**Séance B**
1. Soulevé de terre – 3×5
2. Développé militaire – 4×8
3. Tractions – 4×8`, jours:[3,3], sets:[[4,'6'],[4,'8'],[4,'8'],[3,'5'],[4,'8'],[4,'8']] },
{ nom:'séries de reps (phrases)', t:`Jour 1
Développé couché 4 séries de 8 répétitions
Squat 3 séries de 10 répétitions
Curl haltères 3 séries de 12 à 15 répétitions`, jours:[3], sets:[[4,'8'],[3,'10'],[3,'12/15'===0?'':'12-15']] , flexreps:true },
{ nom:'x majuscule et ×', t:`Jour 1
Squat 5X5
Développé couché 4×8
Tractions 3 X 10`, jours:[3], sets:[[5,'5'],[4,'8'],[3,'10']] },
{ nom:'sets en premier', t:`Jour 1
4 x 8 Développé couché
3 x 10 Curl haltères
3x12 Élévations latérales`, jours:[3], sets:[[4,'8'],[3,'10'],[3,'12']] },
{ nom:'OCR colonne ligne à ligne (nom puis séries puis reps)', t:`Exercice
Séries
Reps
Développé couché
4
8-10
Squat
4
6-8
Rowing barre
3
10-12`, jours:[3], sets:[[4,'8-10'],[4,'6-8'],[3,'10-12']] },
{ nom:'tableau avec pipes', t:`Exercice | Séries | Reps
Développé couché | 4 | 8-10
Squat | 4 | 6-8
Curl marteau | 3 | 12`, jours:[3], sets:[[4,'8-10'],[4,'6-8'],[3,'12']] },
{ nom:'tableau tabulations (Excel)', t:`Exercice\tSéries\tReps\tRepos
Développé couché\t4\t8-10\t90s
Squat\t4\t6-8\t120s
Curl marteau\t3\t12\t60s`, jours:[3], sets:[[4,'8-10'],[4,'6-8'],[3,'12']] },
{ nom:'nom, sets reps espaces (sans x)', t:`Jour 1
Développé couché 4 8-10
Squat 4 6-8
Curl marteau 3 12`, jours:[3], sets:[[4,'8-10'],[4,'6-8'],[3,'12']] },
{ nom:'séries : N reps : N', t:`Jour 1
Développé couché
Séries : 4 Reps : 8
Squat
Séries : 3 Reps : 10`, jours:[2], sets:[[4,'8'],[3,'10']] },
{ nom:'anglais sets x reps', t:`Day 1: Push
Bench Press 4 sets x 8 reps
Overhead Press 3 sets of 10
Lateral Raise 3 sets x 15 reps
Day 2: Pull
Pull Ups 4 sets x 8
Barbell Row 3 sets x 10`, jours:[3,2], sets:[[4,'8'],[3,'10'],[3,'15'],[4,'8'],[3,'10']] },
{ nom:'anglais 4x10 tableau Monday', t:`Monday - Chest
Incline Dumbbell Press 4x10
Cable Fly 3x12
Tuesday - Back
Lat Pulldown 4x10
Seated Cable Row 3x12`, jours:[2,2] },
{ nom:'espaces insécables et ×', t:`Jour${NB}1
Développé${NB}couché${NB}4${NB}x${NB}8
Squat${NNB}4${NNB}×${NNB}6`, jours:[2], sets:[[4,'8'],[4,'6']] },
{ nom:'CRLF', t:`Jour 1\r\nDéveloppé couché 4x8\r\nSquat 4x6\r\nJour 2\r\nTractions 4x8\r\n`, jours:[2,1] },
{ nom:'puces diverses', t:`Jour 1
● Développé couché 4x8
• Squat 4x6
- Tractions 4x8
* Curl barre 3x10
✅ Dips 3x10
→ Gainage 3x45s`, jours:[6] },
{ nom:'numérotées 1) et 1.', t:`Séance 1
1) Développé couché 4x8
2) Squat 4x6
3. Tractions 4x8
4. Curl barre 3x10`, jours:[4] },
{ nom:'préambule en prose', t:`Voici mon programme de la semaine, à faire 3 fois par semaine !
N'oubliez pas de bien vous échauffer avant chaque séance.

Jour 1
Développé couché 4x8
Squat 4x6
Bon courage et bonne séance !`, jours:[2] },
{ nom:'repos en lignes séparées', t:`Jour 1
Développé couché 4x8
Repos : 90 secondes
Squat 4x6
Repos : 2 min
Tractions 4x8
Repos 90s`, jours:[3] },
{ nom:'charge et rpe', t:`Jour 1
Développé couché 4x8 @ 80kg
Squat 4x6 RPE 8
Tractions 4x8 80 kg
Curl 3x10 - 20kg`, jours:[4], sets:[[4,'8'],[4,'6'],[4,'8'],[3,'10']] },
{ nom:'durées', t:`Jour 1
Planche 3x45s
Gainage latéral 3 x 30 sec
Squat 4x6`, jours:[3], sets:[[3,'45s'],[3,'30'],[4,'6']] , flexreps:true},
{ nom:'fourchettes variées', t:`Jour 1
Curl 3x8-12
Dips 3x8 à 12
Squat 3x8/10/12
Tractions 3x8–12
Pompes 3x 10 - 15`, jours:[5] , flexreps:true},
{ nom:'4 fois 10', t:`Jour 1
Développé couché 4 fois 10
Squat 3 fois 8`, jours:[2], sets:[[4,'10'],[3,'8']] },
{ nom:'4*10', t:`Jour 1
Développé couché 4*10
Squat 3*8`, jours:[2], sets:[[4,'10'],[3,'8']] },
{ nom:'reps seules', t:`Jour 1
Pompes 20 reps
Squat 15 répétitions
Tractions max`, jours:[3] },
{ nom:'superset A1 A2', t:`Jour 1
A1. Développé couché 4x8
A2. Tractions 4x8
B1. Curl barre 3x10
B2. Dips 3x10`, jours:[4] },
{ nom:'semaines multiples', t:`Semaine 1
Jour 1
Développé couché 4x8
Squat 4x6
Semaine 2
Jour 1
Développé couché 4x6
Squat 4x5`, jours:[2,2] },
{ nom:'Push Pull Legs seuls', t:`Push
Développé couché 4x8
Développé militaire 3x10
Pull
Tractions 4x8
Rowing barre 3x10
Legs
Squat 4x6
Leg curl 3x12`, jours:[2,2,2] },
{ nom:'Upper A / Lower B', t:`Upper A
Bench Press 4x8
Barbell Row 4x8
Lower A
Squat 4x6
Romanian Deadlift 3x10`, jours:[2,2] },
{ nom:'Workout A', t:`Workout A
Bench Press 3x5
Squat 3x5
Workout B
Overhead Press 3x5
Deadlift 1x5`, jours:[2,2] },
{ nom:'Jour 1: Jambes (avec chiffres titre)', t:`JOUR 1 : JAMBES
SQUAT 4X8
LEG EXTENSION 3X12
JOUR 2 : PECTORAUX
DEVELOPPE COUCHE 4X8
ECARTES 3X12`, jours:[2,2] },
{ nom:'OCR accents manquants', t:`Jour 1
Developpe couche 4x8
Developpe incline halteres 3x10
Releve de jambes 3x12
Elevations laterales 4x15`, jours:[4] },
{ nom:'OCR cellule "4 x 10" sur sa ligne', t:`Développé couché
4 x 10
Squat
4 x 8
Tractions
3 x 10`, jours:[3], sets:[[4,'10'],[4,'8'],[3,'10']] },
{ nom:'OCR colonnes en blocs (noms, séries, reps)', t:`Exercice Séries Reps
Développé couché
Squat
Rowing barre
4
4
3
8-10
6-8
10-12`, jours:[3], sets:[[4,'8-10'],[4,'6-8'],[3,'10-12']] },
{ nom:'OCR colonnes en blocs sans en-tête', t:`Développé couché
Squat
Tractions
4
4
3
8
6
10`, jours:[3], sets:[[4,'8'],[4,'6'],[3,'10']] },
{ nom:'noms seuls sans séries', t:`Jour 1
Développé couché
Squat
Tractions
Jour 2
Curl marteau
Dips`, jours:[3,2] },
{ nom:'vidéo OCR (banc historique)', t:`Legs 1 (Quad Focused) Exercise 1: Squat 3 sets x 6-8 reps 2:26
Exercise 2: Leg Extension 3 sets 10-12 reps
Exercise 4: Eccentric-Accentuated Leg
Extension 3 sets x 10-12 reps 2:59
Pull 2 (Mid-Back Focused) Exercise 1: Pull-Up 3 sets x 7/7|7
Exercise 2: Barbell Row 3 set x 10/10 reps
Exercise 3: Lateral Raise 21's 2 sets x 30s`, jours:[3,3] },
{ nom:'Strong export style', t:`Workout A
Bench Press (Barbell)
Set 1: 60 kg x 8
Set 2: 60 kg x 8
Set 3: 60 kg x 8
Squat (Barbell)
Set 1: 80 kg x 5
Set 2: 80 kg x 5`, jours:[2] },
{ nom:'Hevy style', t:`Push Day
1 Bench Press (Barbell)
4 sets 8 reps
2 Incline Dumbbell Press
3 sets 10 reps
3 Triceps Pushdown
3 sets 12 reps`, jours:[3], sets:[[4,'8'],[3,'10'],[3,'12']] },
{ nom:'nom ligne puis "4 séries x 10"', t:`Jour 1
Développé couché
4 séries x 10
Squat
3 séries x 8`, jours:[2], sets:[[4,'10'],[3,'8']] },
{ nom:'chiffre collé au nom 4x8Développé', t:`Jour 1
Développé couché4x8
Squat4x6`, jours:[2] },
{ nom:'séance 1 : sans titre jours, sections libellées', t:`Séance poitrine et dos
Développé couché 4x8
Tractions 4x8
Séance jambes et épaules
Squat 4x6
Développé militaire 3x10`, jours:[2,2] },
{ nom:'texte vide / espaces', t:`   \n\n  `, jours:[] },
{ nom:'texte sans exercice', t:`Bonjour, ceci n'est pas un programme.\nMerci.`, jours:[] },
{ nom:'emoji titres', t:`💪 Jour 1 : Pecs
Développé couché 4x8
🔥 Jour 2 : Dos
Tractions 4x8`, jours:[1,1] },
{ nom:'jour 1 sans séparateur + heure horodatage', t:`Jour 1 Pecs 2:26
Développé couché 4x8 3:05
Jour 2 Dos 4:10
Tractions 4x8`, jours:[1,1] },
{ nom:'nombre de reps avec "reps" collé: 4x8reps', t:`Jour 1
Développé couché 4x8reps
Squat 4x6reps.`, jours:[2], sets:[[4,'8'],[4,'6']] },
{ nom:'virgules: nom, 4x8', t:`Jour 1
Développé couché, 4x8
Squat, 4x6
Tractions: 4x8`, jours:[3] },
{ nom:'tirets longs entre nom et sets', t:`Jour 1
Développé couché — 4x8
Squat – 4x6
Tractions - 4x8`, jours:[3] },
{ nom:'parenthèses notes', t:`Jour 1
Développé couché (barre) 4x8
Squat (lent, descente 3s) 4x6
Curl (supination) 3x10`, jours:[3] },
{ nom:'sets reps entre parenthèses (4x8)', t:`Jour 1
Développé couché (4x8)
Squat (4 x 6)`, jours:[2], sets:[[4,'8'],[4,'6']] },
{ nom:'N séries N reps: "3 séries 10 reps"', t:`Jour 1
Curl 3 séries 10 reps
Squat 4 séries 6 reps`, jours:[2], sets:[[3,'10'],[4,'6']] },
{ nom:'Android Lens liste avec numéros de lignes sans sets', t:`Jour 1 : Haut du corps
Développé couché - 4 x 8-10
Rowing haltère - 4 x 10
Développé militaire - 3 x 10
Jour 2 : Bas du corps
Squat - 4 x 8
Soulevé de terre roumain - 3 x 10`, jours:[3,2] },
{ nom:'abdos/cardio sans sets', t:`Jour 1
Développé couché 4x8
Cardio 15 min
Abdos 3x20`, jours:[2] },
{ nom:'4x8 sans espace nom accolé et nom long', t:`Jour 1
Développé couché incliné à la barre 4x8
Écartés couchés haltères 3x12`, jours:[2] },
];

const CAS2 = [
{ nom:'plusieurs exos par ligne', t:`Jour 1
Squat 4x6 / Presse 3x10 + Leg curl 3x12
Développé couché 4x8; Dips 3x10`, jours:[5], sets:[[4,'6'],[3,'10'],[3,'12'],[4,'8'],[3,'10']] },
{ nom:'reps avant séries', t:`Jour 1
Développé couché 10-12 reps x 3 sets
Squat 8 reps x 4 séries`, jours:[2], sets:[[3,'10-12'],[4,'8']] },
{ nom:'mojibake latin1', t:Buffer.from('Jour 1\nDéveloppé couché 4x8\nÉlévations latérales 3x15','utf8').toString('latin1'), jours:[2], sets:[[4,'8'],[3,'15']] },
{ nom:'mojibake cp1252', t:(()=>{const m={0x80:'€',0x82:'‚',0x83:'ƒ',0x84:'„',0x85:'…',0x86:'†',0x87:'‡',0x88:'ˆ',0x89:'‰',0x8a:'Š',0x8b:'‹',0x8c:'Œ',0x8e:'Ž',0x91:'‘',0x92:'’',0x93:'“',0x94:'”',0x95:'•',0x96:'–',0x97:'—',0x98:'˜',0x99:'™',0x9a:'š',0x9b:'›',0x9c:'œ',0x9e:'ž',0x9f:'Ÿ'};return [...Buffer.from('Jour 1\nDéveloppé couché 4x8\nÉlévations latérales 3x15','utf8')].map(b=>m[b]||String.fromCharCode(b)).join('')})(), jours:[2], sets:[[4,'8'],[3,'15']] },
{ nom:'cases à cocher', t:`Jour 1
[ ] Développé couché 4x8
[x] Squat 4x6
- [ ] Tractions 4x8
☐ Curl 3x10
☑ Dips 3x10`, jours:[5] },
{ nom:'J1 J2', t:`J1 - Pecs
Développé couché 4x8
J2 - Dos
Tractions 4x8`, jours:[1,1] },
{ nom:'jour de repos', t:`Lundi : Pecs
Développé couché 4x8
Mardi : Repos
Mercredi : Dos
Tractions 4x8
Dimanche : off`, jours:[1,1] },
{ nom:'durées min', t:`Jour 1
Planche 3 x 1 min
Gainage latéral 3x45 sec
Squat 4x6`, jours:[3], sets:[[3,'1min'],[3,'45sec'],[4,'6']] },
{ nom:'squats collé mot commençant par s', t:`Jour 1
4 x 8 Squat
3 x 10 Soulevé de terre roumain
4x12 Sissy squat`, jours:[3], sets:[[4,'8'],[3,'10'],[4,'12']] },
{ nom:'pyramide', t:`Jour 1
Développé couché 4x12/10/8/6
Squat 5x5`, jours:[2], sets:[[4,'12/10/8/6'],[5,'5']] },
{ nom:'décimale et charges', t:`Jour 1
Développé couché 4x8 80 kg
Squat 4x6 - 100kg
Curl 3x10 (2,5 kg)`, jours:[3], sets:[[4,'8'],[4,'6'],[3,'10']] },
{ nom:'liste minuscules sans accents', t:`jour 1
developpe couche 4x8
squat 4x6
tractions 4x8`, jours:[3] },
{ nom:'noms minuscules + séries à la ligne', t:`jour 1
développé couché
4 séries x 10
squat
3 séries x 8`, jours:[2], sets:[[4,'10'],[3,'8']] },
{ nom:'anglais PPL avec warm-up', t:`Push Day
Warm-up: 5 min cardio
Bench Press 4x8
Incline Dumbbell Press 3x10
Tricep Pushdown 3x12
Pull Day
Pull-Ups 4x8
Barbell Rows 4x8
Bicep Curls 3x12
Leg Day
Back Squat 4x6
Romanian Deadlift 3x10
Calf Raises 4x15`, jours:[3,3,3] },
{ nom:'format 3x10 avec Jour-titre numéro seul', t:`1
Développé couché 4x8
Squat 4x6
2
Tractions 4x8`, jours:[3] , souple:true },
{ nom:'texte avec URLs et prose', t:`Programme trouvé sur https://exemple.com/prog
Jour 1
Développé couché 4x8
Regarde la vidéo : https://youtu.be/xxx
Squat 4x6`, jours:[2] },
{ nom:'tableau avec colonnes Jour', t:`Jour | Exercice | Séries | Reps
Lundi | Développé couché | 4 | 8
Lundi | Squat | 4 | 6`, jours:[2], souple:true },
{ nom:'sets avec "x" comme lettre: Rows 3 X 12', t:`Jour 1
Rows 3 X 12
Curl 3 X 10`, jours:[2], sets:[[3,'12'],[3,'10']] },
{ nom:'texte copié avec numéros de page/horaire', t:`Jour 1
Développé couché 4x8 12:30
Squat 4x6 12:31
Page 1/2`, jours:[2] },
{ nom:'tabulations vraies', t:`Jour 1\nDéveloppé couché\t4\t8\nSquat\t4\t6\nCurl\t3\t10`, jours:[3], sets:[[4,'8'],[4,'6'],[3,'10']] },
{ nom:'lignes vides entre exos', t:`Jour 1

Développé couché 4x8

Squat 4x6


Jour 2

Tractions 4x8`, jours:[2,1] },
{ nom:'une seule ligne géante', t:`Jour 1 : Développé couché 4x8, Squat 4x6, Tractions 4x8`, jours:[3], souple:true },
{ nom:'format "Exercice - 4 séries de 10 répétitions"', t:`Séance 1
Développé couché - 4 séries de 10 répétitions
Squat - 3 séries de 8 répétitions
Fentes - 3 séries de 12 répétitions par jambe`, jours:[3], sets:[[4,'10'],[3,'8'],[3,'12']] },
{ nom:'Strong avec poids', t:`Bench Press (Barbell)
1 60kg x 10
2 60kg x 8
Squat (Barbell)
1 80kg x 5
2 80kg x 5
3 80kg x 5`, jours:[2], souple:true },
{ nom:'Hevy détaillé', t:`Push
Bench Press (Barbell)
Set 1 60 kg x 10
Set 2 60 kg x 10
Set 3 60 kg x 8
Overhead Press (Dumbbell)
Set 1 20 kg x 10
Set 2 20 kg x 10`, jours:[2], sets:[[3,'8-10'],[2,'10']] },
{ nom:'Fitbod/JEFIT', t:`Day 1 - Chest and Triceps
1. Barbell Bench Press - 3 sets of 8-10 reps
2. Incline Dumbbell Press - 3 sets of 8-10 reps
3. Cable Crossover - 3 sets of 12-15 reps
4. Triceps Pushdown - 3 sets of 12-15 reps`, jours:[4] },
];

module.exports = CAS1.concat(CAS2);
