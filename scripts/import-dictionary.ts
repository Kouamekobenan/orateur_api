import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import {
  PrismaClient,
  type ProficiencyLevel,
  type ThemeTopic,
  type WordRegister,
} from '@prisma/client';

function normalizeFrenchTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function capitalizeLemma(term: string): string {
  const cleaned = term.trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export interface ImportExample {
  text: string;
  source?: string | null;
  licence?: string | null;
  author?: string | null;
}

export interface ImportWordEntry {
  lemma: string;
  partOfSpeech: string;
  register?: WordRegister;
  level?: ProficiencyLevel | null;
  frequency?: number | null;
  source: string;
  licence: string;
  isPublished?: boolean;
  definitions: string[];
  examples: ImportExample[];
  synonyms?: string[];
  antonyms?: string[];
  topics?: ThemeTopic[];
}

interface KaikkiSense {
  glosses?: string[];
  raw_glosses?: string[];
  examples?: { text?: string }[];
  synonyms?: { word?: string }[];
  antonyms?: { word?: string }[];
  tags?: string[];
}

interface KaikkiLine {
  lang_code?: string;
  word?: string;
  pos?: string;
  senses?: KaikkiSense[];
}

export function inferRegisterFromTags(tags: string[]): WordRegister {
  const joined = tags.join(' ').toLowerCase();
  if (joined.includes('formal') || joined.includes('literary')) {
    return 'formel';
  }
  if (joined.includes('elevated') || joined.includes('soutenu')) {
    return 'soutenu';
  }
  return 'courant';
}

export function parseKaikkiRecord(
  line: string,
  lexiqueFreqMap: Map<string, number>,
  tatoebaExamples: Map<string, ImportExample[]>,
  isPublished: boolean,
): ImportWordEntry | null {
  if (!line.trim()) return null;
  let parsed: KaikkiLine;
  try {
    parsed = JSON.parse(line) as KaikkiLine;
  } catch {
    return null;
  }

  if (parsed.lang_code !== 'fr' || !parsed.word || !parsed.senses?.length) {
    return null;
  }

  const lemma = capitalizeLemma(parsed.word);
  const normalized = normalizeFrenchTerm(lemma);
  if (normalized.length < 3) return null;

  const definitions: string[] = [];
  const examples: ImportExample[] = [];
  const synonyms = new Set<string>();
  const antonyms = new Set<string>();
  const tags: string[] = [];

  for (const sense of parsed.senses) {
    const gloss = sense.glosses?.[0] ?? sense.raw_glosses?.[0];
    if (gloss && definitions.length < 3) {
      definitions.push(gloss.trim());
    }
    for (const ex of sense.examples ?? []) {
      if (ex.text && examples.length < 3) {
        examples.push({
          text: ex.text.trim(),
          source: 'Wiktionnaire (kaikki.org)',
          licence: 'CC BY-SA 4.0',
          author: 'Contributeurs Wiktionnaire',
        });
      }
    }
    for (const s of sense.synonyms ?? []) {
      if (s.word && synonyms.size < 6) synonyms.add(s.word.trim());
    }
    for (const a of sense.antonyms ?? []) {
      if (a.word && antonyms.size < 6) antonyms.add(a.word.trim());
    }
    for (const t of sense.tags ?? []) {
      tags.push(t);
    }
  }

  if (definitions.length === 0) return null;

  const tatoeba = tatoebaExamples.get(normalized) ?? [];
  for (const ex of tatoeba) {
    if (examples.length < 4) {
      examples.push(ex);
    }
  }

  const frequency = lexiqueFreqMap.get(normalized) ?? null;

  return {
    lemma,
    partOfSpeech: parsed.pos ?? 'nom',
    register: inferRegisterFromTags(tags),
    level: frequency !== null && frequency > 15 ? 'bts_etudiant' : 'professionnel',
    frequency,
    source: 'Wiktionnaire (kaikki.org)',
    licence: 'CC BY-SA 4.0',
    isPublished,
    definitions,
    examples,
    synonyms: Array.from(synonyms),
    antonyms: Array.from(antonyms),
    topics: ['reunion'],
  };
}

async function loadLexiqueFrequencies(
  filePath?: string,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!filePath) return map;

  const rl = createInterface({
    input: createReadStream(resolve(filePath), 'utf8'),
    crlfDelay: Number.POSITIVE_INFINITY,
  });

  let isHeader = true;
  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    const cols = line.split('\t');
    const ortho = cols[0];
    const freqRaw = cols[7] ?? cols[6] ?? cols[1];
    if (!ortho) continue;
    const freq = Number.parseFloat((freqRaw ?? '').replace(',', '.'));
    if (!Number.isNaN(freq)) {
      const key = normalizeFrenchTerm(ortho);
      const prev = map.get(key) ?? 0;
      if (freq > prev) map.set(key, freq);
    }
  }

  return map;
}

