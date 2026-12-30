import { normalizeEmail } from '../../../domain/entities/user.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { Clock } from '../../ports/clock.port.js';
import type { PasswordHasher } from '../../ports/password-hasher.port.js';
import type { RefreshTokenRepository } from '../../ports/refresh-token.repository.js';
import type { TokenService } from '../../ports/token-service.port.js';
import type { UserRepository } from '../../ports/user.repository.js';
import type { AuthSessionResult } from './register.use-case.js';

export interface LoginInput {
  email: string;
  password: string;
}

export class LoginUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly clock: Clock,
  ) {}

  async execute(input: LoginInput): Promise<AuthSessionResult> {
    const email = normalizeEmail(input.email);
    const user = await this.userRepository.findByEmail(email);

    if (!user) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Identifiants invalides.',
      );
    }

    const isValid = await this.passwordHasher.verify(
      user.passwordHash,
      input.password,
    );
    if (!isValid) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Identifiants invalides.',
      );
    }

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
