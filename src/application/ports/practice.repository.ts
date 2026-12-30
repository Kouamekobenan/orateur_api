import type {
  PracticeAttempt,
  SentenceFeedback,
} from '../../domain/entities/practice.entity.js';

export interface CreatePracticeAttemptData {
  userId: string;
  userWordId: string;
  sentence: string;
  feedback: SentenceFeedback | null;
  isCorrect: boolean | null;
  createdAt: Date;
}

export interface PracticeRepository {
  createAttempt(data: CreatePracticeAttemptData): Promise<PracticeAttempt>;
  findByUser(userId: string, limit?: number): Promise<PracticeAttempt[]>;
  countUserEvaluatedSince(userId: string, since: Date): Promise<number>;
  countGlobalEvaluatedSince(since: Date): Promise<number>;
  findCorrectlyPracticedWordIds(userId: string): Promise<Set<string>>;
}

export const PRACTICE_REPOSITORY = Symbol('PRACTICE_REPOSITORY');
