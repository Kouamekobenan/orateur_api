import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { ErrorCode, type ErrorCodeType } from '../../../domain/errors/error-codes.js';

export interface ApiErrorBody {
  code: ErrorCodeType;
  message: string;
  details: unknown;
}

const DOMAIN_TO_HTTP_STATUS: Record<ErrorCodeType, number> = {
  [ErrorCode.VALIDATION_ERROR]: HttpStatus.BAD_REQUEST,
  [ErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [ErrorCode.FORBIDDEN]: HttpStatus.FORBIDDEN,
  [ErrorCode.CSRF_INVALID]: HttpStatus.FORBIDDEN,
  [ErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ErrorCode.CONFLICT]: HttpStatus.CONFLICT,
  [ErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCode.QUOTA_EXCEEDED]: HttpStatus.TOO_MANY_REQUESTS,
  [ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE]: HttpStatus.SERVICE_UNAVAILABLE,
  [ErrorCode.INTERNAL_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
};

function httpStatusToErrorCode(status: number): ErrorCodeType {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return ErrorCode.VALIDATION_ERROR;
    case HttpStatus.UNAUTHORIZED:
      return ErrorCode.UNAUTHORIZED;
    case HttpStatus.FORBIDDEN:
      return ErrorCode.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return ErrorCode.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return ErrorCode.CONFLICT;
    case HttpStatus.TOO_MANY_REQUESTS:
      return ErrorCode.RATE_LIMITED;
    case HttpStatus.SERVICE_UNAVAILABLE:
      return ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE;
    default:
      return ErrorCode.INTERNAL_ERROR;
  }
}

function defaultFrenchMessage(status: number): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return 'Les données envoyées sont invalides.';
    case HttpStatus.UNAUTHORIZED:
      return 'Authentification requise ou session expirée.';
    case HttpStatus.FORBIDDEN:
      return 'Vous n’avez pas l’autorisation d’effectuer cette action.';
    case HttpStatus.NOT_FOUND:
      return 'La ressource demandée est introuvable.';
    case HttpStatus.CONFLICT:
      return 'Cette ressource existe déjà.';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'Trop de requêtes effectuées. Veuillez patienter quelques instants.';
    case HttpStatus.SERVICE_UNAVAILABLE:
      return 'Le service est temporairement indisponible.';
    default:
      return 'Une erreur interne est survenue.';
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof DomainError) {
      const status =
        DOMAIN_TO_HTTP_STATUS[exception.code] ?? HttpStatus.BAD_REQUEST;
      const body: ApiErrorBody = {
        code: exception.code,
        message: exception.message,
        details: exception.details ?? null,
      };
      response.status(status).json(body);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const rawResponse = exception.getResponse();

      let message = defaultFrenchMessage(status);
      let details: unknown = null;

      if (typeof rawResponse === 'string') {
        message = rawResponse;
      } else if (typeof rawResponse === 'object' && rawResponse !== null) {
        const obj = rawResponse as Record<string, unknown>;
        if (Array.isArray(obj.message)) {
          message = 'Les données envoyées sont invalides.';
          details = obj.message;
        } else if (typeof obj.message === 'string') {
          message =
            status === HttpStatus.TOO_MANY_REQUESTS
              ? defaultFrenchMessage(status)
              : obj.message;
          details = obj.details ?? null;
        }
      }

      const body: ApiErrorBody = {
        code: httpStatusToErrorCode(status),
        message,
        details,
      };
      response.status(status).json(body);
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.message : 'Erreur non gérée',
      exception instanceof Error ? exception.stack : undefined,
    );

    const body: ApiErrorBody = {
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Une erreur interne est survenue.',
      details: null,
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }
}
