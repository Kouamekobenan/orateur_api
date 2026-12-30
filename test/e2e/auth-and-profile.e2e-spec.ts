import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { configureApp } from '../../src/adapters/http/app-setup.js';
import { AppModule } from '../../src/app.module.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  type CreateRefreshTokenData,
  type RefreshTokenRepository,
} from '../../src/application/ports/refresh-token.repository.js';
import {
  USER_REPOSITORY,
  type CreateUserData,
  type UpdateUserProfileData,
  type UserRepository,
} from '../../src/application/ports/user.repository.js';
import type { RefreshTokenRecord } from '../../src/domain/entities/refresh-token.entity.js';
import type { User } from '../../src/domain/entities/user.entity.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

function createInMemoryRepos() {
  let users: User[] = [];
  let tokens: RefreshTokenRecord[] = [];

  const userRepo: UserRepository = {
    async findById(id) {
      return users.find((u) => u.id === id) ?? null;
    },
    async findByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async create(data: CreateUserData) {
      const user: User = {
        id: `user-${users.length + 1}`,
        email: data.email,
        passwordHash: data.passwordHash,
        name: data.name,
        role: data.role,
        createdAt: new Date(),
        preferences: { ...data.preferences },
      };
      users.push(user);
      return user;
    },
    async updateProfile(userId: string, data: UpdateUserProfileData) {
      const idx = users.findIndex((u) => u.id === userId);
      const current = users[idx];
      const updated: User = {
        ...current,
        name: data.name ?? current.name,
        preferences: { ...current.preferences, ...data.preferences },
      };
      users[idx] = updated;
      return updated;
    },
    async deleteById(userId: string) {
      users = users.filter((u) => u.id !== userId);
      tokens = tokens.filter((t) => t.userId !== userId);
    },
  };

  const refreshRepo: RefreshTokenRepository = {
    async create(data: CreateRefreshTokenData) {
      const rec: RefreshTokenRecord = {
        id: `rt-${tokens.length + 1}`,
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      tokens.push(rec);
      return rec;
    },
    async findByTokenHash(tokenHash) {
      return tokens.find((t) => t.tokenHash === tokenHash) ?? null;
    },
    async revokeById(id, revokedAt) {
      const t = tokens.find((item) => item.id === id);
      if (t) t.revokedAt = revokedAt;
    },
    async revokeAllForUser(userId, revokedAt) {
      for (const t of tokens) {
        if (t.userId === userId && t.revokedAt === null) {
          t.revokedAt = revokedAt;
        }
      }
    },
  };

  return { userRepo, refreshRepo };
}

function extractCookies(setCookieHeader: string[] | string | undefined): string[] {
  if (!setCookieHeader) return [];
  const arr = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  return arr.map((raw) => raw.split(';')[0]);
}

describe('Auth & Profile (e2e)', () => {
  let app: INestApplication<Server>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_DB_CONNECT = 'true';

    const { userRepo, refreshRepo } = createInMemoryRepos();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        isHealthy: vi.fn().mockResolvedValue(true),
        $connect: vi.fn().mockResolvedValue(undefined),
        $disconnect: vi.fn().mockResolvedValue(undefined),
      })
      .overrideProvider(USER_REPOSITORY)
      .useValue(userRepo)
      .overrideProvider(REFRESH_TOKEN_REPOSITORY)
      .useValue(refreshRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('exécute le cycle complet : register -> /me -> CSRF -> PATCH /me -> refresh -> logout -> login -> DELETE /me', async () => {
    // 1. Accès /me sans session -> 401
    await request(app.getHttpServer())
      .get('/api/v1/me')
      .expect(401);

    // 2. Inscription
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Claire Martin',
        email: 'claire@entreprise.fr',
        password: 'MotDePasseSolide!2026',
      })
      .expect(201);

    expect(regRes.body.user.email).toBe('claire@entreprise.fr');
    expect(regRes.body.user.passwordHash).toBeUndefined();
    const cookies = extractCookies(regRes.headers['set-cookie']);
    const csrfToken = regRes.body.csrfToken as string;
    expect(cookies.some((c) => c.startsWith('orateur_access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('orateur_refresh_token='))).toBe(true);

    // 3. GET /me authentifié
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', cookies)
      .expect(200);
    expect(meRes.body.name).toBe('Claire Martin');

    // 4. PATCH /me sans en-tête CSRF -> 403 CSRF_INVALID
    const csrfFail = await request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Cookie', cookies)
      .send({ level: 'cadre' })
      .expect(403);
    expect(csrfFail.body.code).toBe('CSRF_INVALID');

    // 5. PATCH /me avec CSRF valide -> 200
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .send({
        level: 'cadre',
        sessionDays: [1, 2, 4],
        topics: ['negociation', 'reunion'],
        timezone: 'America/Montreal',
        themeMode: 'dark',
        onboardingCompleted: true,
      })
      .expect(200);
    expect(patchRes.body.preferences.level).toBe('cadre');
    expect(patchRes.body.preferences.timezone).toBe('America/Montreal');

    // 6. Rotation du refresh token
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .expect(200);
    const rotatedCookies = extractCookies(refreshRes.headers['set-cookie']);
    const rotatedCsrf = refreshRes.body.csrfToken as string;

    // 7. Réutilisation de l'ancien refresh token -> 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .expect(401);

    // 8. Reconnexion propre via login
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'claire@entreprise.fr',
        password: 'MotDePasseSolide!2026',
      })
      .expect(200);
    const loginCookies = extractCookies(loginRes.headers['set-cookie']);
    const loginCsrf = loginRes.body.csrfToken as string;

    // 9. Logout
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', rotatedCookies)
      .set('X-CSRF-Token', rotatedCsrf)
      .expect(204);

    // 10. Suppression du compte
    await request(app.getHttpServer())
      .delete('/api/v1/me')
      .set('Cookie', loginCookies)
      .set('X-CSRF-Token', loginCsrf)
      .expect(204);

    // 11. /me après suppression -> 404
    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', loginCookies)
      .expect(404);
  });
});
