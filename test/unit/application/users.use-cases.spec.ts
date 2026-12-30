import type {
  CreateUserData,
  UpdateUserProfileData,
  UserRepository,
} from '../../../src/application/ports/user.repository.js';
import { DeleteMeUseCase } from '../../../src/application/use-cases/users/delete-me.use-case.js';
import { GetMeUseCase } from '../../../src/application/use-cases/users/get-me.use-case.js';
import { UpdateMeUseCase } from '../../../src/application/use-cases/users/update-me.use-case.js';
import {
  DEFAULT_USER_PREFERENCES,
  type User,
} from '../../../src/domain/entities/user.entity.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';

class InMemoryUserRepo implements UserRepository {
  users: User[] = [
    {
      id: 'u-1',
      email: 'claire@entreprise.fr',
      passwordHash: 'hash',
      name: 'Claire',
      role: 'USER',
      createdAt: new Date('2026-12-30T10:00:00.000Z'),
      preferences: { ...DEFAULT_USER_PREFERENCES },
    },
  ];

  async findById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async create(_data: CreateUserData): Promise<User> {
    throw new Error('non utilisé');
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

describe('Users use cases (/me)', () => {
  let repo: InMemoryUserRepo;

  beforeEach(() => {
    repo = new InMemoryUserRepo();
  });

  it('récupère le profil ou lève NOT_FOUND', async () => {
    const getMe = new GetMeUseCase(repo);
    const user = await getMe.execute('u-1');
    expect(user.email).toBe('claire@entreprise.fr');

    await expect(getMe.execute('inconnu')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });

  it('met à jour les préférences valides', async () => {
    const updateMe = new UpdateMeUseCase(repo);
    const updated = await updateMe.execute('u-1', {
      name: 'Claire Dupont',
      level: 'cadre',
      sessionDays: [1, 2, 4],
      topics: ['negociation', 'reunion'],
      timezone: 'America/Montreal',
      themeMode: 'dark',
      onboardingCompleted: true,
    });

    expect(updated.name).toBe('Claire Dupont');
    expect(updated.preferences).toEqual({
      level: 'cadre',
      sessionDays: [1, 2, 4],
      topics: ['negociation', 'reunion'],
      timezone: 'America/Montreal',
      themeMode: 'dark',
      onboardingCompleted: true,
    });
  });

  it('rejette des préférences invalides (jours, thèmes, fuseau, nom)', async () => {
    const updateMe = new UpdateMeUseCase(repo);

    await expect(
      updateMe.execute('u-1', { sessionDays: [1, 1, 3] }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });

    await expect(
      updateMe.execute('u-1', { topics: [] }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });

    await expect(
      updateMe.execute('u-1', { timezone: 'Mars/Olympus' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });

    await expect(
      updateMe.execute('u-1', { name: 'X' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });
  });

  it('supprime le compte utilisateur', async () => {
    const deleteMe = new DeleteMeUseCase(repo);
    await deleteMe.execute('u-1');
    expect(repo.users).toHaveLength(0);

    await expect(deleteMe.execute('u-1')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
