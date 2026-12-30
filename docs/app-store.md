# Fiche App Store : Ciselé

À relire et adapter. Les limites de caractères sont celles d'App Store Connect (à confirmer au moment de la saisie).

## Ce qu'il reste à faire, dans l'ordre
1. Créer le compte Apple Developer (99 $ par an).
2. Nom « Ciselé : Carnet de muscu » : vérifié le 30/12/2026 (aucune app de ce nom sur l'App Store France, aucune marque vivante « Ciselé » en France ou dans l'UE en classes 9, 41, 42). Ni Google Play ni les noms de domaine n'ont été regardés.
3. Enregistrer l'identifiant de l'app, `fr.crescit.cisele` (choisi le 28/12/2026, déjà en place partout), et celui de l'extension, `fr.crescit.cisele.widget`, sur developer.apple.com.
4. Créer l'app dans App Store Connect, signer le contrat « Applications payantes » (sans lui, les abonnements ne se chargent pas), puis créer les deux abonnements.
5. Construire l'app (`native/README.md`), l'envoyer dans TestFlight, essayer sur un vrai iPhone : achat en bac à sable, notification de fin de repos, photos, VoiceOver.
6. Remplir la fiche avec les textes ci-dessous, puis envoyer en validation.

## Identité
- **Nom** (30 car. max) : `Ciselé : Carnet de muscu` (sous l'icône, le nom affiché est « Ciselé »)
- **Sous-titre** (30 car.) : `Polis ta force à chaque séance`
- **Catégorie principale** : Forme et santé · **secondaire** : Sports
- **Langue** : français (France)
- **Identifiant de l'app** : `fr.crescit.cisele`. Invisible sur l'App Store, et définitif dès le premier envoi à Apple. Il est écrit dans `native/capacitor.config.json`, dans `PRODUCT_BUNDLE_IDENTIFIER` du projet Xcode (l'app, et l'extension `CaratWidget`, qui garde le même début suivi de `.widget`) et dans le projet Android.

## Texte promotionnel (170 car.)
Tu es ta propre pierre. Brute au départ, elle se polit facette par facette à chaque séance. Programme, repos à la seconde, 205 exercices en 3D : à toi de briller.

## Description
Tu es ta propre pierre. À toi de la polir.

Au premier jour, la pierre de ton accueil est brute. Chaque séance lui donne des carats, chaque progrès aussi, et chaque semaine tenue d'affilée de plus en plus. Palier après palier, sur des mois et des années, elle devient taillée, polie, éclatante… et elle ne perd jamais son éclat, même pendant une pause. Il ne s'achète pas : il se gagne à l'entraînement.

Pour y arriver, Ciselé t'accompagne pendant toute ta séance de musculation.

SÉANCE EN DIRECT
• Chrono de séance, repos calculé par exercice, juste sous la série que tu viens de cocher
• La barre se charge à l'écran : tu vois quels disques mettre de chaque côté
• Écris « 82,5 kg » ou « repos 2 min » : c'est fait
• Super sets, exercices alternatifs, réorganisation en glissant
• Une erreur ? Un bouton Annuler, et rien n'est perdu

EXERCICES
• 205 exercices expliqués : exécution, erreurs à éviter, muscles visés, schéma animé
• Vue 3D à faire tourner du doigt, muscles sollicités en couleur (10 exercices gratuits, tous avec Premium)
• Une molette sous le mannequin : tu fais avancer le mouvement et tu lis l'angle de l'articulation

PROGRAMMES
• Génère un programme selon ton objectif, ton niveau et ton matériel
• Importe le tien, range-le en dossiers, modifie-le d'après ce que tu as réellement fait
• Les exercices de remplacement que tu choisis sont enregistrés

PROGRESSION
• Records, volume, séries, régularité, objectifs hebdomadaires
• Ta pierre s'ouvre en tranches, une par mois : épaisse, le mois était chargé
• Ta salle en 3D : tes records posés sur les barres, un décor à choisir avec tes étoiles
• Ton bilan de fin d'année, une étape par chiffre
• Calendrier, historique de chaque série, notes et récapitulatif de séance

SANS POIDS AUSSI
• Circuits au poids du corps, chronométrés pour toi
• Figures de street workout, étape par étape : muscle-up, front lever, planche

LE CLUB (facultatif)
• Des programmes proposés par les membres, notés et commentés
• Le fil de tes amis et un classement entre vous
• Signalement et blocage en deux touchers

TES DONNÉES T'APPARTIENNENT
• Aucun compte obligatoire, aucune publicité, aucun traceur
• Un compte facultatif garde tout en ligne et te suit d'un téléphone à l'autre
• Importe tes séances depuis Strong ou Hevy, exporte ta sauvegarde en un geste

PREMIUM (optionnel)
• Les 205 exercices en 3D
• Analyses avancées : 1RM estimé, ton année entière dans ta pierre, plateaux
• Le bilan de l'année complet, avec une image à partager à chaque étape
• Mode plein écran, voix du décompte, mode vacances
• Photos de progression et mensurations
• Programmes illimités, thèmes et pierres exclusifs, accueil personnalisé, export CSV

Deux abonnements : 4,99 € par mois ou 39,99 € par an, avec 7 jours gratuits la première fois. Le paiement est débité sur ton compte Apple. L'abonnement se renouvelle tout seul, sauf résiliation au moins 24 heures avant la fin de la période, dans les réglages de ton compte Apple.
Conditions d'utilisation : https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Confidentialité : https://sakaidewish.github.io/Salle-de-sport/confidentialite.html

Ciselé est un outil de suivi, pas un avis médical. Consulte un professionnel de santé en cas de doute.

## Captures d'écran
Prêtes dans `docs/captures/` : 7 pour iPhone 6,9 pouces (1320 × 2868). Les tailles demandées changent parfois : à confirmer dans App Store Connect.
Pour les refaire après un changement de l'app : `node outils/captures-store.js` (données d'exemple, aucune donnée réelle).
Lancement sur iPhone seul (décidé en v180). Pour ajouter l'iPad plus tard : `TARGETED_DEVICE_FAMILY = "1,2"` dans le projet Xcode, puis `node outils/captures-store.js ipad`.

