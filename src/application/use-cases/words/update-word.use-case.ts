import type { ThemeTopic } from '../../../domain/entities/user.entity.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import type {
  WordRegister,
  WordSourceType,
} from '../../../domain/entities/word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';
import type { WordRepository } from '../../ports/word.repository.js';

export interface UpdateWordInput {
  encounteredSentence?: string;
  sourceType?: WordSourceType;
  sourceDetail?: string | null;
  definition?: string;
  partOfSpeech?: string;
  register?: WordRegister;
  topics?: ThemeTopic[];
  synonyms?: string[];
  antonyms?: string[];
}

export class UpdateWordUseCase {
  constructor(
    private readonly userWordRepository: UserWordRepository,
    private readonly wordRepository: WordRepository,
  ) {}

  async execute(
    userId: string,
    userWordId: string,
    input: UpdateWordInput,
  ): Promise<UserWord> {
    const existing = await this.userWordRepository.findByIdForUser(
      userId,
      userWordId,
    );
    if (!existing) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Mot introuvable.');
    }

    if (input.encounteredSentence !== undefined) {
      if (input.encounteredSentence.trim().length < 5) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'La phrase de contexte doit contenir au moins 5 caractères.',
        );
      }
    }

    const wantsWordEdit =
      input.definition !== undefined ||
      input.partOfSpeech !== undefined ||
      input.register !== undefined ||
      input.topics !== undefined ||
      input.synonyms !== undefined ||
      input.antonyms !== undefined;

    if (wantsWordEdit) {
      if (existing.word.createdBy !== userId) {
        throw new DomainError(
          ErrorCode.FORBIDDEN,
          'Seuls les mots privés que vous avez créés peuvent voir leur fiche lexicale modifiée.',
        );
      }

      await this.wordRepository.updatePrivateWord(existing.wordId, {
        definition: input.definition?.trim(),
        partOfSpeech: input.partOfSpeech?.trim(),
        register: input.register,
        topics: input.topics,
        synonyms: input.synonyms?.map((s) => s.trim()).filter(Boolean),
        antonyms: input.antonyms?.map((a) => a.trim()).filter(Boolean),
      });
    }

    const updated = await this.userWordRepository.update(existing.id, {
      ...(input.encounteredSentence !== undefined
        ? { encounteredSentence: input.encounteredSentence.trim() }
        : {}),
      ...(input.sourceType !== undefined
        ? { sourceType: input.sourceType }
        : {}),
      ...(input.sourceDetail !== undefined
        ? { sourceDetail: input.sourceDetail?.trim() || null }
        : {}),
    });

    return updated;
  }
}
