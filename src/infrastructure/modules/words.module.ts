import { Module } from '@nestjs/common';
import { DictionaryController } from '../../adapters/http/controllers/dictionary.controller.js';
import { WordsController } from '../../adapters/http/controllers/words.controller.js';
import { PrismaUserWordRepository } from '../../adapters/persistence/prisma/prisma-user-word.repository.js';
import { PrismaWordRepository } from '../../adapters/persistence/prisma/prisma-word.repository.js';
import { CLOCK_PORT, type Clock } from '../../application/ports/clock.port.js';
import {
  USER_WORD_REPOSITORY,
  type UserWordRepository,
} from '../../application/ports/user-word.repository.js';
import {
  WORD_REPOSITORY,
  type WordRepository,
} from '../../application/ports/word.repository.js';
import { AddWordUseCase } from '../../application/use-cases/words/add-word.use-case.js';
import { DeleteWordUseCase } from '../../application/use-cases/words/delete-word.use-case.js';
import { GetWordUseCase } from '../../application/use-cases/words/get-word.use-case.js';
import { ListWordsUseCase } from '../../application/use-cases/words/list-words.use-case.js';
import { SearchDictionaryUseCase } from '../../application/use-cases/words/search-dictionary.use-case.js';
import { SetFavoriteUseCase } from '../../application/use-cases/words/set-favorite.use-case.js';
import { UpdateWordUseCase } from '../../application/use-cases/words/update-word.use-case.js';

@Module({
  controllers: [DictionaryController, WordsController],
  providers: [
    { provide: WORD_REPOSITORY, useClass: PrismaWordRepository },
    { provide: USER_WORD_REPOSITORY, useClass: PrismaUserWordRepository },
    {
      provide: SearchDictionaryUseCase,
      inject: [WORD_REPOSITORY],
      useFactory: (wordRepo: WordRepository) =>
        new SearchDictionaryUseCase(wordRepo),
    },
    {
      provide: ListWordsUseCase,
      inject: [USER_WORD_REPOSITORY],
      useFactory: (userWordRepo: UserWordRepository) =>
        new ListWordsUseCase(userWordRepo),
    },
    {
      provide: AddWordUseCase,
      inject: [WORD_REPOSITORY, USER_WORD_REPOSITORY, CLOCK_PORT],
      useFactory: (
        wordRepo: WordRepository,
        userWordRepo: UserWordRepository,
        clock: Clock,
      ) => new AddWordUseCase(wordRepo, userWordRepo, clock),
    },
    {
      provide: GetWordUseCase,
      inject: [USER_WORD_REPOSITORY],
      useFactory: (userWordRepo: UserWordRepository) =>
        new GetWordUseCase(userWordRepo),
    },
    {
      provide: UpdateWordUseCase,
      inject: [USER_WORD_REPOSITORY, WORD_REPOSITORY],
      useFactory: (
        userWordRepo: UserWordRepository,
        wordRepo: WordRepository,
      ) => new UpdateWordUseCase(userWordRepo, wordRepo),
    },
    {
      provide: DeleteWordUseCase,
      inject: [USER_WORD_REPOSITORY],
      useFactory: (userWordRepo: UserWordRepository) =>
        new DeleteWordUseCase(userWordRepo),
    },
    {
      provide: SetFavoriteUseCase,
      inject: [USER_WORD_REPOSITORY],
      useFactory: (userWordRepo: UserWordRepository) =>
        new SetFavoriteUseCase(userWordRepo),
    },
  ],
  exports: [WORD_REPOSITORY, USER_WORD_REPOSITORY],
})
export class WordsModule {}
