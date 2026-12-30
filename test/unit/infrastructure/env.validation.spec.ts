import { validateEnv } from '../../../src/infrastructure/config/env.validation.js';

describe('validateEnv', () => {
  it('applique les valeurs par défaut en développement', () => {
    const env = validateEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.CORS_ORIGIN).toBe('http://localhost:3000');
    expect(env.COOKIE_SECURE).toBe(false);
    expect(env.PRACTICE_DAILY_USER_QUOTA).toBe(10);
  });

  it('refuse de démarrer en production sans DATABASE_URL', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it('refuse des secrets JWT trop courts en production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@host:5432/db',
        JWT_SECRET: 'court',
        JWT_REFRESH_SECRET: 'court',
      }),
    ).toThrow(/32 caractères/);
  });

  it('active COOKIE_SECURE par défaut en production', () => {
    const env = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db',
      JWT_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
    });
    expect(env.COOKIE_SECURE).toBe(true);
  });
});
