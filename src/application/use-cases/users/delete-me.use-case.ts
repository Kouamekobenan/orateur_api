import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserRepository } from '../../ports/user.repository.js';

export class DeleteMeUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(userId: string): Promise<void> {
    const existing = await this.userRepository.findById(userId);
    if (!existing) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Utilisateur introuvable.');
    }
    await this.userRepository.deleteById(userId);
  }
}
