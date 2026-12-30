import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import {
  type AppEnv,
  validateEnv,
} from './infrastructure/config/env.validation.js';
import { createLoggerConfig } from './infrastructure/logging/logger.config.js';
import { AuthModule } from './infrastructure/modules/auth.module.js';
import { HealthModule } from './infrastructure/modules/health.module.js';
import { PracticeModule } from './infrastructure/modules/practice.module.js';
import { ProgressModule } from './infrastructure/modules/progress.module.js';
import { SessionsModule } from './infrastructure/modules/sessions.module.js';
import { UsersModule } from './infrastructure/modules/users.module.js';
import { WordsModule } from './infrastructure/modules/words.module.js';
import { PrismaModule } from './infrastructure/prisma/prisma.module.js';
import { CsrfGuard } from './infrastructure/security/csrf.guard.js';
import { JwtAuthGuard } from './infrastructure/security/jwt-auth.guard.js';
import { SecurityModule } from './infrastructure/security/security.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) =>
        createLoggerConfig(config),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) => [
        {
          ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
          limit: config.get('THROTTLE_LIMIT', { infer: true }),
        },
      ],
    }),
    PrismaModule,
    SecurityModule,
    HealthModule,
    AuthModule,
    UsersModule,
    WordsModule,
    SessionsModule,
    PracticeModule,
    ProgressModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
  ],
})
export class AppModule {}
