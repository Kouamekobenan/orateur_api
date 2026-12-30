import {
  inferRegisterFromTags,
  parseKaikkiRecord,
} from '../../../scripts/import-dictionary.js';

describe('import-dictionary parser', () => {
  it('parse une entrée kaikki.org française et conserve source, licence et auteur Tatoeba', () => {
    const line = JSON.stringify({
      lang_code: 'fr',
      word: 'étayer',
      pos: 'verb',
      senses: [
        {
          glosses: ['Appuyer un raisonnement par des preuves.'],
          examples: [{ text: 'Il a étayé son propos par des faits.' }],
          synonyms: [{ word: 'argumenter' }],
          antonyms: [{ word: 'affaiblir' }],
          tags: ['elevated'],
        },
      ],
    });

    const lexique = new Map([['etayer', 11.4]]);
    const tatoeba = new Map([
      [
        'etayer',
        [
          {
            text: 'Elle a su étayer son discours avec clarté.',
            source: 'Tatoeba',
            licence: 'CC BY 2.0 FR',
            author: 'AuteurTest',
          },
        ],
      ],
    ]);

    const entry = parseKaikkiRecord(line, lexique, tatoeba, false);
    expect(entry).not.toBeNull();
    expect(entry?.lemma).toBe('Étayer');
    expect(entry?.register).toBe('soutenu');
    expect(entry?.frequency).toBe(11.4);
    expect(entry?.isPublished).toBe(false);
    expect(entry?.source).toContain('Wiktionnaire');
    expect(entry?.licence).toBe('CC BY-SA 4.0');
    expect(entry?.examples).toHaveLength(2);
    expect(entry?.examples[1].author).toBe('AuteurTest');
  });

  it('ignore les entrées non françaises ou invalides', () => {
    expect(
      parseKaikkiRecord('{"lang_code":"en","word":"test"}', new Map(), new Map(), false),
    ).toBeNull();
    expect(parseKaikkiRecord('not json', new Map(), new Map(), false)).toBeNull();
    expect(inferRegisterFromTags(['formal'])).toBe('formel');
    expect(inferRegisterFromTags([])).toBe('courant');
  });
});
