import { Injectable } from '@nestjs/common';
import type {
  Review as PrismaReview,
  Session as PrismaSession,
  SessionItem as PrismaSessionItem,
  UserWord as PrismaUserWord,
} from '@prisma/client';
import type {
  AddSessionReviewData,
  CreateSessionData,
  SessionRepository,
} from '../../../application/ports/session.repository.js';
import type {
  LearningSession,
  SessionReview,
} from '../../../domain/entities/session.entity.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import { toDomainUserWord } from './prisma-user-word.repository.js';
import {
  WORD_FULL_INCLUDE,
  type PrismaWordFull,
} from './prisma-word.repository.js';

type PrismaSessionFull = PrismaSession & {
  items: (PrismaSessionItem & {
    userWord: PrismaUserWord & { word: PrismaWordFull };
  })[];
  reviews: (PrismaReview & {
    userWord: { word: { lemma: string } };
  })[];
};

const SESSION_INCLUDE = {
  items: {
    orderBy: { position: 'asc' as const },
    include: {
      userWord: {
        include: { word: { include: WORD_FULL_INCLUDE } },
      },
    },
  },
  reviews: {
    orderBy: { reviewedAt: 'asc' as const },
    include: {
      userWord: {
        select: { word: { select: { lemma: true } } },
      },
    },
  },
};

function toDomainSession(record: PrismaSessionFull): LearningSession {
  return {
    id: record.id,
    userId: record.userId,
    date: record.date,
    durationMinutes: record.durationMinutes,
    completedAt: record.completedAt,
    createdAt: record.createdAt,
    items: record.items.map((item) => ({
      sessionId: item.sessionId,
      userWordId: item.userWordId,
      type: item.type,
      position: item.position,
      userWord: toDomainUserWord(item.userWord),
    })),
    reviews: record.reviews.map((rev) => ({
      id: rev.id,
      sessionId: rev.sessionId,
      userWordId: rev.userWordId,
      term: rev.userWord.word.lemma,
      rating: rev.rating,
      reviewedAt: rev.reviewedAt,
    })),
  };
}

@Injectable()
export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserAndDate(
    userId: string,
    date: string,
  ): Promise<LearningSession | null> {
    const record = await this.prisma.session.findUnique({
      where: { userId_date: { userId, date } },
      include: SESSION_INCLUDE,
    });
    return record ? toDomainSession(record) : null;
  }

  async findByIdForUser(
    userId: string,
    sessionId: string,
  ): Promise<LearningSession | null> {
    const record = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      include: SESSION_INCLUDE,
    });
    return record ? toDomainSession(record) : null;
  }

  async findCompletedByUser(userId: string): Promise<LearningSession[]> {
    const records = await this.prisma.session.findMany({
      where: { userId, completedAt: { not: null } },
      include: SESSION_INCLUDE,
      orderBy: { completedAt: 'desc' },
    });
    return records.map(toDomainSession);
  }

  async createSession(data: CreateSessionData): Promise<LearningSession> {
    const record = await this.prisma.session.create({
      data: {
        userId: data.userId,
        date: data.date,
        items: {
          create: data.items.map((item) => ({
            userWordId: item.userWordId,
            type: item.type,
            position: item.position,
          })),
        },
      },
      include: SESSION_INCLUDE,
    });
    return toDomainSession(record);
  }

  async addItemsToSession(
    sessionId: string,
    items: CreateSessionData['items'],
  ): Promise<LearningSession> {
    if (items.length > 0) {
      await this.prisma.sessionItem.createMany({
        data: items.map((item) => ({
          sessionId,
          userWordId: item.userWordId,
          type: item.type,
          position: item.position,
        })),
        skipDuplicates: true,
      });
    }
    const record = await this.prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
      include: SESSION_INCLUDE,
    });
    return toDomainSession(record);
  }

  async addReview(data: AddSessionReviewData): Promise<SessionReview> {
    const rev = await this.prisma.review.create({
      data: {
        sessionId: data.sessionId,
        userWordId: data.userWordId,
        rating: data.rating,
        reviewedAt: data.reviewedAt,
      },
      include: {
        userWord: {
          select: { word: { select: { lemma: true } } },
        },
      },
    });
    return {
      id: rev.id,
      sessionId: rev.sessionId,
      userWordId: rev.userWordId,
      term: rev.userWord.word.lemma,
      rating: rev.rating,
      reviewedAt: rev.reviewedAt,
    };
  }

  async completeSession(
    sessionId: string,
    durationMinutes: number,
    completedAt: Date,
  ): Promise<LearningSession> {
    const record = await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        durationMinutes,
        completedAt,
      },
      include: SESSION_INCLUDE,
    });
    return toDomainSession(record);
  }
}
