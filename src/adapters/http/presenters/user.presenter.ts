import type { User } from '../../../domain/entities/user.entity.js';
import { formatDateInTimezone } from '../../../domain/rules/timezone-date.rule.js';

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  createdAt: string;
  preferences: {
    level: User['preferences']['level'];
    sessionDays: User['preferences']['sessionDays'];
    topics: User['preferences']['topics'];
    timezone: string;
    themeMode: User['preferences']['themeMode'];
    onboardingCompleted: boolean;
  };
  dailyCorrectionQuota: number;
  dailyCorrectionsUsed: number;
  lastCorrectionDate: string;
}

export function presentUser(
  user: User,
  options: {
    dailyCorrectionQuota?: number;
    dailyCorrectionsUsed?: number;
    now?: Date;
  } = {},
): UserResponse {
  const now = options.now ?? new Date();
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    preferences: {
      level: user.preferences.level,
      sessionDays: user.preferences.sessionDays,
      topics: user.preferences.topics,
      timezone: user.preferences.timezone,
      themeMode: user.preferences.themeMode,
      onboardingCompleted: user.preferences.onboardingCompleted,
    },
    dailyCorrectionQuota: options.dailyCorrectionQuota ?? 10,
    dailyCorrectionsUsed: options.dailyCorrectionsUsed ?? 0,
    lastCorrectionDate: formatDateInTimezone(now, user.preferences.timezone),
  };
}
