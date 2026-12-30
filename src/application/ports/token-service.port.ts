import type { UserRole } from '../../domain/entities/user.entity.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export interface TokenService {
  signAccessToken(payload: AccessTokenPayload): string;
  verifyAccessToken(token: string): AccessTokenPayload;
  generateRefreshToken(): string;
  hashRefreshToken(rawToken: string): string;
  getRefreshTokenTtlMs(): number;
}

export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');
