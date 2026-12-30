import type { WordStatus } from '../entities/word.entity.js';
import type { ReviewSchedule } from '../value-objects/fsrs-state.vo.js';

export const MASTERY_STABILITY_DAYS = 21;

export function computeWordStatus(schedule: ReviewSchedule): WordStatus {
  if (schedule.reps === 0 && schedule.state === 'new') {
    return 'nouveau';
  }

  if (schedule.stability >= MASTERY_STABILITY_DAYS) {
    return 'maitrise';
  }

  return 'en_cours';
}
