import type { ProficiencyLevel, ThemeTopic } from './user.entity.js';

export type WordRegister = 'courant' | 'soutenu' | 'formel';

export type WordSourceType = 'ouvrage' | 'video' | 'autre' | 'catalogue';

export type WordStatus = 'nouveau' | 'en_cours' | 'maitrise';

export interface WordDefinition {
  id: string;
  text: string;
  position: number;
}

export interface WordExample {
  id: string;
  text: string;
  source: string | null;
  licence: string | null;
  author: string | null;
}

export interface Word {
  id: string;
  lemma: string;
  normalizedLemma: string;
  partOfSpeech: string;
  register: WordRegister;
  level: ProficiencyLevel | null;
  frequency: number | null;
  source: string | null;
  licence: string | null;
  isPublished: boolean;
  createdBy: string | null;
  definitions: WordDefinition[];
  examples: WordExample[];
  synonyms: string[];
  antonyms: string[];
  topics: ThemeTopic[];
}

export function normalizeFrenchTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function capitalizeLemma(term: string): string {
  const cleaned = term.trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}
