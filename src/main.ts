import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { GlobalExceptionFilter } from './adapters/http/filters/global-exception.filter.js';
import { AppModule } from './app.module.js';
import type { AppEnv } from './infrastructure/config/env.validation.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();

  const configService = app.get(ConfigService<AppEnv, true>);
  const nodeEnv = configService.get('NODE_ENV', { infer: true });
  const port = configService.get('PORT', { infer: true });
  const corsOriginRaw = configService.get('CORS_ORIGIN', { infer: true });
  const defaultAllowedOrigins = [
    'http://localhost:3000',
    'https://bookingfrontend-silk.vercel.app',
  ];
  const envOrigins = corsOriginRaw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins = Array.from(
    new Set([...defaultAllowedOrigins, ...envOrigins]),
  );

  // ── CORS (avant Helmet pour garantir les en-têtes sur GET + OPTIONS preflight) ──
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-CSRF-Token',
      'X-Request-Id',
    ],
  });

  const enableSwagger = process.env.ENABLE_SWAGGER !== 'false';

  // ── Sécurité (Helmet + cookies HttpOnly) ──────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: enableSwagger ? false : undefined,
      crossOriginResourcePolicy: { policy: 'same-origin' },
    }),
  );
  app.use(cookieParser());

  // ── Préfixe global (/api/v1) ──────────────────────────────────────────────
  app.setGlobalPrefix('api/v1');

  // ── Validation globale des DTOs ───────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Supprime les propriétés non décorées
      forbidNonWhitelisted: true, // Rejette les requêtes avec des propriétés inconnues
      transform: true, // Transforme automatiquement les types primitifs
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ── Filtre d'exceptions global ({ code, message, details } en français) ───
  app.useGlobalFilters(new GlobalExceptionFilter());

  // ── Swagger / OpenAPI ─────────────────────────────────────────────────────
  if (enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Orateur API')
      .setDescription(
        '🎙️ **Orateur API** — Coach de vocabulaire français pour le travail et la prise de parole.\n\n' +
          '### Fonctionnalités\n' +
          '- 🔐 Authentification sécurisée (Argon2, JWT 15 min, rotation des refresh tokens, cookies HttpOnly, CSRF)\n' +
          '- 📖 Dictionnaire, répertoire personnel de mots et favoris idempotents\n' +
          '- 🧠 Séances quotidiennes et révision espacée FSRS (`ts-fsrs`)\n' +
          '- ✍️ Mise en pratique par phrases corrigées avec quotas journaliers\n' +
          '- 📊 Tableau de bord et suivi de progression\n\n' +
          '### Authentification\n' +
          'Connectez-vous via `POST /api/v1/auth/login` (cookies automatiques) ou utilisez le bouton **Authorize**.',
      )
      .setVersion('1.0')
      .addCookieAuth('orateur_access_token')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'Authorization',
          description: 'Entrez votre JWT Bearer token',
          in: 'header',
        },
        'access-token',
      )
      .addTag('Authentification', 'Inscription, connexion, renouvellement et déconnexion')
      .addTag('Profil', 'Profil utilisateur, préférences et suppression du compte')
      .addTag('Dictionnaire', 'Recherche normalisée dans le dictionnaire français')
      .addTag('Mots & Favoris', 'Répertoire personnel, fiches lexicales et favoris')
      .addTag('Séances & Révision', 'Séance du jour et révision espacée FSRS')
      .addTag('Mise en pratique', 'Correction de phrases et historique de pratique')
      .addTag('Suivi & Progrès', 'Tableau de bord, rétention et régularité')
      .addTag('Santé', 'Contrôle de santé de l’API et de PostgreSQL')
      .setLicense('UNLICENSED', '')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
        operationsSorter: 'alpha',
      },
      customSiteTitle: 'Orateur API — Documentation',
    });
  }

  await app.listen(port);

  console.log(`\n🎙️  Orateur API (${nodeEnv}) démarrée sur http://localhost:${port}/api/v1`);
  console.log(`🩺 Santé disponible sur   http://localhost:${port}/api/v1/health`);
  if (enableSwagger) {
    console.log(`📚 Swagger disponible sur http://localhost:${port}/docs`);
  }
  console.log(`🌐 CORS autorisé :        ${allowedOrigins.join(', ')}\n`);
}

await bootstrap();
