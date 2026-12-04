# NETFLIX BUSINESS MANAGER

Application de gestion des abonnements Netflix au Sénégal (FCFA) : clients, abonnements, paiements, dépenses, alertes d'expiration et rappels WhatsApp.

**Stack :** Next.js 16 + React 19 + PostgreSQL (Neon) + Drizzle ORM.

---

## 🚀 Mise en ligne GRATUITE (Vercel + Neon) — 5 minutes

> **Vercel = le site en ligne. Neon = la base de données. GitHub = les fichiers du site.**
> Les deux services ont une offre gratuite suffisante pour cet usage. Aucune carte bancaire requise.

### Étape 1 — Créer la base de données gratuite sur Neon

1. Allez sur [console.neon.tech](https://console.neon.tech) → **Create project** (compte gratuit).
2. Cliquez sur **Connect** → activez **Connection pooling** → copiez la chaîne PostgreSQL affichée.
   Elle doit contenir `-pooler` dans le nom du serveur.
   Exemple **fictif** : `postgresql://utilisateur:motdepasse@ep-exemple-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`
3. ⚠️ **Ne publiez jamais cette chaîne sur GitHub** (elle contient un mot de passe).

### Étape 2 — Publier le site gratuitement sur Vercel

1. Allez sur [vercel.com/new](https://vercel.com/new) → connectez-vous avec GitHub.
2. **Import Git Repository** → choisissez `teedyguye-prog/suivi-netflixX` → **Import**.
3. Dans **Environment Variables**, ajoutez ces 3 variables (bouton **Add** pour chacune) :

   | Nom | Valeur |
   |---|---|
   | `DATABASE_URL` | la chaîne Neon copiée à l'étape 1 |
   | `ACCESS_PASSWORD` | **votre** mot de passe privé (long) — sans lui, le site est public ! |
   | `AUTH_SECRET` | une longue chaîne aléatoire (32 caractères min.) |

4. Cliquez sur **Deploy**. En 1 à 2 minutes, Vercel vous donne un lien du type :
   `https://suivi-netflixX.vercel.app` 🎉

### Étape 3 — Première ouverture

1. Ouvrez votre lien Vercel dans Safari/Chrome.
2. Les tables sont **créées automatiquement** dans Neon à la première visite.
3. L'application contient **10 clients de démonstration fictifs** : supprimez-les avant de saisir vos vrais clients.
4. Sur iPhone : **Partager → Sur l'écran d'accueil** pour l'installer comme une application.

### Mises à jour automatiques

Chaque `push` sur GitHub redéploie automatiquement le site sur Vercel. Rien à faire.

---

## 💻 Développement local

```bash
npm install
cp .env.example .env.local   # puis renseignez DATABASE_URL (Neon) et ACCESS_PASSWORD
npm run dev                  # http://localhost:3000
```

```bash
npm run build    # build de production
npm run lint     # lint
npm run typecheck
```

## 🔒 Sécurité

- `ACCESS_PASSWORD` protège l'accès au site (cookie de session signé, 30 jours).
- Ne commitez **jamais** de fichier `.env` ni de chaîne de connexion sur GitHub.
- Les variables d'environnement se règlent uniquement dans Vercel (Settings → Environment Variables).

## ℹ️ Alternative : Netlify

Le fichier `netlify.toml` est conservé : le projet peut aussi être déployé sur
[app.netlify.com](https://app.netlify.com) avec les mêmes variables `DATABASE_URL` et `ACCESS_PASSWORD`.
Vercel est recommandé ici car il est natif pour Next.js.
