import type { User } from '../../../domain/entities/user.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserRepository } from '../../ports/user.repository.js';

export class GetMeUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(userId: string): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Utilisateur introuvable.');
    }
    return user;
  }
}
