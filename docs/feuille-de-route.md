# Feuille de route : après la première version

Fait depuis l'ancienne liste : achat intégré (`js/achats.js`), sauvegarde en ligne et club (Supabase, `docs/club.md`), suppression du compte dans l'app, aide en ligne (`assistance.html`).
Ce qu'il faut pour publier est dans `docs/app-store.md`. Ce qui suit peut attendre.

## 1. Apple Santé
- Écrire une séance (durée, calories estimées) et le poids de corps, avec une extension Capacitor HealthKit.
- Déclarer `NSHealthShareUsageDescription` et `NSHealthUpdateUsageDescription` dans `Info.plist`, et compléter l'étiquette de confidentialité.

## 2. Chrono sur l'écran verrouillé et widget
- Extension Swift (ActivityKit) dans le projet Xcode : l'app envoie la fin du repos et le nom de l'exercice par une petite extension Capacitor.

## 3. Apple Watch
- App watchOS à part (SwiftUI) qui lit la séance en cours et valide une série. Gros chantier, à faire en dernier.

## 4. iPad et Android
- iPad : `TARGETED_DEVICE_FAMILY = "1,2"` puis des captures à la bonne taille.
- Android : l'achat intégré de Google Play passe par la même extension que l'iPhone, `js/achats.js` est à compléter (identifiants de base et offres).

## 5. Autres langues
- Tous les textes sont en français, dans le code. À sortir dans un fichier par langue si une autre est visée.
