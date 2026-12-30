import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'claire.martin@entreprise.fr' })
  @IsEmail({}, { message: 'Veuillez fournir une adresse e-mail valide.' })
  email: string;

  @ApiProperty({ example: 'MotDePasseSolide!2026' })
  @IsString({ message: 'Le mot de passe est requis.' })
  @MinLength(1, { message: 'Le mot de passe est requis.' })
  password: string;
}
