import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { configureApp } from '../../src/adapters/http/app-setup.js';
import { AppModule } from '../../src/app.module.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

describe('HealthController (e2e)', () => {
  let app: INestApplication<Server>;
  const prismaMock = {
    isHealthy: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
    $connect: vi.fn().mockResolvedValue(undefined),
    $disconnect: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    process.env.SKIP_DB_CONNECT = 'true';
    prismaMock.isHealthy.mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/v1/health renvoie 200 quand la base répond', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toMatchObject({
      status: 'ok',
      database: 'up',
    });
    expect(typeof res.body.timestamp).toBe('string');
    expect(typeof res.body.uptimeSeconds).toBe('number');
  });

  it('GET /api/v1/health renvoie 503 au format unique quand la base est indisponible', async () => {
    prismaMock.isHealthy.mockResolvedValueOnce(false);

    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(503);

    expect(res.body).toEqual({
      code: 'EXTERNAL_SERVICE_UNAVAILABLE',
      message: 'La base de données est actuellement indisponible.',
      details: null,
    });
  });

  it('renvoie 404 au format unique pour une route inexistante', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/route-inexistante')
      .expect(404);

    expect(res.body.code).toBe('NOT_FOUND');
    expect(typeof res.body.message).toBe('string');
  });
});
