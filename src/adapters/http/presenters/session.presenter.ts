import type {
  LearningSession,
  ReviewRating,
  SessionReview,
} from '../../../domain/entities/session.entity.js';
import { estimateSessionMinutes } from '../../../domain/rules/session-selection.rule.js';
import { presentUserWord, type UserWordResponse } from './word.presenter.js';

export interface SessionReviewResponse {
  id: string;
  userWordId: string;
  term: string;
  rating: ReviewRating;
  reviewedAt: string;
}

export interface SessionResponse {
  id: string;
  userId: string;
  date: string;
  newWordIds: string[];
  newWords: UserWordResponse[];
  reviewWords: UserWordResponse[];
  reviews: SessionReviewResponse[];
  durationMinutes: number;
  totalEstimatedMinutes: number;
  completedAt: string | null;
}

export function presentSessionReview(
  review: SessionReview,
): SessionReviewResponse {
  return {
    id: review.id,
    userWordId: review.userWordId,
    term: review.term,
    rating: review.rating,
    reviewedAt: review.reviewedAt.toISOString(),
  };
}

export function presentSession(session: LearningSession): SessionResponse {
  const newWords = session.items
    .filter((item) => item.type === 'nouveau')
    .map((item) => presentUserWord(item.userWord));

  const reviewWords = session.items
    .filter((item) => item.type === 'revision')
    .map((item) => presentUserWord(item.userWord));

  return {
    id: session.id,
    userId: session.userId,
    date: session.date,
    newWordIds: newWords.map((w) => w.id),
    newWords,
    reviewWords,
    reviews: session.reviews.map(presentSessionReview),
    durationMinutes: session.durationMinutes,
    totalEstimatedMinutes: estimateSessionMinutes(
      newWords.length,
      reviewWords.length,
    ),
    completedAt: session.completedAt ? session.completedAt.toISOString() : null,
  };
}
