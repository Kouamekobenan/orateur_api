import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GetDashboardUseCase } from '../../../application/use-cases/progress/get-dashboard.use-case.js';
import { GetProgressUseCase } from '../../../application/use-cases/progress/get-progress.use-case.js';
import type { ProgressStats } from '../../../domain/rules/progress-stats.rule.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import {
  presentSession,
  type SessionResponse,
} from '../presenters/session.presenter.js';

export interface ProgressResponse {
  stats: ProgressStats;
  recentSessions: SessionResponse[];
  nextSessionDate: string;
  completedSessionToday: boolean;
}

export interface DashboardResponse extends ProgressResponse {
  dueReviewsCount: number;
  newWordsAvailableCount: number;
  favoritesCount: number;
}

@ApiTags('Suivi & Progrès')
@ApiCookieAuth('orateur_access_token')
@Controller()
export class ProgressController {
  constructor(
    private readonly getDashboardUseCase: GetDashboardUseCase,
    private readonly getProgressUseCase: GetProgressUseCase,
  ) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Données agrégées du tableau de bord' })
  @ApiResponse({ status: 200, description: 'Tableau de bord utilisateur' })
  async getDashboard(
    @CurrentUser() current: AuthenticatedUser,
  ): Promise<DashboardResponse> {
    const data = await this.getDashboardUseCase.execute(current.userId);
    return {
      stats: data.stats,
      recentSessions: data.recentSessions.map(presentSession),
      nextSessionDate: data.nextSessionDate,
      completedSessionToday: data.completedSessionToday,
      dueReviewsCount: data.dueReviewsCount,
      newWordsAvailableCount: data.newWordsAvailableCount,
      favoritesCount: data.favoritesCount,
    };
  }

  @Get('progress')
  @ApiOperation({ summary: 'Statistiques de progression et régularité' })
  @ApiResponse({ status: 200, description: 'Progrès utilisateur' })
  async getProgress(
    @CurrentUser() current: AuthenticatedUser,
  ): Promise<ProgressResponse> {
    const data = await this.getProgressUseCase.execute(current.userId);
    return {
      stats: data.stats,
      recentSessions: data.recentSessions.map(presentSession),
      nextSessionDate: data.nextSessionDate,
      completedSessionToday: data.completedSessionToday,
    };
  }
}
