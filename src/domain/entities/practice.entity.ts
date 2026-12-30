import type { WordRegister } from './word.entity.js';

export interface SentenceFeedback {
  isDemo: boolean;
  isValid: boolean;
  score: number;
  summary: string;
  explanation: string;
  register: WordRegister;
  strengths: string[];
  suggestions: string[];
  improvedSentence: string;
  remainingQuota: number;
}

export interface PracticeAttempt {
  id: string;
  userId: string;
  userWordId: string;
  term: string;
  sentence: string;
  feedback: SentenceFeedback | null;
  isCorrect: boolean | null;
  createdAt: Date;
}
