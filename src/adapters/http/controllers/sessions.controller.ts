import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompleteSessionUseCase } from '../../../application/use-cases/sessions/complete-session.use-case.js';
import { GetTodaySessionUseCase } from '../../../application/use-cases/sessions/get-today-session.use-case.js';
import { ReviewSessionWordUseCase } from '../../../application/use-cases/sessions/review-session-word.use-case.js';
import type { ReviewRating } from '../../../domain/entities/session.entity.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import { CompleteSessionDto } from '../dto/sessions/complete-session.dto.js';
import { ReviewSessionWordDto } from '../dto/sessions/review-word.dto.js';
import {
  presentSession,
  presentSessionReview,
  type SessionResponse,
  type SessionReviewResponse,
} from '../presenters/session.presenter.js';
import {
  presentUserWord,
  type UserWordResponse,
} from '../presenters/word.presenter.js';

@ApiTags('Séances & Révision')
@ApiCookieAuth('orateur_access_token')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly getTodaySessionUseCase: GetTodaySessionUseCase,
    private readonly reviewSessionWordUseCase: ReviewSessionWordUseCase,
    private readonly completeSessionUseCase: CompleteSessionUseCase,
  ) {}

  @Get('today')
  @ApiOperation({
    summary: 'Récupérer (ou créer) la séance du jour selon le fuseau horaire',
  })
  @ApiResponse({ status: 200, description: 'Séance du jour' })
  async getToday(
    @CurrentUser() current: AuthenticatedUser,
  ): Promise<SessionResponse> {
    const session = await this.getTodaySessionUseCase.execute(current.userId);
    return presentSession(session);
  }

  @Post(':id/reviews')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Noter une révision et recalculer la prochaine échéance FSRS',
  })
  @ApiResponse({ status: 200, description: 'Révision enregistrée' })
  async reviewWord(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') sessionId: string,
    @Body() dto: ReviewSessionWordDto,
  ): Promise<{
    userWord: UserWordResponse;
    review: SessionReviewResponse;
    nextIntervals: Record<ReviewRating, string>;
  }> {
    const result = await this.reviewSessionWordUseCase.execute(current.userId, {
      sessionId,
      userWordId: dto.userWordId,
      rating: dto.rating,
    });

    return {
      userWord: presentUserWord(result.userWord),
      review: presentSessionReview(result.review),
      nextIntervals: result.nextIntervals,
    };
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Terminer la séance du jour' })
  @ApiResponse({ status: 200, description: 'Séance clôturée' })
  async complete(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') sessionId: string,
    @Body() dto: CompleteSessionDto,
  ): Promise<SessionResponse> {
    const session = await this.completeSessionUseCase.execute(current.userId, {
      sessionId,
      durationMinutes: dto.durationMinutes,
    });
    return presentSession(session);
  }
}
