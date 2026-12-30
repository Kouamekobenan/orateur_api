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
  SESSION_REPOSITORY,
  type AddSessionReviewData,
  type CreateSessionData,
  type SessionRepository,
} from '../../src/application/ports/session.repository.js';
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
  type UserWordRepository,
} from '../../src/application/ports/user-word.repository.js';
import {
  WORD_REPOSITORY,
  type CreatePrivateWordData,
  type WordRepository,
} from '../../src/application/ports/word.repository.js';
import type { RefreshTokenRecord } from '../../src/domain/entities/refresh-token.entity.js';
import type { LearningSession } from '../../src/domain/entities/session.entity.js';
import type { User } from '../../src/domain/entities/user.entity.js';
import type { UserWord } from '../../src/domain/entities/user-word.entity.js';
import type { Word } from '../../src/domain/entities/word.entity.js';
import { buildPaginatedResult } from '../../src/domain/value-objects/pagination.vo.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

function createSessionE2EStore() {
  const users: User[] = [];
  const tokens: RefreshTokenRecord[] = [];
  const words: Word[] = [1, 2, 3].map((n) => ({
    id: `w-cat-${n}`,
    lemma: `Terme${n}`,
    normalizedLemma: `terme${n}`,
    partOfSpeech: 'verbe',
    register: 'soutenu',
    level: 'professionnel',
    frequency: 10,
    source: 'Wiktionnaire',
    licence: 'CC BY-SA 4.0',
    isPublished: true,
    createdBy: null,
    definitions: [{ id: `d-${n}`, text: `Définition ${n}`, position: 0 }],
    examples: [{ id: `e-${n}`, text: `Exemple ${n}`, source: null, licence: null, author: null }],
    synonyms: [],
    antonyms: [],
    topics: ['reunion'],
  }));
  const userWords: UserWord[] = [];
  const sessions: LearningSession[] = [];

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
      users[idx] = {
        ...users[idx],
        name: data.name ?? users[idx].name,
        preferences: { ...users[idx].preferences, ...data.preferences },
      };
      return users[idx];
    },
    async deleteById() {},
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
    async findByTokenHash(hash) {
      return tokens.find((t) => t.tokenHash === hash) ?? null;
    },
    async revokeById() {},
    async revokeAllForUser() {},
  };

  const wordRepo: WordRepository = {
    async searchDictionary() {
      return [];
    },
    async findPublicByNormalizedLemma(lemma) {
      return words.find((w) => w.normalizedLemma === lemma) ?? null;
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
        examples: [],
        synonyms: [],
        antonyms: [],
        topics: data.topics,
      };
      words.push(w);
      return w;
    },
    async updatePrivateWord() {
      throw new Error('unused');
    },
    async findCatalogCandidatesForUser(userId, _level, _topics, limit) {
      const taken = new Set(
        userWords.filter((uw) => uw.userId === userId).map((uw) => uw.wordId),
      );
      return words
        .filter((w) => w.createdBy === null && !taken.has(w.id))
        .slice(0, limit);
    },
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser(userId, _filter, pagination) {
      const list = userWords.filter((uw) => uw.userId === userId);
      return buildPaginatedResult(list, list.length, pagination);
    },
    async findAllByUser(userId) {
      return userWords.filter((uw) => uw.userId === userId);
    },
    async findByIdForUser(userId, id) {
      return userWords.find((uw) => uw.userId === userId && uw.id === id) ?? null;
    },
    async findByUserAndNormalizedLemma(userId, lemma) {
      return (
        userWords.find(
          (uw) => uw.userId === userId && uw.word.normalizedLemma === lemma,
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
        addedAt: new Date(),
      };
      userWords.push(uw);
      return uw;
    },
    async update(id: string, data: UpdateUserWordData) {
      const idx = userWords.findIndex((uw) => uw.id === id);
      userWords[idx] = {
        ...userWords[idx],
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.schedule !== undefined ? { schedule: data.schedule } : {}),
        ...(data.dueAt !== undefined ? { dueAt: data.dueAt } : {}),
      };
      return userWords[idx];
    },
    async setFavorite() {
      return null;
    },
    async deleteForUser() {
      return false;
    },
  };

  const sessionRepo: SessionRepository = {
    async findByUserAndDate(userId, date) {
      return sessions.find((s) => s.userId === userId && s.date === date) ?? null;
    },
    async findByIdForUser(userId, id) {
      return sessions.find((s) => s.userId === userId && s.id === id) ?? null;
    },
    async findCompletedByUser(userId) {
      return sessions.filter((s) => s.userId === userId && s.completedAt !== null);
    },
    async createSession(data: CreateSessionData) {
      const id = `sess-${sessions.length + 1}`;
      const session: LearningSession = {
        id,
        userId: data.userId,
        date: data.date,
        durationMinutes: 0,
        completedAt: null,
        createdAt: new Date(),
        items: data.items.map((item) => ({
          sessionId: id,
          userWordId: item.userWordId,
          type: item.type,
          position: item.position,
          userWord: userWords.find((uw) => uw.id === item.userWordId)!,
        })),
        reviews: [],
      };
      sessions.push(session);
      return session;
    },
    async addItemsToSession(sessionId, items) {
      const session = sessions.find((s) => s.id === sessionId)!;
      session.items.push(
        ...items.map((item) => ({
          sessionId,
          userWordId: item.userWordId,
          type: item.type,
          position: item.position,
          userWord: userWords.find((uw) => uw.id === item.userWordId)!,
        })),
      );
      return session;
    },
    async addReview(data: AddSessionReviewData) {
      const session = sessions.find((s) => s.id === data.sessionId)!;
      const uw = userWords.find((u) => u.id === data.userWordId)!;
      const rev = {
        id: `rev-${session.reviews.length + 1}`,
        sessionId: data.sessionId,
        userWordId: data.userWordId,
        term: uw.word.lemma,
        rating: data.rating,
        reviewedAt: data.reviewedAt,
      };
      session.reviews.push(rev);
      return rev;
    },
    async completeSession(sessionId, durationMinutes, completedAt) {
      const session = sessions.find((s) => s.id === sessionId)!;
      session.durationMinutes = durationMinutes;
      session.completedAt = completedAt;
      return session;
    },
  };

  return { userRepo, refreshRepo, wordRepo, userWordRepo, sessionRepo };
}

