import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class CompleteSessionDto {
  @ApiPropertyOptional({
    example: 6,
    description: 'Durée estimée de la séance en minutes',
  })
  @IsOptional()
  @IsInt({ message: 'La durée doit être un entier en minutes.' })
  @Min(1)
  @Max(180)
  durationMinutes?: number;
}
