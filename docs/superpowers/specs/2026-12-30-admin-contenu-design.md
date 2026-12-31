# Admin, étape 2 : contenu, barre latérale et mode clair — design

Date : 2026-12-30 · Statut : approuvé par Gédéon le 2026-12-30 (« c'est bon,
tu fais l'étape 2 »), sur la base du résumé donné en conversation. Les choix
que j'ai faits seul sont listés en section 7.

> Ce dépôt est public. Ce document ne contient ni l'adresse de l'admin, ni
> mot de passe, ni secret, et aucun fichier du dépôt ne doit en contenir.

## 1. Intention

Gédéon veut tenir son portfolio à jour depuis l'admin, sans ouvrir le code ni
attendre un déploiement : ajouter et modifier des projets, retoucher les textes
qui le présentent, en français et en anglais.

Après avoir vu l'admin de l'étape 1, il a demandé deux changements de forme :
le menu passe dans une barre latérale à gauche, rétractable sur les icônes, et
l'admin gagne un mode clair.

Le pourquoi (ma lecture, proposée à Gédéon et non corrigée) : aujourd'hui tout
le contenu est écrit dans le code ; chaque retouche demande un commit et un
déploiement, donc le site vieillit.

Cette étape réutilise la base de données, la connexion et les pages de
l'étape 1 (`docs/superpowers/specs/2026-12-30-admin-suivi-visites-design.md`).

## 2. Objectifs, hors périmètre, anti-objectifs

### Objectifs

- Une barre latérale à gauche, rétractable, à la place du menu du haut.
- Un mode clair pour l'admin, au choix avec le mode sombre actuel.
- Une page « Projets » : créer, modifier, ordonner, publier, masquer.
- Les sept projets actuels deviennent modifiables comme les nouveaux.
- Une page « Présentation » : modifier les textes de l'accueil qui parlent de
  Gédéon.
- Tout se saisit en français et en anglais, côte à côte.
- Envoi d'images et de vidéos depuis l'admin.
- Une modification publiée apparaît sur le site en quelques secondes, sans
  déploiement.

### Hors périmètre

- Les libellés de l'interface (menus, boutons, titres de rubriques fixes).
- Les coordonnées et fichiers de `src/content/site.ts` : e-mail, réseaux, nom,
  ville, CV en PDF.
- Mise en forme des textes (gras, liens, Markdown) : texte simple seulement.
- Historique des versions, au-delà de « brouillon / publié » pour un projet et
  de « texte d'origine » pour la présentation.
- Suppression d'un projet déjà publié (il se masque).
- Nettoyage des fichiers envoyés qui ne servent plus.
- Recadrage ou compression des images à l'envoi.
- Une troisième langue. Un mode clair pour le site public.
- Plusieurs comptes admin.

### Anti-objectifs

- Un site public plus lent, ou qui interroge la base à chaque visite.
- Une modification qui casse une page publique.
- Un projet publié à moitié traduit.
- Un cookie ou un stockage chez un visiteur du site public.
- L'adresse de l'admin, un mot de passe ou un secret dans le dépôt.

## 3. Contraintes

- Next.js 16.4.6 avec Cache Components : lire le guide dans
  `node_modules/next/dist/docs/` avant d'écrire du code (`AGENTS.md`).
- Le site public se construit et tourne sans base de données. Une base en
  panne ne doit ni casser ni ralentir une page publique.
- Dépôt public (voir l'encadré en tête).
- Base Postgres chez Neon, fichiers chez Vercel Blob, dans le compte Vercel de
  Gédéon (décidé à l'étape 1).
- Interface de l'admin en français ; code, commentaires et commits en anglais.
- Tout le travail part sur la branche `feat/admin-suivi-visites`, pour une
  seule pull request avec l'étape 1 (demande de Gédéon).

## 4. Approches considérées

### Où vit le contenu

| Approche | Verdict |
| --- | --- |
| **La base est la référence ; le contenu écrit dans le code reste le contenu d'origine et le secours.** Le site lit la base à travers un cache, rafraîchi à chaque enregistrement. | **Retenue.** Publication en quelques secondes, site toujours servi depuis le cache, et un site qui s'affiche même sans base. |
| L'admin écrit dans le dépôt GitHub, qui redéploie. | Écartée dès l'étape 1 : 1 à 2 minutes par modification. |
| Un service de contenu externe. | Écartée : un compte de plus, pour sept projets et quelques textes. |

### Brouillon et publication

| Approche | Verdict |
| --- | --- |
| **Un projet garde deux versions : le brouillon, que le formulaire modifie, et la version publiée, que le site affiche.** | **Retenue pour les projets.** Un projet demande beaucoup de champs et de médias : on doit pouvoir y revenir en plusieurs fois sans toucher à la page en ligne. |
| Une seule version, visible dès l'enregistrement. | **Retenue pour la présentation** (retouches courtes, avec retour au texte d'origine). Écartée pour les projets. |

### Envoi des médias

| Approche | Verdict |
| --- | --- |
| **Le navigateur envoie le fichier directement à Vercel Blob, avec une autorisation délivrée par le site pour ce fichier.** | **Retenue.** Pas de limite pratique de taille. |
| Le fichier passe par le site, qui le dépose. | Écartée : une fonction Vercel refuse une requête de plus de 4,5 Mo, trop juste pour une vidéo. |

## 5. Comportement

### 5.1 La coquille de l'admin

- **Barre latérale** à gauche, sur toutes les pages une fois connecté. En haut,
  « Admin ». Puis les entrées, chacune avec une icône et son nom : Vue
  d'ensemble, Visites, Liens, Projets, Présentation. En bas : le choix du thème,
  le bouton qui réduit ou agrandit la barre, « Déconnexion ».
- **Réduite**, la barre ne montre que les icônes. Chaque icône garde son nom
  pour les lecteurs d'écran et en info-bulle.
- **Petit écran** (moins de 768 px de large) : la barre laisse place à une
  bande en haut avec « Admin » et un bouton « Menu », qui ouvre les mêmes
  entrées par-dessus la page. Le menu se ferme en choisissant une entrée ou
  avec Échap.
- **Thème** : sombre (l'actuel) ou clair. Le mode sombre reste le réglage de
  départ. La page de connexion suit le même réglage.
- **Mémoire** : l'état de la barre et le thème sont retenus dans le navigateur
  de Gédéon et appliqués avant le premier affichage, sans clignotement. Seules
  les pages de l'admin écrivent ces deux réglages : un visiteur du site public
  ne reçoit toujours ni cookie ni stockage.
- **Lisibilité** : dans les deux thèmes, chaque texte atteint un contraste de
  4,5:1 sur son fond (3:1 pour les grands titres et les éléments graphiques).
  Les couleurs du graphique sont vérifiées avec l'outil de l'étape 1 sur les
  deux fonds.

### 5.2 Projets

**États d'un projet**

| État | Sur le site | Ce que voit Gédéon |
| --- | --- | --- |
| Brouillon | absent | jamais publié |
| En ligne | la version publiée | à jour |
| En ligne, modifications non publiées | la version publiée | le brouillon diffère de la version publiée |
| Masqué | absent ; sa page répond 404 | publié autrefois, retiré |

**La liste** montre tous les projets dans l'ordre du site : rang, nom, état,
« Modifier », deux flèches pour monter ou descendre, et « Masquer » ou
« Remettre en ligne » pour un projet publié. L'ordre vaut pour tous les
projets, brouillons compris ; un nouveau projet arrive en dernier.

**Première ouverture.** Tant que la base ne contient aucun projet, la liste
montre les projets écrits dans le code, en lecture seule, avec un bouton
« Importer les N projets du site ». L'import les crée publiés, visibles, dans
le même ordre ; il se fait en une fois ou pas du tout. « Nouveau projet »
n'apparaît qu'après l'import. Ensuite, la base fait foi.

**Nouveau projet** demande un nom et une adresse (prérenseignée à partir du
nom : minuscules, chiffres et tirets, 2 à 40 caractères, unique). Le projet est
créé en brouillon et son formulaire s'ouvre. L'adresse peut changer tant que le
projet n'a jamais été publié ; ensuite elle est fixe, parce que des liens et
l'historique des visites la portent.

**Le formulaire** présente le français et l'anglais côte à côte (l'un sous
l'autre sur petit écran), en huit parties :

1. Identité : nom, adresse, année, type, rôle, statut, deux couleurs.
2. Textes : accroche, résumé, contexte.
3. Ce que j'ai construit : une liste de points.
4. Points techniques : une liste de titres avec leur texte.
5. Chiffres : jusqu'à quatre, une valeur et un libellé.
6. Stack : une liste de noms de technologies.
7. Liens : un libellé et une adresse `https://`.
8. Médias (voir 5.3).

Dans une liste, on ajoute, retire et déplace les éléments. Un élément porte
toujours ses deux langues : les listes française et anglaise ont donc la même
longueur.

**Ce qui se saisit une seule fois, pour les deux langues** (comme dans le site
actuel) : le nom du projet, l'adresse, les couleurs, les noms de technologies,
le libellé et l'adresse d'un lien, la valeur d'un chiffre, le libellé du cadre.
Tout le reste se saisit en français et en anglais : année, type, rôle, statut,
accroche, résumé, contexte, points, points techniques, libellé d'un chiffre,
description d'un média.

**Les actions**

- « Enregistrer le brouillon » : rien ne change sur le site.
- « Aperçu » : ouvre le brouillon tel que la page du projet l'afficherait,
  avec un choix FR / EN. Réservé à l'admin connecté.
- « Publier » : le brouillon devient la version publiée. Pour un projet
  masqué, publier ne le remet pas en ligne : il reste masqué, et le formulaire
  le rappelle. Seul « Remettre en ligne » le fait réapparaître.
- « Annuler les modifications » : le brouillon reprend la version publiée
  (seulement s'ils diffèrent).
- « Masquer » / « Remettre en ligne ».
- « Supprimer ce brouillon » : seulement pour un projet jamais publié, après
  confirmation.

Quitter le formulaire avec des modifications non enregistrées déclenche
l'avertissement du navigateur.

**Pour publier**, il faut :

- le nom ; et, dans les deux langues, année, type, rôle, statut, accroche,
  résumé et contexte ;
- au moins un point dans « Ce que j'ai construit » et au moins une technologie ;
- chaque élément de liste rempli, dans les deux langues pour ce qui se traduit ;
- selon l'affichage choisi : une vidéo ou une image de couverture (« écran »),
  ou au moins trois écrans de téléphone (« téléphones » : la carte de l'accueil
  en montre trois) ;
- une description dans les deux langues pour chaque image et chaque vidéo.

Si quelque chose manque, rien n'est publié et le formulaire liste ce qui
manque, champ par champ. Un brouillon, lui, s'enregistre incomplet : seules les
valeurs mal formées (couleur, adresse, longueur) sont refusées.

Sur la page publique, une partie sans élément (chiffres, points techniques,
liens, aperçus) n'est pas affichée.

### 5.3 Médias

- Un projet a un affichage principal, « écran » ou « téléphones », et un cadre
  (« navigateur » ou « fenêtre », avec son libellé). Il peut porter une vidéo
  et son image d'attente, une image de couverture, des écrans de téléphone (8
  au plus) et des aperçus (12 au plus).
- Formats : images JPEG, PNG, WebP ou AVIF, 8 Mo au plus ; vidéos MP4 ou WebM,
  50 Mo au plus.
- Le fichier part du navigateur vers Vercel Blob. Le site n'autorise l'envoi
  qu'à l'admin connecté, pour ces formats et ces tailles.
- Les dimensions sont lues dans le navigateur au moment du choix du fichier.
  L'image d'attente d'une vidéo est tirée automatiquement de sa première image
  et peut être remplacée.
- Un média déjà présent dans les fichiers du site reste où il est : on peut le
  garder, le remplacer ou le retirer.
- À la place d'un envoi, on peut indiquer l'adresse d'un fichier du site (un
  chemin commençant par `/`, par exemple un fichier de `public/`). Les
  dimensions sont alors lues en chargeant ce fichier.
- Un fichier remplacé ou retiré n'est pas effacé du stockage : la version
  publiée peut encore s'en servir.
- Sans stockage configuré, la partie « Médias » l'indique et les boutons
  d'envoi sont désactivés ; le reste du formulaire fonctionne.

### 5.4 Présentation

Une page, une partie par rubrique de l'accueil, français et anglais côte à
côte.

| Partie | Champs |
| --- | --- |
| Référencement | rôle affiché ; description pour les moteurs de recherche |
| Accroche | badge de disponibilité (vide = pas de badge) ; titre, en deux morceaux ; introduction |
| Terminal | 1 à 3 lignes : une commande et sa réponse (1 à 3 lignes de texte) |
| Chiffres | les 4 chiffres : valeur et libellé |
| Rubrique Projets | titre ; introduction |
| À propos | titre ; 1 à 5 paragraphes ; les 3 repères (libellé, valeur) ; parcours de 1 à 8 étapes (période, titre, lieu, texte) |
| Expertise | titre ; introduction ; 3 à 6 domaines (titre, texte) |
| Stack | titre ; 1 à 8 groupes (libellé, 1 à 12 noms) |
| Contact | titre, en deux morceaux ; texte |

- Une partie jamais modifiée montre le texte d'origine, celui du code.
- « Enregistrer » agit sur une partie à la fois et se voit sur le site en
  quelques secondes. Tous les champs de la partie doivent être remplis dans les
  deux langues (sauf le badge, qui peut rester vide).
- « Revenir au texte d'origine » efface la version enregistrée d'une partie,
  après confirmation.
- Les nombres d'éléments suivent ce que la mise en page de l'accueil sait
  afficher : quatre chiffres, trois repères, six domaines au plus (il existe six
  icônes, attribuées par position). La mise en page publique ne change pas.
- Dans « Stack », un nom de technologie se saisit une fois ; un second champ,
  facultatif, donne son nom anglais quand il diffère.
- Dans le terminal de l'accueil, la dernière ligne, celle qui liste les
  projets, n'est pas saisie : elle suit la liste des projets en ligne.

### 5.5 Règles de saisie

- Texte simple. Les espaces de début et de fin sont retirés, les caractères de
  contrôle aussi.
- Longueurs maximales : nom 60 ; champs courts (année, type, rôle, statut,
  libellés, titres) 120 ; accroche 240 ; résumé 600 ; contexte et paragraphes
  1 500 ; élément de liste 400 ; texte d'un point technique ou d'une étape 600 ;
  valeur d'un chiffre 12 ; nom de technologie 40 ; description d'un média 200.
- Nombres d'éléments : points 10 ; points techniques 6 ; chiffres 4 ;
  technologies 20 ; liens 4.
- Couleur : `#` suivi de six chiffres hexadécimaux. Lien : adresse `https://`.
- Adresse d'un média : un chemin du site commençant par `/`, ou une adresse du
  stockage Vercel Blob. Rien d'autre.
- Toute règle est vérifiée sur le serveur, quoi que fasse le navigateur.

### 5.6 Ce que le site public affiche

- Le site lit les projets en ligne et les textes à travers un cache. Un
  enregistrement dans l'admin rafraîchit ce cache : la première visite suivante
  régénère la page, les autres la reçoivent toute prête. Une visite n'interroge
  jamais la base.
- Un projet tout juste publié a aussitôt sa page, sa place dans la liste de
  l'accueil, dans le plan du site, dans le terminal et dans les liens « projet
  suivant ».
- Une adresse de projet inconnue ou masquée répond 404, comme aujourd'hui. Un
  projet tout juste masqué peut rester joignable une minute au plus.
- Sans base configurée, ou tant qu'aucun projet n'a été importé, le site
  affiche le contenu du code.
- Le site ne relit la base qu'après un enregistrement dans l'admin, à chaque
  déploiement, et au plus tard tous les trente jours. Si la base ne répond pas
  à ce moment-là (déploiement compris : il n'échoue pas), le site prend le
  contenu du code et réessaie environ une minute plus tard. Conséquence
  acceptée : pendant ce temps, il peut montrer les textes d'origine, un projet
  masqué, et un projet créé dans l'admin, absent du code, disparaît (sa page
  répond 404). Jamais de page d'erreur.
- Un contenu enregistré qui ne respecte plus les règles (après une évolution du
  code) est ignoré au profit du texte d'origine, et le fait est journalisé.

### 5.7 Effets sur le suivi des visites

- Une page vue compte comme « projet » quand son adresse est celle d'un projet
  en ligne, d'après la base.
- Dans l'admin, les noms de projets viennent de la base (projets masqués
  compris) ; à défaut, l'adresse du projet est affichée.

## 6. Données

Deux tables de plus, créées par une migration.

- `projects` : `slug` (clé), `position` (entier), `draft` (JSON, le brouillon),
  `published` (JSON ou vide), `hidden` (booléen), `created_at`, `updated_at`,
  `published_at`.
- `site_sections` : `section` (clé : `meta`, `hero`, `terminal`, `stats`,
  `work`, `about`, `expertise`, `stack`, `contact`), `content` (JSON : les
  champs modifiables de la partie, en `fr` et en `en`), `updated_at`.

Le JSON d'un projet a la forme du type `Project` actuel, sans le `slug`. Les
médias y figurent par leur adresse, leurs dimensions et leurs descriptions ; les
fichiers sont dans Vercel Blob ou dans `public/`.

Variable d'environnement en plus : `BLOB_READ_WRITE_TOKEN`, ajoutée par Vercel
quand le stockage est relié au projet.

## 7. Qui a décidé quoi

**Gédéon**

- Barre latérale à gauche, rétractable sur les icônes.
- Un mode clair en plus.
- Gérer les projets et modifier les textes de présentation depuis l'admin, en
  français et en anglais.
- Une seule pull request pour les deux étapes.
- Le résumé proposé en conversation : pages « Projets » et « Présentation »,
  brouillon / aperçu / publier, projet masqué et non supprimé, deux langues
  obligatoires pour publier, texte simple, sept projets importés, « Revenir au
  texte d'origine », site qui continue de s'afficher sans la base.

**Moi, à corriger si besoin**

- Le mode clair concerne l'admin seulement, pas le site public.
- « Textes de présentation » couvre toutes les rubriques de l'accueil qui
  parlent de Gédéon (liste en 5.4), pas les libellés de l'interface. Proposé en
  conversation, non corrigé.
- Mode sombre au départ ; pas de réglage « comme le système ».
- État de la barre et thème retenus par des cookies limités à l'admin.
- L'import des projets actuels passe par un bouton, une seule fois.
- Un brouillon jamais publié peut être supprimé.
- L'adresse d'un projet est fixe après sa première publication.
- L'ordre se change avec des flèches, pas au glisser-déposer.
- Un badge de disponibilité vide masque le badge.
- La ligne « projets » du terminal est générée.
- Limites de taille et de longueur (5.3, 5.5).
- L'image d'attente d'une vidéo est tirée de la vidéo.
- Les fichiers remplacés ne sont pas effacés.
- En cas de panne de la base pendant une régénération ou un déploiement, le
  site prend le contenu du code plutôt que d'afficher une erreur ou de faire
  échouer le déploiement ; un projet qui n'existe que dans la base est alors
  absent pendant environ une minute.
- Nom du projet, technologies, liens, valeurs de chiffres et libellé du cadre
  ne se traduisent pas (comme aujourd'hui).
- Publier un projet masqué ne le remet pas en ligne.
- « Téléphones » demande au moins trois écrans ; quatre chiffres, trois repères
  et six domaines au plus, pour ne pas toucher à la mise en page publique.
- Un média peut aussi être désigné par l'adresse d'un fichier du site, ce qui
  permet de travailler avant que le stockage Blob existe.
- Le relecteur du design a posé cinq questions ; je les ai toutes tranchées
  moi-même (points ci-dessus), sans revenir vers Gédéon.

**Décidé en cours de route**

- Gédéon, le 31 décembre 2026 : « toujours des composants custom, pas de
  truc natif du navigateur ». Les choix, les volets, la confirmation
  d'archivage, le bouton d'envoi et sa progression sont dessinés par le site.
  J'ai étendu la règle aux infobulles et aux bulles de validation de l'admin ;
  le bouton « copier l'e-mail » du site public garde son infobulle.
- Moi : la page publique d'un projet attend sa version complète à la première
  visite (`ensureStatic = "navigation"`). Sans cela, un projet publié après le
  déploiement s'affichait d'abord comme introuvable, puis gardait le titre et
  l'adresse canonique de l'accueil.
- Moi : l'aperçu d'un brouillon s'affiche hors du cadre de l'admin, à la
  largeur du site.
- Moi : l'autorisation d'envoi vérifie aussi la destination du fichier, pas
  seulement son type.
- Après la relecture finale : une adresse de média ne porte ni `?` ni `#` ;
  le site n'affiche que les fichiers du stockage relié (plus « n'importe quel
  stockage Blob ») ; tant que la base n'a jamais répondu sur un serveur qui
  démarre, une adresse de projet inconnue est laissée à la page, qui répond
  elle-même « introuvable » ; l'année du pied de page est gardée un jour, ce
  qui ramène la relecture de la base à environ une fois par jour et par page
  (et non « au plus tous les trente jours », vrai seulement sur un serveur qui
  garde sa mémoire) ; un lien de l'admin suivi avec du texte non enregistré
  pose d'abord la question.

## 8. Laissé au constructeur

- Le dessin exact de la barre, des icônes, du thème clair et des formulaires,
  dans le style de l'admin existant.
- La forme du code : un seul moteur de formulaire décrit par une liste de
  champs, ou des formulaires écrits un par un.
- Le nom et l'emplacement des fichiers, des actions et des routes.
- Le mécanisme du cache et celui de la liste des adresses de projets utilisée
  pour répondre 404, tant que la page d'un projet en ligne n'attend pas la base.
- Le moyen de retenir l'état de la barre et le thème (cookie limité à l'admin
  ou stockage local).
