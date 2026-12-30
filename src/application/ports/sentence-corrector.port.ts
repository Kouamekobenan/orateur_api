import type { SentenceFeedback } from '../../domain/entities/practice.entity.js';
import type { Word } from '../../domain/entities/word.entity.js';

/**
 * Aucune donnée personnelle du compte (nom, e-mail, identifiant)
 * n'est transmise au correcteur.
 */
export interface CheckSentenceRequest {
  word: Pick<Word, 'lemma' | 'partOfSpeech' | 'register' | 'definitions' | 'examples'>;
  sentence: string;
  remainingQuotaAfterCheck: number;
}

export interface SentenceCorrector {
  evaluate(request: CheckSentenceRequest): Promise<SentenceFeedback>;
}

export const SENTENCE_CORRECTOR = Symbol('SENTENCE_CORRECTOR');
