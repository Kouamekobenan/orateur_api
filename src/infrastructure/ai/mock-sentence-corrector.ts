import { Injectable } from '@nestjs/common';
import type {
  CheckSentenceRequest,
  SentenceCorrector,
} from '../../application/ports/sentence-corrector.port.js';
import type { SentenceFeedback } from '../../domain/entities/practice.entity.js';
import { normalizeFrenchTerm } from '../../domain/entities/word.entity.js';

function getStem(term: string): string {
  const clean = normalizeFrenchTerm(term);
  if (clean.length <= 5) return clean;
  return clean.replace(/(er|ir|re|s|es|e|ant)$/, '').slice(0, 6);
}

@Injectable()
export class MockSentenceCorrector implements SentenceCorrector {
  async evaluate(request: CheckSentenceRequest): Promise<SentenceFeedback> {
    const sentence = request.sentence.trim();
    const normalizedSentence = normalizeFrenchTerm(sentence);
    const term = request.word.lemma;
    const stem = getStem(term);

    const usesWord =
      normalizedSentence.includes(normalizeFrenchTerm(term)) ||
      (stem.length >= 4 && normalizedSentence.includes(stem));

    const wordCount = sentence.split(/\s+/).filter(Boolean).length;
    const startsWithCapital = /^[A-ZÀÂÄÉÈÊËÏÎÔÖÙÛÜÇ«]/.test(sentence);
    const endsWithPunctuation = /[.!?»]$/.test(sentence);
    const hasPallierError =
      normalizeFrenchTerm(term) === 'pallier' &&
      /\bpallie[a-z]*\s+(a|au|aux)\b/.test(normalizedSentence);

    const strengths: string[] = [];
    const suggestions: string[] = [];

    if (usesWord) {
      strengths.push(
        `Le terme « ${term} » (ou une forme accordée) est bien intégré dans votre phrase.`,
      );
    } else {
      suggestions.push(
        `Le terme « ${term} » n’apparaît pas clairement dans votre phrase. Essayez de l’employer explicitement.`,
      );
    }

    if (wordCount >= 8) {
      strengths.push(
        'La phrase fournit suffisamment de contexte professionnel pour ancrer le mot.',
      );
    } else {
      suggestions.push(
        'Allongez légèrement la phrase (au moins 8 mots) en précisant le contexte : réunion, projet, client ou décision.',
      );
    }

    if (hasPallierError) {
      suggestions.push(
        'Attention à la construction : le verbe « pallier » est transitif direct (on dit « pallier un manque », et non « pallier à un manque »).',
      );
    }

    if (!startsWithCapital || !endsWithPunctuation) {
      suggestions.push(
        'Soignez la présentation : commencez par une majuscule et terminez par un point.',
      );
    } else {
      strengths.push('Ponctuation et présentation soignées.');
    }

    let score = 50;
    if (usesWord) score += 28;
    if (wordCount >= 8) score += 12;
    if (startsWithCapital && endsWithPunctuation) score += 10;
    if (hasPallierError) score -= 25;
    score = Math.max(15, Math.min(96, score));

    const isValid = usesWord && !hasPallierError && wordCount >= 6;

    const summary = isValid
      ? 'Bonne mise en pratique : votre phrase est claire et exploitable en contexte professionnel.'
      : 'À retravailler : quelques ajustements rendront l’emploi du mot plus juste.';

    const explanation = isValid
      ? `Le mot « ${term} » est employé dans un registre ${request.word.register} adapté à une prise de parole professionnelle.`
      : suggestions[0] ?? summary;

    const improvedSentence =
      request.word.examples[0]?.text ??
      `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}${endsWithPunctuation ? '' : '.'}`;

    return {
      isDemo: true,
      isValid,
      score,
      summary,
      explanation,
      register: request.word.register,
      strengths,
      suggestions:
        suggestions.length > 0
          ? suggestions
          : [
              'Pour aller plus loin, entraînez-vous à prononcer cette phrase à voix haute comme en réunion.',
            ],
      improvedSentence,
      remainingQuota: request.remainingQuotaAfterCheck,
    };
  }
}
