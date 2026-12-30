import type {
  LearningSession,
  ReviewRating,
  SessionItemType,
  SessionReview,
} from '../../domain/entities/session.entity.js';

export interface CreateSessionItemData {
  userWordId: string;
  type: SessionItemType;
  position: number;
}

export interface CreateSessionData {
  userId: string;
  date: string;
  items: CreateSessionItemData[];
}

export interface AddSessionReviewData {
  sessionId: string;
  userWordId: string;
  rating: ReviewRating;
  reviewedAt: Date;
}

export interface SessionRepository {
  findByUserAndDate(
    userId: string,
    date: string,
  ): Promise<LearningSession | null>;
  findByIdForUser(
    userId: string,
    sessionId: string,
  ): Promise<LearningSession | null>;
  findCompletedByUser(userId: string): Promise<LearningSession[]>;
  createSession(data: CreateSessionData): Promise<LearningSession>;
  addItemsToSession(
    sessionId: string,
    items: CreateSessionItemData[],
  ): Promise<LearningSession>;
  addReview(data: AddSessionReviewData): Promise<SessionReview>;
  completeSession(
    sessionId: string,
    durationMinutes: number,
    completedAt: Date,
  ): Promise<LearningSession>;
}

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