async function loadTatoebaExamples(
  filePath?: string,
): Promise<Map<string, ImportExample[]>> {
  const map = new Map<string, ImportExample[]>();
  if (!filePath) return map;

  const rl = createInterface({
    input: createReadStream(resolve(filePath), 'utf8'),
    crlfDelay: Number.POSITIVE_INFINITY,
  });

  for await (const line of rl) {
    // Format TSV Tatoeba attendu : id \t lang \t text \t author (optionnel)
    const cols = line.split('\t');
    if (cols.length < 3 || cols[1] !== 'fra') continue;
    const text = cols[2].trim();
    const author = cols[3]?.trim() || 'Contributeurs Tatoeba';
    if (text.length < 20 || text.length > 220) continue;

    const tokens = normalizeFrenchTerm(text)
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 5);

    for (const token of new Set(tokens)) {
      const list = map.get(token) ?? [];
      if (list.length < 2) {
        list.push({
          text,
          source: 'Tatoeba',
          licence: 'CC BY 2.0 FR',
          author,
        });
        map.set(token, list);
      }
    }
  }

  return map;
}

export async function upsertDictionaryEntries(
  prisma: PrismaClient,
  entries: ImportWordEntry[],
): Promise<{ created: number; skipped: number }> {
  let created = 0;
  let skipped = 0;

  for (const entry of entries) {
    const normalizedLemma = normalizeFrenchTerm(entry.lemma);
    const existing = await prisma.word.findFirst({
      where: { normalizedLemma, createdBy: null },
      select: { id: true },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.word.create({
      data: {
        lemma: capitalizeLemma(entry.lemma),
        normalizedLemma,
        partOfSpeech: entry.partOfSpeech,
        register: entry.register ?? 'soutenu',
        level: entry.level ?? null,
        frequency: entry.frequency ?? null,
        source: entry.source,
        licence: entry.licence,
        isPublished: entry.isPublished ?? true,
        createdBy: null,
        definitions: {
          create: entry.definitions.map((text, position) => ({
            text,
            position,
          })),
        },
        examples: {
          create: entry.examples.map((ex) => ({
            text: ex.text,
            source: ex.source ?? entry.source,
            licence: ex.licence ?? entry.licence,
            author: ex.author ?? null,
          })),
        },
        relations: {
          create: [
            ...(entry.synonyms ?? []).map((value) => ({
              type: 'synonyme' as const,
              value,
            })),
            ...(entry.antonyms ?? []).map((value) => ({
              type: 'antonyme' as const,
              value,
            })),
          ],
        },
        themes: {
          create: (entry.topics ?? ['reunion']).map((theme) => ({ theme })),
        },
      },
    });
    created += 1;
  }

  return { created, skipped };
}

function getArg(args: string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = args.find((a) => a.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

async function runCli(): Promise<void> {
  const args = process.argv.slice(2);
  const mode = getArg(args, 'mode') ?? 'starter';
  const limit = Number.parseInt(getArg(args, 'limit') ?? '500', 10);
  const publish = args.includes('--publish');

  const prisma = new PrismaClient();
  try {
    if (mode === 'starter') {
      const raw = await readFile(
        resolve('prisma/data/starter-words.json'),
        'utf8',
      );
      const entries = JSON.parse(raw) as ImportWordEntry[];
      const result = await upsertDictionaryEntries(prisma, entries);
      console.log(
        `Import starter terminé : ${result.created} créés, ${result.skipped} déjà présents (sans doublons).`,
      );
      return;
    }

    const kaikkiPath = getArg(args, 'kaikki');
    if (!kaikkiPath) {
      throw new Error(
        'En mode external, précisez --kaikki=<chemin.jsonl> (et optionnellement --lexique=<tsv> --tatoeba=<tsv> --limit=500).',
      );
    }

    const [lexique, tatoeba] = await Promise.all([
      loadLexiqueFrequencies(getArg(args, 'lexique')),
      loadTatoebaExamples(getArg(args, 'tatoeba')),
    ]);

    const entries: ImportWordEntry[] = [];
    const seen = new Set<string>();
    const rl = createInterface({
      input: createReadStream(resolve(kaikkiPath), 'utf8'),
      crlfDelay: Number.POSITIVE_INFINITY,
    });

    for await (const line of rl) {
      if (entries.length >= limit) break;
      const entry = parseKaikkiRecord(line, lexique, tatoeba, publish);
      if (!entry) continue;
      const norm = normalizeFrenchTerm(entry.lemma);
      if (seen.has(norm)) continue;
      seen.add(norm);
      entries.push(entry);
    }

    const result = await upsertDictionaryEntries(prisma, entries);
    console.log(
      `Import externe terminé (isPublished=${publish}) : ${result.created} créés, ${result.skipped} déjà présents.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  process.argv[1]?.endsWith('import-dictionary.ts') ||
  process.argv[1]?.endsWith('import-dictionary.js');

if (isDirectExecution) {
  await runCli();
}
