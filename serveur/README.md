# Comptes et sauvegarde en ligne

Le serveur est un projet Supabase gratuit. Les étapes 1 à 3 sont faites depuis la v208 ; elles servent si on doit un jour recréer le projet (environ 30 minutes).
Si `COMPTE_URL` est vide, l'app n'affiche rien et n'envoie rien.

## 1. Le projet (5 min)

1. Va sur supabase.com, crée un compte, puis **New project**.
2. Nom : `carat`. Région : **Europe** (Paris ou Francfort). Mot de passe de la base : laisse Supabase le générer et garde-le dans ton gestionnaire de mots de passe.
3. Une fois le projet prêt, ouvre **SQL Editor**, colle tout le contenu de `serveur/schema.sql`, puis **Run**. Il doit répondre « Success ».

## 2. Google (15 min)

1. Sur console.cloud.google.com, crée un projet `Cisele`.
2. Ouvre **Google Auth Platform** (écran de consentement) : nom `Cisele`, type **External**, puis publie-le. Garde seulement les accès de base : adresse e-mail et profil.
3. **Clients**, **Create client**, type **Web application**.
4. Dans **Authorized redirect URIs**, colle l'adresse que Supabase affiche dans **Authentication > Sign In / Providers > Google**. Elle finit par `/auth/v1/callback`.
5. Google donne un identifiant et un secret : colle-les tous les deux dans cette même page de Supabase, active Google, enregistre. Le secret ne va nulle part ailleurs.

## 3. Relier l'app (5 min)

1. Dans Supabase, **Authentication > URL Configuration** :
   - Site URL : `https://sakaidewish.github.io/Salle-de-sport/`
   - Redirect URLs : la même adresse.
2. Dans **Project Settings > API Keys**, copie la clé **publishable** (elle commence par `sb_publishable_`). L'adresse du projet ressemble à `https://abcdefgh.supabase.co`.
3. Donne ces deux valeurs à Claude, ou écris-les en haut de `js/compte.js` (`COMPTE_URL` et `COMPTE_CLE`).

Ces deux valeurs sont publiques par nature : elles sont visibles dans l'app de tout le monde, et ce sont les règles de `schema.sql` qui protègent les données.
**Ne donne jamais** la clé `secret` ou `service_role`, le mot de passe de la base, ni le secret de Google : ni à Claude, ni dans le code.

Fait le 26 décembre 2026, avec la page `confidentialite.html` mise à jour le même jour (v208).

## 4. L'e-mail (10 min, faisable sur téléphone)

L'e-mail marche avec un code à taper, pas avec un lien : sur iPhone, un lien ouvrirait Safari et pas l'app de l'écran d'accueil.
L'envoi inclus dans Supabase n'écrit qu'aux membres de ton équipe et se limite à 2 e-mails par heure. Il faut donc une adresse qui envoie les codes.

Le plus simple au départ, sans nom de domaine : une adresse Gmail créée exprès pour Cisele. N'utilise pas ton adresse personnelle, tout le monde la verrait.

1. Crée l'adresse sur accounts.google.com/signup, puis active la **validation en deux étapes** (myaccount.google.com/security).
2. Crée un **mot de passe d'application** (myaccount.google.com/apppasswords), nommé `Supabase`. Google affiche 16 lettres, une seule fois.
3. Dans Supabase, **Authentication > Emails > SMTP Settings**, active **Custom SMTP** :
   - Sender email : l'adresse Gmail de Cisele. Sender name : `Cisele`.
   - Host : `smtp.gmail.com`. Port : `465`.
   - Username : la même adresse. Password : les 16 lettres, sans espaces. Elles ne vont nulle part ailleurs.
4. Dans **Authentication > Emails > Templates**, ouvre **Magic link or OTP** (la personne se reconnecte) : sujet `Ton code Cisele`, efface tout le texte de **Body** et colle le contenu de `serveur/mail-code.html`. Puis **Confirm sign up** (première inscription) : sujet `Bienvenue sur Cisele, voici ton code`, corps `serveur/mail-bienvenue.html`. L’onglet **Preview** montre le résultat. Enfin **Reset password** (mot de passe oublié) : sujet `Ton code pour changer de mot de passe`, corps `serveur/mail-mdp.html`. Les autres modèles ne sont jamais envoyés. Dans **Authentication > Sign In / Providers > Email**, garde **Confirm email** activé et mets **Minimum password length** à 8.
5. Passe `COMPTE_MAIL` à `true` dans `js/compte.js` (fait depuis la v215).

Limites : 30 e-mails par heure par défaut (**Authentication > Rate Limits**), et Gmail plafonne aussi les envois par jour. Au-delà, il faudra un vrai service d'envoi (Resend, Brevo…) et un nom de domaine.

## 5. Apple (à la publication)

Sur l'App Store, une app qui propose Google doit aussi proposer une connexion équivalente qui protège la vie privée : en pratique, Apple.
Il faut le compte développeur Apple payant. On active Apple dans Supabase, puis `COMPTE_APPLE` à `true`.
Dans l'app native, la connexion Google et Apple demande en plus une petite extension : Google y est masqué en attendant.

## 6. Le paiement avec Apple Pay, sur le site

