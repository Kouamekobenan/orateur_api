import type { LearningSession } from '../entities/session.entity.js';
import type { UserWord } from '../entities/user-word.entity.js';

export interface WeeklyConsistency {
  weekLabel: string;
  completedSessions: number;
  targetSessions: number;
  wordsReviewed: number;
}

export interface ProgressStats {
  totalWords: number;
  customWordsCount: number;
  newCount: number;
  inProgressCount: number;
  masteredCount: number;
  usedInPracticeCount: number;
  totalReviews: number;
  retentionRate: number;
  totalSessions: number;
  weeklyConsistency: WeeklyConsistency[];
  completedSessionsThisWeek: number;
  targetSessionsPerWeek: number;
}

function getMondayOfWeekUtc(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export function computeProgressStats(
  words: UserWord[],
  completedSessions: LearningSession[],
  correctlyPracticedWordIds: ReadonlySet<string>,
  now: Date,
  targetSessionsPerWeek = 3,
): ProgressStats {
  const newCount = words.filter((w) => w.status === 'nouveau').length;
  const inProgressCount = words.filter((w) => w.status === 'en_cours').length;
  const masteredCount = words.filter((w) => w.status === 'maitrise').length;
  const customWordsCount = words.filter((w) => w.isCustom).length;

  // Règle métier : un mot est « utilisé » après une première phrase jugée correcte
  const usedInPracticeCount = words.filter((w) =>
    correctlyPracticedWordIds.has(w.id),
  ).length;

  const allReviews = completedSessions.flatMap((s) => s.reviews);
  const totalReviews = allReviews.length;
  const successfulReviews = allReviews.filter(
    (r) => r.rating === 'good' || r.rating === 'easy' || r.rating === 'hard',
  ).length;
  const retentionRate =
    totalReviews === 0
      ? 0
      : Math.round((successfulReviews / totalReviews) * 100);

  const currentMonday = getMondayOfWeekUtc(now);
  const weeklyConsistency: WeeklyConsistency[] = [];

  for (let i = 3; i >= 0; i -= 1) {
    const start = new Date(currentMonday);
    start.setUTCDate(start.getUTCDate() - i * 7);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);

    const weekSessions = completedSessions.filter((s) => {
      if (!s.completedAt) return false;
      const time = s.completedAt.getTime();
      return time >= start.getTime() && time < end.getTime();
    });

    const wordsReviewed = weekSessions.reduce(
      (sum, s) =>
        sum +
        s.reviews.length +
        s.items.filter((item) => item.type === 'nouveau').length,
      0,
    );

    const weekLabel =
      i === 0 ? 'Cette semaine' : i === 1 ? 'Semaine -1' : `Semaine -${i}`;

    weeklyConsistency.push({
      weekLabel,
      completedSessions: weekSessions.length,
      targetSessions: targetSessionsPerWeek,
      wordsReviewed,
    });
  }

  const completedSessionsThisWeek =
    weeklyConsistency[weeklyConsistency.length - 1]?.completedSessions ?? 0;

  return {
    totalWords: words.length,
    customWordsCount,
    newCount,
    inProgressCount,
    masteredCount,
    usedInPracticeCount,
    totalReviews,
    retentionRate,
    totalSessions: completedSessions.length,
    weeklyConsistency,
    completedSessionsThisWeek,
    targetSessionsPerWeek,
  };
}
