import { Injectable } from '@nestjs/common';
import { PrismaService } from '../core/prisma/prisma.service';
import { Invoice, Prisma } from '@prisma/client';

@Injectable()
export class InvoicesRepository {
    constructor(private readonly prisma: PrismaService) { }

    async findByClientAndMonth(clientNumber: string, referenceMonth: string): Promise<Invoice | null> {
        return this.prisma.invoice.findFirst({
            where: {
                clientNumber,
                referenceMonth,
            },
        });
    }

    async createInvoice(data: Prisma.InvoiceCreateInput): Promise<Invoice> {
        return this.prisma.invoice.create({ data });
    }

    async findPaginated(
        whereCondition: Prisma.InvoiceWhereInput,
        skip: number,
        take: number
    ): Promise<[Invoice[], number]> {
        // Utiliza $transaction para paralelisar 2 rotinas de I/O em banco (Fetch + Count da Página)
        return this.prisma.$transaction([
            this.prisma.invoice.findMany({
                where: whereCondition,
                skip,
                take,
                orderBy: {
                    createdAt: 'desc',
                },
            }),
            this.prisma.invoice.count({ where: whereCondition }),
        ]);
    }

    async aggregateDashboard(clientNumber?: string) {
        return this.prisma.invoice.groupBy({
            by: ['referenceMonth'],
            where: {
                clientNumber: clientNumber ? clientNumber : undefined,
            },
            _sum: {
                totalConsumptionKwh: true,
                totalCompensatedKwh: true,
                totalValueWithoutGd: true,
                gdEconomyValue: true,
            },
            orderBy: {
                referenceMonth: 'asc',
            }
        });
    }

    async getClientsAggregatedData() {
        return this.prisma.invoice.groupBy({
            by: ['clientNumber'],
            _sum: {
                totalConsumptionKwh: true,
                gdEconomyValue: true,
                totalValueWithoutGd: true,
            },
            _count: {
                _all: true
            }
        });
    }
}
