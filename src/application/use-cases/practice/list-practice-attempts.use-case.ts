import type { PracticeAttempt } from '../../../domain/entities/practice.entity.js';
import type { PracticeRepository } from '../../ports/practice.repository.js';

export class ListPracticeAttemptsUseCase {
  constructor(private readonly practiceRepository: PracticeRepository) {}

  async execute(userId: string, limit = 20): Promise<PracticeAttempt[]> {
    return this.practiceRepository.findByUser(userId, Math.min(Math.max(1, limit), 100));
  }
}
