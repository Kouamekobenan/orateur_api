# Orateur API

Backend NestJS d'« Orateur », coach de vocabulaire français pour le travail et la prise de parole.

## Architecture (Clean Architecture)

Les dépendances pointent toujours vers l'intérieur. `src/domain` et `src/application` n'importent ni NestJS, ni Prisma, ni `ts-fsrs`.

```text
src/
  domain/          # Entités, objets-valeurs, règles métier, erreurs
  application/     # Cas d'usage et ports (interfaces)
  adapters/        # Contrôleurs HTTP, DTO, présentateurs, dépôts Prisma
  infrastructure/  # Modules NestJS, Prisma, sécurité, FSRS, IA, configuration
```

## Démarrage local

1. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`.
2. Lancer PostgreSQL (ex. `docker compose up -d` ou instance locale / Railway).
3. Installer les dépendances et appliquer les migrations :

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Documentation Swagger (hors production) : `http://localhost:3001/docs`  
Contrôle de santé : `GET http://localhost:3001/api/v1/health`

## Scripts

- `npm run build` : compilation TypeScript / NestJS
- `npm run lint` : analyse statique (`oxlint`)
- `npm test` : tests unitaires (domaine et cas d'usage)
- `npm run test:cov` : couverture (objectif ≥ 80 % sur `src/domain` et `src/application`)
- `npm run test:e2e` : tests de bout en bout (Supertest)

## Déploiement Railway

Le fichier `railway.json` configure :
- Build : `npm ci && npx prisma generate && npm run build`
- Démarrage : `npx prisma migrate deploy && npm run start:prod`
- Healthcheck : `/api/v1/health`

Variables d'environnement requises en production :
`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `PORT`, `AI_API_KEY` (si `AI_PROVIDER=ai`).
