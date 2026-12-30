import { Module } from '@nestjs/common';
import { SessionsController } from '../../adapters/http/controllers/sessions.controller.js';
import { PrismaSessionRepository } from '../../adapters/persistence/prisma/prisma-session.repository.js';
import { CLOCK_PORT, type Clock } from '../../application/ports/clock.port.js';
import {
  REVIEW_SCHEDULER,
  type ReviewScheduler,
} from '../../application/ports/review-scheduler.port.js';
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '../../application/ports/session.repository.js';
import {
  USER_WORD_REPOSITORY,
  type UserWordRepository,
} from '../../application/ports/user-word.repository.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository.js';
import {
  WORD_REPOSITORY,
  type WordRepository,
} from '../../application/ports/word.repository.js';
import { CompleteSessionUseCase } from '../../application/use-cases/sessions/complete-session.use-case.js';
import { GetTodaySessionUseCase } from '../../application/use-cases/sessions/get-today-session.use-case.js';
import { ReviewSessionWordUseCase } from '../../application/use-cases/sessions/review-session-word.use-case.js';
import { FsrsReviewScheduler } from '../schedulers/fsrs-review.scheduler.js';
import { AuthModule } from './auth.module.js';
import { WordsModule } from './words.module.js';

@Module({
  imports: [AuthModule, WordsModule],
  controllers: [SessionsController],
  providers: [
    { provide: REVIEW_SCHEDULER, useClass: FsrsReviewScheduler },
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    {
      provide: GetTodaySessionUseCase,
      inject: [
        USER_REPOSITORY,
        WORD_REPOSITORY,
        USER_WORD_REPOSITORY,
        SESSION_REPOSITORY,
        REVIEW_SCHEDULER,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepo: UserRepository,
        wordRepo: WordRepository,
        userWordRepo: UserWordRepository,
        sessionRepo: SessionRepository,
        scheduler: ReviewScheduler,
        clock: Clock,
      ) =>
        new GetTodaySessionUseCase(
          userRepo,
          wordRepo,
          userWordRepo,
          sessionRepo,
          scheduler,
          clock,
        ),
    },
    {
      provide: ReviewSessionWordUseCase,
      inject: [
        SESSION_REPOSITORY,
        USER_WORD_REPOSITORY,
        REVIEW_SCHEDULER,
        CLOCK_PORT,
      ],
      useFactory: (
        sessionRepo: SessionRepository,
        userWordRepo: UserWordRepository,
        scheduler: ReviewScheduler,
        clock: Clock,
      ) =>
        new ReviewSessionWordUseCase(sessionRepo, userWordRepo, scheduler, clock),
    },
    {
      provide: CompleteSessionUseCase,
      inject: [
        SESSION_REPOSITORY,
        USER_WORD_REPOSITORY,
        REVIEW_SCHEDULER,
        CLOCK_PORT,
      ],
      useFactory: (
        sessionRepo: SessionRepository,
        userWordRepo: UserWordRepository,
        scheduler: ReviewScheduler,
        clock: Clock,
      ) =>
        new CompleteSessionUseCase(sessionRepo, userWordRepo, scheduler, clock),
    },
  ],
  exports: [SESSION_REPOSITORY, REVIEW_SCHEDULER],
})
export class SessionsModule {}
