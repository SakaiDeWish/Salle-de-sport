/* GymCoach — unité de poids, kg ou lb (Réglages).
   Tout est STOCKÉ en kg : historique, records, mémoire des charges, poids
   de corps. La livre n'existe qu'à la frontière avec la page : `versAff`
   quand on écrit un nombre à l'écran ou dans un champ, `versKg` quand on
   lit un champ. Changer d'unité ne touche donc à aucune donnée. */
STORAGE_KEYS.unite = "gymcoach.unite";
const KG_LB = 2.20462262;
const enLb = () => loadJSON(STORAGE_KEYS.unite, "kg") === "lb";
const uPoids = () => (enLb() ? "lb" : "kg");

/* kg stockés -> nombre affiché (lb au dixième). Vide, null et NaN passent tels quels. */
function versAff(kg) {
  if (kg == null || kg === "" || !Number.isFinite(+kg)) return kg;
  return enLb() ? Math.round(kg * KG_LB * 10) / 10 : +kg;
}
/* Nombre saisi dans l'unité affichée -> kg stockés. Quatre décimales suffisent
   pour que 135 lb redeviennent exactement 135 lb à la relecture. */
function versKg(v) {
  if (v == null || v === "" || !Number.isFinite(+v)) return v;
  return enLb() ? Math.round(v / KG_LB * 1e4) / 1e4 : +v;
}
/* « 82,5 kg », « 135 lb » ; `entier` arrondit (volumes). */
function fmtPoids(kg, entier) {
  return Number(versAff(kg)).toLocaleString("fr-FR", { maximumFractionDigits: entier ? 0 : 2 }) + " " + uPoids();
}

/* Matériel de salle dans chaque unité : une salle en livres a une barre de 45
   et des disques de 45, 35, 25, 10, 5 et 2,5. */
const MATERIEL = {
  kg: { barre: 20, barres: [20, 15, 10], disques: [25, 20, 15, 10, 5, 2.5, 1.25], pas: [1, 2, 2.5, 5, 10], pasDef: 2.5, pasHalteres: 2, arrondi: 2.5 },
  lb: { barre: 45, barres: [45, 35, 25], disques: [45, 35, 25, 10, 5, 2.5], pas: [2.5, 5, 10, 25], pasDef: 5, pasHalteres: 5, arrondi: 5 }
};
const materiel = () => MATERIEL[uPoids()];
