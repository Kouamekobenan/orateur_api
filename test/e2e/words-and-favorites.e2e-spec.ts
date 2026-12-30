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
import {
  USER_WORD_REPOSITORY,
  type CreateUserWordData,
  type UpdateUserWordData,
  type UserWordFilter,
  type UserWordRepository,
} from '../../src/application/ports/user-word.repository.js';
import {
  WORD_REPOSITORY,
  type CreatePrivateWordData,
  type UpdatePrivateWordData,
  type WordRepository,
} from '../../src/application/ports/word.repository.js';
import type { RefreshTokenRecord } from '../../src/domain/entities/refresh-token.entity.js';
import type { User } from '../../src/domain/entities/user.entity.js';
import type { UserWord } from '../../src/domain/entities/user-word.entity.js';
import {
  normalizeFrenchTerm,
  type Word,
} from '../../src/domain/entities/word.entity.js';
import {
  buildPaginatedResult,
  type PaginationParams,
} from '../../src/domain/value-objects/pagination.vo.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

function createInMemoryStore() {
  const users: User[] = [];
  const tokens: RefreshTokenRecord[] = [];
  const words: Word[] = [
    {
      id: 'w-pub-1',
      lemma: 'Corroborer',
      normalizedLemma: 'corroborer',
      partOfSpeech: 'verbe transitif',
      register: 'soutenu',
      level: 'professionnel',
      frequency: 12,
      source: 'Wiktionnaire',
      licence: 'CC BY-SA 4.0',
      isPublished: true,
      createdBy: null,
      definitions: [{ id: 'd-1', text: 'Appuyer par des preuves.', position: 0 }],
      examples: [{ id: 'e-1', text: 'Ces chiffres corroborent notre analyse.', source: null, licence: null, author: null }],
      synonyms: ['confirmer', 'étayer'],
      antonyms: ['infirmer'],
      topics: ['expose', 'reunion'],
    },
  ];
  let userWords: UserWord[] = [];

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
      const updated = {
        ...users[idx],
        name: data.name ?? users[idx].name,
        preferences: { ...users[idx].preferences, ...data.preferences },
      };
      users[idx] = updated;
      return updated;
    },
    async deleteById(userId: string) {
      const idx = users.findIndex((u) => u.id === userId);
      if (idx >= 0) users.splice(idx, 1);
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
      const t = tokens.find((i) => i.id === id);
      if (t) t.revokedAt = revokedAt;
    },
    async revokeAllForUser(userId, revokedAt) {
      for (const t of tokens) {
        if (t.userId === userId && !t.revokedAt) t.revokedAt = revokedAt;
      }
    },
  };

  const wordRepo: WordRepository = {
    async searchDictionary(q, userId, limit) {
      return words
        .filter(
          (w) =>
            ((w.createdBy === null && w.isPublished) || w.createdBy === userId) &&
            w.normalizedLemma.includes(q),
        )
        .slice(0, limit);
    },
    async findPublicByNormalizedLemma(normalizedLemma) {
      return (
        words.find(
          (w) =>
            w.createdBy === null &&
            w.isPublished &&
            w.normalizedLemma === normalizedLemma,
        ) ?? null
      );
    },
    async findById(id) {
      return words.find((w) => w.id === id) ?? null;
    },
    async createPrivateWord(data: CreatePrivateWordData) {
      const w: Word = {
        id: `w-priv-${words.length + 1}`,
        lemma: data.lemma,
        normalizedLemma: data.normalizedLemma,
        partOfSpeech: data.partOfSpeech,
        register: data.register,
        level: null,
        frequency: null,
        source: null,
        licence: null,
        isPublished: false,
        createdBy: data.createdBy,
        definitions: [{ id: 'd-p', text: data.definition, position: 0 }],
        examples: data.exampleSentence
          ? [{ id: 'e-p', text: data.exampleSentence, source: 'utilisateur', licence: null, author: null }]
          : [],
        synonyms: [],
        antonyms: [],
        topics: data.topics,
      };
      words.push(w);
      return w;
    },
    async updatePrivateWord(wordId: string, data: UpdatePrivateWordData) {
      const w = words.find((item) => item.id === wordId)!;
      if (data.definition) w.definitions = [{ id: 'd-p', text: data.definition, position: 0 }];
      return w;
    },
    async findCatalogCandidatesForUser() {
      return [];
    },
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser(
      userId: string,
      filter: UserWordFilter,
      pagination: PaginationParams,
    ) {
      let list = userWords.filter((uw) => uw.userId === userId);
      if (filter.favoriteOnly) list = list.filter((uw) => uw.isFavorite);
      if (filter.search) {
        const q = normalizeFrenchTerm(filter.search);
        list = list.filter((uw) => uw.word.normalizedLemma.includes(q));
      }
      const start = (pagination.page - 1) * pagination.limit;
      return buildPaginatedResult(
        list.slice(start, start + pagination.limit),
        list.length,
        pagination,
      );
    },
    async findAllByUser(userId) {
      return userWords.filter((uw) => uw.userId === userId);
    },
    async findByIdForUser(userId, userWordId) {
      return (
        userWords.find((uw) => uw.userId === userId && uw.id === userWordId) ??
        null
      );
    },
    async findByUserAndNormalizedLemma(userId, normalizedLemma) {
      return (
        userWords.find(
          (uw) =>
            uw.userId === userId && uw.word.normalizedLemma === normalizedLemma,
        ) ?? null
      );
    },
    async create(data: CreateUserWordData) {
      const word = words.find((w) => w.id === data.wordId)!;
      const uw: UserWord = {
        id: `uw-${userWords.length + 1}`,
        userId: data.userId,
        wordId: data.wordId,
        word,
        status: data.status,
        isFavorite: data.isFavorite,
        isCustom: data.isCustom,
        encounteredSentence: data.encounteredSentence,
        sourceType: data.sourceType,
        sourceDetail: data.sourceDetail,
        schedule: data.schedule,
        dueAt: data.dueAt,
        practiceCount: 0,
        lastPracticedAt: null,
        addedAt: data.dueAt,
      };
      userWords.push(uw);
      return uw;
    },
    async update(userWordId: string, data: UpdateUserWordData) {
      const idx = userWords.findIndex((uw) => uw.id === userWordId);
      userWords[idx] = {
        ...userWords[idx],
        ...(data.encounteredSentence !== undefined
          ? { encounteredSentence: data.encounteredSentence }
          : {}),
      };
      return userWords[idx];
    },
    async setFavorite(userId, userWordId, isFavorite) {
      const uw = userWords.find(
        (i) => i.userId === userId && i.id === userWordId,
      );
      if (!uw) return null;
      uw.isFavorite = isFavorite;
      return uw;
    },
    async deleteForUser(userId, userWordId) {
      const before = userWords.length;
      userWords = userWords.filter(
        (uw) => !(uw.userId === userId && uw.id === userWordId),
      );
      return userWords.length < before;
    },
  };

  return { userRepo, refreshRepo, wordRepo, userWordRepo };
}

