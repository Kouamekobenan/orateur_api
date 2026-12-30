import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { ThemeTopic } from '../../../../domain/entities/user.entity.js';
import type {
  WordSourceType,
  WordStatus,
} from '../../../../domain/entities/word.entity.js';

const STATUSES = ['nouveau', 'en_cours', 'maitrise', 'tous'] as const;
const TOPICS = ['reunion', 'expose', 'negociation', 'entretien', 'tous'] as const;
const SOURCES = ['ouvrage', 'video', 'autre', 'catalogue', 'tous'] as const;

export class ListWordsDto {
  @ApiPropertyOptional({ description: 'Recherche plein texte' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES, { message: 'Statut de filtre invalide.' })
  status?: WordStatus | 'tous';

  @ApiPropertyOptional({ enum: TOPICS })
  @IsOptional()
  @IsIn(TOPICS, { message: 'Thème de filtre invalide.' })
  topic?: ThemeTopic | 'tous';

  @ApiPropertyOptional({ enum: SOURCES })
  @IsOptional()
  @IsIn(SOURCES, { message: 'Type de source invalide.' })
  sourceType?: WordSourceType | 'tous';

  @ApiPropertyOptional({
    description: 'Filtrer uniquement les favoris (favorite=true)',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  favorite?: boolean;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
