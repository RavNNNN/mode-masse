# Mode Masse : mise en ligne et installation

Seul le **code** est publié. Tes données (séances, poids, repas…) restent dans le téléphone.

## 1. Mettre l'appli en ligne (GitHub Pages, gratuit, HTTPS)

1. Crée un compte gratuit sur **github.com** (si tu n'en as pas).
2. En haut à droite, clique sur **+** puis **New repository**.
   - Nom : `mode-masse`
   - Coche **Public** (obligatoire pour GitHub Pages gratuit, ça ne publie que le code)
   - Clique sur **Create repository**.
3. Sur la page du dépôt, clique sur le lien **uploading an existing file**.
4. Glisse-dépose ces éléments depuis le dossier de l'appli :
   - `index.html`, `style.css`, `logic.js`, `app.js`, `sw.js`, `manifest.webmanifest`
   - le **dossier** `icons` entier (sur ordinateur, avec Chrome ou Edge, tu peux glisser le dossier)
   - `test.js` et `GUIDE.md` sont facultatifs.
5. Clique sur **Commit changes**.
6. Va dans **Settings** puis **Pages** (menu de gauche).
   - Source : **Deploy from a branch**
   - Branch : **main** et **/ (root)**, puis **Save**.
7. Attends 1 à 2 minutes et recharge la page. L'adresse s'affiche, du type :
   `https://TON-PSEUDO.github.io/mode-masse/`

## 2. Installer sur l'iPhone

1. Ouvre cette adresse dans **Safari**.
2. Appuie sur le bouton **Partager** (carré avec une flèche), puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Lance l'appli **depuis l'icône « Mode Masse »** et crée ton perso (ton poids).
4. Test hors ligne : passe en mode Avion, ferme l'appli puis rouvre-la. Elle doit s'ouvrir normalement.

⚠️ Utilise toujours **l'icône**, pas l'onglet Safari : les deux ont des données séparées.
⚠️ **Supprimer l'icône efface les données.** Exporte une sauvegarde avant (voir l'étape 4).

## 3. Importer les rappels dans le Calendrier

1. Ouvre l'app **Calendrier**, puis **Calendriers** (en bas), puis **Ajouter un calendrier**. Nomme-le **Mode Masse**.
2. Dans Mode Masse, va dans **Réglages** puis **Générer les rappels .ics**.
3. La feuille de partage s'ouvre. Choisis **Enregistrer dans Fichiers** (par exemple dans iCloud Drive).
   Si **Calendrier** apparaît directement dans la liste, prends-le.
4. Ouvre l'app **Fichiers** et touche `mode-masse-rappels.ics`.
5. Choisis **Ajouter tout**, puis le calendrier **Mode Masse**.
6. Vérifie que les notifications du Calendrier sont autorisées : **Réglages iPhone**, puis **Notifications**, puis **Calendrier**.

**Tu as changé tes horaires ?** Dans Calendrier, supprime le calendrier **Mode Masse** (ça supprime tous ses rappels). Recrée-le, puis refais les étapes 2 à 5.

Ce qui est dans le .ics :
- la séance chaque matin
- chaque repas avec les grammes de protéines
- l'eau toutes les 2 h de 9h à 21h
- la créatine
- la pesée hebdomadaire (le dimanche par défaut)

Tout se règle dans l'appli.

## 4. Sauvegarde

Dans **Réglages**, touche **Exporter (.json)**, puis **Enregistrer dans Fichiers** (iCloud Drive). Fais-le chaque semaine.
Pour restaurer : **Réglages**, **Importer une sauvegarde**, puis choisis le fichier.

## 5. Mettre à jour le code plus tard

1. Modifie les fichiers sur GitHub.
2. Dans `sw.js`, change `VERSION` (par exemple `mode-masse-v2`).
3. Ouvre l'appli 2 fois avec du réseau : la première fois elle télécharge la nouvelle version, la deuxième fois elle l'affiche.

Tes données ne bougent pas.
