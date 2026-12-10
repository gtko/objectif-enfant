# Objectif Enfant 🌟

Des règles claires, des points chaque semaine, et des récompenses méritées.

- **Parents** (téléphone Android ou web) : un appui sur une règle = des points en moins, une bonne action = des points en plus ; boutique de récompenses configurable ; achats à remettre.
- **Enfants** (tablette Android) : leurs points de la semaine, leur cagnotte en points et en euros, leur objectif d'épargne, la boutique et l'historique.
- **Chaque vendredi 18 h** (réglable, heure locale de la famille) : le score de la semaine rejoint la cagnotte et une nouvelle semaine repart à 50.

## Règles du jeu

| Règle | Valeur par défaut |
| --- | --- |
| Points donnés chaque semaine | 50 (c'est aussi le plafond hebdomadaire) |
| Règle pas respectée | −1 (réglable par règle) ; le score ne descend jamais sous 0 |
| Bonne action | +1, jamais au-delà de 50 sur la semaine |
| Valeur d'un point | 5 centimes → semaine parfaite = 2,50 €, mois parfait ≈ 10 € |
| 800 Robux (9,99 €) | 200 points = 4 semaines parfaites |
| 1 000 V-Bucks (8,99 €) | 180 points |
| Soirée film / repas au choix / après-midi jeu | 40 / 30 / 60 points |

Un appui par erreur s'annule (bouton « Annuler » ou ↩️ dans l'historique) tant que la semaine n'est pas clôturée.

## Architecture

```
packages/core   règles pures (score, plafond, clôture, achats, barème, calendrier) + tests vitest/fast-check
apps/api        Worker Cloudflare (Hono) + D1 (données) + R2 (images) + cron horaire de clôture
apps/web        React + Vite, servi par le même Worker sur le web
apps/tauri      coque Tauri 2 (Android téléphone et tablette, aussi Windows/macOS/Linux)
```

Authentification : e-mail + mot de passe (PBKDF2) pour les parents ; la tablette d'un enfant se connecte avec un code à 6 chiffres valable 15 minutes, généré par un parent. Jetons Bearer stockés hachés en base. Multi-familles dès le départ (prêt à être vendu).

## Développer

```bash
pnpm install
pnpm --filter api db:migrate:local
pnpm --filter web build          # le Worker sert apps/web/dist
pnpm dev:api                     # http://localhost:8787 (API + site)
pnpm dev:web                     # http://localhost:5173 (hot reload, /api relayé vers 8787)
pnpm test                        # tests du cœur
E2E_URL=http://localhost:8787 pnpm --filter api test   # parcours complet contre le Worker local
```

## Déployer sur Cloudflare

En ligne : https://objectif-enfant.gtux-prog.workers.dev (base D1 et bucket R2 déjà créés, migration appliquée). Pour republier : `pnpm deploy`.

Installation sur un nouveau compte :

```bash
cd apps/api
npx wrangler login
npx wrangler d1 create objectif-enfant-db        # recopier le database_id dans wrangler.jsonc
npx wrangler r2 bucket create objectif-enfant-files
pnpm db:migrate:remote
cd ../.. && pnpm deploy                           # build du web + wrangler deploy
```

## Application Android (Tauri)

Prérequis sur le PC : Android Studio (SDK + NDK), Java 17, Rust avec les cibles Android
(`rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`), variables `ANDROID_HOME` et `NDK_HOME`.

```bash
cd apps/tauri
pnpm android:init                                           # une seule fois : génère src-tauri/gen/android
# l'app pointe vers l'API déployée :
VITE_API_URL=https://objectif-enfant.<compte>.workers.dev pnpm android:dev     # sur un appareil branché
VITE_API_URL=https://objectif-enfant.<compte>.workers.dev pnpm android:build   # APK + AAB
```

## Pistes pour la version commerciale

Mot de passe oublié par e-mail, notifications push (« −1 pour Léo »), abonnement Stripe, limitation des tentatives de connexion, export de l'historique, mode hors ligne, traductions.

## Licence

Objectif Enfant est distribué sous licence [PolyForm Noncommercial 1.0.0](LICENSE.md) : vous pouvez lire, utiliser, modifier et partager le code pour un usage non commercial uniquement. Toute vente ou tout usage commercial de l'application, de son code ou de ses illustrations est interdit sans accord écrit de l'auteur, qui est seul détenteur des droits commerciaux.

Required Notice: Copyright (c) 2026 gtko (https://github.com/gtko)
