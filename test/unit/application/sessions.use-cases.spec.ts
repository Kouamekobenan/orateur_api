import type { Clock } from '../../../src/application/ports/clock.port.js';
import type {
  AddSessionReviewData,
  CreateSessionData,
  SessionRepository,
} from '../../../src/application/ports/session.repository.js';
import type {
  CreateUserWordData,
  UpdateUserWordData,
  UserWordRepository,
} from '../../../src/application/ports/user-word.repository.js';
import type { UserRepository } from '../../../src/application/ports/user.repository.js';
import type { WordRepository } from '../../../src/application/ports/word.repository.js';
import { CompleteSessionUseCase } from '../../../src/application/use-cases/sessions/complete-session.use-case.js';
import { GetTodaySessionUseCase } from '../../../src/application/use-cases/sessions/get-today-session.use-case.js';
import { ReviewSessionWordUseCase } from '../../../src/application/use-cases/sessions/review-session-word.use-case.js';
import type { LearningSession } from '../../../src/domain/entities/session.entity.js';
import {
  DEFAULT_USER_PREFERENCES,
  type User,
} from '../../../src/domain/entities/user.entity.js';
import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import type { Word } from '../../../src/domain/entities/word.entity.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';
import { FsrsReviewScheduler } from '../../../src/infrastructure/schedulers/fsrs-review.scheduler.js';

