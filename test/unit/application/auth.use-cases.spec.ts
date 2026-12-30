import type { Clock } from '../../../src/application/ports/clock.port.js';
import type { PasswordHasher } from '../../../src/application/ports/password-hasher.port.js';
import type {
  CreateRefreshTokenData,
  RefreshTokenRepository,
} from '../../../src/application/ports/refresh-token.repository.js';
import type {
  AccessTokenPayload,
  TokenService,
} from '../../../src/application/ports/token-service.port.js';
import type {
  CreateUserData,
  UpdateUserProfileData,
  UserRepository,
} from '../../../src/application/ports/user.repository.js';
import { LoginUseCase } from '../../../src/application/use-cases/auth/login.use-case.js';
import { LogoutUseCase } from '../../../src/application/use-cases/auth/logout.use-case.js';
import { RefreshSessionUseCase } from '../../../src/application/use-cases/auth/refresh-session.use-case.js';
import { RegisterUseCase } from '../../../src/application/use-cases/auth/register.use-case.js';
import type { RefreshTokenRecord } from '../../../src/domain/entities/refresh-token.entity.js';
import type { User } from '../../../src/domain/entities/user.entity.js';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';

class InMemoryUserRepo implements UserRepository {
  users: User[] = [];

  async findById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async create(data: CreateUserData): Promise<User> {
    const user: User = {
      id: `user-${this.users.length + 1}`,
      email: data.email,
      passwordHash: data.passwordHash,
      name: data.name,
      role: data.role,
      createdAt: new Date('2026-12-30T10:00:00.000Z'),
      preferences: { ...data.preferences },
    };
    this.users.push(user);
    return user;
  }

  async updateProfile(
    userId: string,
    data: UpdateUserProfileData,
  ): Promise<User> {
    const idx = this.users.findIndex((u) => u.id === userId);
    const current = this.users[idx];
    const updated: User = {
      ...current,
      name: data.name ?? current.name,
      preferences: { ...current.preferences, ...data.preferences },
    };
    this.users[idx] = updated;
    return updated;
  }

  async deleteById(userId: string): Promise<void> {
    this.users = this.users.filter((u) => u.id !== userId);
  }
}

class InMemoryRefreshRepo implements RefreshTokenRepository {
  tokens: RefreshTokenRecord[] = [];

  async create(data: CreateRefreshTokenData): Promise<RefreshTokenRecord> {
    const rec: RefreshTokenRecord = {
      id: `rt-${this.tokens.length + 1}`,
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date('2026-12-30T10:00:00.000Z'),
    };
    this.tokens.push(rec);
    return rec;
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.tokens.find((t) => t.tokenHash === tokenHash) ?? null;
  }

  async revokeById(id: string, revokedAt: Date): Promise<void> {
    const token = this.tokens.find((t) => t.id === id);
    if (token) token.revokedAt = revokedAt;
  }

  async revokeAllForUser(userId: string, revokedAt: Date): Promise<void> {
    for (const token of this.tokens) {
      if (token.userId === userId && token.revokedAt === null) {
        token.revokedAt = revokedAt;
      }
    }
  }
}

class FakeHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }
  async verify(hash: string, plain: string): Promise<boolean> {
    return hash === `hashed:${plain}`;
  }
}

class FakeTokenService implements TokenService {
  private counter = 0;
  signAccessToken(payload: AccessTokenPayload): string {
    return `access:${payload.sub}:${payload.role}`;
  }
  verifyAccessToken(token: string): AccessTokenPayload {
    const [, sub, role] = token.split(':');
    return { sub, role: role as 'USER' | 'ADMIN' };
  }
  generateRefreshToken(): string {
    this.counter += 1;
    return `raw-refresh-${this.counter}`;
  }
  hashRefreshToken(raw: string): string {
    return `sha256:${raw}`;
  }
  getRefreshTokenTtlMs(): number {
    return 7 * 24 * 60 * 60 * 1000;
  }
}

