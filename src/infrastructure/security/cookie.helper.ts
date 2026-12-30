import { randomBytes } from 'node:crypto';
import type { Response } from 'express';

export const ACCESS_TOKEN_COOKIE = 'orateur_access_token';
export const REFRESH_TOKEN_COOKIE = 'orateur_refresh_token';
export const CSRF_TOKEN_COOKIE = 'orateur_csrf_token';

export interface CookieConfig {
  secure: boolean;
  accessTtlMs: number;
  refreshTtlMs: number;
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  config: CookieConfig,
): string {
  const csrfToken = randomBytes(32).toString('base64url');

  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    secure: config.secure,
    sameSite: 'lax',
    path: '/',
    maxAge: config.accessTtlMs,
  });

  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    httpOnly: true,
    secure: config.secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: config.refreshTtlMs,
  });

  res.cookie(CSRF_TOKEN_COOKIE, csrfToken, {
    httpOnly: false,
    secure: config.secure,
    sameSite: 'lax',
    path: '/',
    maxAge: config.refreshTtlMs,
  });

  return csrfToken;
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
  });

  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
  });

  res.clearCookie(CSRF_TOKEN_COOKIE, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
  });
}
