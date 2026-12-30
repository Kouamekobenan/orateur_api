import {
  computeWordStatus,
  MASTERY_STABILITY_DAYS,
} from '../../../src/domain/rules/word-status.rule.js';
import { createInitialReviewSchedule } from '../../../src/domain/value-objects/fsrs-state.vo.js';

describe('computeWordStatus', () => {
  it('retourne nouveau tant que reps=0 et state=new', () => {
    const initial = createInitialReviewSchedule(
      new Date('2026-12-30T10:00:00.000Z'),
    );
    expect(computeWordStatus(initial)).toBe('nouveau');
  });

  it('retourne en_cours tant que la stabilité est inférieure à 21 jours', () => {
    const schedule = {
      ...createInitialReviewSchedule(new Date('2026-12-30T10:00:00.000Z')),
      reps: 3,
      state: 'review' as const,
      stability: MASTERY_STABILITY_DAYS - 0.1,
    };
    expect(computeWordStatus(schedule)).toBe('en_cours');
  });

  it('retourne maitrise dès que la stabilité FSRS atteint 21 jours', () => {
    const schedule = {
      ...createInitialReviewSchedule(new Date('2026-12-30T10:00:00.000Z')),
      reps: 4,
      state: 'review' as const,
      stability: MASTERY_STABILITY_DAYS,
    };
    expect(computeWordStatus(schedule)).toBe('maitrise');
  });
});
