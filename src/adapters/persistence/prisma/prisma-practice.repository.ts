import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CreatePracticeAttemptData,
  PracticeRepository,
} from '../../../application/ports/practice.repository.js';
import type {
  PracticeAttempt,
  SentenceFeedback,
} from '../../../domain/entities/practice.entity.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';

@Injectable()
export class PrismaPracticeRepository implements PracticeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createAttempt(
    data: CreatePracticeAttemptData,
  ): Promise<PracticeAttempt> {
    const record = await this.prisma.practiceAttempt.create({
      data: {
        userId: data.userId,
        userWordId: data.userWordId,
        sentence: data.sentence,
        feedback:
          data.feedback === null
            ? undefined
            : (data.feedback as unknown as Prisma.InputJsonValue),
        isCorrect: data.isCorrect,
        createdAt: data.createdAt,
      },
      include: {
        userWord: {
          select: { word: { select: { lemma: true } } },
        },
      },
    });

    return {
      id: record.id,
      userId: record.userId,
      userWordId: record.userWordId,
      term: record.userWord.word.lemma,
      sentence: record.sentence,
      feedback: (record.feedback as unknown as SentenceFeedback | null) ?? null,
      isCorrect: record.isCorrect,
      createdAt: record.createdAt,
    };
  }

  async findByUser(userId: string, limit = 20): Promise<PracticeAttempt[]> {
    const records = await this.prisma.practiceAttempt.findMany({
      where: { userId },
      include: {
        userWord: {
          select: { word: { select: { lemma: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return records.map((record) => ({
      id: record.id,
      userId: record.userId,
      userWordId: record.userWordId,
      term: record.userWord.word.lemma,
      sentence: record.sentence,
      feedback: (record.feedback as unknown as SentenceFeedback | null) ?? null,
      isCorrect: record.isCorrect,
      createdAt: record.createdAt,
    }));
  }

  async countUserEvaluatedSince(userId: string, since: Date): Promise<number> {
    return this.prisma.practiceAttempt.count({
      where: {
        userId,
        createdAt: { gte: since },
        isCorrect: { not: null },
      },
    });
  }

  async countGlobalEvaluatedSince(since: Date): Promise<number> {
    return this.prisma.practiceAttempt.count({
      where: {
        createdAt: { gte: since },
        isCorrect: { not: null },
      },
    });
  }

  async findCorrectlyPracticedWordIds(userId: string): Promise<Set<string>> {
    const rows = await this.prisma.practiceAttempt.findMany({
      where: { userId, isCorrect: true },
      distinct: ['userWordId'],
      select: { userWordId: true },
    });
    return new Set(rows.map((r) => r.userWordId));
  }
}
