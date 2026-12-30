import type { Clock } from '../../../src/application/ports/clock.port.js';
import type {
  CreatePracticeAttemptData,
  PracticeRepository,
} from '../../../src/application/ports/practice.repository.js';
import type { SentenceCorrector } from '../../../src/application/ports/sentence-corrector.port.js';
import type {
  UpdateUserWordData,
  UserWordRepository,
} from '../../../src/application/ports/user-word.repository.js';
import { ListPracticeAttemptsUseCase } from '../../../src/application/use-cases/practice/list-practice-attempts.use-case.js';
import { PracticeWordUseCase } from '../../../src/application/use-cases/practice/practice-word.use-case.js';
import type { PracticeAttempt } from '../../../src/domain/entities/practice.entity.js';
import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';
import { MockSentenceCorrector } from '../../../src/infrastructure/ai/mock-sentence-corrector.js';

function createPracticeEnv(quota = { dailyUserQuota: 2, dailyGlobalQuota: 5 }) {
  const now = new Date('2026-12-30T10:00:00.000Z');
  const clock: Clock = { now: () => now };
  const attempts: PracticeAttempt[] = [];

  const userWord: UserWord = {
    id: 'uw-1',
    userId: 'u-1',
    wordId: 'w-1',
    word: {
      id: 'w-1',
      lemma: 'Pallier',
      normalizedLemma: 'pallier',
      partOfSpeech: 'verbe transitif direct',
      register: 'soutenu',
      level: 'professionnel',
      frequency: 14,
      source: null,
      licence: null,
      isPublished: true,
      createdBy: null,
      definitions: [{ id: 'd-1', text: 'Compenser un manque.', position: 0 }],
      examples: [
        {
          id: 'e-1',
          text: 'Ce recrutement permet de pallier le manque de ressources.',
          source: null,
          licence: null,
          author: null,
        },
      ],
      synonyms: ['compenser'],
      antonyms: [],
      topics: ['reunion'],
    },
    status: 'en_cours',
    isFavorite: false,
    isCustom: false,
    encounteredSentence: '',
    sourceType: 'catalogue',
    sourceDetail: null,
    schedule: createInitialReviewSchedule(now),
    dueAt: now,
    practiceCount: 0,
    lastPracticedAt: null,
    addedAt: now,
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser() {
      throw new Error('unused');
    },
    async findAllByUser() {
      return [userWord];
    },
    async findByIdForUser(userId, id) {
      return userId === 'u-1' && id === 'uw-1' ? userWord : null;
    },
    async findByUserAndNormalizedLemma() {
      return null;
    },
    async create() {
      throw new Error('unused');
    },
    async update(_id: string, data: UpdateUserWordData) {
      if (data.practiceCount !== undefined) {
        userWord.practiceCount = data.practiceCount;
      }
      if (data.lastPracticedAt !== undefined) {
        userWord.lastPracticedAt = data.lastPracticedAt;
      }
      return userWord;
    },
    async setFavorite() {
      return null;
    },
    async deleteForUser() {
      return false;
    },
  };

  const practiceRepo: PracticeRepository = {
    async createAttempt(data: CreatePracticeAttemptData) {
      const rec: PracticeAttempt = {
        id: `prac-${attempts.length + 1}`,
        userId: data.userId,
        userWordId: data.userWordId,
        term: userWord.word.lemma,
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
        (a) =>
          a.isCorrect !== null && a.createdAt.getTime() >= since.getTime(),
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

  const corrector = new MockSentenceCorrector();
  const useCase = new PracticeWordUseCase(
    userWordRepo,
    practiceRepo,
    corrector,
    clock,
    quota,
  );

  return { useCase, practiceRepo, userWordRepo, attempts, userWord, clock };
}

describe('Practice use cases', () => {
  it('évalue une phrase, détecte "pallier à" et décrémente le quota', async () => {
    const { useCase, userWord } = createPracticeEnv();

    const ok = await useCase.execute('u-1', {
      userWordId: 'uw-1',
      sentence:
        'Nous avons recruté un renfort pour pallier le manque de temps sur le projet.',
    });
    expect(ok.isCorrect).toBe(true);
    expect(ok.feedback?.remainingQuota).toBe(1);
    expect(ok.feedback?.register).toBe('soutenu');
    expect(userWord.practiceCount).toBe(1);

    const err = await useCase.execute('u-1', {
      userWordId: 'uw-1',
      sentence:
        'Cette mesure va pallier au retard accumulé par notre équipe produit.',
    });
    expect(err.isCorrect).toBe(false);
    expect(err.feedback?.remainingQuota).toBe(0);
  });

  it('conserve la phrase même quand le quota quotidien est dépassé', async () => {
    const { useCase, attempts } = createPracticeEnv({
      dailyUserQuota: 1,
      dailyGlobalQuota: 10,
    });

    await useCase.execute('u-1', {
      userWordId: 'uw-1',
      sentence:
        'Nous devons pallier cette difficulté dès la réunion de demain matin.',
    });

    await expect(
      useCase.execute('u-1', {
        userWordId: 'uw-1',
        sentence:
          'Une deuxième phrase qui doit être conservée malgré le quota atteint.',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_EXCEEDED });

    expect(attempts).toHaveLength(2);
    expect(attempts[1].feedback).toBeNull();
    expect(attempts[1].isCorrect).toBeNull();
  });

  it('conserve la phrase en cas de panne du fournisseur IA', async () => {
    const env = createPracticeEnv();
    const failingCorrector: SentenceCorrector = {
      async evaluate() {
        throw new Error('Upstream timeout');
      },
    };
    const useCase = new PracticeWordUseCase(
      env.userWordRepo,
      env.practiceRepo,
      failingCorrector,
      env.clock,
      { dailyUserQuota: 10, dailyGlobalQuota: 100 },
    );

    await expect(
      useCase.execute('u-1', {
        userWordId: 'uw-1',
        sentence:
          'Nous allons pallier ce problème grâce à une organisation plus rigoureuse.',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE });

    expect(env.attempts).toHaveLength(1);
    expect(env.attempts[0].feedback).toBeNull();

    const list = new ListPracticeAttemptsUseCase(env.practiceRepo);
    expect(await list.execute('u-1')).toHaveLength(1);
  });

  it('rejette une phrase trop courte, un mot introuvable ou un plafond global atteint', async () => {
    const env = createPracticeEnv({
      dailyUserQuota: 10,
      dailyGlobalQuota: 0,
    });

    await expect(
      env.useCase.execute('u-1', { userWordId: 'uw-1', sentence: 'court' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });

    await expect(
      env.useCase.execute('u-1', {
        userWordId: 'inexistant',
        sentence: 'Une phrase suffisamment longue pour la validation.',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.NOT_FOUND });

    await expect(
      env.useCase.execute('u-1', {
        userWordId: 'uw-1',
        sentence:
          'Nous devons pallier ce retard avec une organisation solide et claire.',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_EXCEEDED });
    expect(env.attempts).toHaveLength(1);
  });
});
