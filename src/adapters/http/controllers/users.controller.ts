import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { DeleteMeUseCase } from '../../../application/use-cases/users/delete-me.use-case.js';
import { GetMeUseCase } from '../../../application/use-cases/users/get-me.use-case.js';
import { UpdateMeUseCase } from '../../../application/use-cases/users/update-me.use-case.js';
import type { AppEnv } from '../../../infrastructure/config/env.validation.js';
import { clearAuthCookies } from '../../../infrastructure/security/cookie.helper.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import { UpdateMeDto } from '../dto/users/update-me.dto.js';
import { presentUser, type UserResponse } from '../presenters/user.presenter.js';

@ApiTags('Profil')
@ApiCookieAuth('orateur_access_token')
@Controller('me')
export class UsersController {
  private readonly cookieSecure: boolean;
  private readonly dailyQuota: number;

  constructor(
    private readonly getMeUseCase: GetMeUseCase,
    private readonly updateMeUseCase: UpdateMeUseCase,
    private readonly deleteMeUseCase: DeleteMeUseCase,
    config: ConfigService<AppEnv, true>,
  ) {
    this.cookieSecure = config.get('COOKIE_SECURE', { infer: true });
    this.dailyQuota = config.get('PRACTICE_DAILY_USER_QUOTA', { infer: true });
  }

  @Get()
  @ApiOperation({ summary: 'Récupérer le profil et les préférences de l’utilisateur connecté' })
  @ApiResponse({ status: 200, description: 'Profil utilisateur' })
  async getMe(@CurrentUser() current: AuthenticatedUser): Promise<UserResponse> {
    const user = await this.getMeUseCase.execute(current.userId);
    return presentUser(user, { dailyCorrectionQuota: this.dailyQuota });
  }

  @Patch()
  @ApiOperation({ summary: 'Mettre à jour le profil et les préférences' })
  @ApiResponse({ status: 200, description: 'Profil mis à jour' })
  async updateMe(
    @CurrentUser() current: AuthenticatedUser,
    @Body() dto: UpdateMeDto,
  ): Promise<UserResponse> {
    const user = await this.updateMeUseCase.execute(current.userId, {
      name: dto.name,
      level: dto.level,
      sessionDays: dto.sessionDays,
      topics: dto.topics ?? dto.themes,
      timezone: dto.timezone,
      themeMode: dto.themeMode,
      onboardingCompleted: dto.onboardingCompleted,
    });
    return presentUser(user, { dailyCorrectionQuota: this.dailyQuota });
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer le compte et toutes les données associées' })
  @ApiResponse({ status: 204, description: 'Compte supprimé' })
  async deleteMe(
    @CurrentUser() current: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.deleteMeUseCase.execute(current.userId);
    clearAuthCookies(res, this.cookieSecure);
  }
}
