import { Injectable } from '@nestjs/common';
import type {
  Preference as PrismaPreference,
  User as PrismaUser,
} from '@prisma/client';
import type {
  CreateUserData,
  UpdateUserProfileData,
  UserRepository,
} from '../../../application/ports/user.repository.js';
import {
  DEFAULT_USER_PREFERENCES,
  type User,
  type Weekday,
} from '../../../domain/entities/user.entity.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';

type PrismaUserWithPrefs = PrismaUser & { preferences: PrismaPreference | null };

function toDomainUser(record: PrismaUserWithPrefs): User {
  return {
    id: record.id,
    email: record.email,
    passwordHash: record.passwordHash,
    name: record.name,
    role: record.role,
    createdAt: record.createdAt,
    preferences: record.preferences
      ? {
          level: record.preferences.level,
          sessionDays: record.preferences.sessionDays as Weekday[],
          topics: record.preferences.themes,
          timezone: record.preferences.timezone,
          themeMode: record.preferences.themeMode,
          onboardingCompleted: record.preferences.onboardingCompleted,
        }
      : { ...DEFAULT_USER_PREFERENCES },
  };
}

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { id },
      include: { preferences: true },
    });
    return record ? toDomainUser(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { email },
      include: { preferences: true },
    });
    return record ? toDomainUser(record) : null;
  }

  async create(data: CreateUserData): Promise<User> {
    const record = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        name: data.name,
        role: data.role,
        preferences: {
          create: {
            level: data.preferences.level,
            sessionDays: data.preferences.sessionDays,
            themes: data.preferences.topics,
            timezone: data.preferences.timezone,
            themeMode: data.preferences.themeMode,
            onboardingCompleted: data.preferences.onboardingCompleted,
          },
        },
      },
      include: { preferences: true },
    });
    return toDomainUser(record);
  }

  async updateProfile(
    userId: string,
    data: UpdateUserProfileData,
  ): Promise<User> {
    const prefs = data.preferences;
    const record = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(prefs
          ? {
              preferences: {
                upsert: {
                  create: {
                    level: prefs.level ?? DEFAULT_USER_PREFERENCES.level,
                    sessionDays:
                      prefs.sessionDays ?? DEFAULT_USER_PREFERENCES.sessionDays,
                    themes: prefs.topics ?? DEFAULT_USER_PREFERENCES.topics,
                    timezone:
                      prefs.timezone ?? DEFAULT_USER_PREFERENCES.timezone,
                    themeMode:
                      prefs.themeMode ?? DEFAULT_USER_PREFERENCES.themeMode,
                    onboardingCompleted:
                      prefs.onboardingCompleted ??
                      DEFAULT_USER_PREFERENCES.onboardingCompleted,
                  },
                  update: {
                    ...(prefs.level !== undefined ? { level: prefs.level } : {}),
                    ...(prefs.sessionDays !== undefined
                      ? { sessionDays: prefs.sessionDays }
                      : {}),
                    ...(prefs.topics !== undefined
                      ? { themes: prefs.topics }
                      : {}),
                    ...(prefs.timezone !== undefined
                      ? { timezone: prefs.timezone }
                      : {}),
                    ...(prefs.themeMode !== undefined
                      ? { themeMode: prefs.themeMode }
                      : {}),
                    ...(prefs.onboardingCompleted !== undefined
                      ? { onboardingCompleted: prefs.onboardingCompleted }
                      : {}),
                  },
                },
              },
            }
          : {}),
      },
      include: { preferences: true },
    });
    return toDomainUser(record);
  }

  async deleteById(userId: string): Promise<void> {
    await this.prisma.user.delete({ where: { id: userId } });
  }
}
