import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type {
  ProficiencyLevel,
  ThemeMode,
  ThemeTopic,
  Weekday,
} from '../../../../domain/entities/user.entity.js';

const LEVELS: ProficiencyLevel[] = ['bts_etudiant', 'professionnel', 'cadre'];
const TOPICS: ThemeTopic[] = ['reunion', 'expose', 'negociation', 'entretien'];
const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'Claire Martin' })
  @IsOptional()
  @IsString({ message: 'Le nom doit être une chaîne de caractères.' })
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères.' })
  @MaxLength(80, { message: 'Le nom ne peut pas dépasser 80 caractères.' })
  name?: string;

  @ApiPropertyOptional({ enum: LEVELS })
  @IsOptional()
  @IsIn(LEVELS, { message: 'Niveau invalide.' })
  level?: ProficiencyLevel;

  @ApiPropertyOptional({
    example: [1, 3, 5],
    description: 'Exactement 3 jours (0 = dimanche .. 6 = samedi)',
  })
  @IsOptional()
  @IsArray({ message: 'Les jours de séance doivent être un tableau.' })
  @ArrayMinSize(3, { message: 'Sélectionnez exactement 3 jours de séance.' })
  @ArrayMaxSize(3, { message: 'Sélectionnez exactement 3 jours de séance.' })
  @IsInt({ each: true, message: 'Chaque jour doit être un entier.' })
  @Min(0, { each: true, message: 'Jour invalide (0 à 6).' })
  @Max(6, { each: true, message: 'Jour invalide (0 à 6).' })
  sessionDays?: Weekday[];

  @ApiPropertyOptional({ enum: TOPICS, isArray: true })
  @IsOptional()
  @IsArray({ message: 'Les thèmes doivent être un tableau.' })
  @ArrayMinSize(1, { message: 'Sélectionnez au moins un thème professionnel.' })
  @IsIn(TOPICS, { each: true, message: 'Thème professionnel invalide.' })
  topics?: ThemeTopic[];

  @ApiPropertyOptional({
    enum: TOPICS,
    isArray: true,
    description: 'Alias accepté pour topics',
  })
  @IsOptional()
  @IsArray({ message: 'Les thèmes doivent être un tableau.' })
  @ArrayMinSize(1, { message: 'Sélectionnez au moins un thème professionnel.' })
  @IsIn(TOPICS, { each: true, message: 'Thème professionnel invalide.' })
  themes?: ThemeTopic[];

  @ApiPropertyOptional({ example: 'Europe/Paris' })
  @IsOptional()
  @IsString({ message: 'Le fuseau horaire doit être une chaîne IANA valide.' })
  timezone?: string;

  @ApiPropertyOptional({ enum: THEME_MODES })
  @IsOptional()
  @IsIn(THEME_MODES, { message: 'Mode de thème invalide.' })
  themeMode?: ThemeMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: 'onboardingCompleted doit être un booléen.' })
  onboardingCompleted?: boolean;
}