describe('Auth use cases', () => {
  let userRepo: InMemoryUserRepo;
  let refreshRepo: InMemoryRefreshRepo;
  let hasher: FakeHasher;
  let tokenService: FakeTokenService;
  let now: Date;
  let clock: Clock;

  beforeEach(() => {
    userRepo = new InMemoryUserRepo();
    refreshRepo = new InMemoryRefreshRepo();
    hasher = new FakeHasher();
    tokenService = new FakeTokenService();
    now = new Date('2026-12-30T10:00:00.000Z');
    clock = { now: () => now };
  });

  it('inscrit un utilisateur, normalise son e-mail et refuse les doublons', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );

    const session = await register.execute({
      name: '  Claire Martin ',
      email: ' Claire@Entreprise.FR ',
      password: 'Password123!',
    });

    expect(session.user.email).toBe('claire@entreprise.fr');
    expect(session.user.name).toBe('Claire Martin');
    expect(session.accessToken).toContain(session.user.id);
    expect(refreshRepo.tokens).toHaveLength(1);

    await expect(
      register.execute({
        name: 'Autre',
        email: 'claire@entreprise.fr',
        password: 'Password123!',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });
  });

  it('rejette un nom ou un mot de passe trop court à l’inscription', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );

    await expect(
      register.execute({ name: 'A', email: 'a@b.fr', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(DomainError);

    await expect(
      register.execute({ name: 'Alice', email: 'a@b.fr', password: 'short' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });
  });

  it('connecte un utilisateur valide et rejette un mauvais mot de passe', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );
    const login = new LoginUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );

    await register.execute({
      name: 'Claire',
      email: 'claire@entreprise.fr',
      password: 'Password123!',
    });

    const ok = await login.execute({
      email: 'CLAIRE@entreprise.fr',
      password: 'Password123!',
    });
    expect(ok.user.email).toBe('claire@entreprise.fr');

    await expect(
      login.execute({ email: 'claire@entreprise.fr', password: 'wrong' }),
    ).rejects.toMatchObject({ code: ErrorCode.UNAUTHORIZED });

    await expect(
      login.execute({ email: 'inconnu@entreprise.fr', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: ErrorCode.UNAUTHORIZED });
  });

  it('effectue la rotation du refresh token et détecte la réutilisation', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );
    const refresh = new RefreshSessionUseCase(
      userRepo,
      refreshRepo,
      tokenService,
      clock,
    );

    const first = await register.execute({
      name: 'Claire',
      email: 'claire@entreprise.fr',
      password: 'Password123!',
    });

    const rotated = await refresh.execute(first.refreshToken);
    expect(rotated.refreshToken).not.toBe(first.refreshToken);
    expect(refreshRepo.tokens[0].revokedAt).not.toBeNull();
    expect(refreshRepo.tokens[1].revokedAt).toBeNull();

    // Réutilisation de l'ancien jeton -> révoque TOUS les jetons de l'utilisateur
    await expect(refresh.execute(first.refreshToken)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHORIZED,
    });
    expect(refreshRepo.tokens[1].revokedAt).not.toBeNull();
  });

  it('rejette un refresh token manquant, inconnu ou expiré', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );
    const refresh = new RefreshSessionUseCase(
      userRepo,
      refreshRepo,
      tokenService,
      clock,
    );

    await expect(refresh.execute(undefined)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHORIZED,
    });
    await expect(refresh.execute('inexistant')).rejects.toMatchObject({
      code: ErrorCode.UNAUTHORIZED,
    });

    const first = await register.execute({
      name: 'Claire',
      email: 'claire@entreprise.fr',
      password: 'Password123!',
    });
    now = new Date('2027-02-01T00:00:00.000Z');
    await expect(refresh.execute(first.refreshToken)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHORIZED,
    });
  });

  it('révoque le refresh token lors de la déconnexion (idempotent)', async () => {
    const register = new RegisterUseCase(
      userRepo,
      refreshRepo,
      hasher,
      tokenService,
      clock,
    );
    const logout = new LogoutUseCase(refreshRepo, tokenService, clock);

    const session = await register.execute({
      name: 'Claire',
      email: 'claire@entreprise.fr',
      password: 'Password123!',
    });

    await logout.execute(session.refreshToken);
    expect(refreshRepo.tokens[0].revokedAt).not.toBeNull();

    // Second appel sans erreur
    await expect(logout.execute(undefined)).resolves.toBeUndefined();
  });
});
