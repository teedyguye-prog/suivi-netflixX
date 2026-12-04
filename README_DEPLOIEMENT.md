# Déploiement simple : GitHub + Neon + Netlify

**GitHub = fichiers du site. Neon = base de données. Netlify = lien public HTTPS.** Aucun dossier ne s'envoie à Neon.

1. **GitHub :** décompressez `netflix-business-manager-github.zip`, créez un dépôt **Private** sur [github.com/new](https://github.com/new), puis envoyez **les fichiers qui se trouvent dans le dossier décompressé** (pas le ZIP lui-même). Vérifiez que `package.json` et `netlify.toml` apparaissent à la racine.
2. **Neon :** sur [console.neon.tech](https://console.neon.tech), créez un projet. Cliquez sur **Connect**, activez **Connection pooling**, copiez la chaîne PostgreSQL qui contient `-pooler` dans le nom du serveur. Exemple fictif : `postgresql://utilisateur:motdepasse@ep-exemple-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`. **Ne publiez pas cette chaîne sur GitHub.**
3. **Netlify :** sur [app.netlify.com](https://app.netlify.com), choisissez **Add new project/site → Import an existing project → GitHub**. Sélectionnez votre dépôt. Dans les **Environment variables**, ajoutez `DATABASE_URL` = la chaîne Neon, puis `ACCESS_PASSWORD` = un mot de passe privé de votre choix. Ces deux variables doivent être disponibles pour les **Functions** (option par défaut : tous les scopes). Cliquez sur **Deploy**.
4. **Safari :** ouvrez votre lien `https://votre-site.netlify.app` sur iPhone. Touchez **Partager → Sur l'écran d'accueil**.

Les tables sont créées automatiquement à la première visite. Les 10 clients présents au départ sont fictifs : supprimez-les avant de saisir vos données réelles.

**Attention :** sans `ACCESS_PASSWORD`, tout le monde pourra accéder à votre site et à vos données ; et ne téléversez jamais un fichier `.env` contenant des secrets sur GitHub.
