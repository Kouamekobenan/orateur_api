import type { LearningSession } from '../../../src/domain/entities/session.entity.js';
import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import { computeProgressStats } from '../../../src/domain/rules/progress-stats.rule.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';

describe('computeProgressStats', () => {
  const now = new Date('2026-12-30T10:00:00.000Z');

  function makeWord(
    id: string,
    status: UserWord['status'],
    isCustom: boolean,
  ): UserWord {
    return {
      id,
      userId: 'u-1',
      wordId: `w-${id}`,
      word: {
        id: `w-${id}`,
        lemma: id,
        normalizedLemma: id,
        partOfSpeech: 'nom',
        register: 'soutenu',
        level: 'professionnel',
        frequency: 10,
        source: null,
        licence: null,
        isPublished: true,
        createdBy: null,
        definitions: [],
        examples: [],
        synonyms: [],
        antonyms: [],
        topics: ['reunion'],
      },
      status,
      isFavorite: false,
      isCustom,
      encounteredSentence: '',
      sourceType: 'catalogue',
      sourceDetail: null,
      schedule: createInitialReviewSchedule(now),
      dueAt: now,
      practiceCount: 0,
      lastPracticedAt: null,
      addedAt: now,
    };
  }

  it('calcule les compteurs, la rétention et compte uniquement les mots utilisés avec phrase correcte', () => {
    const words = [
      makeWord('uw-1', 'nouveau', true),
      makeWord('uw-2', 'en_cours', false),
      makeWord('uw-3', 'maitrise', true),
    ];

    const sessions: LearningSession[] = [
      {
        id: 's-1',
        userId: 'u-1',
        date: '2026-12-30',
        durationMinutes: 5,
        completedAt: now,
        createdAt: now,
        items: [
          {
            sessionId: 's-1',
            userWordId: 'uw-1',
            type: 'nouveau',
            position: 0,
            userWord: words[0],
          },
        ],
        reviews: [
          {
            id: 'r-1',
            sessionId: 's-1',
            userWordId: 'uw-2',
            term: 'uw-2',
            rating: 'good',
            reviewedAt: now,
          },
          {
            id: 'r-2',
            sessionId: 's-1',
            userWordId: 'uw-3',
            term: 'uw-3',
            rating: 'again',
            reviewedAt: now,
          },
        ],
      },
    ];

    const stats = computeProgressStats(words, sessions, new Set(['uw-3']), now, 3);

    expect(stats.totalWords).toBe(3);
    expect(stats.customWordsCount).toBe(2);
    expect(stats.newCount).toBe(1);
    expect(stats.inProgressCount).toBe(1);
    expect(stats.masteredCount).toBe(1);
    expect(stats.usedInPracticeCount).toBe(1);
    expect(stats.totalReviews).toBe(2);
    expect(stats.retentionRate).toBe(50);
    expect(stats.totalSessions).toBe(1);
    expect(stats.completedSessionsThisWeek).toBe(1);
    expect(stats.weeklyConsistency).toHaveLength(4);
    expect(stats.weeklyConsistency[3].weekLabel).toBe('Cette semaine');
  });
});
