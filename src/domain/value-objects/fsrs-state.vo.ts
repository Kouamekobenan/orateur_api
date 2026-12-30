export type ReviewState = 'new' | 'learning' | 'review' | 'relearning';

export interface ReviewSchedule {
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  state: ReviewState;
  lastReview: string | null;
}

export function createInitialReviewSchedule(now: Date): ReviewSchedule {
  return {
    due: now.toISOString(),
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: 'new',
    lastReview: null,
  };
}
