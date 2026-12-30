import type { ThemeTopic } from '../../../domain/entities/user.entity.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import type {
  Word,
  WordRegister,
  WordSourceType,
  WordStatus,
} from '../../../domain/entities/word.entity.js';
import type { ReviewSchedule } from '../../../domain/value-objects/fsrs-state.vo.js';

export interface WordResponse {
  id: string;
  term: string;
  partOfSpeech: string;
  definition: string;
  definitions: string[];
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  register: WordRegister;
  topics: ThemeTopic[];
  isPrivate: boolean;
  source?: string | null;
  licence?: string | null;
}

export interface UserWordResponse {
  id: string;
  userId: string;
  wordId: string;
  word: WordResponse;
  encounteredSentence: string;
  sourceType: WordSourceType;
  sourceDetail?: string;
  status: WordStatus;
  schedule: ReviewSchedule;
  addedAt: string;
  practiceCount: number;
  lastPracticedAt: string | null;
  isCustom: boolean;
  isFavorite: boolean;
}

export function presentWord(word: Word): WordResponse {
  const definitions = word.definitions.map((d) => d.text);
  return {
    id: word.id,
    term: word.lemma,
    partOfSpeech: word.partOfSpeech,
    definition: definitions[0] ?? '',
    definitions,
    examples: word.examples.map((e) => e.text),
    synonyms: word.synonyms,
    antonyms: word.antonyms,
    register: word.register,
    topics: word.topics,
    isPrivate: word.createdBy !== null,
    source: word.source,
    licence: word.licence,
  };
}

export function presentUserWord(userWord: UserWord): UserWordResponse {
  return {
    id: userWord.id,
    userId: userWord.userId,
    wordId: userWord.wordId,
    word: presentWord(userWord.word),
    encounteredSentence: userWord.encounteredSentence,
    sourceType: userWord.sourceType,
    ...(userWord.sourceDetail ? { sourceDetail: userWord.sourceDetail } : {}),
    status: userWord.status,
    schedule: userWord.schedule,
    addedAt: userWord.addedAt.toISOString(),
    practiceCount: userWord.practiceCount,
    lastPracticedAt: userWord.lastPracticedAt
      ? userWord.lastPracticedAt.toISOString()
      : null,
    isCustom: userWord.isCustom,
    isFavorite: userWord.isFavorite,
  };
}
