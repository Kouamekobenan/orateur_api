import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MinLength } from 'class-validator';
import type { ReviewRating } from '../../../../domain/entities/session.entity.js';

const RATINGS: ReviewRating[] = ['again', 'hard', 'good', 'easy'];

export class ReviewSessionWordDto {
  @ApiProperty({ description: 'Identifiant du user_word révisé' })
  @IsString({ message: 'userWordId est requis.' })
  @MinLength(1, { message: 'userWordId est requis.' })
  userWordId: string;

  @ApiProperty({
    enum: RATINGS,
    description: 'Note : again (À revoir), hard (Difficile), good (Bien), easy (Facile)',
  })
  @IsIn(RATINGS, {
    message: 'Note invalide (attendu : again, hard, good ou easy).',
  })
  rating: ReviewRating;
}
