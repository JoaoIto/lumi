import { Injectable, Logger, ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../core/prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { Invoice } from '@prisma/client';

@Injectable()
export class InvoicesService {
    private readonly logger = new Logger(InvoicesService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly llmService: LlmService,
    ) { }

    async processInvoiceUpload(file: Express.Multer.File): Promise<Invoice> {
        this.logger.log(`Iniciando processamento. Arquivo Recebido: ${file?.originalname}, Tamanho: ${file?.size} bytes, Mimetype: ${file?.mimetype}`);

        if (!file?.buffer) {
            throw new UnprocessableEntityException('Arquivo vazio ou não anexado corretamente no form-data.');
        }

        // 1. Extrai o Base64 Data do buffer para o LLM
        const base64Data = file.buffer.toString('base64');

        // 2. Aciona IA para ler a imagem
        const extractedData = await this.llmService.extractInvoiceData(base64Data);

        // Verificação de segurança: verificar se a fatura já existe no banco
        const existing = await this.prisma.invoice.findFirst({
            where: {
                clientNumber: extractedData.clientNumber,
                referenceMonth: extractedData.referenceMonth,
            },
        });

        if (existing) {
            this.logger.warn(`Fatura referente ao cliente ${extractedData.clientNumber} em ${extractedData.referenceMonth} já está cadastrada.`);
            throw new ConflictException('Esta fatura já foi processada anteriormente.');
        }

        // 3. Processamento e Variáveis de Negócio

        const ensureFloat = (val: any) => typeof val === 'number' ? val : parseFloat(String(val).replace(',', '.')) || 0;

        // Consumo de Energia Elétrica (kWh)
        const totalConsumptionKwh = ensureFloat(extractedData.electricalEnergyKwh) + ensureFloat(extractedData.sceeEnergyKwh);

        // Energia Compensada (kWh)
        const totalCompensatedKwh = ensureFloat(extractedData.compensatedEnergyKwh);

        // Valor Total sem GD (R$)
        const totalValueWithoutGd = ensureFloat(extractedData.electricalEnergyValue) + ensureFloat(extractedData.sceeEnergyValue) + ensureFloat(extractedData.municipalLightingValue);

        // Economia GD (R$)
        const gdEconomyValue = Math.abs(ensureFloat(extractedData.compensatedEnergyValue));

        // 4. Salvar no banco Mapeando tudo
        const createdInvoice = await this.prisma.invoice.create({
            data: {
                clientNumber: String(extractedData.clientNumber).trim(),
                referenceMonth: String(extractedData.referenceMonth).trim(),
                electricalEnergyKwh: ensureFloat(extractedData.electricalEnergyKwh),
                electricalEnergyValue: ensureFloat(extractedData.electricalEnergyValue),
                sceeEnergyKwh: ensureFloat(extractedData.sceeEnergyKwh),
                sceeEnergyValue: ensureFloat(extractedData.sceeEnergyValue),
                compensatedEnergyKwh: ensureFloat(extractedData.compensatedEnergyKwh),
                compensatedEnergyValue: ensureFloat(extractedData.compensatedEnergyValue),
                municipalLightingValue: ensureFloat(extractedData.municipalLightingValue),

                // Calculados
                totalConsumptionKwh,
                totalCompensatedKwh,
                totalValueWithoutGd,
                gdEconomyValue,
            },
        });

        this.logger.log(`Fatura de ${extractedData.clientNumber} persistida com sucesso! (#${createdInvoice.id})`);

        return createdInvoice;
    }

    async findAll(clientNumber?: string, referenceMonth?: string, page: number = 1, limit: number = 20) {
        const skip = (page - 1) * limit;

        const whereCondition = {
            clientNumber: clientNumber ? { contains: clientNumber } : undefined,
            referenceMonth: referenceMonth ? { contains: referenceMonth } : undefined,
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.invoice.findMany({
                where: whereCondition,
                skip: skip,
                take: limit,
                orderBy: {
                    createdAt: 'desc',
                },
            }),
            this.prisma.invoice.count({ where: whereCondition }),
        ]);

        return {
            data,
            meta: {
                total,
                page,
                last_page: Math.ceil(total / limit),
                limit
            }
        };
    }

    async getDashboardData(clientNumber?: string) {
        // Agrupamento verdadeiro delegado à engine do banco de dados (Prisma)
        const groupedInvoices = await this.prisma.invoice.groupBy({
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
        });

        // O Dashboard pede retornos consolidados, então processamos as somas agrupadas
        const dashboard = groupedInvoices.map(group => ({
            referenceMonth: group.referenceMonth,
            energyMetrics: {
                consumptionKwh: group._sum.totalConsumptionKwh || 0,
                compensatedKwh: group._sum.totalCompensatedKwh || 0,
            },
            financialMetrics: {
                totalWithoutGdValue: group._sum.totalValueWithoutGd || 0,
                gdEconomyValue: group._sum.gdEconomyValue || 0,
            },
        }));

        // Retorna ordenado alfabeticamente ou conforme string (podemos delegar isso primariamente)
        return dashboard;
    }

    async getClientsAggregatedData() {
        const grouped = await this.prisma.invoice.groupBy({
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

        return grouped.map(g => ({
            clientNumber: g.clientNumber,
            invoiceCount: g._count._all,
            totalConsumptionKwh: g._sum.totalConsumptionKwh || 0,
            totalEconomyValue: g._sum.gdEconomyValue || 0,
            totalValueWithoutGd: g._sum.totalValueWithoutGd || 0,
        }));
    }
}
