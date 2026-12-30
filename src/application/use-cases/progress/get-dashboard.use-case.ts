import { isDueForReview } from '../../../domain/rules/session-selection.rule.js';
import type { Clock } from '../../ports/clock.port.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';
import {
  GetProgressUseCase,
  type ProgressResult,
} from './get-progress.use-case.js';

export interface DashboardResult extends ProgressResult {
  dueReviewsCount: number;
  newWordsAvailableCount: number;
  favoritesCount: number;
}

export class GetDashboardUseCase {
  constructor(
    private readonly getProgressUseCase: GetProgressUseCase,
    private readonly userWordRepository: UserWordRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<DashboardResult> {
    const now = this.clock.now();
    const [progress, words] = await Promise.all([
      this.getProgressUseCase.execute(userId),
      this.userWordRepository.findAllByUser(userId),
    ]);

    const dueReviewsCount = words.filter((w) => isDueForReview(w, now)).length;
    const newWordsAvailableCount = words.filter(
      (w) => w.status === 'nouveau' && w.schedule.reps === 0,
    ).length;
    const favoritesCount = words.filter((w) => w.isFavorite).length;

    return {
      ...progress,
      dueReviewsCount,
      newWordsAvailableCount,
      favoritesCount,
    };
  }
}
