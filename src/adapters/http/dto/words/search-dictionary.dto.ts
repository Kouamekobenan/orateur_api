import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SearchDictionaryDto {
  @ApiPropertyOptional({
    description: 'Terme ou fragment recherché',
    example: 'perenniser',
  })
  @IsOptional()
  @IsString({ message: 'Le paramètre q doit être une chaîne.' })
  @MaxLength(100, { message: 'La recherche ne peut pas dépasser 100 caractères.' })
  q?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit doit être un entier.' })
  @Min(1)
  @Max(50)
  limit?: number;
}
