import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../application/ports/token-service.port.js';
import { DomainError } from '../../domain/errors/domain.error.js';
import { ErrorCode } from '../../domain/errors/error-codes.js';
import { ACCESS_TOKEN_COOKIE } from './cookie.helper.js';
import type { AuthenticatedUser } from './current-user.decorator.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

type RequestWithUser = Request & {
  user?: AuthenticatedUser;
  cookies?: Record<string, string | undefined>;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractToken(req);

    if (!token) {
      throw new DomainError(
        ErrorCode.UNAUTHORIZED,
        'Authentification requise pour accéder à cette ressource.',
      );
    }

    const payload = this.tokenService.verifyAccessToken(token);
    req.user = {
      userId: payload.sub,
      role: payload.role,
    };

    return true;
  }

  private extractToken(req: RequestWithUser): string | null {
    const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE];
    if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      return cookieToken;
    }

    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }

    return null;
  }
}
