import type { Clock } from '../../../src/application/ports/clock.port.js';
import type {
  CreateUserWordData,
  UpdateUserWordData,
  UserWordFilter,
  UserWordRepository,
} from '../../../src/application/ports/user-word.repository.js';
import type {
  CreatePrivateWordData,
  UpdatePrivateWordData,
  WordRepository,
} from '../../../src/application/ports/word.repository.js';
import { AddWordUseCase } from '../../../src/application/use-cases/words/add-word.use-case.js';
import { DeleteWordUseCase } from '../../../src/application/use-cases/words/delete-word.use-case.js';
import { GetWordUseCase } from '../../../src/application/use-cases/words/get-word.use-case.js';
import { ListWordsUseCase } from '../../../src/application/use-cases/words/list-words.use-case.js';
import { SearchDictionaryUseCase } from '../../../src/application/use-cases/words/search-dictionary.use-case.js';
import { SetFavoriteUseCase } from '../../../src/application/use-cases/words/set-favorite.use-case.js';
import { UpdateWordUseCase } from '../../../src/application/use-cases/words/update-word.use-case.js';
import type { UserWord } from '../../../src/domain/entities/user-word.entity.js';
import {
  normalizeFrenchTerm,
  type Word,
} from '../../../src/domain/entities/word.entity.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';
import {
  buildPaginatedResult,
  type PaginationParams,
} from '../../../src/domain/value-objects/pagination.vo.js';

