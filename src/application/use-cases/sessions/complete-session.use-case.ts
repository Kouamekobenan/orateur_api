import type { LearningSession } from '../../../domain/entities/session.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import { computeWordStatus } from '../../../domain/rules/word-status.rule.js';
import type { Clock } from '../../ports/clock.port.js';
import type { ReviewScheduler } from '../../ports/review-scheduler.port.js';
import type { SessionRepository } from '../../ports/session.repository.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export interface CompleteSessionInput {
  sessionId: string;
  durationMinutes?: number;
}

export class CompleteSessionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly userWordRepository: UserWordRepository,
    private readonly scheduler: ReviewScheduler,
    private readonly clock: Clock,
  ) {}

  async execute(
    userId: string,
    input: CompleteSessionInput,
  ): Promise<LearningSession> {
    const session = await this.sessionRepository.findByIdForUser(
      userId,
      input.sessionId,
    );
    if (!session) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Séance introuvable.');
    }

    if (session.completedAt !== null) {
      return session;
    }

    const now = this.clock.now();

    // Les nouveaux mots découverts durant la séance passent en « en_cours » avec une 1re révision planifiée
    for (const item of session.items) {
      if (item.type !== 'nouveau') continue;
      const currentWord = await this.userWordRepository.findByIdForUser(
        userId,
        item.userWordId,
      );
      if (
        currentWord &&
        currentWord.status === 'nouveau' &&
        currentWord.schedule.reps === 0
      ) {
        const nextSchedule = this.scheduler.scheduleReview(
          currentWord.schedule,
          'good',
          now,
        );
        await this.userWordRepository.update(currentWord.id, {
          schedule: nextSchedule,
          dueAt: new Date(nextSchedule.due),
          status: computeWordStatus(nextSchedule),
        });
      }
    }

    const safeDuration =
      typeof input.durationMinutes === 'number' &&
      Number.isFinite(input.durationMinutes) &&
      input.durationMinutes >= 1
        ? Math.round(input.durationMinutes)
        : 1;

    return this.sessionRepository.completeSession(
      session.id,
      safeDuration,
      now,
    );
  }
}
