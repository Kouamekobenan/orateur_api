import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { ErrorCode } from '../../../src/domain/errors/error-codes.js';

describe('DomainError', () => {
  it('crée une erreur avec code, message et détails', () => {
    const error = new DomainError(
      ErrorCode.NOT_FOUND,
      'Mot introuvable.',
      { id: '123' },
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.name).toBe('DomainError');
    expect(error.code).toBe(ErrorCode.NOT_FOUND);
    expect(error.message).toBe('Mot introuvable.');
    expect(error.details).toEqual({ id: '123' });
  });

  it('accepte des détails absents', () => {
    const error = new DomainError(ErrorCode.CONFLICT, 'Doublon détecté.');
    expect(error.details).toBeUndefined();
  });
});
