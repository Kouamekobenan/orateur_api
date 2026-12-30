import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import {
  normalizePagination,
  type PaginatedResult,
} from '../../../domain/value-objects/pagination.vo.js';
import type {
  UserWordFilter,
  UserWordRepository,
} from '../../ports/user-word.repository.js';

export interface ListWordsInput extends UserWordFilter {
  page?: number;
  limit?: number;
}

export class ListWordsUseCase {
  constructor(private readonly userWordRepository: UserWordRepository) {}

  async execute(
    userId: string,
    input: ListWordsInput = {},
  ): Promise<PaginatedResult<UserWord>> {
    const pagination = normalizePagination(input.page, input.limit);
    const filter: UserWordFilter = {
      search: input.search?.trim() || undefined,
      status: input.status,
      topic: input.topic,
      sourceType: input.sourceType,
      favoriteOnly: input.favoriteOnly,
    };

    return this.userWordRepository.findPaginatedByUser(
      userId,
      filter,
      pagination,
    );
  }
}
