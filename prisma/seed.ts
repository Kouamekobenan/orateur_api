import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PrismaClient,
  type Prisma,
  type ProficiencyLevel,
  type ThemeTopic,
  type WordRegister,
} from '@prisma/client';
import argon2 from 'argon2';

interface ImportExample {
  text: string;
  source?: string | null;
  licence?: string | null;
  author?: string | null;
}

interface ImportWordEntry {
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

function createInitialReviewSchedule(now: Date) {
  return {
    due: now.toISOString(),
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: 'new' as const,
    lastReview: null,
  };
}

async function upsertDictionaryEntries(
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
          create: entry.definitions.map((text, position) => ({ text, position })),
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

const DEV_USER_EMAIL = 'claire.martin@orateur.fr';
const DEV_USER_PASSWORD = 'OrateurDev!2026';

async function main(): Promise<void> {
  const prisma = new PrismaClient();

  try {
    console.log('🌱 Démarrage du seeder Orateur (idempotent, sans suppression)...');

    // 1. Importer le dictionnaire de démarrage (sans doublons)
    const raw = await readFile(
      resolve('prisma/data/starter-words.json'),
      'utf8',
    );
    const entries = JSON.parse(raw) as ImportWordEntry[];
    const dictResult = await upsertDictionaryEntries(prisma, entries);
    console.log(
      `📖 Dictionnaire : ${dictResult.created} mots ajoutés, ${dictResult.skipped} déjà présents.`,
    );

    // 2. Créer un compte de test local (si absent)
    let devUser = await prisma.user.findUnique({
      where: { email: DEV_USER_EMAIL },
    });

    if (!devUser) {
      const passwordHash = await argon2.hash(DEV_USER_PASSWORD, {
        type: argon2.argon2id,
        memoryCost: 19_456,
        timeCost: 2,
        parallelism: 1,
      });

      devUser = await prisma.user.create({
        data: {
          email: DEV_USER_EMAIL,
          passwordHash,
          name: 'Claire Martin',
          role: 'USER',
          preferences: {
            create: {
              level: 'professionnel',
              sessionDays: [1, 3, 5],
              themes: ['reunion', 'expose', 'negociation'],
              timezone: 'Europe/Paris',
              themeMode: 'system',
              onboardingCompleted: true,
            },
          },
        },
      });
      console.log(`👤 Utilisateur de test créé : ${DEV_USER_EMAIL}`);
    } else {
      console.log(`👤 Utilisateur de test déjà présent : ${DEV_USER_EMAIL}`);
    }

    // 3. Associer des user_words réalistes (nouveau, en_cours dû, maîtrisé >= 21j, favoris)
    const publicWords = await prisma.word.findMany({
      where: { createdBy: null, isPublished: true },
      include: { examples: true },
      orderBy: { createdAt: 'asc' },
    });

    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const inTwentyFiveDays = new Date(now.getTime() + 25 * 24 * 60 * 60 * 1000);

    let linkedWords = 0;

    for (let i = 0; i < publicWords.length; i += 1) {
      const word = publicWords[i];
      const existing = await prisma.userWord.findUnique({
        where: { userId_wordId: { userId: devUser.id, wordId: word.id } },
      });
      if (existing) continue;

      const exampleText = word.examples[0]?.text ?? '';

      // 0..1 : maîtrisés (stabilité >= 21 jours)
      if (i < 2) {
        const schedule = {
          due: inTwentyFiveDays.toISOString(),
          stability: 24.5,
          difficulty: 4.2,
          elapsedDays: 10,
          scheduledDays: 25,
          reps: 5,
          lapses: 0,
          state: 'review' as const,
          lastReview: twoDaysAgo.toISOString(),
        };

        await prisma.userWord.create({
          data: {
            userId: devUser.id,
            wordId: word.id,
            status: 'maitrise',
            isFavorite: i === 0,
            isCustom: false,
            contextSentence: exampleText,
            sourceType: 'catalogue',
            contextSource: word.source,
            fsrsState: schedule as unknown as Prisma.InputJsonValue,
            dueAt: inTwentyFiveDays,
            practiceCount: 1,
            lastPracticedAt: twoDaysAgo,
          },
        });
        linkedWords += 1;
        continue;
      }

      // 2..5 : en cours et dus pour révision aujourd'hui
      if (i < 6) {
        const schedule = {
          due: yesterday.toISOString(),
          stability: 6.4,
          difficulty: 5.1,
          elapsedDays: 4,
          scheduledDays: 4,
          reps: 2,
          lapses: 0,
          state: 'review' as const,
          lastReview: twoDaysAgo.toISOString(),
        };

        await prisma.userWord.create({
          data: {
            userId: devUser.id,
            wordId: word.id,
            status: 'en_cours',
            isFavorite: i === 2 || i === 3,
            isCustom: i === 2,
            contextSentence: exampleText,
            sourceType: i === 2 ? 'ouvrage' : 'catalogue',
            contextSource: i === 2 ? 'Article management' : word.source,
            fsrsState: schedule as unknown as Prisma.InputJsonValue,
            dueAt: yesterday,
            practiceCount: 0,
          },
        });
        linkedWords += 1;
        continue;
      }

      // 6..8 : nouveaux mots prêts pour la séance du jour (dont 1 ajouté manuellement)
      if (i < 9) {
        const schedule = createInitialReviewSchedule(now);
        await prisma.userWord.create({
          data: {
            userId: devUser.id,
            wordId: word.id,
            status: 'nouveau',
            isFavorite: false,
            isCustom: i === 6,
            contextSentence: exampleText,
            sourceType: i === 6 ? 'autre' : 'catalogue',
            contextSource: i === 6 ? 'Réunion produit' : word.source,
            fsrsState: schedule as unknown as Prisma.InputJsonValue,
            dueAt: now,
          },
        });
        linkedWords += 1;
      }
    }

    console.log(`📝 Répertoire utilisateur : ${linkedWords} mots liés.`);

    // 4. Créer 1 séance passée complétée + 1 tentative de pratique correcte (si absentes)
    const userWords = await prisma.userWord.findMany({
      where: { userId: devUser.id },
      include: { word: true },
      orderBy: { addedAt: 'asc' },
    });

    const pastDateStr = twoDaysAgo.toISOString().slice(0, 10);
    const existingPastSession = await prisma.session.findUnique({
      where: { userId_date: { userId: devUser.id, date: pastDateStr } },
    });

    if (!existingPastSession && userWords.length >= 3) {
      await prisma.session.create({
        data: {
          userId: devUser.id,
          date: pastDateStr,
          durationMinutes: 6,
          completedAt: twoDaysAgo,
          items: {
            create: [
              { userWordId: userWords[0].id, type: 'revision', position: 0 },
              { userWordId: userWords[1].id, type: 'revision', position: 1 },
            ],
          },
          reviews: {
            create: [
              {
                userWordId: userWords[0].id,
                rating: 'good',
                reviewedAt: twoDaysAgo,
              },
              {
                userWordId: userWords[1].id,
                rating: 'easy',
                reviewedAt: twoDaysAgo,
              },
            ],
          },
        },
      });
      console.log(`🗓️  Séance historique créée (${pastDateStr}).`);
    }

    const existingAttempts = await prisma.practiceAttempt.count({
      where: { userId: devUser.id },
    });

    if (existingAttempts === 0 && userWords.length >= 1) {
      const target = userWords[0];
      await prisma.practiceAttempt.create({
        data: {
          userId: devUser.id,
          userWordId: target.id,
          sentence: `Nous devons ${target.word.lemma.toLowerCase()} cette méthode au sein de l'équipe dès ce trimestre.`,
          isCorrect: true,
          createdAt: twoDaysAgo,
          feedback: {
            isDemo: true,
            isValid: true,
            score: 92,
            summary:
              'Bonne mise en pratique : votre phrase est claire et exploitable en contexte professionnel.',
            explanation: `Le mot « ${target.word.lemma} » est employé avec justesse.`,
            register: target.word.register,
            strengths: [
              `Le terme « ${target.word.lemma} » est bien intégré dans votre phrase.`,
              'Contexte professionnel précis.',
            ],
            suggestions: [
              'Entraînez-vous à prononcer cette phrase à voix haute.',
            ],
            improvedSentence: target.contextSentence,
            remainingQuota: 9,
          } as unknown as Prisma.InputJsonValue,
        },
      });
      console.log('✍️  Tentative de pratique initiale créée.');
    }

    console.log('\n✅ Seeding terminé !');
    console.log(`   Compte de test : ${DEV_USER_EMAIL}`);
    console.log(`   Mot de passe   : ${DEV_USER_PASSWORD}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
