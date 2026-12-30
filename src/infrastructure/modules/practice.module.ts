import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PracticeController } from '../../adapters/http/controllers/practice.controller.js';
import { PrismaPracticeRepository } from '../../adapters/persistence/prisma/prisma-practice.repository.js';
import { CLOCK_PORT, type Clock } from '../../application/ports/clock.port.js';
import {
  PRACTICE_REPOSITORY,
  type PracticeRepository,
} from '../../application/ports/practice.repository.js';
import {
  SENTENCE_CORRECTOR,
  type SentenceCorrector,
} from '../../application/ports/sentence-corrector.port.js';
import {
  USER_WORD_REPOSITORY,
  type UserWordRepository,
} from '../../application/ports/user-word.repository.js';
import { ListPracticeAttemptsUseCase } from '../../application/use-cases/practice/list-practice-attempts.use-case.js';
import { PracticeWordUseCase } from '../../application/use-cases/practice/practice-word.use-case.js';
import { MockSentenceCorrector } from '../ai/mock-sentence-corrector.js';
import type { AppEnv } from '../config/env.validation.js';
import { WordsModule } from './words.module.js';

@Module({
  imports: [WordsModule],
  controllers: [PracticeController],
  providers: [
    { provide: PRACTICE_REPOSITORY, useClass: PrismaPracticeRepository },
    { provide: SENTENCE_CORRECTOR, useClass: MockSentenceCorrector },
    {
      provide: PracticeWordUseCase,
      inject: [
        USER_WORD_REPOSITORY,
        PRACTICE_REPOSITORY,
        SENTENCE_CORRECTOR,
        CLOCK_PORT,
        ConfigService,
      ],
      useFactory: (
        userWordRepo: UserWordRepository,
        practiceRepo: PracticeRepository,
        corrector: SentenceCorrector,
        clock: Clock,
        config: ConfigService<AppEnv, true>,
      ) =>
        new PracticeWordUseCase(userWordRepo, practiceRepo, corrector, clock, {
          dailyUserQuota: config.get('PRACTICE_DAILY_USER_QUOTA', {
            infer: true,
          }),
          dailyGlobalQuota: config.get('PRACTICE_DAILY_GLOBAL_QUOTA', {
            infer: true,
          }),
        }),
    },
    {
      provide: ListPracticeAttemptsUseCase,
      inject: [PRACTICE_REPOSITORY],
      useFactory: (practiceRepo: PracticeRepository) =>
        new ListPracticeAttemptsUseCase(practiceRepo),
    },
  ],
  exports: [PRACTICE_REPOSITORY],
})
export class PracticeModule {}
