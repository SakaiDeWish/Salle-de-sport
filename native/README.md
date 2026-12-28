# Application native (iPhone d'abord, Android plus tard) avec Capacitor

L'app web est enveloppée dans une coquille native. Le dossier `ios/` et `android/` sont déjà générés ;
il reste à les ouvrir dans Xcode / Android Studio sur ta machine.

## Pré-requis
- **iOS** : un Mac (ou un Mac en ligne), Xcode 26 ou plus récent (minimum exigé par l'App Store depuis avril 2026), CocoaPods (`sudo gem install cocoapods`), un compte Apple Developer (99 $ / an) pour tester sur iPhone et publier.
- **Android** : Android Studio, un compte Google Play Console (25 $ une fois) pour publier.
- Node 18+.

## Première fois
```bash
cd native
npm install
npm run sync          # copie l'app web dans www/ puis dans les projets natifs
npm run ios           # ouvre Xcode
```
Dans Xcode : onglet *Signing & Capabilities* → choisis ton équipe, vérifie l'identifiant (`fr.gymcoach.app`, modifiable dans `capacitor.config.json` *avant* de créer l'app dans App Store Connect), puis lance sur ton iPhone.

## À chaque modification de l'app web
```bash
cd native && npm run sync
```

## Construction automatique
À chaque changement dans `native/`, GitHub construit l'app sur un Mac et l'ouvre dans un iPhone simulé (`.github/workflows/iphone.yml`, onglet *Actions* du dépôt, « App iPhone »). Sans signature ni compte : cela vérifie que tout se compile, pas la publication.

## Ce que fait la coquille
- Charge l'app depuis des fichiers embarqués (marche sans réseau, polices comprises).
- `js/natif.js` détecte Capacitor : retours tactiles via le plugin Haptics, notifications de fin de repos **locales** (plus de Worker Cloudflare nécessaire).
- `js/direct.js` décrit la séance en cours ; l'extension `CaratWidget` l'affiche sur l'écran verrouillé et dans la Dynamic Island. Les boutons « +15 s » et « Passer » (iOS 17) agissent sans ouvrir l'app, et la page rattrape le geste à son réveil. Même chemin pour l'appui long sur l'icône et pour Siri (`App/Direct/Raccourcis.swift`).
- `js/coffre.js` garde une copie de secours des données et des photos dans les fichiers de l'app (plugin Filesystem) et la remet en place si le système a vidé le stockage de la page.
- `scripts/build-web.sh` s'arrête si un fichier de l'app (ou un modèle 3D) manque dans le paquet.
- `js/achats.js` : abonnements par StoreKit 2 (`@capgo/native-purchases`). iOS 16.4 au minimum. Sans boutique, l'achat s'excuse et n'ouvre rien.
- L'app native est toujours en version gratuite tant qu'aucun abonnement n'est lu chez Apple (`PREMIUM_NATIF`, `js/premium.js`) ; pas de mode développeur.
- Barre d'état : sa couleur suit le thème (`Natif.barre`). L'app occupe tout l'écran jusqu'au bas, les boutons du bas tiennent compte de la barre d'accueil.
- Exports : `Natif.exporterFichier` prépare le fichier et ouvre le menu de partage (plugins Filesystem et Share).
- Projet iOS réglé sur l'iPhone seul.
- iOS : textes d'autorisation de l'appareil photo (`Info.plist`), manifeste de confidentialité (`PrivacyInfo.xcprivacy`).
- Icônes et écrans de démarrage générés depuis `resources/` (`node outils/icones.js` puis `npx capacitor-assets generate --ios --android`).

## À vérifier sur un vrai iPhone
- Achat en bac à sable : App Store Connect, Utilisateurs et accès, Sandbox, puis créer un testeur. Essai de 7 jours, renouvellement (accéléré), résiliation, restauration après réinstallation. Dans Xcode, un fichier StoreKit local permet aussi d'essayer sans compte.
- Haut et bas de l'écran dans les cinq thèmes : couleur de la barre d'état, rien sous l'encoche ni sous la barre d'accueil.
- Séance en direct : écran verrouillé, Dynamic Island, « +15 s » et « Passer », puis retour dans l'app. Appui long sur l'icône. « Dis Siri, commence ma séance avec Carat ».
- Notification de fin de repos, téléphone verrouillé. Photo de progression. Partage d'une image.
- VoiceOver sur une séance complète.

## Avant de soumettre à l'App Store
Voir `docs/app-store.md` (fiche, étiquettes de confidentialité, abonnements, ordre des étapes).
Apple refuse les simples sites dans un cadre : mets en avant le hors-ligne, les retours tactiles et les notifications locales dans les notes de validation.
