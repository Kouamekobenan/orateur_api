import { Injectable } from '@nestjs/common';
import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { ReviewScheduler } from '../../application/ports/review-scheduler.port.js';
import type { ReviewRating } from '../../domain/entities/session.entity.js';
import type {
  ReviewSchedule,
  ReviewState,
} from '../../domain/value-objects/fsrs-state.vo.js';

const engine = fsrs({
  request_retention: 0.9,
  maximum_interval: 365,
});

function toDomainState(state: State): ReviewState {
  switch (state) {
    case State.New:
      return 'new';
    case State.Learning:
      return 'learning';
    case State.Review:
      return 'review';
    case State.Relearning:
      return 'relearning';
    default:
      return 'new';
  }
}

function toFsrsState(state: ReviewState): State {
  switch (state) {
    case 'new':
      return State.New;
    case 'learning':
      return State.Learning;
    case 'review':
      return State.Review;
    case 'relearning':
      return State.Relearning;
  }
}

function toFsrsGrade(rating: ReviewRating): Grade {
  switch (rating) {
    case 'again':
      return Rating.Again;
    case 'hard':
      return Rating.Hard;
    case 'good':
      return Rating.Good;
    case 'easy':
      return Rating.Easy;
  }
}

function cardToSchedule(card: Card, now: Date): ReviewSchedule {
  const elapsedDays = card.last_review
    ? Math.max(
        0,
        Math.round(
          (now.getTime() - card.last_review.getTime()) / (1000 * 60 * 60 * 24),
        ),
      )
    : 0;

  return {
    due: card.due.toISOString(),
    stability: Number(card.stability.toFixed(2)),
    difficulty: Number(card.difficulty.toFixed(2)),
    elapsedDays,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: toDomainState(card.state),
    lastReview: card.last_review ? card.last_review.toISOString() : null,
  };
}

function scheduleToCard(schedule: ReviewSchedule): Card {
  const base = createEmptyCard(new Date(schedule.due));
  return {
    ...base,
    due: new Date(schedule.due),
    stability: schedule.stability,
    difficulty: schedule.difficulty,
    scheduled_days: schedule.scheduledDays,
    reps: schedule.reps,
    lapses: schedule.lapses,
    state: toFsrsState(schedule.state),
    last_review: schedule.lastReview
      ? new Date(schedule.lastReview)
      : undefined,
  };
}

function formatIntervalFrench(now: Date, due: Date): string {
  const diffMs = Math.max(0, due.getTime() - now.getTime());
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 60) {
    return `${Math.max(1, minutes)} min`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} h`;
  }
  const days = Math.round(hours / 24);
  if (days === 1) return '1 jour';
  if (days < 30) return `${days} jours`;
  const months = Math.round(days / 30);
  return `${months} mois`;
}

@Injectable()
export class FsrsReviewScheduler implements ReviewScheduler {
  createInitialSchedule(now: Date): ReviewSchedule {
    return cardToSchedule(createEmptyCard(now), now);
  }

  scheduleReview(
    current: ReviewSchedule,
    rating: ReviewRating,
    now: Date,
  ): ReviewSchedule {
    const card = scheduleToCard(current);
    const result = engine.next(card, now, toFsrsGrade(rating));
    return cardToSchedule(result.card, now);
  }

  previewNextIntervals(
    current: ReviewSchedule,
    now: Date,
  ): Record<ReviewRating, string> {
    const card = scheduleToCard(current);
    const ratings: ReviewRating[] = ['again', 'hard', 'good', 'easy'];
    const result = {} as Record<ReviewRating, string>;

    for (const rating of ratings) {
      const nextCard = engine.next(card, now, toFsrsGrade(rating)).card;
      result[rating] = formatIntervalFrench(now, nextCard.due);
    }

    return result;
  }
}
