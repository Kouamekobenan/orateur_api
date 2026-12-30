import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import {
  computeNextSessionDate,
  estimateSessionMinutes,
  isDueForReview,
  MAX_NEW_WORDS_PER_SESSION,
  MAX_REVIEWS_PER_SESSION,
  selectDueReviews,
  selectExistingNewWords,
} from '../../../src/domain/rules/session-selection.rule.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';

function makeUserWord(overrides: Partial<UserWord> & { id: string }): UserWord {
  const now = new Date('2026-12-30T10:00:00.000Z');
  return {
    userId: 'u-1',
    wordId: `w-${overrides.id}`,
    word: {
      id: `w-${overrides.id}`,
      lemma: `Mot-${overrides.id}`,
      normalizedLemma: `mot-${overrides.id}`,
      partOfSpeech: 'nom',
      register: 'soutenu',
      level: 'professionnel',
      frequency: 10,
      source: null,
      licence: null,
      isPublished: true,
      createdBy: null,
      definitions: [{ id: 'd', text: 'def', position: 0 }],
      examples: [],
      synonyms: [],
      antonyms: [],
      topics: ['reunion'],
    },
    status: 'nouveau',
    isFavorite: false,
    isCustom: false,
    encounteredSentence: 'Phrase',
    sourceType: 'catalogue',
    sourceDetail: null,
    schedule: createInitialReviewSchedule(now),
    dueAt: now,
    practiceCount: 0,
    lastPracticedAt: null,
    addedAt: now,
    ...overrides,
  };
}

describe('session-selection.rule', () => {
  const now = new Date('2026-12-30T10:00:00.000Z');

  it('priorise les mots ajoutés à la main avant les propositions automatiques et limite à 3', () => {
    const words = [
      makeUserWord({ id: 'cat-1', isCustom: false, addedAt: new Date('2026-12-01T00:00:00Z') }),
      makeUserWord({ id: 'cat-2', isCustom: false, addedAt: new Date('2026-12-02T00:00:00Z') }),
      makeUserWord({ id: 'man-1', isCustom: true, addedAt: new Date('2026-12-10T00:00:00Z') }),
      makeUserWord({ id: 'man-2', isCustom: true, addedAt: new Date('2026-12-09T00:00:00Z') }),
    ];

    const selected = selectExistingNewWords(words, ['reunion']);
    expect(selected).toHaveLength(MAX_NEW_WORDS_PER_SESSION);
    expect(selected.map((w) => w.id)).toEqual(['man-2', 'man-1', 'cat-1']);
  });

  it('ne compte pas les nouveaux mots (reps=0) comme révisions dues et plafonne à 15 révisions', () => {
    const newWord = makeUserWord({ id: 'new-1', status: 'nouveau' });
    expect(isDueForReview(newWord, now)).toBe(false);

    const dueList = Array.from({ length: 20 }, (_, i) =>
      makeUserWord({
        id: `rev-${i + 1}`,
        status: 'en_cours',
        schedule: { ...createInitialReviewSchedule(now), reps: 1, state: 'review' },
        dueAt: new Date(now.getTime() - (20 - i) * 3600_000),
      }),
    );

    const selected = selectDueReviews([newWord, ...dueList], now);
    expect(selected).toHaveLength(MAX_REVIEWS_PER_SESSION);
    expect(selected[0].id).toBe('rev-1'); // plus en retard d'abord
  });

  it('estime la durée et calcule la prochaine date de séance', () => {
    expect(estimateSessionMinutes(3, 15)).toBe(15);
    expect(estimateSessionMinutes(0, 0)).toBe(3);

    // 2026-12-30 est un mercredi (3)
    const sameDay = computeNextSessionDate([1, 3, 5], now, false);
    expect(sameDay.getUTCDay()).toBe(3);

    const nextDay = computeNextSessionDate([1, 3, 5], now, true);
    expect(nextDay.getUTCDay()).toBe(5);
  });
});
