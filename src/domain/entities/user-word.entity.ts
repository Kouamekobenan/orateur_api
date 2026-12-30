import type { ReviewSchedule } from '../value-objects/fsrs-state.vo.js';
import type { Word, WordSourceType, WordStatus } from './word.entity.js';

export interface UserWord {
  id: string;
  userId: string;
  wordId: string;
  word: Word;
  status: WordStatus;
  isFavorite: boolean;
  isCustom: boolean;
  encounteredSentence: string;
  sourceType: WordSourceType;
  sourceDetail: string | null;
  schedule: ReviewSchedule;
  dueAt: Date;
  practiceCount: number;
  lastPracticedAt: Date | null;
  addedAt: Date;
}