function createSessionTestEnv() {
  const now = new Date('2026-12-30T23:30:00.000Z'); // 2026-12-31 à Paris !
  const clock: Clock = { now: () => now };
  const scheduler = new FsrsReviewScheduler();

  const user: User = {
    id: 'u-1',
    email: 'claire@entreprise.fr',
    passwordHash: 'hash',
    name: 'Claire',
    role: 'USER',
    createdAt: now,
    preferences: { ...DEFAULT_USER_PREFERENCES, timezone: 'Europe/Paris' },
  };

  const catalogWords: Word[] = [1, 2, 3, 4].map((n) => ({
    id: `w-cat-${n}`,
    lemma: `Mot${n}`,
    normalizedLemma: `mot${n}`,
    partOfSpeech: 'verbe',
    register: 'soutenu',
    level: 'professionnel',
    frequency: 10 - n,
    source: 'Wiktionnaire',
    licence: 'CC BY-SA 4.0',
    isPublished: true,
    createdBy: null,
    definitions: [{ id: `d-${n}`, text: `Def ${n}`, position: 0 }],
    examples: [{ id: `e-${n}`, text: `Exemple ${n}`, source: null, licence: null, author: null }],
    synonyms: [],
    antonyms: [],
    topics: ['reunion'],
  }));

  const userWords: UserWord[] = [
    {
      id: 'uw-manual-1',
      userId: 'u-1',
      wordId: 'w-manual-1',
      word: {
        ...catalogWords[0],
        id: 'w-manual-1',
        lemma: 'Manuel',
        normalizedLemma: 'manuel',
        createdBy: 'u-1',
      },
      status: 'nouveau',
      isFavorite: false,
      isCustom: true,
      encounteredSentence: 'Phrase manuelle',
      sourceType: 'ouvrage',
      sourceDetail: null,
      schedule: scheduler.createInitialSchedule(now),
      dueAt: now,
      practiceCount: 0,
      lastPracticedAt: null,
      addedAt: now,
    },
  ];

  const sessions: LearningSession[] = [];

  const userRepo: UserRepository = {
    async findById(id) {
      return id === user.id ? user : null;
    },
    async findByEmail() {
      return null;
    },
    async create() {
      throw new Error('unused');
    },
    async updateProfile() {
      throw new Error('unused');
    },
    async deleteById() {},
  };

  const wordRepo: WordRepository = {
    async searchDictionary() {
      return [];
    },
    async findPublicByNormalizedLemma() {
      return null;
    },
    async findById(id) {
      return catalogWords.find((w) => w.id === id) ?? null;
    },
    async createPrivateWord() {
      throw new Error('unused');
    },
    async updatePrivateWord() {
      throw new Error('unused');
    },
    async findCatalogCandidatesForUser(_userId, _level, _topics, limit) {
      const takenIds = new Set(userWords.map((uw) => uw.wordId));
      return catalogWords.filter((w) => !takenIds.has(w.id)).slice(0, limit);
    },
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser() {
      throw new Error('unused');
    },
    async findAllByUser(userId) {
      return userWords.filter((uw) => uw.userId === userId);
    },
    async findByIdForUser(userId, id) {
      return userWords.find((uw) => uw.userId === userId && uw.id === id) ?? null;
    },
    async findByUserAndNormalizedLemma() {
      return null;
    },
    async create(data: CreateUserWordData) {
      const word = catalogWords.find((w) => w.id === data.wordId)!;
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
        addedAt: now,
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
    async findByIdForUser(userId, sessionId) {
      return sessions.find((s) => s.userId === userId && s.id === sessionId) ?? null;
    },
    async findCompletedByUser(userId) {
      return sessions.filter((s) => s.userId === userId && s.completedAt !== null);
    },
    async createSession(data: CreateSessionData) {
      const session: LearningSession = {
        id: `sess-${sessions.length + 1}`,
        userId: data.userId,
        date: data.date,
        durationMinutes: 0,
        completedAt: null,
        createdAt: now,
        items: data.items.map((i) => ({
          sessionId: `sess-${sessions.length + 1}`,
          userWordId: i.userWordId,
          type: i.type,
          position: i.position,
          userWord: userWords.find((uw) => uw.id === i.userWordId)!,
        })),
        reviews: [],
      };
      sessions.push(session);
      return session;
    },
    async addItemsToSession(sessionId, items) {
      const session = sessions.find((s) => s.id === sessionId)!;
      session.items.push(
        ...items.map((i) => ({
          sessionId,
          userWordId: i.userWordId,
          type: i.type,
          position: i.position,
          userWord: userWords.find((uw) => uw.id === i.userWordId)!,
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

  return { userRepo, wordRepo, userWordRepo, sessionRepo, scheduler, clock, userWords };
}

describe('Sessions use cases', () => {
  it('crée la séance du jour selon le fuseau, met le mot manuel en premier et reste idempotente', async () => {
    const env = createSessionTestEnv();
    const getToday = new GetTodaySessionUseCase(
      env.userRepo,
      env.wordRepo,
      env.userWordRepo,
      env.sessionRepo,
      env.scheduler,
      env.clock,
    );

    const first = await getToday.execute('u-1');
    expect(first.date).toBe('2026-12-31'); // Fuseau Europe/Paris
    expect(first.items).toHaveLength(3);
    expect(first.items[0].userWordId).toBe('uw-manual-1'); // Mot manuel en premier !
    expect(first.items[1].userWord.isCustom).toBe(false);

    // Deuxième appel le même jour -> renvoie exactement la même séance
    const second = await getToday.execute('u-1');
    expect(second.id).toBe(first.id);
    expect(second.items).toHaveLength(3);
  });

  it('enregistre une révision FSRS, met à jour le statut et clôture la séance', async () => {
    const env = createSessionTestEnv();
    const getToday = new GetTodaySessionUseCase(
      env.userRepo,
      env.wordRepo,
      env.userWordRepo,
      env.sessionRepo,
      env.scheduler,
      env.clock,
    );
    const reviewWord = new ReviewSessionWordUseCase(
      env.sessionRepo,
      env.userWordRepo,
      env.scheduler,
      env.clock,
    );
    const completeSession = new CompleteSessionUseCase(
      env.sessionRepo,
      env.userWordRepo,
      env.scheduler,
      env.clock,
    );

    const session = await getToday.execute('u-1');

    // Note "good" sur le mot manuel
    const revResult = await reviewWord.execute('u-1', {
      sessionId: session.id,
      userWordId: 'uw-manual-1',
      rating: 'good',
    });
    expect(revResult.userWord.schedule.reps).toBe(1);
    expect(revResult.userWord.status).toBe('en_cours');
    expect(revResult.nextIntervals.good).toBeTruthy();

    // Clôture : les 2 autres nouveaux mots passent aussi en en_cours
    const completed = await completeSession.execute('u-1', {
      sessionId: session.id,
      durationMinutes: 5,
    });
    expect(completed.completedAt).not.toBeNull();
    expect(completed.durationMinutes).toBe(5);
    expect(env.userWords.every((uw) => uw.status === 'en_cours')).toBe(true);

    // Impossible de noter une séance déjà terminée
    await expect(
      reviewWord.execute('u-1', {
        sessionId: session.id,
        userWordId: 'uw-manual-1',
        rating: 'easy',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });

    // Compléter une 2e fois est idempotent
    const completedAgain = await completeSession.execute('u-1', {
      sessionId: session.id,
    });
    expect(completedAgain.id).toBe(completed.id);
  });
});