- La manière de partager l'affichage d'un projet entre la page publique et
  l'aperçu.

## 9. Mise en place par Gédéon (à la main, dans Vercel)

1. Projet → Storage → créer un stockage **Blob public**, relié au projet. Vercel
   ajoute `BLOB_READ_WRITE_TOKEN`.
2. Copier cette valeur dans `.env.local` pour envoyer des fichiers en local.
   Tant que ce n'est pas fait, l'envoi est désactivé et seul le chemin d'un
   fichier du site est accepté.
3. Avant le déploiement : `pnpm db:migrate` sur la base de production.
4. Dans l'admin : « Projets », puis « Importer les projets du site », une fois.

## 10. Comment on sait que ça marche

- La barre se réduit et s'agrandit, le thème change, et un rechargement garde
  les deux réglages sans clignotement. Sur un écran de 390 px, le menu s'ouvre
  et se ferme, et rien ne déborde.
- Dans le thème clair, toutes les pages de l'admin restent lisibles (contrastes
  vérifiés), graphique compris.
- Import : sept projets, dans l'ordre, tous « En ligne » ; l'accueil et les
  pages de projets sont identiques à avant.
- Un texte modifié dans « Présentation » se lit sur l'accueil après
  rechargement, en français et en anglais ; « Revenir au texte d'origine » le
  rétablit.
- Un nouveau projet : brouillon enregistré incomplet, aperçu, refus de publier
  tant qu'il manque une langue, puis publication ; sa page répond 200, il est
  dans la liste, le plan du site et le terminal.
- Projet masqué : sa page répond 404, il quitte la liste.
- Modifier un projet en ligne sans publier ne change rien sur le site.
- Sans session : aucune action ni autorisation d'envoi n'est accordée, et rien
  ne révèle l'adresse de l'admin.
- Base coupée : l'accueil et les pages de projets répondent 200.
- Une visite sur un projet créé dans l'admin apparaît sous son nom dans le
  suivi.
- `pnpm test`, `pnpm typecheck`, `pnpm lint` et `pnpm build` passent ;
  l'accueil et les pages de projets restent générés à l'avance (visible dans la
  sortie du build), comme aujourd'hui.