function extractCookies(header: string[] | string | undefined): string[] {
  if (!header) return [];
  return (Array.isArray(header) ? header : [header]).map((c) => c.split(';')[0]);
}

describe('Dictionary, Words & Favorites (e2e)', () => {
  let app: INestApplication<Server>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_DB_CONNECT = 'true';

    const store = createInMemoryStore();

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
      .useValue(store.userRepo)
      .overrideProvider(REFRESH_TOKEN_REPOSITORY)
      .useValue(store.refreshRepo)
      .overrideProvider(WORD_REPOSITORY)
      .useValue(store.wordRepo)
      .overrideProvider(USER_WORD_REPOSITORY)
      .useValue(store.userWordRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('gère dictionnaire, ajout public/privé, favoris idempotents et isolation entre utilisateurs', async () => {
    // Inscription utilisateur A
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Alice',
        email: 'alice@entreprise.fr',
        password: 'Password123!',
      })
      .expect(201);
    const cookiesA = extractCookies(regA.headers['set-cookie']);
    const csrfA = regA.body.csrfToken as string;

    // Inscription utilisateur B
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Bob',
        email: 'bob@entreprise.fr',
        password: 'Password123!',
      })
      .expect(201);
    const cookiesB = extractCookies(regB.headers['set-cookie']);
    const csrfB = regB.body.csrfToken as string;

    // 1. Recherche dictionnaire
    const dictRes = await request(app.getHttpServer())
      .get('/api/v1/dictionary?q=corrob')
      .set('Cookie', cookiesA)
      .expect(200);
    expect(dictRes.body.items).toHaveLength(1);
    expect(dictRes.body.items[0].term).toBe('Corroborer');

    // 2. Ajout d'un mot privé par Alice
    const addRes = await request(app.getHttpServer())
      .post('/api/v1/words')
      .set('Cookie', cookiesA)
      .set('X-CSRF-Token', csrfA)
      .send({
        term: 'Synergie',
        encounteredSentence: 'Nous cherchons une synergie entre les deux équipes.',
        sourceType: 'autre',
        customDefinition: 'Action coordonnée produisant un effet supérieur.',
      })
      .expect(201);
    const aliceWordId = addRes.body.id as string;
    expect(addRes.body.word.isPrivate).toBe(true);
    expect(addRes.body.isFavorite).toBe(false);

    // 3. Bob ne voit PAS le mot privé d'Alice dans /dictionary ni dans /words/:id
    const bobDict = await request(app.getHttpServer())
      .get('/api/v1/dictionary?q=synergie')
      .set('Cookie', cookiesB)
      .expect(200);
    expect(bobDict.body.items).toHaveLength(0);

    await request(app.getHttpServer())
      .get(`/api/v1/words/${aliceWordId}`)
      .set('Cookie', cookiesB)
      .expect(404);

    await request(app.getHttpServer())
      .put(`/api/v1/words/${aliceWordId}/favorite`)
      .set('Cookie', cookiesB)
      .set('X-CSRF-Token', csrfB)
      .expect(404);

    // 4. Favori idempotent par Alice (2 appels PUT successifs)
    const fav1 = await request(app.getHttpServer())
      .put(`/api/v1/words/${aliceWordId}/favorite`)
      .set('Cookie', cookiesA)
      .set('X-CSRF-Token', csrfA)
      .expect(200);
    expect(fav1.body.isFavorite).toBe(true);

    const fav2 = await request(app.getHttpServer())
      .put(`/api/v1/words/${aliceWordId}/favorite`)
      .set('Cookie', cookiesA)
      .set('X-CSRF-Token', csrfA)
      .expect(200);
    expect(fav2.body.isFavorite).toBe(true);
    expect(fav2.body.schedule).toEqual(addRes.body.schedule);

    // 5. GET /words?favorite=true renvoie bien le mot favori
    const favList = await request(app.getHttpServer())
      .get('/api/v1/words?favorite=true')
      .set('Cookie', cookiesA)
      .expect(200);
    expect(favList.body.items).toHaveLength(1);
    expect(favList.body.meta.total).toBe(1);

    // 6. Retrait du favori + suppression du mot
    const unfav = await request(app.getHttpServer())
      .delete(`/api/v1/words/${aliceWordId}/favorite`)
      .set('Cookie', cookiesA)
      .set('X-CSRF-Token', csrfA)
      .expect(200);
    expect(unfav.body.isFavorite).toBe(false);

    await request(app.getHttpServer())
      .delete(`/api/v1/words/${aliceWordId}`)
      .set('Cookie', cookiesA)
      .set('X-CSRF-Token', csrfA)
      .expect(204);
  });
});
