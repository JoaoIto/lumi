import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CacheModule } from '@nestjs/cache-manager';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './core/prisma/prisma.module';
import { LlmModule } from './llm/llm.module';
import { InvoicesModule } from './invoices/invoices.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 15, // Max 15 requisições por IP a cada 60s (Segurança contra DDoS e esgotamento de Cota LLM)
    }]),
    CacheModule.register({
      isGlobal: true, // Cache ativado no nível raiz do app para ser usado nos Dashboards
      ttl: 30000, // 30 segundos de memória por default
    }),
    PrismaModule,
    LlmModule,
    InvoicesModule,
    HealthModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard, // Aplica Rate Limiting transparente em todas as rotas
    },
  ],
})
export class AppModule { }
