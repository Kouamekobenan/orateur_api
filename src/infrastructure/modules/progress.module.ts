import { Module } from '@nestjs/common';
import { ProgressController } from '../../adapters/http/controllers/progress.controller.js';
import { CLOCK_PORT, type Clock } from '../../application/ports/clock.port.js';
import {
  PRACTICE_REPOSITORY,
  type PracticeRepository,
} from '../../application/ports/practice.repository.js';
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
import { GetDashboardUseCase } from '../../application/use-cases/progress/get-dashboard.use-case.js';
import { GetProgressUseCase } from '../../application/use-cases/progress/get-progress.use-case.js';
import { AuthModule } from './auth.module.js';
import { PracticeModule } from './practice.module.js';
import { SessionsModule } from './sessions.module.js';
import { WordsModule } from './words.module.js';

@Module({
  imports: [AuthModule, WordsModule, SessionsModule, PracticeModule],
  controllers: [ProgressController],
  providers: [
    {
      provide: GetProgressUseCase,
      inject: [
        USER_REPOSITORY,
        USER_WORD_REPOSITORY,
        SESSION_REPOSITORY,
        PRACTICE_REPOSITORY,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepo: UserRepository,
        userWordRepo: UserWordRepository,
        sessionRepo: SessionRepository,
        practiceRepo: PracticeRepository,
        clock: Clock,
      ) =>
        new GetProgressUseCase(
          userRepo,
          userWordRepo,
          sessionRepo,
          practiceRepo,
          clock,
        ),
    },
    {
      provide: GetDashboardUseCase,
      inject: [GetProgressUseCase, USER_WORD_REPOSITORY, CLOCK_PORT],
      useFactory: (
        getProgress: GetProgressUseCase,
        userWordRepo: UserWordRepository,
        clock: Clock,
      ) => new GetDashboardUseCase(getProgress, userWordRepo, clock),
    },
  ],
})
export class ProgressModule {}
