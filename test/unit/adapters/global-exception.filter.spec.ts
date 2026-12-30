import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import { vi } from 'vitest';
import { GlobalExceptionFilter } from '../../../src/adapters/http/filters/global-exception.filter.js';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';

function createMockHost() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('transforme une DomainError en réponse structurée', () => {
    const { host, status, json } = createMockHost();
    filter.catch(
      new DomainError(ErrorCode.CONFLICT, 'Ce mot existe déjà.', { field: 'term' }),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      code: ErrorCode.CONFLICT,
      message: 'Ce mot existe déjà.',
      details: { field: 'term' },
    });
  });

  it('transforme une erreur de validation NestJS (liste de messages)', () => {
    const { host, status, json } = createMockHost();
    filter.catch(
      new BadRequestException(['email doit être valide']),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Les données envoyées sont invalides.',
      details: ['email doit être valide'],
    });
  });

  it('transforme une HttpException simple', () => {
    const { host, status, json } = createMockHost();
    filter.catch(new NotFoundException('Ressource introuvable.'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith({
      code: ErrorCode.NOT_FOUND,
      message: 'Ressource introuvable.',
      details: null,
    });
  });

  it('masque les détails techniques pour les erreurs internes', () => {
    const { host, status, json } = createMockHost();
    filter.catch(new Error('secret db crash'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Une erreur interne est survenue.',
      details: null,
    });
  });
});
