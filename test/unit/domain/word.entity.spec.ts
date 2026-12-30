import {
  capitalizeLemma,
  normalizeFrenchTerm,
} from '../../../src/domain/entities/word.entity.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';

describe('Word domain helpers', () => {
  it('normalise les accents, espaces et majuscules', () => {
    expect(normalizeFrenchTerm('  Pérenniser  ')).toBe('perenniser');
    expect(normalizeFrenchTerm('À   priori')).toBe('a priori');
    expect(normalizeFrenchTerm('Étayer')).toBe('etayer');
  });

  it('met en majuscule la première lettre du lemme', () => {
    expect(capitalizeLemma('  corroborer ')).toBe('Corroborer');
    expect(capitalizeLemma('   ')).toBe('');
  });

  it('crée un planning FSRS initial en état new', () => {
    const now = new Date('2026-12-30T10:00:00.000Z');
    const schedule = createInitialReviewSchedule(now);
    expect(schedule).toEqual({
      due: '2026-12-30T10:00:00.000Z',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      state: 'new',
      lastReview: null,
    });
  });
});
