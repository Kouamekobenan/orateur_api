import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env.validation.js';

export function createLoggerConfig(config: ConfigService<AppEnv, true>): Params {
  const nodeEnv = config.get('NODE_ENV', { infer: true });
  const level = config.get('LOG_LEVEL', { infer: true });

  return {
    pinoHttp: {
      level,
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const existing = req.headers['x-request-id'];
        const id =
          typeof existing === 'string' && existing.trim().length > 0
            ? existing.trim()
            : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'res.headers["set-cookie"]',
          '*.password',
          '*.passwordHash',
          '*.token',
          '*.refreshToken',
          '*.secret',
          '*.apiKey',
        ],
        censor: '[MASQUÉ]',
      },
      customProps: (req: IncomingMessage) => ({
        requestId: req.id,
      }),
      transport:
        nodeEnv === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                colorize: true,
                singleLine: true,
                ignore: 'pid,hostname',
                translateTime: 'HH:MM:ss',
              },
            }
          : undefined,
    },
  };
}
