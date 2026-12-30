import type { Clock } from '../../../src/application/ports/clock.port.js';
import type { PracticeRepository } from '../../../src/application/ports/practice.repository.js';
import type { SessionRepository } from '../../../src/application/ports/session.repository.js';
import type { UserWordRepository } from '../../../src/application/ports/user-word.repository.js';
import type { UserRepository } from '../../../src/application/ports/user.repository.js';
import { GetDashboardUseCase } from '../../../src/application/use-cases/progress/get-dashboard.use-case.js';
import { GetProgressUseCase } from '../../../src/application/use-cases/progress/get-progress.use-case.js';
import {
  DEFAULT_USER_PREFERENCES,
  type User,
} from '../../../src/domain/entities/user.entity.js';
import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';

describe('Progress & Dashboard use cases', () => {
  const now = new Date('2026-12-30T10:00:00.000Z');
  const clock: Clock = { now: () => now };

  const user: User = {
    id: 'u-1',
    email: 'claire@entreprise.fr',
    passwordHash: 'h',
    name: 'Claire',
    role: 'USER',
    createdAt: now,
    preferences: { ...DEFAULT_USER_PREFERENCES },
  };

  const words: UserWord[] = [
    {
      id: 'uw-1',
      userId: 'u-1',
      wordId: 'w-1',
      word: {
        id: 'w-1',
        lemma: 'Pérenniser',
        normalizedLemma: 'perenniser',
        partOfSpeech: 'verbe',
        register: 'soutenu',
        level: 'professionnel',
        frequency: 10,
        source: null,
        licence: null,
        isPublished: true,
        createdBy: null,
        definitions: [],
        examples: [],
        synonyms: [],
        antonyms: [],
        topics: ['reunion'],
      },
      status: 'en_cours',
      isFavorite: true,
      isCustom: false,
      encounteredSentence: '',
      sourceType: 'catalogue',
      sourceDetail: null,
      schedule: { ...createInitialReviewSchedule(now), reps: 1, state: 'review' },
      dueAt: new Date('2026-12-29T10:00:00.000Z'),
      practiceCount: 1,
      lastPracticedAt: now,
      addedAt: now,
    },
  ];

  const userRepo: UserRepository = {
    async findById(id) {
      return id === 'u-1' ? user : null;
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

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser() {
      throw new Error('unused');
    },
    async findAllByUser() {
      return words;
    },
    async findByIdForUser() {
      return null;
    },
    async findByUserAndNormalizedLemma() {
      return null;
    },
    async create() {
      throw new Error('unused');
    },
    async update() {
      throw new Error('unused');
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
      return [
        {
          id: 's-1',
          userId: 'u-1',
          date: '2026-12-28',
          durationMinutes: 5,
          completedAt: new Date('2026-12-28T10:00:00.000Z'),
          createdAt: new Date('2026-12-28T09:50:00.000Z'),
          items: [],
          reviews: [],
        },
        {
          id: 's-2',
          userId: 'u-1',
          date: '2026-12-30',
          durationMinutes: 6,
          completedAt: new Date('2026-12-30T09:00:00.000Z'),
          createdAt: new Date('2026-12-30T08:50:00.000Z'),
          items: [],
          reviews: [],
        },
      ];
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
    async createAttempt() {
      throw new Error('unused');
    },
    async findByUser() {
      return [];
    },
    async countUserEvaluatedSince() {
      return 0;
    },
    async countGlobalEvaluatedSince() {
      return 0;
    },
    async findCorrectlyPracticedWordIds() {
      return new Set(['uw-1']);
    },
  };

  it('retourne les statistiques de progression et du tableau de bord', async () => {
    const getProgress = new GetProgressUseCase(
      userRepo,
      userWordRepo,
      sessionRepo,
      practiceRepo,
      clock,
    );
    const getDashboard = new GetDashboardUseCase(
      getProgress,
      userWordRepo,
      clock,
    );

    const dashboard = await getDashboard.execute('u-1');
    expect(dashboard.stats.totalWords).toBe(1);
    expect(dashboard.stats.usedInPracticeCount).toBe(1);
    expect(dashboard.dueReviewsCount).toBe(1);
    expect(dashboard.favoritesCount).toBe(1);
    expect(dashboard.completedSessionToday).toBe(true);
    expect(dashboard.recentSessions[0].id).toBe('s-2');

    await expect(getProgress.execute('inconnu')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
