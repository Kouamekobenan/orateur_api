import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Claire Martin', description: 'Nom complet' })
  @IsString({ message: 'Le nom doit être une chaîne de caractères.' })
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères.' })
  @MaxLength(80, { message: 'Le nom ne peut pas dépasser 80 caractères.' })
  name: string;

  @ApiProperty({ example: 'claire.martin@entreprise.fr' })
  @IsEmail({}, { message: 'Veuillez fournir une adresse e-mail valide.' })
  @MaxLength(160, { message: 'L’adresse e-mail est trop longue.' })
  email: string;

  @ApiProperty({ example: 'MotDePasseSolide!2026', minLength: 8 })
  @IsString({ message: 'Le mot de passe doit être une chaîne de caractères.' })
  @MinLength(8, {
    message: 'Le mot de passe doit contenir au moins 8 caractères.',
  })
  @MaxLength(128, {
    message: 'Le mot de passe ne peut pas dépasser 128 caractères.',
  })
  password: string;
}
