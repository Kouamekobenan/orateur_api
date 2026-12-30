import { Injectable } from '@nestjs/common';
import type {
  Definition as PrismaDefinition,
  Example as PrismaExample,
  Word as PrismaWord,
  WordRelation as PrismaWordRelation,
  WordTheme as PrismaWordTheme,
} from '@prisma/client';
import type {
  CreatePrivateWordData,
  UpdatePrivateWordData,
  WordRepository,
} from '../../../application/ports/word.repository.js';
import type {
  ProficiencyLevel,
  ThemeTopic,
} from '../../../domain/entities/user.entity.js';
import type { Word } from '../../../domain/entities/word.entity.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';

export type PrismaWordFull = PrismaWord & {
  definitions: PrismaDefinition[];
  examples: PrismaExample[];
  relations: PrismaWordRelation[];
  themes: PrismaWordTheme[];
};

export const WORD_FULL_INCLUDE = {
  definitions: { orderBy: { position: 'asc' as const } },
  examples: true,
  relations: true,
  themes: true,
};

export function toDomainWord(record: PrismaWordFull): Word {
  return {
    id: record.id,
    lemma: record.lemma,
    normalizedLemma: record.normalizedLemma,
    partOfSpeech: record.partOfSpeech,
    register: record.register,
    level: record.level,
    frequency: record.frequency,
    source: record.source,
    licence: record.licence,
    isPublished: record.isPublished,
    createdBy: record.createdBy,
    definitions: record.definitions.map((d) => ({
      id: d.id,
      text: d.text,
      position: d.position,
    })),
    examples: record.examples.map((e) => ({
      id: e.id,
      text: e.text,
      source: e.source,
      licence: e.licence,
      author: e.author,
    })),
    synonyms: record.relations
      .filter((r) => r.type === 'synonyme')
      .map((r) => r.value),
    antonyms: record.relations
      .filter((r) => r.type === 'antonyme')
      .map((r) => r.value),
    topics: record.themes.map((t) => t.theme),
  };
}

@Injectable()
export class PrismaWordRepository implements WordRepository {
  constructor(private readonly prisma: PrismaService) {}

  async searchDictionary(
    normalizedQuery: string,
    userId: string,
    limit: number,
  ): Promise<Word[]> {
    const records = await this.prisma.word.findMany({
      where: {
        AND: [
          {
            OR: [
              { createdBy: null, isPublished: true },
              { createdBy: userId },
            ],
          },
          {
            OR: [
              { normalizedLemma: { startsWith: normalizedQuery } },
              { normalizedLemma: { contains: normalizedQuery } },
              {
                definitions: {
                  some: {
                    text: { contains: normalizedQuery, mode: 'insensitive' },
                  },
                },
              },
            ],
          },
        ],
      },
      include: WORD_FULL_INCLUDE,
      orderBy: [{ normalizedLemma: 'asc' }],
      take: limit,
    });

    return records.map(toDomainWord);
  }

  async findPublicByNormalizedLemma(
    normalizedLemma: string,
  ): Promise<Word | null> {
    const record = await this.prisma.word.findFirst({
      where: {
        normalizedLemma,
        createdBy: null,
        isPublished: true,
      },
      include: WORD_FULL_INCLUDE,
    });
    return record ? toDomainWord(record) : null;
  }

  async findById(id: string): Promise<Word | null> {
    const record = await this.prisma.word.findUnique({
      where: { id },
      include: WORD_FULL_INCLUDE,
    });
    return record ? toDomainWord(record) : null;
  }

  async createPrivateWord(data: CreatePrivateWordData): Promise<Word> {
    const record = await this.prisma.word.create({
      data: {
        lemma: data.lemma,
        normalizedLemma: data.normalizedLemma,
        partOfSpeech: data.partOfSpeech,
        register: data.register,
        isPublished: false,
        createdBy: data.createdBy,
        definitions: {
          create: [{ text: data.definition, position: 0 }],
        },
        ...(data.exampleSentence
          ? {
              examples: {
                create: [{ text: data.exampleSentence, source: 'utilisateur' }],
              },
            }
          : {}),
        themes: {
          create: data.topics.map((theme) => ({ theme })),
        },
      },
      include: WORD_FULL_INCLUDE,
    });
    return toDomainWord(record);
  }

  async updatePrivateWord(
    wordId: string,
    data: UpdatePrivateWordData,
  ): Promise<Word> {
    const record = await this.prisma.$transaction(async (tx) => {
      if (data.definition !== undefined) {
        const firstDef = await tx.definition.findFirst({
          where: { wordId },
          orderBy: { position: 'asc' },
        });
        if (firstDef) {
          await tx.definition.update({
            where: { id: firstDef.id },
            data: { text: data.definition },
          });
        } else {
          await tx.definition.create({
            data: { wordId, text: data.definition, position: 0 },
          });
        }
      }

      if (data.topics !== undefined) {
        await tx.wordTheme.deleteMany({ where: { wordId } });
        if (data.topics.length > 0) {
          await tx.wordTheme.createMany({
            data: data.topics.map((theme) => ({ wordId, theme })),
            skipDuplicates: true,
          });
        }
      }

      if (data.synonyms !== undefined) {
        await tx.wordRelation.deleteMany({
          where: { wordId, type: 'synonyme' },
        });
        if (data.synonyms.length > 0) {
          await tx.wordRelation.createMany({
            data: data.synonyms.map((value) => ({
              wordId,
              type: 'synonyme' as const,
              value,
            })),
            skipDuplicates: true,
          });
        }
      }

      if (data.antonyms !== undefined) {
        await tx.wordRelation.deleteMany({
          where: { wordId, type: 'antonyme' },
        });
        if (data.antonyms.length > 0) {
          await tx.wordRelation.createMany({
            data: data.antonyms.map((value) => ({
              wordId,
              type: 'antonyme' as const,
              value,
            })),
            skipDuplicates: true,
          });
        }
      }

      return tx.word.update({
        where: { id: wordId },
        data: {
          ...(data.partOfSpeech !== undefined
            ? { partOfSpeech: data.partOfSpeech }
            : {}),
          ...(data.register !== undefined ? { register: data.register } : {}),
        },
        include: WORD_FULL_INCLUDE,
      });
    });

    return toDomainWord(record);
  }

  async findCatalogCandidatesForUser(
    userId: string,
    level: ProficiencyLevel,
    topics: ThemeTopic[],
    limit: number,
  ): Promise<Word[]> {
    const records = await this.prisma.word.findMany({
      where: {
        createdBy: null,
        isPublished: true,
        userWords: { none: { userId } },
        ...(topics.length > 0
          ? { themes: { some: { theme: { in: topics } } } }
          : {}),
        OR: [{ level }, { level: null }],
      },
      include: WORD_FULL_INCLUDE,
      orderBy: [{ frequency: 'desc' }, { createdAt: 'asc' }],
      take: limit,
    });

    if (records.length >= limit) {
      return records.map(toDomainWord);
    }

    // Compléter avec d'autres mots du catalogue si le filtre strict retourne moins que demandé
    const alreadyIds = records.map((r) => r.id);
    const fallback = await this.prisma.word.findMany({
      where: {
        createdBy: null,
        isPublished: true,
        id: { notIn: alreadyIds },
        userWords: { none: { userId } },
      },
      include: WORD_FULL_INCLUDE,
      orderBy: [{ frequency: 'desc' }, { createdAt: 'asc' }],
      take: limit - records.length,
    });

    return [...records, ...fallback].map(toDomainWord);
  }
}