function createFakes() {
  const words: Word[] = [
    {
      id: 'w-pub-1',
      lemma: 'Pérenniser',
      normalizedLemma: 'perenniser',
      partOfSpeech: 'verbe transitif',
      register: 'soutenu',
      level: 'professionnel',
      frequency: 10,
      source: 'Wiktionnaire',
      licence: 'CC BY-SA 4.0',
      isPublished: true,
      createdBy: null,
      definitions: [{ id: 'd-1', text: 'Rendre durable dans le temps.', position: 0 }],
      examples: [{ id: 'e-1', text: 'Nous devons pérenniser ce partenariat.', source: null, licence: null, author: null }],
      synonyms: ['consolider'],
      antonyms: ['fragiliser'],
      topics: ['reunion'],
    },
  ];
  let userWords: UserWord[] = [];

  const wordRepo: WordRepository = {
    async searchDictionary(normalizedQuery, userId, limit) {
      return words
        .filter(
          (w) =>
            ((w.createdBy === null && w.isPublished) || w.createdBy === userId) &&
            w.normalizedLemma.includes(normalizedQuery),
        )
        .slice(0, limit);
    },
    async findPublicByNormalizedLemma(normalizedLemma) {
      return (
        words.find(
          (w) =>
            w.createdBy === null &&
            w.isPublished &&
            w.normalizedLemma === normalizedLemma,
        ) ?? null
      );
    },
    async findById(id) {
      return words.find((w) => w.id === id) ?? null;
    },
    async createPrivateWord(data: CreatePrivateWordData) {
      const w: Word = {
        id: `w-priv-${words.length + 1}`,
        lemma: data.lemma,
        normalizedLemma: data.normalizedLemma,
        partOfSpeech: data.partOfSpeech,
        register: data.register,
        level: null,
        frequency: null,
        source: null,
        licence: null,
        isPublished: false,
        createdBy: data.createdBy,
        definitions: [{ id: 'd-priv', text: data.definition, position: 0 }],
        examples: data.exampleSentence
          ? [{ id: 'e-priv', text: data.exampleSentence, source: 'utilisateur', licence: null, author: null }]
          : [],
        synonyms: [],
        antonyms: [],
        topics: data.topics,
      };
      words.push(w);
      return w;
    },
    async updatePrivateWord(wordId: string, data: UpdatePrivateWordData) {
      const w = words.find((item) => item.id === wordId)!;
      if (data.definition !== undefined) {
        w.definitions = [{ id: 'd-priv', text: data.definition, position: 0 }];
      }
      if (data.partOfSpeech !== undefined) w.partOfSpeech = data.partOfSpeech;
      if (data.register !== undefined) w.register = data.register;
      if (data.topics !== undefined) w.topics = data.topics;
      if (data.synonyms !== undefined) w.synonyms = data.synonyms;
      if (data.antonyms !== undefined) w.antonyms = data.antonyms;
      return w;
    },
    async findCatalogCandidatesForUser() {
      return [];
    },
  };

  const userWordRepo: UserWordRepository = {
    async findPaginatedByUser(
      userId: string,
      filter: UserWordFilter,
      pagination: PaginationParams,
    ) {
      let list = userWords.filter((uw) => uw.userId === userId);
      if (filter.favoriteOnly) list = list.filter((uw) => uw.isFavorite);
      if (filter.status && filter.status !== 'tous') {
        list = list.filter((uw) => uw.status === filter.status);
      }
      if (filter.search) {
        const q = normalizeFrenchTerm(filter.search);
        list = list.filter((uw) => uw.word.normalizedLemma.includes(q));
      }
      const start = (pagination.page - 1) * pagination.limit;
      return buildPaginatedResult(
        list.slice(start, start + pagination.limit),
        list.length,
        pagination,
      );
    },
    async findAllByUser(userId) {
      return userWords.filter((uw) => uw.userId === userId);
    },
    async findByIdForUser(userId, userWordId) {
      return (
        userWords.find((uw) => uw.userId === userId && uw.id === userWordId) ??
        null
      );
    },
    async findByUserAndNormalizedLemma(userId, normalizedLemma) {
      return (
        userWords.find(
          (uw) =>
            uw.userId === userId && uw.word.normalizedLemma === normalizedLemma,
        ) ?? null
      );
    },
    async create(data: CreateUserWordData) {
      const word = words.find((w) => w.id === data.wordId)!;
      const uw: UserWord = {
        id: `uw-${userWords.length + 1}`,
        userId: data.userId,
        wordId: data.wordId,
        word,
        status: data.status,
        isFavorite: data.isFavorite,
        isCustom: data.isCustom,
        encounteredSentence: data.encounteredSentence,
        sourceType: data.sourceType,
        sourceDetail: data.sourceDetail,
        schedule: data.schedule,
        dueAt: data.dueAt,
        practiceCount: 0,
        lastPracticedAt: null,
        addedAt: data.dueAt,
      };
      userWords.push(uw);
      return uw;
    },
    async update(userWordId: string, data: UpdateUserWordData) {
      const idx = userWords.findIndex((uw) => uw.id === userWordId);
      const current = userWords[idx];
      const updated: UserWord = {
        ...current,
        ...(data.encounteredSentence !== undefined
          ? { encounteredSentence: data.encounteredSentence }
          : {}),
        ...(data.sourceType !== undefined ? { sourceType: data.sourceType } : {}),
        ...(data.sourceDetail !== undefined
          ? { sourceDetail: data.sourceDetail }
          : {}),
      };
      userWords[idx] = updated;
      return updated;
    },
    async setFavorite(userId, userWordId, isFavorite) {
      const uw = userWords.find(
        (item) => item.userId === userId && item.id === userWordId,
      );
      if (!uw) return null;
      uw.isFavorite = isFavorite;
      return uw;
    },
    async deleteForUser(userId, userWordId) {
      const before = userWords.length;
      userWords = userWords.filter(
        (uw) => !(uw.userId === userId && uw.id === userWordId),
      );
      return userWords.length < before;
    },
  };

  return { wordRepo, userWordRepo };
}

