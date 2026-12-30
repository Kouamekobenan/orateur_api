import type {
  PracticeAttempt,
  SentenceFeedback,
} from '../../../domain/entities/practice.entity.js';

export interface PracticeAttemptResponse {
  id: string;
  userId: string;
  userWordId: string;
  term: string;
  sentence: string;
  feedback: SentenceFeedback | null;
  isCorrect: boolean | null;
  createdAt: string;
}

export function presentPracticeAttempt(
  attempt: PracticeAttempt,
): PracticeAttemptResponse {
  return {
    id: attempt.id,
    userId: attempt.userId,
    userWordId: attempt.userWordId,
    term: attempt.term,
    sentence: attempt.sentence,
    feedback: attempt.feedback,
    isCorrect: attempt.isCorrect,
    createdAt: attempt.createdAt.toISOString(),
  };
}
