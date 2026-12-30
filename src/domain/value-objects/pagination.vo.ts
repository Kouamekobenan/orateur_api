export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export function normalizePagination(
  page?: number,
  limit?: number,
): PaginationParams {
  const safePage =
    typeof page === 'number' && Number.isFinite(page) && page >= 1
      ? Math.floor(page)
      : DEFAULT_PAGE;

  const safeLimit =
    typeof limit === 'number' && Number.isFinite(limit) && limit >= 1
      ? Math.min(Math.floor(limit), MAX_PAGE_LIMIT)
      : DEFAULT_PAGE_LIMIT;

  return { page: safePage, limit: safeLimit };
}

export function buildPaginatedResult<T>(
  items: T[],
  total: number,
  params: PaginationParams,
): PaginatedResult<T> {
  const safeTotal = Math.max(0, total);
  const totalPages =
    safeTotal === 0 ? 0 : Math.ceil(safeTotal / params.limit);

  return {
    items,
    meta: {
      page: params.page,
      limit: params.limit,
      total: safeTotal,
      totalPages,
    },
  };
}
