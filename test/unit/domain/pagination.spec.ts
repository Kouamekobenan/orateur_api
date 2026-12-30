import {
  buildPaginatedResult,
  DEFAULT_PAGE,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  normalizePagination,
} from '../../../src/domain/value-objects/pagination.vo.js';

describe('Pagination value object', () => {
  it('applique les valeurs par défaut quand les paramètres sont absents ou invalides', () => {
    expect(normalizePagination()).toEqual({
      page: DEFAULT_PAGE,
      limit: DEFAULT_PAGE_LIMIT,
    });
    expect(normalizePagination(0, -5)).toEqual({
      page: DEFAULT_PAGE,
      limit: DEFAULT_PAGE_LIMIT,
    });
    expect(normalizePagination(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({
      page: DEFAULT_PAGE,
      limit: DEFAULT_PAGE_LIMIT,
    });
  });

  it('plafonne la limite à MAX_PAGE_LIMIT et tronque les flottants', () => {
    expect(normalizePagination(2.8, 500)).toEqual({
      page: 2,
      limit: MAX_PAGE_LIMIT,
    });
  });

  it('construit les métadonnées paginées', () => {
    const result = buildPaginatedResult(['a', 'b'], 45, { page: 1, limit: 20 });
    expect(result).toEqual({
      items: ['a', 'b'],
      meta: {
        page: 1,
        limit: 20,
        total: 45,
        totalPages: 3,
      },
    });
  });

  it('renvoie totalPages = 0 quand le total est 0 ou négatif', () => {
    const result = buildPaginatedResult([], -1, { page: 1, limit: 20 });
    expect(result.meta.total).toBe(0);
    expect(result.meta.totalPages).toBe(0);
  });
});
