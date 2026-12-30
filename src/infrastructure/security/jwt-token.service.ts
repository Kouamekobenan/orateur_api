import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type {
  AccessTokenPayload,
  TokenService,
} from '../../application/ports/token-service.port.js';
import { DomainError } from '../../domain/errors/domain.error.js';
import { ErrorCode } from '../../domain/errors/error-codes.js';
import type { AppEnv } from '../config/env.validation.js';

@Injectable()
export class JwtTokenService implements TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessExpiresIn: SignOptions['expiresIn'];
  private readonly refreshTtlMs: number;

  constructor(config: ConfigService<AppEnv, true>) {
    this.accessSecret = config.get('JWT_SECRET', { infer: true });
    this.refreshSecret = config.get('JWT_REFRESH_SECRET', { infer: true });
    this.accessExpiresIn = config.get('JWT_ACCESS_EXPIRES_IN', {
      infer: true,
    }) as SignOptions['expiresIn'];
    const refreshDays = config.get('JWT_REFRESH_EXPIRES_DAYS', { infer: true });
    this.refreshTtlMs = refreshDays * 24 * 60 * 60 * 1000;
  }

  signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.accessSecret, {
      algorithm: 'HS256',
      expiresIn: this.accessExpiresIn,
    });
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.accessSecret, {
        algorithms: ['HS256'],
      });
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        (decoded.role !== 'USER' && decoded.role !== 'ADMIN')
      ) {
        throw new DomainError(
          ErrorCode.UNAUTHORIZED,
          'Jeton d’accès invalide.',
        );
      }
      return {
        sub: decoded.sub,
        role: decoded.role,
      };
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Jeton d’accès expiré ou invalide.',
      );
    }
  }

  generateRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  hashRefreshToken(rawToken: string): string {
    return createHash('sha256')
      .update(`${rawToken}:${this.refreshSecret}`)
      .digest('hex');
  }

  getRefreshTokenTtlMs(): number {
    return this.refreshTtlMs;
  }
}
