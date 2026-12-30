import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export class DeleteWordUseCase {
  constructor(private readonly userWordRepository: UserWordRepository) {}

  async execute(userId: string, userWordId: string): Promise<void> {
    const deleted = await this.userWordRepository.deleteForUser(
      userId,
      userWordId,
    );
    if (!deleted) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Mot introuvable.');
    }
  }
}
