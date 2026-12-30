import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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

export class CreateWordDto {
  @ApiProperty({ example: 'Corroborer' })
  @IsString({ message: 'Le mot est requis.' })
  @MinLength(2, { message: 'Le mot doit contenir au moins 2 caractères.' })
  @MaxLength(80, { message: 'Le mot ne peut pas dépasser 80 caractères.' })
  term: string;

  @ApiProperty({
    example: 'Ces nouveaux indicateurs corroborent notre analyse du trimestre.',
  })
  @IsString({ message: 'La phrase de contexte est requise.' })
  @MinLength(5, {
    message: 'La phrase de contexte doit contenir au moins 5 caractères.',
  })
  @MaxLength(500, {
    message: 'La phrase de contexte ne peut pas dépasser 500 caractères.',
  })
  encounteredSentence: string;

  @ApiProperty({ enum: SOURCES, example: 'ouvrage' })
  @IsIn(SOURCES, { message: 'Type de source invalide.' })
  sourceType: WordSourceType;

  @ApiPropertyOptional({ example: 'Harvard Business Review, mars 2026' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  sourceDetail?: string;

  @ApiPropertyOptional({ enum: TOPICS })
  @IsOptional()
  @IsIn(TOPICS, { message: 'Thème invalide.' })
  topic?: ThemeTopic;

  @ApiPropertyOptional({
    description: 'Définition personnalisée si le mot est absent du dictionnaire',
  })
  @IsOptional()
  @IsString()
  @MaxLength(600)
  customDefinition?: string;

  @ApiPropertyOptional({ example: 'verbe transitif' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  partOfSpeech?: string;

  @ApiPropertyOptional({ enum: REGISTERS })
  @IsOptional()
  @IsIn(REGISTERS, { message: 'Registre invalide.' })
  register?: WordRegister;
}
