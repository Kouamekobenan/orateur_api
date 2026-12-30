export type UserRole = 'USER' | 'ADMIN';

export type ProficiencyLevel = 'bts_etudiant' | 'professionnel' | 'cadre';

export type ThemeTopic = 'reunion' | 'expose' | 'negociation' | 'entretien';

export type ThemeMode = 'system' | 'light' | 'dark';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const REQUIRED_SESSION_DAYS_COUNT = 3;

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  level: 'professionnel',
  sessionDays: [1, 3, 5],
  topics: ['reunion', 'expose'],
  timezone: 'Europe/Paris',
  themeMode: 'system',
  onboardingCompleted: false,
};

export interface UserPreferences {
  level: ProficiencyLevel;
  sessionDays: Weekday[];
  topics: ThemeTopic[];
  timezone: string;
  themeMode: ThemeMode;
  onboardingCompleted: boolean;
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: Date;
  preferences: UserPreferences;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
