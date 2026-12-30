import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import { Public } from '../../../infrastructure/security/public.decorator.js';

export interface HealthResponse {
  status: 'ok';
  database: 'up';
  timestamp: string;
  uptimeSeconds: number;
}

@ApiTags('Santé')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Contrôle de santé de l’API et de la base de données' })
  @ApiResponse({ status: 200, description: 'Service opérationnel' })
  @ApiResponse({ status: 503, description: 'Base de données indisponible' })
  async check(): Promise<HealthResponse> {
    const dbUp = await this.prisma.isHealthy();
    if (!dbUp) {
      throw new ServiceUnavailableException(
        'La base de données est actuellement indisponible.',
      );
    }

    return {
      status: 'ok',
      database: 'up',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
