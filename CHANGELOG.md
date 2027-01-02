# Journal des versions

Toutes les nouveautés d'Objectif Enfant, version par version.

## [À venir]

### Le sentier : une interface toute neuve
- Toute l'app passe **au grand jour** : ciel bleu, collines, cartes blanches et gros boutons, sur la tablette des enfants comme chez les parents. Finis le parchemin et l'ardoise.
- Sur l'écran « Moi », l'enfant avance sur **un sentier jusqu'à son objectif** : plus sa cagnotte grandit, plus il s'approche de sa récompense.
- Les points de la journée ou de la semaine se lisent d'un coup d'œil, en **galets dorés**.
- Chez les parents, **chaque enfant a sa colline**, à sa couleur, avec les boutons rapides juste dessous. Sur ordinateur, le menu est dans une colonne à gauche.
- Les missions, la boutique, le héros, les règles et les réglages ont tous été redessinés, avec des images plus grandes et mieux détourées.
- Le monde en 3D ne se charge que dans l'onglet **« Aventure »** : les autres écrans ne le font plus tourner derrière eux.

### Valider après minuit
- Une journée va maintenant **jusqu'au matin (6 h)** : valider à minuit et demi ou à 1 h 30 compte pour la veille, et le soir suivant se valide normalement.
- Nouveau bouton **« Rouvrir la journée »** une fois la journée validée : les points versés sont repris, vous corrigez un oubli, puis vous validez de nouveau. Si l'enfant a déjà dépensé ces points, sa journée reste validée.

## [0.7.0] - 2026-12-23

L'aventure commence : chaque enfant a son héros en 3D, et toute l'app passe en heroic fantasy.

### Le héros de l'enfant
- Nouvel onglet **« Héros »** sur la tablette : l'enfant choisit un **ninja**, un **chevalier**, un **mage** ou une **fée**, et lui donne un nom.
- **Chaque point gagné donne une pièce et un point d'expérience.** Le héros devient plus fort, apprend une technique par niveau et change d'équipement aux niveaux 3, 5, 7 et 10. L'expérience déjà gagnée compte.
- Il **combat des monstres** : un appui donne un coup, cinq coups rechargent la technique spéciale. Un nouveau monstre s'ouvre tous les 5 points gagnés.
- On s'en occupe : il **mange** et il **dort**. Chaque combat le fatigue, et une sieste complète dure 30 minutes.
- Héros, monstres et camp sont en **3D lisse façon dessin animé** : grands yeux expressifs, armures qui brillent, vraies ombres, et une ambiance de couleurs par monde.
- Le héros ne meurt jamais et ne perd jamais de niveau. Ses combats ne rapportent **aucun point** : seules les bonnes actions le font grandir.

### Une interface de jeu d'aventure
- Un **décor 3D animé** derrière toute l'app : une vallée, un château, un dragon et des îles flottantes. Le ciel suit l'heure de la journée.
- Parchemin, ardoise et bronze sur tous les écrans, côté enfants et côté parents. Pépite porte un casque et une épée.
- Si l'appareil peine, le décor se simplifie tout seul pour que l'app reste fluide.

### Pour les parents
- Une bonne action peut valoir **plus d'un point** : choisissez le nombre de points en un appui, 1 par défaut.

### Mettre à jour l'app
- **Web** (pas de version Android pour cette mise à jour) : https://objectif-enfant.gtux-prog.workers.dev

## [0.6.0] - 2026-12-13

Les pièces tombent toutes seules pendant la nuit : plus rien à valider à la main.

### Le bilan de nuit
- Dans Réglages, l'**heure de la validation automatique** peut se régler après minuit, par exemple **1 h du matin** : la journée de la veille se ferme pendant que tout le monde dort, et toute la soirée compte.
- Changer l'heure s'applique **tout de suite**, dès la journée en cours. Plus besoin d'attendre le lendemain.
- L'app parle de « chaque nuit à 1 h » quand le bilan tombe avant 6 h, et de « chaque soir » sinon.

### Les missions comptées toutes seules
- Nouveau réglage dans la carte **« La méthode »** : **« Missions cochées par l'enfant »**.
- Avec **« Comptées toutes seules au bilan »**, ce que l'enfant coche sur sa tablette est compté au bilan sans que vous validiez mission par mission, sans dépasser le maximum de la journée.
- Vous gardez la main : dans la fiche de l'enfant, **« Pas cette fois »** refuse une mission qui n'a pas été faite, avant le bilan.
- Vous préférez valider ensemble ? Laissez **« Un parent les valide avec lui »**, rien ne change.

### Sur la tablette de l'enfant
- Une mission cochée affiche **« Coché ! Compté au bilan »** au lieu d'attendre papa ou maman.

### Installer ou mettre à jour l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version et l'ouvrir sur l'appareil. Il remplace la version précédente sans perdre la connexion.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev (déjà à jour).

## [0.5.0] - 2026-12-11

La méthode positive arrive : la journée part de zéro et ne fait que monter. On ne retire plus jamais de points.

