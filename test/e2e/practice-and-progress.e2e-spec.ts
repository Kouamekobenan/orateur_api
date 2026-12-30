import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { configureApp } from '../../src/adapters/http/app-setup.js';
import { AppModule } from '../../src/app.module.js';
import {
  PRACTICE_REPOSITORY,
  type CreatePracticeAttemptData,
  type PracticeRepository,
} from '../../src/application/ports/practice.repository.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  type CreateRefreshTokenData,
  type RefreshTokenRepository,
} from '../../src/application/ports/refresh-token.repository.js';
import {
  SESSION_REPOSITORY,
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
import type { PracticeAttempt } from '../../src/domain/entities/practice.entity.js';
import type { RefreshTokenRecord } from '../../src/domain/entities/refresh-token.entity.js';
import type { User } from '../../src/domain/entities/user.entity.js';
import type { UserWord } from '../../src/domain/entities/user-word.entity.js';
import type { Word } from '../../src/domain/entities/word.entity.js';
import { buildPaginatedResult } from '../../src/domain/value-objects/pagination.vo.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

function createE2EStore() {
  const users: User[] = [];
  const tokens: RefreshTokenRecord[] = [];
  const words: Word[] = [];
  const userWords: UserWord[] = [];
  const attempts: PracticeAttempt[] = [];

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
    async findByTokenHash() {
      return null;
    },
    async revokeById() {},
    async revokeAllForUser() {},
  };

  const wordRepo: WordRepository = {
    async searchDictionary() {
      return [];
    },
    async findPublicByNormalizedLemma() {
      return null;
    },
    async findById(id) {
      return words.find((w) => w.id === id) ?? null;
    },
    async createPrivateWord(data: CreatePrivateWordData) {
      const w: Word = {
        id: `w-${words.length + 1}`,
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
        definitions: [{ id: 'd-1', text: data.definition, position: 0 }],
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
    async findCatalogCandidatesForUser() {
      return [];
    },
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser(userId, _f, p) {
      const list = userWords.filter((u) => u.userId === userId);
      return buildPaginatedResult(list, list.length, p);
    },
    async findAllByUser(userId) {
      return userWords.filter((u) => u.userId === userId);
    },
    async findByIdForUser(userId, id) {
      return userWords.find((u) => u.userId === userId && u.id === id) ?? null;
    },
    async findByUserAndNormalizedLemma() {
      return null;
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
      const idx = userWords.findIndex((u) => u.id === id);
      userWords[idx] = {
        ...userWords[idx],
        ...(data.practiceCount !== undefined
          ? { practiceCount: data.practiceCount }
          : {}),
        ...(data.lastPracticedAt !== undefined
          ? { lastPracticedAt: data.lastPracticedAt }
          : {}),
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
    async findByUserAndDate() {
      return null;
    },
    async findByIdForUser() {
      return null;
    },
    async findCompletedByUser() {
      return [];
    },
    async createSession() {
      throw new Error('unused');
    },
    async addItemsToSession() {
      throw new Error('unused');
    },
    async addReview() {
      throw new Error('unused');
    },
    async completeSession() {
      throw new Error('unused');
    },
  };

  const practiceRepo: PracticeRepository = {
    async createAttempt(data: CreatePracticeAttemptData) {
      const uw = userWords.find((u) => u.id === data.userWordId)!;
      const rec: PracticeAttempt = {
        id: `prac-${attempts.length + 1}`,
        userId: data.userId,
        userWordId: data.userWordId,
        term: uw.word.lemma,
        sentence: data.sentence,
        feedback: data.feedback,
        isCorrect: data.isCorrect,
        createdAt: data.createdAt,
      };
      attempts.push(rec);
      return rec;
    },
    async findByUser(userId, limit = 20) {
      return attempts.filter((a) => a.userId === userId).slice(0, limit);
    },
    async countUserEvaluatedSince(userId, since) {
      return attempts.filter(
        (a) =>
          a.userId === userId &&
          a.isCorrect !== null &&
          a.createdAt.getTime() >= since.getTime(),
      ).length;
    },
    async countGlobalEvaluatedSince(since) {
      return attempts.filter(
        (a) => a.isCorrect !== null && a.createdAt.getTime() >= since.getTime(),
      ).length;
    },
    async findCorrectlyPracticedWordIds(userId) {
      return new Set(
        attempts
          .filter((a) => a.userId === userId && a.isCorrect === true)
          .map((a) => a.userWordId),
      );
    },
  };

  return {
    userRepo,
    refreshRepo,
    wordRepo,
    userWordRepo,
    sessionRepo,
    practiceRepo,
  };
}

function extractCookies(header: string[] | string | undefined): string[] {
  if (!header) return [];
  return (Array.isArray(header) ? header : [header]).map((c) => c.split(';')[0]);
}

describe('Practice & Progress (e2e)', () => {
  let app: INestApplication<Server>;

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_DB_CONNECT = 'true';
    const store = createE2EStore();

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
      .overrideProvider(PRACTICE_REPOSITORY)
      .useValue(store.practiceRepo)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('corrige une phrase, incrémente usedInPracticeCount et expose /dashboard et /progress', async () => {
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

    const added = await request(app.getHttpServer())
      .post('/api/v1/words')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        term: 'Pérenniser',
        encounteredSentence: 'Nous souhaitons pérenniser ce projet.',
        sourceType: 'ouvrage',
      })
      .expect(201);

    const prac = await request(app.getHttpServer())
      .post(`/api/v1/words/${added.body.id}/practice`)
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({
        sentence:
          'Nous devons pérenniser cette méthode de travail au sein de toute notre direction.',
      })
      .expect(200);
    expect(prac.body.isCorrect).toBe(true);
    expect(prac.body.feedback.isValid).toBe(true);
    expect(prac.body.feedback.remainingQuota).toBe(9);

    const dash = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set('Cookie', cookies)
      .expect(200);
    expect(dash.body.stats.totalWords).toBe(1);
    expect(dash.body.stats.usedInPracticeCount).toBe(1);

    const prog = await request(app.getHttpServer())
      .get('/api/v1/progress')
      .set('Cookie', cookies)
      .expect(200);
    expect(prog.body.stats.usedInPracticeCount).toBe(1);
    expect(prog.body.stats.weeklyConsistency).toHaveLength(4);
  });
});
