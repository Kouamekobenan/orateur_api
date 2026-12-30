import type { ThemeTopic } from '../../domain/entities/user.entity.js';
import type { UserWord } from '../../domain/entities/user-word.entity.js';
import type {
  WordSourceType,
  WordStatus,
} from '../../domain/entities/word.entity.js';
import type { ReviewSchedule } from '../../domain/value-objects/fsrs-state.vo.js';
import type {
  PaginatedResult,
  PaginationParams,
} from '../../domain/value-objects/pagination.vo.js';

export interface UserWordFilter {
  search?: string;
  status?: WordStatus | 'tous';
  topic?: ThemeTopic | 'tous';
  sourceType?: WordSourceType | 'tous';
  favoriteOnly?: boolean;
}

export interface CreateUserWordData {
  userId: string;
  wordId: string;
  status: WordStatus;
  isFavorite: boolean;
  isCustom: boolean;
  encounteredSentence: string;
  sourceType: WordSourceType;
  sourceDetail: string | null;
  schedule: ReviewSchedule;
  dueAt: Date;
}

export interface UpdateUserWordData {
  encounteredSentence?: string;
  sourceType?: WordSourceType;
  sourceDetail?: string | null;
  status?: WordStatus;
  schedule?: ReviewSchedule;
  dueAt?: Date;
  practiceCount?: number;
  lastPracticedAt?: Date | null;
}

export interface UserWordRepository {
  findPaginatedByUser(
    userId: string,
    filter: UserWordFilter,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<UserWord>>;
  findAllByUser(userId: string): Promise<UserWord[]>;
  findByIdForUser(userId: string, userWordId: string): Promise<UserWord | null>;
  findByUserAndNormalizedLemma(
    userId: string,
    normalizedLemma: string,
  ): Promise<UserWord | null>;
  create(data: CreateUserWordData): Promise<UserWord>;
  update(userWordId: string, data: UpdateUserWordData): Promise<UserWord>;
  setFavorite(
    userId: string,
    userWordId: string,
    isFavorite: boolean,
  ): Promise<UserWord | null>;
  deleteForUser(userId: string, userWordId: string): Promise<boolean>;
}

export const USER_WORD_REPOSITORY = Symbol('USER_WORD_REPOSITORY');
