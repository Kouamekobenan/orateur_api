import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class PracticeWordDto {
  @ApiProperty({
    example:
      'Nous devons pérenniser cette méthode de suivi avec l’ensemble des équipes.',
  })
  @IsString({ message: 'La phrase est requise.' })
  @MinLength(10, {
    message: 'Écrivez une phrase complète d’au moins 10 caractères.',
  })
  @MaxLength(600, {
    message: 'La phrase ne peut pas dépasser 600 caractères.',
  })
  sentence: string;
}
