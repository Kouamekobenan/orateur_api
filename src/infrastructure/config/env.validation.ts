export interface AppEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_DAYS: number;
  CORS_ORIGIN: string;
  COOKIE_SECURE: boolean;
  THROTTLE_TTL_MS: number;
  THROTTLE_LIMIT: number;
  AI_PROVIDER: 'mock' | 'ai';
  AI_API_KEY: string;
  PRACTICE_DAILY_USER_QUOTA: number;
  PRACTICE_DAILY_GLOBAL_QUOTA: number;
  LOG_LEVEL: string;
}

function parseIntWithDefault(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function parseBoolWithDefault(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return fallback;
}

function parseStringWithDefault(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback;
}

export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const nodeEnvRaw = parseStringWithDefault(raw.NODE_ENV, 'development');
  const nodeEnv: AppEnv['NODE_ENV'] =
    nodeEnvRaw === 'production' || nodeEnvRaw === 'test'
      ? nodeEnvRaw
      : 'development';

  const isProd = nodeEnv === 'production';

  const databaseUrl = parseStringWithDefault(raw.DATABASE_URL, '');
  if (isProd && databaseUrl.trim().length === 0) {
    throw new Error(
      'Variable d’environnement DATABASE_URL obligatoire en production.',
    );
  }

  const jwtSecret = parseStringWithDefault(
    raw.JWT_SECRET,
    isProd ? '' : 'dev-only-jwt-access-secret-do-not-use-in-production',
  );
  const jwtRefreshSecret = parseStringWithDefault(
    raw.JWT_REFRESH_SECRET,
    isProd ? '' : 'dev-only-jwt-refresh-secret-do-not-use-in-production',
  );

  if (isProd && (jwtSecret.length < 32 || jwtRefreshSecret.length < 32)) {
    throw new Error(
      'JWT_SECRET et JWT_REFRESH_SECRET doivent contenir au moins 32 caractères en production.',
    );
  }

  const aiProviderRaw = parseStringWithDefault(raw.AI_PROVIDER, 'mock').toLowerCase();
  const aiProvider: AppEnv['AI_PROVIDER'] =
    aiProviderRaw === 'ai' ? 'ai' : 'mock';

  return {
    NODE_ENV: nodeEnv,
    PORT: parseIntWithDefault(raw.PORT, 3001),
    DATABASE_URL:
      databaseUrl ||
      'postgresql://orateur:orateur_dev_password@localhost:5432/orateur?schema=orateur',
    JWT_SECRET: jwtSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_ACCESS_EXPIRES_IN: parseStringWithDefault(raw.JWT_ACCESS_EXPIRES_IN, '15m'),
    JWT_REFRESH_EXPIRES_DAYS: parseIntWithDefault(
      raw.JWT_REFRESH_EXPIRES_DAYS,
      30,
    ),
    CORS_ORIGIN: parseStringWithDefault(raw.CORS_ORIGIN, 'http://localhost:3000'),
    COOKIE_SECURE: parseBoolWithDefault(raw.COOKIE_SECURE, isProd),
    THROTTLE_TTL_MS: parseIntWithDefault(raw.THROTTLE_TTL_MS, 60_000),
    THROTTLE_LIMIT: parseIntWithDefault(raw.THROTTLE_LIMIT, 120),
    AI_PROVIDER: aiProvider,
    AI_API_KEY: parseStringWithDefault(raw.AI_API_KEY, ''),
    PRACTICE_DAILY_USER_QUOTA: parseIntWithDefault(
      raw.PRACTICE_DAILY_USER_QUOTA,
      10,
    ),
    PRACTICE_DAILY_GLOBAL_QUOTA: parseIntWithDefault(
      raw.PRACTICE_DAILY_GLOBAL_QUOTA,
      1000,
    ),
    LOG_LEVEL: parseStringWithDefault(
      raw.LOG_LEVEL,
      nodeEnv === 'test' ? 'silent' : 'info',
    ),
  };
}
