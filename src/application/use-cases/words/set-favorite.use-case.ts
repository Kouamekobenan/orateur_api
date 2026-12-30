import type { UserWord } from '../../../domain/entities/user-word.entity.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode } from '../../../domain/errors/error-codes.js';
import type { UserWordRepository } from '../../ports/user-word.repository.js';

export class SetFavoriteUseCase {
  constructor(private readonly userWordRepository: UserWordRepository) {}

  /**
   * Idempotent : ajouter ou retirer un favori deux fois ne crée pas d'erreur
   * et ne modifie ni le statut ni le calendrier de révision.
   */
  async execute(
    userId: string,
    userWordId: string,
    isFavorite: boolean,
  ): Promise<UserWord> {
    const updated = await this.userWordRepository.setFavorite(
      userId,
      userWordId,
      isFavorite,
    );
    if (!updated) {
      throw new DomainError(ErrorCode.NOT_FOUND, 'Mot introuvable.');
    }
    return updated;
  }
}
