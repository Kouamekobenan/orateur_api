import { Global, Module } from '@nestjs/common';
import { CLOCK_PORT } from '../../application/ports/clock.port.js';
import { PASSWORD_HASHER } from '../../application/ports/password-hasher.port.js';
import { TOKEN_SERVICE } from '../../application/ports/token-service.port.js';
import { SystemClock } from '../clock/system.clock.js';
import { Argon2PasswordHasher } from './argon2-password-hasher.js';
import { CsrfGuard } from './csrf.guard.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JwtTokenService } from './jwt-token.service.js';

@Global()
@Module({
  providers: [
    { provide: CLOCK_PORT, useClass: SystemClock },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    JwtAuthGuard,
    CsrfGuard,
  ],
  exports: [
    CLOCK_PORT,
    PASSWORD_HASHER,
    TOKEN_SERVICE,
    JwtAuthGuard,
    CsrfGuard,
  ],
})
export class SecurityModule {}
