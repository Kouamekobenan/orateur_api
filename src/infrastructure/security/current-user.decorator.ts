import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { UserRole } from '../../domain/entities/user.entity.js';

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user) {
      throw new Error('Utilisateur authentifié absent du contexte de requête.');
    }
    return request.user;
  },
);
