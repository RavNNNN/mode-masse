# Prise de masse : guide

Adresse de l'appli : **https://ravnnnn.github.io/mode-masse/**
Seul le code est en ligne. Tes données et tes photos restent sur ton téléphone.

## 1. Installer sur l'iPhone

1. Ouvre l'adresse dans **Safari**.
2. Touche **Partager** (le carré avec une flèche), puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Lance l'appli **depuis l'icône** et remplis ton profil.

⚠️ Utilise toujours l'icône, pas l'onglet Safari : les deux ont des données séparées.
⚠️ Supprimer l'icône efface tes données. Exporte une sauvegarde avant (voir l'étape 5).

**Mise à jour depuis l'ancienne version (« Mode Masse »)**
Ouvre l'appli 2 fois avec du réseau : la première fois elle télécharge la nouvelle version, la seconde fois elle l'affiche.
Tes anciennes séances, pesées et journées sont converties automatiquement. Il te suffit de compléter ton profil (taille, date de naissance, sommeil).

## 2. Les alarmes automatiques (à faire une seule fois)

L'appli ne peut pas régler le réveil de l'iPhone elle-même. Elle passe par l'app **Raccourcis** d'Apple, entièrement sur le téléphone.

1. Ouvre **Raccourcis**, puis touche **+**.
2. Nomme le raccourci exactement : **Alarmes Prise de masse**
3. Ajoute l'action **Diviser le texte** :
   - texte : *Entrée du raccourci*
   - séparateur : *Personnalisé*, puis tape `;`
4. Ajoute **Obtenir l'élément de la liste**, puis choisis *Premier élément*.
5. Ajoute **Créer une alarme** :
   - heure : *Élément de la liste*
   - libellé : « Réveil »
6. Ajoute une deuxième fois **Obtenir l'élément de la liste** :
   - liste : *Texte divisé*
   - élément : *Dernier élément*
7. Ajoute **Créer une alarme** :
   - heure : cet élément
   - libellé : « Au lit »

Ensuite, chaque soir, va dans **Sommeil** et touche **Programmer mes alarmes**. Le réveil et l'alarme « Au lit » du plan sont créés d'un coup.

Chaque appui crée de nouvelles alarmes. Supprime les anciennes de temps en temps dans l'app Horloge.

## 3. Les rappels dans le Calendrier

1. Dans l'app **Calendrier**, va dans **Calendriers**, puis **Ajouter un calendrier**. Nomme-le **Prise de masse**.
2. Dans l'appli, va dans **Réglages**, puis **Générer les rappels (.ics)**, puis choisis **Enregistrer dans Fichiers**.
3. Dans l'app **Fichiers**, touche le fichier, puis **Ajouter tout**, puis choisis le calendrier **Prise de masse**.

Le fichier contient :
- la séance, les repas, l'eau et l'heure du coucher, **calés jour après jour sur ton plan sommeil** ;
- la pesée chaque semaine ;
- les photos tous les 30 jours.

**Tu prends du retard sur le plan, ou tu changes tes horaires ?** Supprime le calendrier **Prise de masse**, recrée-le, puis refais les étapes 2 et 3.

## 4. Les photos du physique

Va dans **Progrès**, puis **Physique**, puis **Nouvelle séance photo**. Il y a 6 cases : face, profil et dos, en détendu et en contracté.

- Les photos sont enregistrées **uniquement sur le téléphone**.
- Prends-les dans les mêmes conditions à chaque fois : même pièce, même lumière, téléphone à la même hauteur et à la même distance, le matin à jeun.
- La comparaison **avant / maintenant** a un curseur pour glisser d'une photo à l'autre. Elle affiche la date et le poids de chaque séance photo.

## 5. Sauvegarde

Dans **Réglages**, touche **Exporter**, puis enregistre le fichier dans Fichiers ou iCloud Drive. La sauvegarde contient aussi les photos. Fais-le chaque semaine.

Pour restaurer : **Réglages**, puis **Importer une sauvegarde**.

## 6. Mettre à jour le code plus tard

1. Modifie les fichiers.
2. Change `VERSION` dans `sw.js`.
3. Envoie les fichiers sur GitHub.
4. Ouvre l'appli 2 fois avec du réseau.
