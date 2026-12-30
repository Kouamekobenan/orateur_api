import type {
  ProficiencyLevel,
  ThemeTopic,
} from '../../domain/entities/user.entity.js';
import type { Word, WordRegister } from '../../domain/entities/word.entity.js';

export interface CreatePrivateWordData {
  lemma: string;
  normalizedLemma: string;
  partOfSpeech: string;
  register: WordRegister;
  definition: string;
  exampleSentence?: string;
  topics: ThemeTopic[];
  createdBy: string;
}

export interface UpdatePrivateWordData {
  partOfSpeech?: string;
  register?: WordRegister;
  definition?: string;
  topics?: ThemeTopic[];
  synonyms?: string[];
  antonyms?: string[];
}

export interface WordRepository {
  searchDictionary(
    normalizedQuery: string,
    userId: string,
    limit: number,
  ): Promise<Word[]>;
  findPublicByNormalizedLemma(normalizedLemma: string): Promise<Word | null>;
  findById(id: string): Promise<Word | null>;
  createPrivateWord(data: CreatePrivateWordData): Promise<Word>;
  updatePrivateWord(wordId: string, data: UpdatePrivateWordData): Promise<Word>;
  findCatalogCandidatesForUser(
    userId: string,
    level: ProficiencyLevel,
    topics: ThemeTopic[],
    limit: number,
  ): Promise<Word[]>;
}

export const WORD_REPOSITORY = Symbol('WORD_REPOSITORY');
