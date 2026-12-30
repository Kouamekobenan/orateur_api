import type { PracticeAttempt } from '../../../domain/entities/practice.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { Clock } from '../../ports/clock.port.js';
import type { PracticeRepository } from '../../ports/practice.repository.js';
import type { SentenceCorrector } from '../../ports/sentence-corrector.port.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export interface PracticeWordInput {
  userWordId: string;
  sentence: string;
}

export interface PracticeQuotaConfig {
  dailyUserQuota: number;
  dailyGlobalQuota: number;
}

function getStartOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export class PracticeWordUseCase {
  constructor(
    private readonly userWordRepository: UserWordRepository,
    private readonly practiceRepository: PracticeRepository,
    private readonly sentenceCorrector: SentenceCorrector,
    private readonly clock: Clock,
    private readonly quotaConfig: PracticeQuotaConfig,
  ) {}

  async execute(
    userId: string,
    input: PracticeWordInput,
  ): Promise<PracticeAttempt> {
    const trimmed = input.sentence.trim();
    if (trimmed.length < 10) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'Écrivez une phrase complète d’au moins 10 caractères pour obtenir un retour utile.',
      );
    }

    const userWord = await this.userWordRepository.findByIdForUser(
      userId,
      input.userWordId,
    );
    if (!userWord) {
      throw new DomainError(
        ErrorCode.NOT_FOUND,
        'Le mot sélectionné est introuvable.',
      );
    }

    const now = this.clock.now();
    const dayStart = getStartOfUtcDay(now);

    const [usedByUser, usedGlobally] = await Promise.all([
      this.practiceRepository.countUserEvaluatedSince(userId, dayStart),
      this.practiceRepository.countGlobalEvaluatedSince(dayStart),
    ]);

    if (usedByUser >= this.quotaConfig.dailyUserQuota) {
      const saved = await this.practiceRepository.createAttempt({
        userId,
        userWordId: userWord.id,
        sentence: trimmed,
        feedback: null,
        isCorrect: null,
        createdAt: now,
      });

      throw new DomainError(
        ErrorCode.QUOTA_EXCEEDED,
        `Vous avez atteint votre quota quotidien de ${this.quotaConfig.dailyUserQuota} corrections. Votre phrase a bien été conservée.`,
        { savedAttemptId: saved.id, remainingQuota: 0 },
      );
    }

    if (usedGlobally >= this.quotaConfig.dailyGlobalQuota) {
      const saved = await this.practiceRepository.createAttempt({
        userId,
        userWordId: userWord.id,
        sentence: trimmed,
        feedback: null,
        isCorrect: null,
        createdAt: now,
      });

      throw new DomainError(
        ErrorCode.QUOTA_EXCEEDED,
        'Le plafond global de corrections pour aujourd’hui est atteint. Votre phrase a bien été conservée.',
        { savedAttemptId: saved.id },
      );
    }

    const remainingQuotaAfterCheck = Math.max(
      0,
      this.quotaConfig.dailyUserQuota - (usedByUser + 1),
    );

    let feedback;
    try {
      feedback = await this.sentenceCorrector.evaluate({
        word: {
          lemma: userWord.word.lemma,
          partOfSpeech: userWord.word.partOfSpeech,
          register: userWord.word.register,
          definitions: userWord.word.definitions,
          examples: userWord.word.examples,
        },
        sentence: trimmed,
        remainingQuotaAfterCheck,
      });
    } catch {
      const saved = await this.practiceRepository.createAttempt({
        userId,
        userWordId: userWord.id,
        sentence: trimmed,
        feedback: null,
        isCorrect: null,
        createdAt: now,
      });

      throw new DomainError(
        ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE,
        'Le service de correction est momentanément indisponible. Votre phrase a bien été conservée.',
        { savedAttemptId: saved.id },
      );
    }

    await this.userWordRepository.update(userWord.id, {
      practiceCount: userWord.practiceCount + 1,
      lastPracticedAt: now,
    });

    return this.practiceRepository.createAttempt({
      userId,
      userWordId: userWord.id,
      sentence: trimmed,
      feedback,
      isCorrect: feedback.isValid,
      createdAt: now,
    });
  }
}
