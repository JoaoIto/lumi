import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../core/prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { ConflictException } from '@nestjs/common';

describe('InvoicesService', () => {
    let service: InvoicesService;
    let prisma: PrismaService;
    let llm: LlmService;

    const mockPrismaService = {
        invoice: {
            findFirst: jest.fn(),
            create: jest.fn(),
            findMany: jest.fn(),
            groupBy: jest.fn(),
        },
    };

    const mockLlmService = {
        extractInvoiceData: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                InvoicesService,
                { provide: PrismaService, useValue: mockPrismaService },
                { provide: LlmService, useValue: mockLlmService },
            ],
        }).compile();

        service = module.get<InvoicesService>(InvoicesService);
        prisma = module.get<PrismaService>(PrismaService);
        llm = module.get<LlmService>(LlmService);

        // Clear all mocks before each test
        jest.clearAllMocks();
    });

    it('deve ser definido', () => {
        expect(service).toBeDefined();
    });

    describe('processInvoiceUpload', () => {
        const mockFile = {
            buffer: Buffer.from('fake pdf data'),
            originalname: 'fatura.pdf',
        } as Express.Multer.File;

        const mockExtractedData = {
            clientNumber: '1234567890',
            referenceMonth: 'SET/2024',
            electricalEnergyKwh: 50,
            electricalEnergyValue: 50.00,
            sceeEnergyKwh: 100,
            sceeEnergyValue: 100.00,
            compensatedEnergyKwh: 50,
            compensatedEnergyValue: -40.00,
            municipalLightingValue: 10.00,
        };

        it('deve calcular variaveis de negocio corretamente e salvar no banco', async () => {
            // Configurar o comportamento esperado dos mocks
            mockLlmService.extractInvoiceData.mockResolvedValue(mockExtractedData);
            mockPrismaService.invoice.findFirst.mockResolvedValue(null); // Nao existe fatura duplicada

            const expectedSavedInvoice = {
                id: 'uuid-123',
                ...mockExtractedData,
                totalConsumptionKwh: 150, // 50 + 100
                totalCompensatedKwh: 50,  // Igual ao compensatedEnergyKwh
                totalValueWithoutGd: 160, // 50 + 100 + 10
                gdEconomyValue: 40,       // Modulo do -40
                createdAt: new Date(),
            };

            mockPrismaService.invoice.create.mockResolvedValue(expectedSavedInvoice);

            const result = await service.processInvoiceUpload(mockFile);

            // Verificacoes
            expect(llm.extractInvoiceData).toHaveBeenCalledWith('ZmFrZSBwZGYgZGF0YQ=='); // "fake pdf data" em base64
            expect(prisma.invoice.findFirst).toHaveBeenCalledWith({
                where: { clientNumber: '1234567890', referenceMonth: 'SET/2024' }
            });
            expect(prisma.invoice.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    totalConsumptionKwh: 150,
                    gdEconomyValue: 40,
                })
            });
            expect(result).toEqual(expectedSavedInvoice);
        });

        it('deve jogar ConflictException se a fatura ja foi cadastrada', async () => {
            mockLlmService.extractInvoiceData.mockResolvedValue(mockExtractedData);
            // Simular que banco ja tem esse cadastro (duplicata)
            mockPrismaService.invoice.findFirst.mockResolvedValue({ id: 'existing-id' });

            await expect(service.processInvoiceUpload(mockFile)).rejects.toThrow(ConflictException);
            expect(prisma.invoice.create).not.toHaveBeenCalled();
        });

        it('deve jogar UnprocessableEntityException se o caso do LLM falhar miseravelmente na conversao', async () => {
            // Simulando a Rejeicao completa da cascata de LLM
            mockLlmService.extractInvoiceData.mockRejectedValue(new Error('Falha no processamento da IA'));
            mockPrismaService.invoice.findFirst.mockResolvedValue(null);

            await expect(service.processInvoiceUpload(mockFile)).rejects.toThrow('Falha no processamento da IA');
            expect(prisma.invoice.create).not.toHaveBeenCalled();
        });

        it('deve rejeitar se o buffer do arquivo for vazio', async () => {
            const emptyFile = { ...mockFile, buffer: undefined } as unknown as Express.Multer.File;

            await expect(service.processInvoiceUpload(emptyFile)).rejects.toThrow();
            expect(llm.extractInvoiceData).not.toHaveBeenCalled();
            expect(prisma.invoice.create).not.toHaveBeenCalled();
        });
    });

    describe('getDashboardData', () => {
        it('deve formatar corretamente dados de consolidacao usando GroupBy nativo do Banco', async () => {
            mockPrismaService.invoice.groupBy.mockResolvedValue([
                {
                    referenceMonth: 'JAN/2024',
                    _sum: { totalConsumptionKwh: 100, totalCompensatedKwh: 20, totalValueWithoutGd: 100, gdEconomyValue: 10 }
                },
                {
                    referenceMonth: 'FEV/2024',
                    _sum: { totalConsumptionKwh: 150, totalCompensatedKwh: 30, totalValueWithoutGd: 150, gdEconomyValue: 15 }
                },
            ]);

            const result = await service.getDashboardData();

            expect(result).toHaveLength(2);
            expect(result[0].energyMetrics.consumptionKwh).toBe(100);
            expect(result[1].financialMetrics.gdEconomyValue).toBe(15);
        });
    });
});