### La méthode positive
- Nouvelle carte **« La méthode »** dans Réglages : choisissez **« Positive : on part de zéro et ça ne fait que monter »**.
- Chaque journée (ou chaque semaine) commence à **0** : les **bonnes actions** et les **missions cochées** font monter l'anneau jusqu'au maximum. Ce qui est gagné reste gagné.
- Le changement s'applique à la journée suivante. La méthode classique reste disponible, et rien ne change tant que vous ne choisissez pas.

### Des jokers à la place des points perdus
- Une règle oubliée ne retire plus de point : elle coûte un **joker**. Vous choisissez combien l'enfant en a par journée (3 proposés).
- Les jokers protègent un **privilège** que vous nommez avec les mots de l'enfant : « l'histoire du soir », « 15 minutes d'écran ». Tant qu'il reste un joker, le privilège est gardé.
- Chaque matin, l'enfant retrouve **tous ses jokers**. Une mauvaise journée ne pèse pas sur la suivante.
- Vous préférez sans joker ? Réglez-les à zéro : la règle oubliée est seulement notée dans l'historique.

### Sur la tablette de l'enfant
- Carte **« Mes jokers »** : une étoile par joker restant, et le privilège à garder.
- Pépite n'a plus que des **mots d'encouragement**, même quand la journée commence.
- L'historique écrit « −1 joker » au lieu de points perdus.

### Pour les parents
- Les règles et le bouton rapide affichent **« − 1 joker »**, et une pastille **« Jokers : 2 / 3 »** apparaît sur la carte de l'enfant.
- Dans l'onglet Règles, un conseil s'affiche quand les bonnes actions ne suffisent pas à remplir la journée : ajoutez des missions concrètes (« cartable prêt avant 20 h ») ou augmentez leurs points.

### Installer ou mettre à jour l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version et l'ouvrir sur l'appareil. Il remplace la version précédente sans perdre la connexion.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev (déjà à jour).

## [0.4.0] - 2026-12-10

La boutique devient un vrai jeu : des objectifs à viser, des niveaux qui ne baissent jamais, des missions que l'enfant coche lui-même et un projet à réussir en famille.

### Coup de cœur
- Dans la fiche d'un enfant, **« Coup de cœur »** offre 1 à 10 points surprise pour une belle initiative, avec un petit mot (« a aidé sa sœur »).
- Ces points vont droit dans la cagnotte, **en plus** des points de la journée ou de la semaine.

### Une boutique en trois vitesses, avec un objectif épinglé
- La boutique de l'enfant est rangée en trois rayons : **« Petits plaisirs »** (1 à 3 jours), **« Ça vaut le coup d'attendre »** (1 à 2 semaines) et **« Mes grands projets »**.
- L'enfant choisit **son objectif** : il reste épinglé en haut de sa tablette, avec sa barre de progression.
- Côté parent, un conseil s'affiche quand il manque un petit plaisir rapide à gagner.

### Une récompense « 1 fois par semaine »
- Sur chaque récompense, une **limite** peut être réglée : 1 fois par jour, par semaine, toutes les 2 semaines ou par mois.
- L'enfant voit quand il pourra la reprendre.

### Niveaux et badges
- Chaque point gagné est aussi un point d'**expérience**, qui ne baisse jamais, même quand la cagnotte est dépensée.
- **10 niveaux** à gravir, de « Petite étoile » à « Légende », et **11 badges** à collectionner (journées en or, coups de cœur, séries réussies…).

### Séries souples
- Nouvelle carte **« Les séries »** dans Réglages (rythme « Chaque jour ») : un **bonus de 5, 10 ou 20 points** le dimanche soir pour l'enfant qui a réussi **5 journées sur 7**.
- Deux jours ratés ne remettent pas tout à zéro. Désactivé tant que vous ne le réglez pas.

### Mes missions : l'enfant coche, on valide ensemble
- Sur sa tablette, l'enfant coche les bonnes actions qu'il a faites : **« Je l'ai fait ! »**. La mission passe **« en attente »**.
- Le soir, sa fiche s'ouvre sur **« À valider ensemble »** : Valider, Pas cette fois, ou Tout valider, avec confettis et tintement de pièces.
- Si le bilan du soir est déjà passé, vous avez encore une journée pour valider : les points vont alors droit dans la cagnotte.

### La cagnotte de la famille
- Dans la Boutique, lancez un **projet de famille** (une sortie, une soirée pizza) avec un objectif en points.
- Chaque enfant peut y verser des points de sa cagnotte avec **« Je participe »**.
- En option, un **bonus d'équipe** fait monter la jauge chaque fois que tous les enfants réussissent leur journée.
- Un projet annulé rend à chaque enfant ce qu'il avait versé.

### Installer ou mettre à jour l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version et l'ouvrir sur l'appareil. Il remplace la version précédente sans perdre la connexion.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev (déjà à jour).

## [0.3.0] - 2026-12-10

Les gros cadeaux arrivent plus vite : l'épargne rapporte, et les parents peuvent donner un coup de pouce. Et on peut repartir de zéro quand on s'est trompé.

