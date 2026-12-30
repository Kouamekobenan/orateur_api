import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export class GetWordUseCase {
  constructor(private readonly userWordRepository: UserWordRepository) {}

  async execute(userId: string, userWordId: string): Promise<UserWord> {
    const userWord = await this.userWordRepository.findByIdForUser(
      userId,
      userWordId,
    );
    if (!userWord) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Mot introuvable.');
    }
    return userWord;
  }
}
