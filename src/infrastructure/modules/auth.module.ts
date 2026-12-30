import { Module } from '@nestjs/common';
import { AuthController } from '../../adapters/http/controllers/auth.controller.js';
import { PrismaRefreshTokenRepository } from '../../adapters/persistence/prisma/prisma-refresh-token.repository.js';
import { PrismaUserRepository } from '../../adapters/persistence/prisma/prisma-user.repository.js';
import { CLOCK_PORT, type Clock } from '../../application/ports/clock.port.js';
import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '../../application/ports/password-hasher.port.js';
import {
  REFRESH_TOKEN_REPOSITORY,
  type RefreshTokenRepository,
} from '../../application/ports/refresh-token.repository.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../application/ports/token-service.port.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../application/ports/user.repository.js';
import { LoginUseCase } from '../../application/use-cases/auth/login.use-case.js';
import { LogoutUseCase } from '../../application/use-cases/auth/logout.use-case.js';
import { RefreshSessionUseCase } from '../../application/use-cases/auth/refresh-session.use-case.js';
import { RegisterUseCase } from '../../application/use-cases/auth/register.use-case.js';

@Module({
  controllers: [AuthController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    {
      provide: REFRESH_TOKEN_REPOSITORY,
      useClass: PrismaRefreshTokenRepository,
    },
    {
      provide: RegisterUseCase,
      inject: [
        USER_REPOSITORY,
        REFRESH_TOKEN_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepo: UserRepository,
        refreshRepo: RefreshTokenRepository,
        hasher: PasswordHasher,
        tokenService: TokenService,
        clock: Clock,
      ) =>
        new RegisterUseCase(userRepo, refreshRepo, hasher, tokenService, clock),
    },
    {
      provide: LoginUseCase,
      inject: [
        USER_REPOSITORY,
        REFRESH_TOKEN_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_SERVICE,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepo: UserRepository,
        refreshRepo: RefreshTokenRepository,
        hasher: PasswordHasher,
        tokenService: TokenService,
        clock: Clock,
      ) => new LoginUseCase(userRepo, refreshRepo, hasher, tokenService, clock),
    },
    {
      provide: RefreshSessionUseCase,
      inject: [
        USER_REPOSITORY,
        REFRESH_TOKEN_REPOSITORY,
        TOKEN_SERVICE,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepo: UserRepository,
        refreshRepo: RefreshTokenRepository,
        tokenService: TokenService,
        clock: Clock,
      ) =>
        new RefreshSessionUseCase(userRepo, refreshRepo, tokenService, clock),
    },
    {
      provide: LogoutUseCase,
      inject: [REFRESH_TOKEN_REPOSITORY, TOKEN_SERVICE, CLOCK_PORT],
      useFactory: (
        refreshRepo: RefreshTokenRepository,
        tokenService: TokenService,
        clock: Clock,
      ) => new LogoutUseCase(refreshRepo, tokenService, clock),
    },
  ],
  exports: [USER_REPOSITORY, REFRESH_TOKEN_REPOSITORY],
})
export class AuthModule {}
