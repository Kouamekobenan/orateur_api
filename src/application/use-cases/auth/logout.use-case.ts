import type { Clock } from '../../ports/clock.port.js';
import type { RefreshTokenRepository } from '../../ports/refresh-token.repository.js';
import type { TokenService } from '../../ports/token-service.port.js';

export class LogoutUseCase {
  constructor(
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly tokenService: TokenService,
    private readonly clock: Clock,
  ) {}

  async execute(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken || rawRefreshToken.trim().length === 0) {
      return;
    }

    const tokenHash = this.tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await this.refreshTokenRepository.findByTokenHash(tokenHash);
    if (stored && stored.revokedAt === null) {
      await this.refreshTokenRepository.revokeById(stored.id, this.clock.now());
    }
  }
}
