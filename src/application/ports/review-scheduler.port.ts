import type { ReviewRating } from '../../domain/entities/session.entity.js';
import type { ReviewSchedule } from '../../domain/value-objects/fsrs-state.vo.js';

export interface ReviewScheduler {
  createInitialSchedule(now: Date): ReviewSchedule;
  scheduleReview(
    current: ReviewSchedule,
    rating: ReviewRating,
    now: Date,
  ): ReviewSchedule;
  previewNextIntervals(
    current: ReviewSchedule,
    now: Date,
  ): Record<ReviewRating, string>;
}

export const REVIEW_SCHEDULER = Symbol('REVIEW_SCHEDULER');
