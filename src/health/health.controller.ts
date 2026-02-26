import { Controller, Get } from '@nestjs/common';
import { HealthCheckService, HealthCheck, PrismaHealthIndicator } from '@nestjs/terminus';
import { PrismaService } from '../core/prisma/prisma.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Monitoramento de Status')
@Controller('health')
export class HealthController {
    constructor(
        private health: HealthCheckService,
        private db: PrismaHealthIndicator,
        private prisma: PrismaService,
    ) { }

    @Get()
    @HealthCheck()
    @ApiOperation({ summary: 'Liveness / Readiness Probe', description: 'Realiza ping periódico validando a instância Node e conexão Prisma-PostgreSQL.' })
    @ApiResponse({ status: 200, description: 'O Microserviço está operante no cluster.' })
    @ApiResponse({ status: 503, description: 'Indisponibilidade ou queda de DB detectada.' })
    check() {
        return this.health.check([
            () => this.db.pingCheck('postgres', this.prisma),
        ]);
    }
}
