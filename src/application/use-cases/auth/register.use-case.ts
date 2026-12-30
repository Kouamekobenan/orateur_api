import {
  DEFAULT_USER_PREFERENCES,
  normalizeEmail,
  type User,
} from '../../../domain/entities/user.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { Clock } from '../../ports/clock.port.js';
import type { PasswordHasher } from '../../ports/password-hasher.port.js';
import type { RefreshTokenRepository } from '../../ports/refresh-token.repository.js';
import type { TokenService } from '../../ports/token-service.port.js';
import type { UserRepository } from '../../ports/user.repository.js';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthSessionResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export class RegisterUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly clock: Clock,
  ) {}

  async execute(input: RegisterInput): Promise<AuthSessionResult> {
    const name = input.name.trim();
    if (name.length < 2) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'Le nom doit contenir au moins 2 caractères.',
      );
    }

    if (input.password.length < 8) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'Le mot de passe doit contenir au moins 8 caractères.',
      );
    }

    const email = normalizeEmail(input.email);
    const existing = await this.userRepository.findByEmail(email);
    if (existing) {
      throw new DomainError(
        ErrorCode.CONFLICT,
        'Un compte existe déjà avec cette adresse e-mail.',
      );
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = await this.userRepository.create({
      email,
      passwordHash,
      name,
      role: 'USER',
      preferences: { ...DEFAULT_USER_PREFERENCES },
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role,
    });
    const refreshToken = this.tokenService.generateRefreshToken();
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    const expiresAt = new Date(
      this.clock.now().getTime() + this.tokenService.getRefreshTokenTtlMs(),
    );

    await this.refreshTokenRepository.create({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    return { user, accessToken, refreshToken };
  }
}
