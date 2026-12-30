import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ListPracticeAttemptsUseCase } from '../../../application/use-cases/practice/list-practice-attempts.use-case.js';
import { PracticeWordUseCase } from '../../../application/use-cases/practice/practice-word.use-case.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import { PracticeWordDto } from '../dto/practice/practice-word.dto.js';
import {
  presentPracticeAttempt,
  type PracticeAttemptResponse,
} from '../presenters/practice.presenter.js';

@ApiTags('Mise en pratique')
@ApiCookieAuth('orateur_access_token')
@Controller()
export class PracticeController {
  constructor(
    private readonly practiceWordUseCase: PracticeWordUseCase,
    private readonly listPracticeAttemptsUseCase: ListPracticeAttemptsUseCase,
  ) {}

  @Post('words/:id/practice')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Soumettre une phrase pour un mot et recevoir une correction',
  })
  @ApiResponse({ status: 200, description: 'Correction retournée' })
  @ApiResponse({
    status: 429,
    description: 'Quota atteint (la phrase reste conservée)',
  })
  @ApiResponse({
    status: 503,
    description: 'Service indisponible (la phrase reste conservée)',
  })
  async practiceWord(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') userWordId: string,
    @Body() dto: PracticeWordDto,
  ): Promise<PracticeAttemptResponse> {
    const attempt = await this.practiceWordUseCase.execute(current.userId, {
      userWordId,
      sentence: dto.sentence,
    });
    return presentPracticeAttempt(attempt);
  }

  @Get('practice/attempts')
  @ApiOperation({ summary: 'Historique récent des phrases pratiquées' })
  @ApiResponse({ status: 200, description: 'Liste des tentatives récentes' })
  async listAttempts(
    @CurrentUser() current: AuthenticatedUser,
    @Query('limit') limitRaw?: string,
  ): Promise<{ items: PracticeAttemptResponse[] }> {
    const parsedLimit = limitRaw ? Number.parseInt(limitRaw, 10) : 20;
    const attempts = await this.listPracticeAttemptsUseCase.execute(
      current.userId,
      Number.isNaN(parsedLimit) ? 20 : parsedLimit,
    );
    return { items: attempts.map(presentPracticeAttempt) };
  }
}