### L'épargne rapporte
- Nouvelle carte **« L'épargne »** dans Réglages : choisissez des **intérêts sur la cagnotte** (2, 5 ou 10 % par semaine, ou pas d'intérêts).
- Chaque semaine, la cagnotte d'un enfant qui **n'a rien acheté** grossit de ce pourcentage, sans dépasser l'équivalent d'une semaine parfaite.
- L'enfant apprend à épargner : garder ses points, c'est en gagner d'autres.

### Le coup de pouce des parents
- Sur chaque récompense, les parents peuvent offrir **25, 50 ou 75 %** du cadeau.
- L'enfant ne paie que le reste avec ses points : un gros cadeau devient atteignable en quelques semaines.
- Le coup de pouce est affiché sur la récompense, côté parent comme côté enfant.

### Nettoyer l'historique
- Dans la fiche d'un enfant, **« Nettoyer l'historique »** efface l'historique de ses journées et semaines passées. Les points de la période en cours (jour ou semaine) ne sont pas touchés.
- En option, la cagnotte peut aussi être **remise à zéro**, par exemple après des points versés par erreur.

### Jours à débloquer
- Pour un enfant qui n'est pas là tous les jours (garde alternée), cochez **« N'est pas là tous les jours »** dans sa fiche.
- Sa journée reste en pause, sans point à gagner.
- Un bouton **« Débloquer la journée »** sur sa carte lui donne ses points les jours où il est à la maison.

### Installer ou mettre à jour l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version et l'ouvrir sur l'appareil. Il remplace la version précédente sans perdre la connexion.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev (déjà à jour).

## [0.2.0] - 2026-12-10

Plus besoin d'attendre le vendredi : les points peuvent maintenant se gagner et se valider chaque jour. Et les mots de passe deviennent plus faciles à gérer.

### Des points chaque jour
- Nouveau rythme **« Chaque jour »** : chaque enfant a **10 points à gagner par jour**, week-end compris, soit 70 points par semaine.
- La journée est **validée chaque soir à 20 h** : les points restants vont dans la cagnotte, et une nouvelle journée commence.
- Un parent peut aussi valider plus tôt avec le bouton **« Valider la journée »**.
- Le rythme se choisit dans **Réglages** (« Les points se gagnent : Chaque jour » ou « Chaque semaine »). Le rythme de la semaine, avec le bilan du vendredi, reste disponible.
- Avec 5 centimes le point, une semaine complète rapporte 3,50 €.

### Corriger la cagnotte
- Deux boutons **Retirer / Ajouter**, plus besoin de taper un nombre négatif.

### Les mots de passe
- Un bouton **« Afficher »** permet de relire son mot de passe avant de valider.
- À l'inscription, le mot de passe est **demandé deux fois**, pour éviter les fautes de frappe.
- Nouvelle section **« Mon mot de passe »** dans Réglages pour changer le sien.
- Un parent peut **réinitialiser le mot de passe** de l'autre parent, ou le **retirer** de la famille. Les enfants et leurs points ne changent pas.

### Installer ou mettre à jour l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version et l'ouvrir sur l'appareil. Il remplace la version précédente sans perdre la connexion.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev (déjà à jour).

## [0.1.0] - 2026-12-10

Première version d'Objectif Enfant : une app familiale pour encourager les enfants avec des points chaque semaine.

### Une semaine de points
- Chaque semaine, chaque enfant démarre avec **50 points** (réglable).
- **Une règle pas respectée ?** Un appui sur le téléphone, et c'est un point en moins.
- **Une bonne action ?** Un appui pour un point en plus, sans jamais dépasser 50 points dans la semaine.
- Chaque action peut être **annulée** en un geste si on s'est trompé.

### Le bilan du vendredi
- Le vendredi à 18 h (réglable), les points restants de la semaine vont **dans la cagnotte** de l'enfant.
- La cagnotte affiche les points **et leur valeur en euros** : par défaut 1 point vaut 5 centimes, donc 50 points font 2,50 €. Les enfants comprennent ainsi que 50 points ne valent pas 50 €.

### La boutique de récompenses
- Les parents créent leurs propres récompenses : crédits pour un jeu, installation d'un nouveau jeu, après-midi jeux vidéo, soirée film au choix…
- Les enfants voient ce qu'ils peuvent s'offrir, avec une **barre de progression** jusqu'au prix.
- Après un achat, les parents retrouvent la récompense dans l'onglet **Achats** pour la remettre.

### L'espace enfant sur tablette
- La tablette se connecte avec un **code à 6 chiffres**.
- L'enfant y voit ses points de la semaine, sa cagnotte, ses envies et l'historique de ses bons et moins bons moments.

### Pépite et un tout nouveau design
- Voici **Pépite**, la petite étoile dorée qui accompagne la famille : elle félicite, encourage ou console selon la semaine.
- Plus de 60 illustrations pour les avatars, les règles, les récompenses et les menus.
- Une interface douce et colorée, pensée pour le téléphone, la tablette et l'ordinateur.

### Installer l'app
- **Android (téléphone et tablette)** : télécharger le fichier `.apk` joint à cette version, l'ouvrir sur l'appareil, puis accepter l'installation depuis cette source si Android le demande.
- **Web** : https://objectif-enfant.gtux-prog.workers.dev