function extractCookies(header: string[] | string | undefined): string[] {
  if (!header) return [];
  return (Array.isArray(header) ? header : [header]).map((c) => c.split(';')[0]);
}

describe('Sessions & FSRS Reviews (e2e)', () => {
  let app: INestApplication<Server>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_DB_CONNECT = 'true';
    const store = createSessionE2EStore();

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
      .overrideProvider(SESSION_REPOSITORY)
      .useValue(store.sessionRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('génère la séance du jour (idempotente), note une révision FSRS et clôture la séance', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Claire',
        email: 'claire@entreprise.fr',
        password: 'Password123!',
      })
      .expect(201);
    const cookies = extractCookies(reg.headers['set-cookie']);
    const csrf = reg.body.csrfToken as string;

    // Ajout d'un mot manuel avant la séance
    const manual = await request(app.getHttpServer())
      .post('/api/v1/words')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        term: 'Arbitrer',
        encounteredSentence: 'Il faut arbitrer entre ces deux priorités.',
        sourceType: 'autre',
      })
      .expect(201);

    // 1. GET /sessions/today -> mot manuel en premier + 2 propositions catalogue
    const sess1 = await request(app.getHttpServer())
      .get('/api/v1/sessions/today')
      .set('Cookie', cookies)
      .expect(200);
    expect(sess1.body.newWords).toHaveLength(3);
    expect(sess1.body.newWords[0].id).toBe(manual.body.id);

    // 2. Deuxième appel -> même séance
    const sess2 = await request(app.getHttpServer())
      .get('/api/v1/sessions/today')
      .set('Cookie', cookies)
      .expect(200);
    expect(sess2.body.id).toBe(sess1.body.id);

    // 3. POST /sessions/:id/reviews
    const rev = await request(app.getHttpServer())
      .post(`/api/v1/sessions/${sess1.body.id}/reviews`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        userWordId: manual.body.id,
        rating: 'good',
      })
      .expect(200);
    expect(rev.body.userWord.status).toBe('en_cours');
    expect(rev.body.userWord.schedule.reps).toBe(1);
    expect(rev.body.nextIntervals.easy).toBeTruthy();

    // 4. POST /sessions/:id/complete
    const done = await request(app.getHttpServer())
      .post(`/api/v1/sessions/${sess1.body.id}/complete`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ durationMinutes: 7 })
      .expect(200);
    expect(done.body.completedAt).toBeTruthy();
    expect(done.body.durationMinutes).toBe(7);
  });
});
