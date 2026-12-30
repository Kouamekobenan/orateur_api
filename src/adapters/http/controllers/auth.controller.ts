import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { LoginUseCase } from '../../../application/use-cases/auth/login.use-case.js';
import { LogoutUseCase } from '../../../application/use-cases/auth/logout.use-case.js';
import { RefreshSessionUseCase } from '../../../application/use-cases/auth/refresh-session.use-case.js';
import { RegisterUseCase } from '../../../application/use-cases/auth/register.use-case.js';
import type { AppEnv } from '../../../infrastructure/config/env.validation.js';
import {
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
} from '../../../infrastructure/security/cookie.helper.js';
import { Public } from '../../../infrastructure/security/public.decorator.js';
import { LoginDto } from '../dto/auth/login.dto.js';
import { RegisterDto } from '../dto/auth/register.dto.js';
import { presentUser, type UserResponse } from '../presenters/user.presenter.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

type RequestWithCookies = Request & {
  cookies?: Record<string, string | undefined>;
};

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
  private readonly cookieSecure: boolean;
  private readonly refreshTtlMs: number;
  private readonly dailyQuota: number;

  constructor(
    private readonly registerUseCase: RegisterUseCase,
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    config: ConfigService<AppEnv, true>,
  ) {
    this.cookieSecure = config.get('COOKIE_SECURE', { infer: true });
    this.refreshTtlMs =
      config.get('JWT_REFRESH_EXPIRES_DAYS', { infer: true }) *
      24 *
      60 *
      60 *
      1000;
    this.dailyQuota = config.get('PRACTICE_DAILY_USER_QUOTA', { infer: true });
  }

  @Public()
  @Post('register')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Inscription d’un nouvel utilisateur' })
  @ApiResponse({ status: 201, description: 'Compte créé et session ouverte' })
  @ApiResponse({ status: 409, description: 'Adresse e-mail déjà utilisée' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse; csrfToken: string }> {
    const session = await this.registerUseCase.execute({
      name: dto.name,
      email: dto.email,
      password: dto.password,
    });

    const csrfToken = setAuthCookies(
      res,
      session.accessToken,
      session.refreshToken,
      {
        secure: this.cookieSecure,
        accessTtlMs: FIFTEEN_MINUTES_MS,
        refreshTtlMs: this.refreshTtlMs,
      },
    );

    return {
      user: presentUser(session.user, {
        dailyCorrectionQuota: this.dailyQuota,
      }),
      csrfToken,
    };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @ApiOperation({ summary: 'Connexion par e-mail et mot de passe' })
  @ApiResponse({ status: 200, description: 'Connexion réussie' })
  @ApiResponse({ status: 401, description: 'Identifiants invalides' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse; csrfToken: string }> {
    const session = await this.loginUseCase.execute({
      email: dto.email,
      password: dto.password,
    });

    const csrfToken = setAuthCookies(
      res,
      session.accessToken,
      session.refreshToken,
      {
        secure: this.cookieSecure,
        accessTtlMs: FIFTEEN_MINUTES_MS,
        refreshTtlMs: this.refreshTtlMs,
      },
    );

    return {
      user: presentUser(session.user, {
        dailyCorrectionQuota: this.dailyQuota,
      }),
      csrfToken,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @ApiOperation({
    summary: 'Renouvellement des jetons avec rotation du refresh token',
  })
  @ApiResponse({ status: 200, description: 'Session renouvelée' })
  @ApiResponse({ status: 401, description: 'Jeton invalide ou expiré' })
  async refresh(
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse; csrfToken: string }> {
    const rawRefresh = req.cookies?.[REFRESH_TOKEN_COOKIE];
    const session = await this.refreshSessionUseCase.execute(rawRefresh);

    const csrfToken = setAuthCookies(
      res,
      session.accessToken,
      session.refreshToken,
      {
        secure: this.cookieSecure,
        accessTtlMs: FIFTEEN_MINUTES_MS,
        refreshTtlMs: this.refreshTtlMs,
      },
    );

    return {
      user: presentUser(session.user, {
        dailyCorrectionQuota: this.dailyQuota,
      }),
      csrfToken,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Déconnexion et révocation du jeton de renouvellement' })
  @ApiResponse({ status: 204, description: 'Déconnecté' })
  async logout(
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const rawRefresh = req.cookies?.[REFRESH_TOKEN_COOKIE];
    await this.logoutUseCase.execute(rawRefresh);
    clearAuthCookies(res, this.cookieSecure);
  }
}
