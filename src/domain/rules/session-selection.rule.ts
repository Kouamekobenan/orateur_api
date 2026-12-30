import type { ThemeTopic, Weekday } from '../entities/user.entity.js';
import type { UserWord } from '../entities/user-word.entity.js';

export const MAX_NEW_WORDS_PER_SESSION = 3;
export const MAX_REVIEWS_PER_SESSION = 15;

export function isDueForReview(userWord: UserWord, now: Date): boolean {
  if (userWord.status === 'nouveau' && userWord.schedule.reps === 0) {
    return false;
  }
  return userWord.dueAt.getTime() <= now.getTime();
}

/**
 * Sélectionne jusqu'à MAX_NEW_WORDS_PER_SESSION nouveaux mots déjà présents dans user_words.
 * Règle métier : les mots ajoutés à la main (isCustom = true) passent avant les propositions automatiques,
 * puis ceux qui correspondent aux thèmes préférés, puis les plus anciens.
 */
export function selectExistingNewWords(
  allUserWords: UserWord[],
  preferredTopics: ThemeTopic[],
  maxCount: number = MAX_NEW_WORDS_PER_SESSION,
): UserWord[] {
  const candidates = allUserWords.filter(
    (item) => item.status === 'nouveau' && item.schedule.reps === 0,
  );

  return [...candidates]
    .sort((a, b) => {
      if (a.isCustom !== b.isCustom) {
        return a.isCustom ? -1 : 1;
      }
      const aTopicMatch = a.word.topics.some((t) => preferredTopics.includes(t))
        ? 1
        : 0;
      const bTopicMatch = b.word.topics.some((t) => preferredTopics.includes(t))
        ? 1
        : 0;
      if (aTopicMatch !== bTopicMatch) {
        return bTopicMatch - aTopicMatch;
      }
      return a.addedAt.getTime() - b.addedAt.getTime();
    })
    .slice(0, maxCount);
}

export function selectDueReviews(
  allUserWords: UserWord[],
  now: Date,
  maxCount: number = MAX_REVIEWS_PER_SESSION,
): UserWord[] {
  return allUserWords
    .filter((item) => isDueForReview(item, now))
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .slice(0, maxCount);
}

export function estimateSessionMinutes(
  newWordsCount: number,
  reviewWordsCount: number,
): number {
  return Math.max(
    3,
    Math.min(15, newWordsCount * 2 + Math.ceil(reviewWordsCount * 0.6)),
  );
}

export function computeNextSessionDate(
  sessionDays: Weekday[],
  now: Date,
  completedToday: boolean,
): Date {
  const days = sessionDays.length > 0 ? sessionDays : ([1, 3, 5] as Weekday[]);
  const startOffset = completedToday ? 1 : 0;

  for (let offset = startOffset; offset <= 7; offset += 1) {
    const candidate = new Date(now);
    candidate.setUTCHours(9, 0, 0, 0);
    candidate.setUTCDate(candidate.getUTCDate() + offset);
    if (days.includes(candidate.getUTCDay() as Weekday)) {
      return candidate;
    }
  }

  const fallback = new Date(now);
  fallback.setUTCDate(fallback.getUTCDate() + 1);
  return fallback;
}
