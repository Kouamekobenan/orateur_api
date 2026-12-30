import type { UserWord } from './user-word.entity.js';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export type SessionItemType = 'nouveau' | 'revision';

export interface SessionItem {
  sessionId: string;
  userWordId: string;
  type: SessionItemType;
  position: number;
  userWord: UserWord;
}

export interface SessionReview {
  id: string;
  sessionId: string | null;
  userWordId: string;
  term: string;
  rating: ReviewRating;
  reviewedAt: Date;
}

export interface LearningSession {
  id: string;
  userId: string;
  date: string;
  durationMinutes: number;
  completedAt: Date | null;
  createdAt: Date;
  items: SessionItem[];
  reviews: SessionReview[];
}
