import type {
  ReviewRating,
  SessionReview,
} from '../../../domain/entities/session.entity.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import { computeWordStatus } from '../../../domain/rules/word-status.rule.js';
import type { Clock } from '../../ports/clock.port.js';
import type { ReviewScheduler } from '../../ports/review-scheduler.port.js';
import type { SessionRepository } from '../../ports/session.repository.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export interface ReviewSessionWordInput {
  sessionId: string;
  userWordId: string;
  rating: ReviewRating;
}

export interface ReviewSessionWordResult {
  userWord: UserWord;
  review: SessionReview;
  nextIntervals: Record<ReviewRating, string>;
}

export class ReviewSessionWordUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly userWordRepository: UserWordRepository,
    private readonly scheduler: ReviewScheduler,
    private readonly clock: Clock,
  ) {}

  async execute(
    userId: string,
    input: ReviewSessionWordInput,
  ): Promise<ReviewSessionWordResult> {
    const session = await this.sessionRepository.findByIdForUser(
      userId,
      input.sessionId,
    );
    if (!session) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Séance introuvable.');
    }

    if (session.completedAt !== null) {
      throw new DomainError(
        ErrorCode.CONFLICT,
        'Cette séance est déjà terminée.',
      );
    }

    const userWord = await this.userWordRepository.findByIdForUser(
      userId,
      input.userWordId,
    );
    if (!userWord) {
      throw new DomainError(
        ErrorCode.NOT_FOUND,
        'Mot introuvable pour cette révision.',
      );
    }

    const now = this.clock.now();
    const nextSchedule = this.scheduler.scheduleReview(
      userWord.schedule,
      input.rating,
      now,
    );
    const nextStatus = computeWordStatus(nextSchedule);
    const nextDueAt = new Date(nextSchedule.due);

    const updatedUserWord = await this.userWordRepository.update(userWord.id, {
      schedule: nextSchedule,
      dueAt: nextDueAt,
      status: nextStatus,
    });

    const review = await this.sessionRepository.addReview({
      sessionId: session.id,
      userWordId: userWord.id,
      rating: input.rating,
      reviewedAt: now,
    });

    const nextIntervals = this.scheduler.previewNextIntervals(
      nextSchedule,
      now,
    );

    return {
      userWord: updatedUserWord,
      review,
      nextIntervals,
    };
  }
}
