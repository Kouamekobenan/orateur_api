import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SearchDictionaryUseCase } from '../../../application/use-cases/words/search-dictionary.use-case.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import { SearchDictionaryDto } from '../dto/words/search-dictionary.dto.js';
import { presentWord, type WordResponse } from '../presenters/word.presenter.js';

@ApiTags('Dictionnaire')
@ApiCookieAuth('orateur_access_token')
@Controller('dictionary')
export class DictionaryController {
  constructor(
    private readonly searchDictionaryUseCase: SearchDictionaryUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Rechercher des mots dans le dictionnaire' })
  @ApiResponse({ status: 200, description: 'Résultats de recherche' })
  async search(
    @CurrentUser() current: AuthenticatedUser,
    @Query() query: SearchDictionaryDto,
  ): Promise<{ items: WordResponse[] }> {
    const words = await this.searchDictionaryUseCase.execute(
      current.userId,
      query.q ?? '',
      query.limit,
    );
    return { items: words.map(presentWord) };
  }
}