describe('Words & Dictionary use cases', () => {
  const clock: Clock = { now: () => new Date('2026-12-30T10:00:00.000Z') };

  it('recherche dans le dictionnaire en ignorant les accents', async () => {
    const { wordRepo } = createFakes();
    const search = new SearchDictionaryUseCase(wordRepo);

    expect(await search.execute('u-1', '')).toEqual([]);
    const results = await search.execute('u-1', 'perenn');
    expect(results).toHaveLength(1);
    expect(results[0].lemma).toBe('Pérenniser');
  });

  it('lie un mot existant du dictionnaire et crée un mot privé si absent', async () => {
    const { wordRepo, userWordRepo } = createFakes();
    const addWord = new AddWordUseCase(wordRepo, userWordRepo, clock);

    const fromDict = await addWord.execute('u-1', {
      term: 'pérenniser',
      encounteredSentence: 'Nous devons pérenniser ce projet stratégique.',
      sourceType: 'ouvrage',
    });
    expect(fromDict.word.createdBy).toBeNull();
    expect(fromDict.word.id).toBe('w-pub-1');

    // Doublon refusé
    await expect(
      addWord.execute('u-1', {
        term: 'Pérenniser',
        encounteredSentence: 'Autre phrase de contexte.',
        sourceType: 'autre',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONFLICT });

    // Mot absent du dictionnaire -> mot privé (createdBy = u-1)
    const privateWord = await addWord.execute('u-1', {
      term: 'interopérabilité',
      encounteredSentence: 'Nous visons une meilleure interopérabilité des outils.',
      sourceType: 'autre',
      customDefinition: 'Capacité de deux systèmes à communiquer.',
    });
    expect(privateWord.word.createdBy).toBe('u-1');
    expect(privateWord.word.isPublished).toBe(false);
  });

  it('rejette un terme ou une phrase trop courts', async () => {
    const { wordRepo, userWordRepo } = createFakes();
    const addWord = new AddWordUseCase(wordRepo, userWordRepo, clock);

    await expect(
      addWord.execute('u-1', {
        term: 'a',
        encounteredSentence: 'Phrase suffisamment longue.',
        sourceType: 'autre',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });

    await expect(
      addWord.execute('u-1', {
        term: 'Mot',
        encounteredSentence: 'trop',
        sourceType: 'autre',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_ERROR });
  });

  it('gère les favoris de façon idempotente sans toucher au planning ni au statut', async () => {
    const { wordRepo, userWordRepo } = createFakes();
    const addWord = new AddWordUseCase(wordRepo, userWordRepo, clock);
    const setFavorite = new SetFavoriteUseCase(userWordRepo);
    const listWords = new ListWordsUseCase(userWordRepo);

    const added = await addWord.execute('u-1', {
      term: 'pérenniser',
      encounteredSentence: 'Nous voulons pérenniser ce partenariat.',
      sourceType: 'ouvrage',
    });

    const fav1 = await setFavorite.execute('u-1', added.id, true);
    const fav2 = await setFavorite.execute('u-1', added.id, true);
    expect(fav1.isFavorite).toBe(true);
    expect(fav2.isFavorite).toBe(true);
    expect(fav2.status).toBe('nouveau');
    expect(fav2.schedule).toEqual(added.schedule);

    const favList = await listWords.execute('u-1', { favoriteOnly: true });
    expect(favList.items).toHaveLength(1);

    const unfav = await setFavorite.execute('u-1', added.id, false);
    expect(unfav.isFavorite).toBe(false);

    // Isolation : u-2 ne peut pas modifier le favori de u-1
    await expect(
      setFavorite.execute('u-2', added.id, true),
    ).rejects.toMatchObject({ code: ErrorCode.NOT_FOUND });
  });

  it('autorise la modification lexicale uniquement sur les mots privés et isole les lectures/suppressions', async () => {
    const { wordRepo, userWordRepo } = createFakes();
    const addWord = new AddWordUseCase(wordRepo, userWordRepo, clock);
    const getWord = new GetWordUseCase(userWordRepo);
    const updateWord = new UpdateWordUseCase(userWordRepo, wordRepo);
    const deleteWord = new DeleteWordUseCase(userWordRepo);

    const pub = await addWord.execute('u-1', {
      term: 'pérenniser',
      encounteredSentence: 'Phrase initiale suffisante.',
      sourceType: 'ouvrage',
    });
    const priv = await addWord.execute('u-1', {
      term: 'acronyme',
      encounteredSentence: 'Évitez cet acronyme en comité.',
      sourceType: 'autre',
    });

    // Interdit de modifier la définition d'un mot public
    await expect(
      updateWord.execute('u-1', pub.id, { definition: 'Autre définition' }),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });

    // Autorisé pour un mot privé
    const updatedPriv = await updateWord.execute('u-1', priv.id, {
      definition: 'Sigle prononcé comme un mot.',
      encounteredSentence: 'Expliquez chaque acronyme dès la première diapositive.',
    });
    expect(updatedPriv.word.definitions[0].text).toBe(
      'Sigle prononcé comme un mot.',
    );

    // Isolation u-2
    await expect(getWord.execute('u-2', priv.id)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
    await expect(deleteWord.execute('u-2', priv.id)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });

    // Suppression par u-1
    await deleteWord.execute('u-1', priv.id);
    await expect(getWord.execute('u-1', priv.id)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
