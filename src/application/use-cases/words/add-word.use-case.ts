import type { ThemeTopic } from '../../../domain/entities/user.entity.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import {
  capitalizeLemma,
  normalizeFrenchTerm,
  type WordRegister,
  type WordSourceType,
} from '../../../domain/entities/word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import { createInitialReviewSchedule } from '../../../domain/value-objects/fsrs-state.vo.js';
import type { Clock } from '../../ports/clock.port.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';
import type { WordRepository } from '../../ports/word.repository.js';

export interface AddWordInput {
  term: string;
  encounteredSentence: string;
  sourceType: WordSourceType;
  sourceDetail?: string;
  topic?: ThemeTopic;
  customDefinition?: string;
  partOfSpeech?: string;
  register?: WordRegister;
}

export class AddWordUseCase {
  constructor(
    private readonly wordRepository: WordRepository,
    private readonly userWordRepository: UserWordRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, input: AddWordInput): Promise<UserWord> {
    const cleanedTerm = input.term.trim();
    if (cleanedTerm.length < 2) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'Le mot doit contenir au moins 2 caractères.',
      );
    }

    const cleanedSentence = input.encounteredSentence.trim();
    if (cleanedSentence.length < 5) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'Veuillez saisir la phrase dans laquelle vous avez rencontré ce mot.',
      );
    }

    const normalizedLemma = normalizeFrenchTerm(cleanedTerm);
    const existingUserWord =
      await this.userWordRepository.findByUserAndNormalizedLemma(
        userId,
        normalizedLemma,
      );

    if (existingUserWord) {
      throw new DomainError(
        ErrorCode.CONFLICT,
        `Le mot « ${existingUserWord.word.lemma} » figure déjà dans votre répertoire.`,
      );
    }

    let word =
      await this.wordRepository.findPublicByNormalizedLemma(normalizedLemma);

    if (!word) {
      // Un mot absent du dictionnaire reste privé à son auteur (created_by = userId)
      word = await this.wordRepository.createPrivateWord({
        lemma: capitalizeLemma(cleanedTerm),
        normalizedLemma,
        partOfSpeech: input.partOfSpeech?.trim() || 'expression / nom',
        register: input.register ?? 'soutenu',
        definition:
          input.customDefinition?.trim() ||
          'Terme ajouté manuellement à partir de votre contexte professionnel. Vous pouvez compléter sa définition à tout moment.',
        exampleSentence: cleanedSentence,
        topics: input.topic ? [input.topic] : ['reunion'],
        createdBy: userId,
      });
    }

    const now = this.clock.now();
    const initialSchedule = createInitialReviewSchedule(now);

    return this.userWordRepository.create({
      userId,
      wordId: word.id,
      status: 'nouveau',
      isFavorite: false,
      isCustom: true,
      encounteredSentence: cleanedSentence,
      sourceType: input.sourceType,
      sourceDetail: input.sourceDetail?.trim() || null,
      schedule: initialSchedule,
      dueAt: now,
    });
  }
}
