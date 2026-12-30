import type { LearningSession } from '../../../domain/entities/session.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import {
  computeProgressStats,
  type ProgressStats,
} from '../../../domain/rules/progress-stats.rule.js';
import { computeNextSessionDate } from '../../../domain/rules/session-selection.rule.js';
import { formatDateInTimezone } from '../../../domain/rules/timezone-date.rule.js';
import type { Clock } from '../../ports/clock.port.js';
import type { PracticeRepository } from '../../ports/practice.repository.js';
import type { SessionRepository } from '../../ports/session.repository.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';
import type { UserRepository } from '../../ports/user.repository.js';

export interface ProgressResult {
  stats: ProgressStats;
  recentSessions: LearningSession[];
  nextSessionDate: string;
  completedSessionToday: boolean;
}

export class GetProgressUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly userWordRepository: UserWordRepository,
    private readonly sessionRepository: SessionRepository,
    private readonly practiceRepository: PracticeRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<ProgressResult> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Utilisateur introuvable.');
    }

    const now = this.clock.now();
    const today = formatDateInTimezone(now, user.preferences.timezone);

    const [words, completedSessions, correctlyPracticedIds] = await Promise.all(
      [
        this.userWordRepository.findAllByUser(userId),
        this.sessionRepository.findCompletedByUser(userId),
        this.practiceRepository.findCorrectlyPracticedWordIds(userId),
      ],
    );

    const completedSessionToday = completedSessions.some(
      (s) => s.date === today,
    );

    const stats = computeProgressStats(
      words,
      completedSessions,
      correctlyPracticedIds,
      now,
      user.preferences.sessionDays.length || 3,
    );

    const nextSessionDate = computeNextSessionDate(
      user.preferences.sessionDays,
      now,
      completedSessionToday,
    ).toISOString();

    const recentSessions = [...completedSessions]
      .sort(
        (a, b) =>
          (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0),
      )
      .slice(0, 8);

    return {
      stats,
      recentSessions,
      nextSessionDate,
      completedSessionToday,
    };
  }
}
