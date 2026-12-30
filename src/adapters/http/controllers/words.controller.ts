import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AddWordUseCase } from '../../../application/use-cases/words/add-word.use-case.js';
import { DeleteWordUseCase } from '../../../application/use-cases/words/delete-word.use-case.js';
import { GetWordUseCase } from '../../../application/use-cases/words/get-word.use-case.js';
import { ListWordsUseCase } from '../../../application/use-cases/words/list-words.use-case.js';
import { SetFavoriteUseCase } from '../../../application/use-cases/words/set-favorite.use-case.js';
import { UpdateWordUseCase } from '../../../application/use-cases/words/update-word.use-case.js';
import type { PaginatedResult } from '../../../domain/value-objects/pagination.vo.js';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../infrastructure/security/current-user.decorator.js';
import { CreateWordDto } from '../dto/words/create-word.dto.js';
import { ListWordsDto } from '../dto/words/list-words.dto.js';
import { UpdateWordDto } from '../dto/words/update-word.dto.js';
import {
  presentUserWord,
  type UserWordResponse,
} from '../presenters/word.presenter.js';

@ApiTags('Mots & Favoris')
@ApiCookieAuth('orateur_access_token')
@Controller('words')
export class WordsController {
  constructor(
    private readonly listWordsUseCase: ListWordsUseCase,
    private readonly addWordUseCase: AddWordUseCase,
    private readonly getWordUseCase: GetWordUseCase,
    private readonly updateWordUseCase: UpdateWordUseCase,
    private readonly deleteWordUseCase: DeleteWordUseCase,
    private readonly setFavoriteUseCase: SetFavoriteUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lister mes mots (filtres, favoris et pagination)',
  })
  @ApiResponse({ status: 200, description: 'Liste paginée des mots' })
  async list(
    @CurrentUser() current: AuthenticatedUser,
    @Query() query: ListWordsDto,
  ): Promise<PaginatedResult<UserWordResponse>> {
    const result = await this.listWordsUseCase.execute(current.userId, {
      search: query.search,
      status: query.status,
      topic: query.topic,
      sourceType: query.sourceType,
      favoriteOnly: query.favorite,
      page: query.page,
      limit: query.limit,
    });
    return {
      items: result.items.map(presentUserWord),
      meta: result.meta,
    };
  }

  @Post()
  @ApiOperation({ summary: 'Ajouter un mot à mon répertoire' })
  @ApiResponse({ status: 201, description: 'Mot ajouté' })
  @ApiResponse({ status: 409, description: 'Mot déjà présent' })
  async create(
    @CurrentUser() current: AuthenticatedUser,
    @Body() dto: CreateWordDto,
  ): Promise<UserWordResponse> {
    const created = await this.addWordUseCase.execute(current.userId, {
      term: dto.term,
      encounteredSentence: dto.encounteredSentence,
      sourceType: dto.sourceType,
      sourceDetail: dto.sourceDetail,
      topic: dto.topic,
      customDefinition: dto.customDefinition,
      partOfSpeech: dto.partOfSpeech,
      register: dto.register,
    });
    return presentUserWord(created);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Afficher la fiche d’un mot de mon répertoire' })
  @ApiResponse({ status: 200, description: 'Fiche du mot' })
  @ApiResponse({ status: 404, description: 'Mot introuvable' })
  async getOne(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<UserWordResponse> {
    const userWord = await this.getWordUseCase.execute(current.userId, id);
    return presentUserWord(userWord);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier la fiche d’un mot de mon répertoire' })
  @ApiResponse({ status: 200, description: 'Fiche mise à jour' })
  async update(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateWordDto,
  ): Promise<UserWordResponse> {
    const updated = await this.updateWordUseCase.execute(current.userId, id, {
      encounteredSentence: dto.encounteredSentence,
      sourceType: dto.sourceType,
      sourceDetail: dto.sourceDetail,
      definition: dto.definition,
      partOfSpeech: dto.partOfSpeech,
      register: dto.register,
      topics: dto.topics,
      synonyms: dto.synonyms,
      antonyms: dto.antonyms,
    });
    return presentUserWord(updated);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retirer un mot de mon répertoire' })
  @ApiResponse({ status: 204, description: 'Mot retiré' })
  async remove(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.deleteWordUseCase.execute(current.userId, id);
  }

  @Put(':id/favorite')
  @ApiOperation({ summary: 'Ajouter un mot aux favoris (idempotent)' })
  @ApiResponse({ status: 200, description: 'Mot marqué en favori' })
  async addFavorite(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<UserWordResponse> {
    const updated = await this.setFavoriteUseCase.execute(
      current.userId,
      id,
      true,
    );
    return presentUserWord(updated);
  }

  @Delete(':id/favorite')
  @ApiOperation({ summary: 'Retirer un mot des favoris (idempotent)' })
  @ApiResponse({ status: 200, description: 'Mot retiré des favoris' })
  async removeFavorite(
    @CurrentUser() current: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<UserWordResponse> {
    const updated = await this.setFavoriteUseCase.execute(
      current.userId,
      id,
      false,
    );
    return presentUserWord(updated);
  }
}
