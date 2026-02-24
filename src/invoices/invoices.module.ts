import { Module } from '@nestjs/common';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { PrismaModule } from '../core/prisma/prisma.module';
import { LlmModule } from '../llm/llm.module';

@Module({
    imports: [PrismaModule, LlmModule],
    controllers: [InvoicesController],
    providers: [InvoicesService],
})
export class InvoicesModule { }
