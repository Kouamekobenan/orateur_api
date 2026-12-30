import { Injectable } from '@nestjs/common';
import type { Prisma, UserWord as PrismaUserWord } from '@prisma/client';
import type {
  CreateUserWordData,
  UpdateUserWordData,
  UserWordFilter,
  UserWordRepository,
} from '../../../application/ports/user-word.repository.js';
import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import { normalizeFrenchTerm } from '../../../domain/entities/word.entity.js';
import type { ReviewSchedule } from '../../../domain/value-objects/fsrs-state.vo.js';
import {
  buildPaginatedResult,
  type PaginatedResult,
  type PaginationParams,
} from '../../../domain/value-objects/pagination.vo.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import {
  toDomainWord,
  WORD_FULL_INCLUDE,
  type PrismaWordFull,
} from './prisma-word.repository.js';

type PrismaUserWordWithWord = PrismaUserWord & { word: PrismaWordFull };

const USER_WORD_INCLUDE = {
  word: { include: WORD_FULL_INCLUDE },
};

export function toDomainUserWord(record: PrismaUserWordWithWord): UserWord {
  return {
    id: record.id,
    userId: record.userId,
    wordId: record.wordId,
    word: toDomainWord(record.word),
    status: record.status,
    isFavorite: record.isFavorite,
    isCustom: record.isCustom,
    encounteredSentence: record.contextSentence,
    sourceType: record.sourceType,
    sourceDetail: record.contextSource,
    schedule: record.fsrsState as unknown as ReviewSchedule,
    dueAt: record.dueAt,
    practiceCount: record.practiceCount,
    lastPracticedAt: record.lastPracticedAt,
    addedAt: record.addedAt,
  };
}

@Injectable()
export class PrismaUserWordRepository implements UserWordRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPaginatedByUser(
    userId: string,
    filter: UserWordFilter,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<UserWord>> {
    const where: Prisma.UserWordWhereInput = { userId };

    if (filter.status && filter.status !== 'tous') {
      where.status = filter.status;
    }
    if (filter.sourceType && filter.sourceType !== 'tous') {
      where.sourceType = filter.sourceType;
    }
    if (filter.favoriteOnly) {
      where.isFavorite = true;
    }
    if (filter.topic && filter.topic !== 'tous') {
      where.word = {
        themes: { some: { theme: filter.topic } },
      };
    }
    if (filter.search) {
      const normalized = normalizeFrenchTerm(filter.search);
      where.OR = [
        { word: { normalizedLemma: { contains: normalized } } },
        {
          word: {
            definitions: {
              some: { text: { contains: filter.search, mode: 'insensitive' } },
            },
          },
        },
        { contextSentence: { contains: filter.search, mode: 'insensitive' } },
        {
          word: {
            relations: {
              some: { value: { contains: filter.search, mode: 'insensitive' } },
            },
          },
        },
      ];
    }

    const skip = (pagination.page - 1) * pagination.limit;
    const [records, total] = await this.prisma.$transaction([
      this.prisma.userWord.findMany({
        where,
        include: USER_WORD_INCLUDE,
        orderBy: { addedAt: 'desc' },
        skip,
        take: pagination.limit,
      }),
      this.prisma.userWord.count({ where }),
    ]);

    return buildPaginatedResult(
      records.map(toDomainUserWord),
      total,
      pagination,
    );
  }

  async findAllByUser(userId: string): Promise<UserWord[]> {
    const records = await this.prisma.userWord.findMany({
      where: { userId },
      include: USER_WORD_INCLUDE,
      orderBy: { addedAt: 'desc' },
    });
    return records.map(toDomainUserWord);
  }

  async findByIdForUser(
    userId: string,
    userWordId: string,
  ): Promise<UserWord | null> {
    const record = await this.prisma.userWord.findFirst({
      where: { id: userWordId, userId },
      include: USER_WORD_INCLUDE,
    });
    return record ? toDomainUserWord(record) : null;
  }

  async findByUserAndNormalizedLemma(
    userId: string,
    normalizedLemma: string,
  ): Promise<UserWord | null> {
    const record = await this.prisma.userWord.findFirst({
      where: {
        userId,
        word: { normalizedLemma },
      },
      include: USER_WORD_INCLUDE,
    });
    return record ? toDomainUserWord(record) : null;
  }

  async create(data: CreateUserWordData): Promise<UserWord> {
    const record = await this.prisma.userWord.create({
      data: {
        userId: data.userId,
        wordId: data.wordId,
        status: data.status,
        isFavorite: data.isFavorite,
        isCustom: data.isCustom,
        contextSentence: data.encounteredSentence,
        sourceType: data.sourceType,
        contextSource: data.sourceDetail,
        fsrsState: data.schedule as unknown as Prisma.InputJsonValue,
        dueAt: data.dueAt,
      },
      include: USER_WORD_INCLUDE,
    });
    return toDomainUserWord(record);
  }

  async update(
    userWordId: string,
    data: UpdateUserWordData,
  ): Promise<UserWord> {
    const record = await this.prisma.userWord.update({
      where: { id: userWordId },
      data: {
        ...(data.encounteredSentence !== undefined
          ? { contextSentence: data.encounteredSentence }
          : {}),
        ...(data.sourceType !== undefined
          ? { sourceType: data.sourceType }
          : {}),
        ...(data.sourceDetail !== undefined
          ? { contextSource: data.sourceDetail }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.schedule !== undefined
          ? { fsrsState: data.schedule as unknown as Prisma.InputJsonValue }
          : {}),
        ...(data.dueAt !== undefined ? { dueAt: data.dueAt } : {}),
        ...(data.practiceCount !== undefined
          ? { practiceCount: data.practiceCount }
          : {}),
        ...(data.lastPracticedAt !== undefined
          ? { lastPracticedAt: data.lastPracticedAt }
          : {}),
      },
      include: USER_WORD_INCLUDE,
    });
    return toDomainUserWord(record);
  }

  async setFavorite(
    userId: string,
    userWordId: string,
    isFavorite: boolean,
  ): Promise<UserWord | null> {
    const existing = await this.prisma.userWord.findFirst({
      where: { id: userWordId, userId },
      select: { id: true },
    });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.userWord.update({
      where: { id: existing.id },
      data: { isFavorite },
      include: USER_WORD_INCLUDE,
    });
    return toDomainUserWord(updated);
  }

  async deleteForUser(userId: string, userWordId: string): Promise<boolean> {
    const result = await this.prisma.userWord.deleteMany({
      where: { id: userWordId, userId },
    });
    return result.count > 0;
  }
}
