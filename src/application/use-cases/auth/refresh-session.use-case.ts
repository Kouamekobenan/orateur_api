import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { Clock } from '../../ports/clock.port.js';
import type { RefreshTokenRepository } from '../../ports/refresh-token.repository.js';
import type { TokenService } from '../../ports/token-service.port.js';
import type { UserRepository } from '../../ports/user.repository.js';
import type { AuthSessionResult } from './register.use-case.js';

export class RefreshSessionUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly tokenService: TokenService,
    private readonly clock: Clock,
  ) {}

  async execute(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Jeton de renouvellement manquant.',
      );
    }

    const now = this.clock.now();
    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await this.refreshTokenRepository.findByTokenHash(tokenHash);

    if (!stored) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Session expirée ou invalide. Veuillez vous reconnecter.',
      );
    }

    // Détection de réutilisation d'un jeton déjà révoqué : révocation globale par sécurité
    if (stored.revokedAt !== null) {
      await this.refreshTokenRepository.revokeAllForUser(stored.userId, now);
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Jeton de renouvellement déjà utilisé. Toutes les sessions ont été révoquées.',
      );
    }

    if (stored.expiresAt.getTime() <= now.getTime()) {
      await this.refreshTokenRepository.revokeById(stored.id, now);
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Session expirée. Veuillez vous reconnecter.',
      );
    }

    const user = await this.userRepository.findById(stored.userId);
    if (!user) {
      await this.refreshTokenRepository.revokeById(stored.id, now);
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Compte introuvable.',
      );
    }

    // Rotation : révocation de l'ancien jeton + émission d'une nouvelle paire
    await this.refreshTokenRepository.revokeById(stored.id, now);

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role,
    });
    const newRefreshToken = this.tokenService.generateRefreshToken();
    const newTokenHash = this.tokenService.hashRefreshToken(newRefreshToken);
    const expiresAt = new Date(
      now.getTime() + this.tokenService.getRefreshTokenTtlMs(),
    );

    await this.refreshTokenRepository.create({
      userId: user.id,
      tokenHash: newTokenHash,
      expiresAt,
    });

    return {
      user,
      accessToken,
      refreshToken: newRefreshToken,
    };
  }
}