## Le message
« Tu es ta propre pierre. » Les six états : brute, dégrossie (40 carats), taillée (150), polie (500), éclatante (1 100), parfaite (1 800). Règle (`js/polissage.js`) : 1 carat par séance, 1 de plus en cas de progrès, et un bonus de 1 à 8 par semaine tenue d'affilée. À 3 séances par semaine sans interruption, « Polie » demande environ 11 mois et « Parfaite » 3 ans.

## Mots-clés (100 car., séparés par des virgules, sans espaces inutiles)
`musculation,salle,programme,3D,chrono,fitness,entraînement,suivi,haltères,force,exercices,muscles`

## URL
- **Politique de confidentialité** : `https://sakaidewish.github.io/Salle-de-sport/confidentialite.html`
- **Assistance** : `https://sakaidewish.github.io/Salle-de-sport/assistance.html` (aide, règles du club, contact)

## Classification d'âge
- Contenu créé par les membres : **Oui** (club : photos, commentaires, programmes), avec filtre des mots, signalement, blocage et masquage automatique après trois signalements. L'âge minimum vient du questionnaire ; l'app demande 15 ans pour créer un compte.
- Le reste : **Non**. « Conseils médicaux ou de santé » : Non (repères d'entraînement et avertissement, aucun conseil médical).

### Ce qu'Apple exige pour un club (règle 1.2)
- Règles acceptées avant d'entrer, tolérance zéro : fait (`js/club.js`, `assistance.html#club`).
- Signaler un contenu, bloquer une personne : fait.
- Une adresse de contact visible : fait.
- **À tenir par toi** : relire chaque signalement en moins de 24 heures. La liste est dans le club, bouton « signalements à relire », visible avec ton compte.

## Confidentialité de l'app (étiquettes « nutrition »)
- **Collecte de données**, seulement si la personne crée un compte : adresse e-mail, santé et forme, contenu utilisateur (notes, photos si l'option est activée, publications du club), identifiant. Toutes « liées à toi », usage « fonctionnement de l'app ».
- **Suivi (tracking)** : Non.
- Si tu ajoutes Apple Santé : déclarer l'accès à HealthKit et l'usage (affichage dans l'app, pas de partage).

## Notes pour l'équipe de validation
- Compte facultatif : tout se teste sans identifiant, sauf le club. Pour le club, la connexion se fait par un code envoyé par e-mail : l'équipe d'Apple peut utiliser sa propre adresse. Suppression du compte dans Réglages, Compte et sauvegarde.
- Dans l'app iPhone, seule la connexion par e-mail est proposée (Google reste sur le site) : « Se connecter avec Apple » n'est donc pas exigé (règle 4.8). Il le deviendrait si Google était ajouté dans l'app.
- Aucun membre inventé dans l'app iPhone : sans compte, l'onglet Club montre une page d'entrée.
- Le premium est un abonnement auto-renouvelable (voir ci-dessous) ; « Restaurer mon achat » est dans la fenêtre Premium.
- Fonctions natives utilisées : séance en direct sur l'écran verrouillé et dans la Dynamic Island, avec les boutons « +15 s » et « Passer » (pour l'essayer : lancer une séance, valider une série, verrouiller l'iPhone), raccourcis de l'icône, Siri et app Raccourcis, retour haptique à la validation d'une série, notifications locales de fin de repos, copie de secours des données dans les fichiers de l'app, appareil photo (photos de progression, import d'un programme papier).
- Tout fonctionne hors ligne, vue 3D comprise : les modèles sont embarqués.

## Achats intégrés (à créer dans App Store Connect)
Apple Pay ne peut pas servir ici : pour débloquer des options dans l'app, Apple impose l'achat intégré (règle 3.1.1). Le paiement par Stripe (`js/paiement.js`) ne concerne que le site et s'efface dans l'app native.

Le code est prêt (`js/achats.js`, StoreKit 2 par l'extension `@capgo/native-purchases`). Il lit les prix dans la monnaie du compte Apple, l'état de l'abonnement, les résiliations et les remboursements. Il ne manque que les deux produits, dans un même groupe d'abonnements :

| Identifiant du produit | Durée | Prix | Offre de lancement |
|---|---|---|---|
| `cisele.premium.annuel` | 1 an | 39,99 € | 7 jours gratuits |
| `cisele.premium.mensuel` | 1 mois | 4,99 € | 7 jours gratuits |

Les identifiants doivent être exactement ceux-là (ou changer `ACHATS_IDS` dans `js/achats.js`). Place l'annuel et le mensuel au même niveau du groupe.

### Essai gratuit et offre de bienvenue
Apple n'accepte qu'une offre de lancement par groupe et par client : essai gratuit ou prix réduit, pas les deux. Choix fait pour l'app iPhone : **7 jours gratuits**, puis le prix normal. La remise de bienvenue (23,99 € la 1re année, 2,99 € le 1er mois) reste réservée au site.

### Réservé au premium
Vue 3D (sauf 10 exercices, `VUE3D_GRATUITS`), analyses avancées, programmes au-delà de 2, thèmes Citrine / Onyx, pierres exclusives, export CSV, mode vacances, voix du décompte, mensurations, photos de progression, mode plein écran de l'exercice, accueil personnalisé.

Chaque abonnement doit afficher dans l'app : le prix, la durée, le renouvellement automatique, les liens vers les conditions d'utilisation et la politique de confidentialité, et « Restaurer mon achat ».
