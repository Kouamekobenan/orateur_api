import { timingSafeEqual } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { DomainError } from '../../domain/errors/domain.error.js';
import { ErrorCode } from '../../domain/errors/error-codes.js';
import {
  ACCESS_TOKEN_COOKIE,
  CSRF_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from './cookie.helper.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

type RequestWithCookies = Request & {
  cookies?: Record<string, string | undefined>;
};

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithCookies>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const hasAuthCookie =
      Boolean(req.cookies?.[ACCESS_TOKEN_COOKIE]) ||
      Boolean(req.cookies?.[REFRESH_TOKEN_COOKIE]);

    // Si le client n'utilise pas de cookie d'authentification (ex. Bearer header), CSRF cookie ne s'applique pas
    if (!hasAuthCookie) {
      return true;
    }

    const csrfCookie = req.cookies?.[CSRF_TOKEN_COOKIE];
    const csrfHeaderRaw = req.headers['x-csrf-token'];
    const csrfHeader =
      typeof csrfHeaderRaw === 'string' ? csrfHeaderRaw.trim() : '';

    if (!csrfCookie || !csrfHeader) {
      throw new DomainError(
        ErrorCode.CSRF_INVALID,
        'Jeton CSRF manquant ou invalide.',
      );
    }

    const cookieBuf = Buffer.from(csrfCookie, 'utf8');
    const headerBuf = Buffer.from(csrfHeader, 'utf8');

    if (
      cookieBuf.length !== headerBuf.length ||
      !timingSafeEqual(cookieBuf, headerBuf)
    ) {
      throw new DomainError(
        ErrorCode.CSRF_INVALID,
        'Jeton CSRF manquant ou invalide.',
      );
    }

    return true;
  }
}
