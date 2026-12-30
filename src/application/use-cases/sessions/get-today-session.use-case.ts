import type { LearningSession } from '../../../domain/entities/session.entity.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import {
  MAX_NEW_WORDS_PER_SESSION,
  MAX_REVIEWS_PER_SESSION,
  selectDueReviews,
  selectExistingNewWords,
} from '../../../domain/rules/session-selection.rule.js';
import { formatDateInTimezone } from '../../../domain/rules/timezone-date.rule.js';
import type { Clock } from '../../ports/clock.port.js';
import type { ReviewScheduler } from '../../ports/review-scheduler.port.js';
import type {
  CreateSessionItemData,
  SessionRepository,
} from '../../ports/session.repository.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';
import type { UserRepository } from '../../ports/user.repository.js';
import type { WordRepository } from '../../ports/word.repository.js';

export class GetTodaySessionUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly wordRepository: WordRepository,
    private readonly userWordRepository: UserWordRepository,
    private readonly sessionRepository: SessionRepository,
    private readonly scheduler: ReviewScheduler,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<LearningSession> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Utilisateur introuvable.');
    }

    const now = this.clock.now();
    const today = formatDateInTimezone(now, user.preferences.timezone);

    // Une seule séance par utilisateur et par date locale
    const existing = await this.sessionRepository.findByUserAndDate(
      userId,
      today,
    );
    if (
      existing &&
      (existing.completedAt !== null || existing.items.length > 0)
    ) {
      return existing;
    }

    const allUserWords = await this.userWordRepository.findAllByUser(userId);

    // 1. Nouveaux mots déjà dans le répertoire (mots manuels en priorité)
    const selectedNew: UserWord[] = selectExistingNewWords(
      allUserWords,
      user.preferences.topics,
      MAX_NEW_WORDS_PER_SESSION,
    );

    // 2. Compléter avec des propositions automatiques du dictionnaire si < 3
    const remainingSlots = MAX_NEW_WORDS_PER_SESSION - selectedNew.length;
    if (remainingSlots > 0) {
      const candidates = await this.wordRepository.findCatalogCandidatesForUser(
        userId,
        user.preferences.level,
        user.preferences.topics,
        remainingSlots,
      );

      const initialSchedule = this.scheduler.createInitialSchedule(now);
      for (const word of candidates) {
        const created = await this.userWordRepository.create({
          userId,
          wordId: word.id,
          status: 'nouveau',
          isFavorite: false,
          isCustom: false,
          encounteredSentence: word.examples[0]?.text ?? '',
          sourceType: 'catalogue',
          sourceDetail: word.source,
          schedule: initialSchedule,
          dueAt: now,
        });
        selectedNew.push(created);
      }
    }

    // 3. Révisions dues (max 15)
    const dueReviews = selectDueReviews(
      allUserWords,
      now,
      MAX_REVIEWS_PER_SESSION,
    );

    const items: CreateSessionItemData[] = [
      ...selectedNew.map((uw, index) => ({
        userWordId: uw.id,
        type: 'nouveau' as const,
        position: index,
      })),
      ...dueReviews.map((uw, index) => ({
        userWordId: uw.id,
        type: 'revision' as const,
        position: selectedNew.length + index,
      })),
    ];

    if (existing) {
      return this.sessionRepository.addItemsToSession(existing.id, items);
    }

    return this.sessionRepository.createSession({
      userId,
      date: today,
      items,
    });
  }
}
