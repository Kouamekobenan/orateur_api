import { Module } from '@nestjs/common';
import { UsersController } from '../../adapters/http/controllers/users.controller.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository.js';
import { DeleteMeUseCase } from '../../application/use-cases/users/delete-me.use-case.js';
import { GetMeUseCase } from '../../application/use-cases/users/get-me.use-case.js';
import { UpdateMeUseCase } from '../../application/use-cases/users/update-me.use-case.js';
import { AuthModule } from './auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [
    {
      provide: GetMeUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (userRepo: UserRepository) => new GetMeUseCase(userRepo),
    },
    {
      provide: UpdateMeUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (userRepo: UserRepository) => new UpdateMeUseCase(userRepo),
    },
    {
      provide: DeleteMeUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (userRepo: UserRepository) => new DeleteMeUseCase(userRepo),
    },
  ],
})
export class UsersModule {}