Le code est prêt et éteint (`PAIEMENT_PRET` dans `js/paiement.js`). Stripe affiche Apple Pay tout seul sur iPhone, Google Pay sur Android, et la carte partout.
**Dans l'app de l'App Store, ce paiement n'est pas permis** : Apple impose son achat intégré pour débloquer des options (règle 3.1.1). Il s'y efface tout seul. L'achat intégré se branche à la publication (docs/app-store.md).

Pour essayer sans argent réel, tout se fait d'abord dans le **mode test** de Stripe : Apple Pay y accepte ta vraie carte sans la débiter.

1. Crée un compte sur stripe.com et reste en mode test.
2. **Catalogue de produits** : un produit `Cisele Premium`, avec deux prix récurrents : 39,99 € par an et 4,99 € par mois. Copie leurs identifiants (`price_…`).
3. **Coupons** : `-40 %`, durée **plusieurs mois**, **1 mois**. Il ne touche ainsi que le premier paiement, même après l'essai de 7 jours. Copie son identifiant.
4. Dans Supabase, **SQL Editor** : relance tout `serveur/schema.sql` (il ajoute la table des abonnements, sans toucher au reste).
5. **Edge Functions**, nouvelle fonction nommée `paiement` : colle `serveur/paiement/index.ts`, puis désactive **Verify JWT** dans ses réglages. La fonction vérifie elle-même chaque demande.
6. Dans Stripe, **Webhooks** : adresse `https://ryceufbmbitxnshjoupn.supabase.co/functions/v1/paiement`, événements `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copie le secret de signature (`whsec_…`).
7. **Edge Functions > Secrets** : `STRIPE_CLE` (la clé secrète de test), `STRIPE_SIGNATURE`, `PRIX_ANNUEL`, `PRIX_MENSUEL`, `REMISE_BIENVENUE`, et `ADRESSE_APP` = `https://sakaidewish.github.io/Salle-de-sport/`. Ces valeurs ne vont ni dans le code, ni dans une discussion.
8. Dans Stripe, active le **portail client** (Paramètres > Billing) : c'est là que chacun résilie ou change de carte.
9. Passe `PAIEMENT_PRET` à `true`, essaie, et vérifie dans Stripe que le deuxième paiement est bien au prix normal.

Avant de prendre de l'argent réel :
- une activité déclarée (micro-entreprise par exemple) : Stripe la demande, et la loi aussi ;
- des conditions de vente avec tes mentions, le droit de rétractation et la résiliation. Le lien « Conditions » de la fenêtre Premium mène encore à celles d'Apple ;
- Stripe ajouté à `confidentialite.html` ;
- `PREMIUM_VERROUILLE` à `true` dans `js/premium.js` : aujourd'hui tout est ouvert à tout le monde, il n'y a donc rien à vendre ;
- les mêmes réglages refaits en mode réel, avec les nouvelles clés.

## 7. Le club (5 min, faisable sur téléphone)

Tant que cette étape n'est pas faite, l'onglet Club montre l'aperçu avec des membres inventés. Dès qu'elle l'est, l'app propose « Entrer dans le vrai club », sans mise à jour.

1. Ouvre `serveur/club.sql` sur GitHub et copie tout son contenu (bouton « Copy raw file »).
2. Dans Supabase, **SQL Editor > New query** : colle, puis **Run**. Supabase prévient que le texte contient des opérations de suppression : ce sont d'anciennes règles que le fichier remplace, confirme. Il doit répondre « Success ».
3. Pour relire les signalements depuis l'app, ajoute ton compte à l'équipe : nouvelle requête, avec l'adresse de ton compte Cisele à la place de `TON ADRESSE`, puis **Run** :
   `insert into club.equipe select id from auth.users where email = 'TON ADRESSE' on conflict do nothing;`
4. Dans Cisele, ouvre le Club et choisis ton pseudo.

Ce que ça engage : à partir de là, de vraies personnes peuvent se parler. Quelqu'un doit lire les signalements (un bouton apparaît dans ton Club quand il y en a). Trois signalements masquent déjà un contenu tout seuls.
Les nombres (carats, charges) viennent des téléphones : le serveur les borne, mais ne peut pas prouver qu'ils sont vrais.
Pour allonger la liste des mots refusés : `insert into club.mots values ('mot');`, sans accents ni majuscules.

Les règles se vérifient sans toucher au vrai projet, avec un Postgres local : `bash tests/serveur/monter.sh regles && node tests/serveur/regles.js`, puis `node tests/cl3.js`.

## Ce que ça coûte

Gratuit au départ : 500 Mo de données, 1 Go de photos, 50 000 personnes actives par mois.
Un projet gratuit se met en pause après une semaine sans visite : l'app continue de marcher et garde tout sur le téléphone, il suffit de le relancer depuis Supabase.
La formule payante commence à 25 $ par mois. Prix relevés en décembre 2026, à revérifier sur supabase.com/pricing.
Avec environ 300 Ko par photo, 1 Go contient à peu près 3 000 photos : c'est la première limite que tu rencontreras.

La formule gratuite n'inclut pas de copies de secours du serveur. Les données restent aussi sur chaque téléphone, et l'export par fichier est toujours là.

## Vérifier sur ton iPhone

1. Ouvre Cisele depuis l'écran d'accueil, Réglages, Compte, Me connecter, Google.
2. Après Google, tu dois revenir dans Cisele, connecté. C'est le seul point qui ne se teste pas ici : certains iPhone gardent la page de Google ouverte dans une fenêtre à part.
3. Ajoute une séance, puis connecte-toi sur un autre appareil : elle doit y être.
