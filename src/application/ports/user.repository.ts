import type {
  User,
  UserPreferences,
  UserRole,
} from '../../domain/entities/user.entity.js';

export interface CreateUserData {
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  preferences: UserPreferences;
}

export interface UpdateUserProfileData {
  name?: string;
  preferences?: Partial<UserPreferences>;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
  updateProfile(userId: string, data: UpdateUserProfileData): Promise<User>;
  deleteById(userId: string): Promise<void>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
