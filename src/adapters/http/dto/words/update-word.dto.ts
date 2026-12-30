import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { ThemeTopic } from '../../../../domain/entities/user.entity.js';
import type {
  WordRegister,
  WordSourceType,
} from '../../../../domain/entities/word.entity.js';

const SOURCES: WordSourceType[] = ['ouvrage', 'video', 'autre', 'catalogue'];
const TOPICS: ThemeTopic[] = ['reunion', 'expose', 'negociation', 'entretien'];
const REGISTERS: WordRegister[] = ['courant', 'soutenu', 'formel'];

export class UpdateWordDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(5, {
    message: 'La phrase de contexte doit contenir au moins 5 caractères.',
  })
  @MaxLength(500)
  encounteredSentence?: string;

  @ApiPropertyOptional({ enum: SOURCES })
  @IsOptional()
  @IsIn(SOURCES, { message: 'Type de source invalide.' })
  sourceType?: WordSourceType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  sourceDetail?: string;

  @ApiPropertyOptional({
    description: 'Modifiable uniquement pour les mots privés créés par l’utilisateur',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(600)
  definition?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  partOfSpeech?: string;

  @ApiPropertyOptional({ enum: REGISTERS })
  @IsOptional()
  @IsIn(REGISTERS)
  register?: WordRegister;

  @ApiPropertyOptional({ enum: TOPICS, isArray: true })
  @IsOptional()
  @IsArray()
  @IsIn(TOPICS, { each: true })
  topics?: ThemeTopic[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  synonyms?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  antonyms?: string[];
}
