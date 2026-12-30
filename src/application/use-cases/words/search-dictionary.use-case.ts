import {
  normalizeFrenchTerm,
  type Word,
} from '../../../domain/entities/word.entity.js';
import type { WordRepository } from '../../ports/word.repository.js';

const DEFAULT_DICTIONARY_LIMIT = 20;
const MAX_DICTIONARY_LIMIT = 50;

export class SearchDictionaryUseCase {
  constructor(private readonly wordRepository: WordRepository) {}

  async execute(
    userId: string,
    query: string,
    limit?: number,
  ): Promise<Word[]> {
    const normalized = normalizeFrenchTerm(query);
    if (normalized.length === 0) {
      return [];
    }

    const safeLimit =
      typeof limit === 'number' && Number.isFinite(limit) && limit >= 1
        ? Math.min(Math.floor(limit), MAX_DICTIONARY_LIMIT)
        : DEFAULT_DICTIONARY_LIMIT;

    return this.wordRepository.searchDictionary(normalized, userId, safeLimit);
  }
}
