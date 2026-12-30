import {
  REQUIRED_SESSION_DAYS_COUNT,
  type ProficiencyLevel,
  type ThemeMode,
  type ThemeTopic,
  type User,
  type Weekday,
} from '../../../domain/entities/user.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import { isValidIanaTimezone } from '../../../domain/rules/timezone-date.rule.js';
import type {
  UpdateUserProfileData,
  UserRepository,
} from '../../ports/user.repository.js';

export interface UpdateMeInput {
  name?: string;
  level?: ProficiencyLevel;
  sessionDays?: Weekday[];
  topics?: ThemeTopic[];
  timezone?: string;
  themeMode?: ThemeMode;
  onboardingCompleted?: boolean;
}

export class UpdateMeUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(userId: string, input: UpdateMeInput): Promise<User> {
    const existing = await this.userRepository.findById(userId);
    if (!existing) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Utilisateur introuvable.');
    }

    const updateData: UpdateUserProfileData = {};

    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'Le nom doit contenir au moins 2 caractères.',
        );
      }
      updateData.name = trimmed;
    }

    const prefUpdate: UpdateUserProfileData['preferences'] = {};

    if (input.level !== undefined) {
      prefUpdate.level = input.level;
    }

    if (input.sessionDays !== undefined) {
      const uniqueDays = Array.from(new Set(input.sessionDays));
      if (uniqueDays.length !== REQUIRED_SESSION_DAYS_COUNT) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          `Veuillez sélectionner exactement ${REQUIRED_SESSION_DAYS_COUNT} jours de séance distincts par semaine.`,
        );
      }
      if (uniqueDays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'Les jours de séance doivent être compris entre 0 (dimanche) et 6 (samedi).',
        );
      }
      prefUpdate.sessionDays = uniqueDays as Weekday[];
    }

    if (input.topics !== undefined) {
      const uniqueTopics = Array.from(new Set(input.topics));
      if (uniqueTopics.length === 0) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'Veuillez sélectionner au moins un thème professionnel.',
        );
      }
      prefUpdate.topics = uniqueTopics;
    }

    if (input.timezone !== undefined) {
      if (!isValidIanaTimezone(input.timezone)) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'Le fuseau horaire fourni est invalide (format IANA attendu, ex. Europe/Paris).',
        );
      }
      prefUpdate.timezone = input.timezone;
    }

    if (input.themeMode !== undefined) {
      prefUpdate.themeMode = input.themeMode;
    }

    if (input.onboardingCompleted !== undefined) {
      prefUpdate.onboardingCompleted = input.onboardingCompleted;
    }

    if (Object.keys(prefUpdate).length > 0) {
      updateData.preferences = prefUpdate;
    }

    return this.userRepository.updateProfile(userId, updateData);
  }
}
