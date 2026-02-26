import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { BadRequestException } from '@nestjs/common';

describe('InvoicesController', () => {
    let controller: InvoicesController;
    let service: InvoicesService;

    const mockInvoicesService = {
        processInvoiceUpload: jest.fn(),
        findAll: jest.fn(),
        getDashboardData: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [InvoicesController],
            providers: [
                {
                    provide: InvoicesService,
                    useValue: mockInvoicesService,
                },
            ],
        }).compile();

        controller = module.get<InvoicesController>(InvoicesController);
        service = module.get<InvoicesService>(InvoicesService);
        jest.clearAllMocks();
    });

    it('deve estar definido', () => {
        expect(controller).toBeDefined();
    });

    describe('Rotas e Controladores', () => {
        it('deve chamar o servico com o arquivo (POST /faturas/upload)', async () => {
            const mockFile = { originalname: 'test.pdf' } as Express.Multer.File;
            mockInvoicesService.processInvoiceUpload.mockResolvedValue({ id: 'uuid-123' });

            const result = await controller.uploadInvoice(mockFile);

            expect(service.processInvoiceUpload).toHaveBeenCalledWith(mockFile);
            expect(result).toEqual({ id: 'uuid-123' });
        });

        it('deve listar tudo direto e sem filtros na rota global (GET /faturas/all)', async () => {
            mockInvoicesService.findAll.mockResolvedValue([]);

            await controller.getAllInvoices();

            expect(service.findAll).toHaveBeenCalledWith(undefined, undefined, 1, 20); // Fallback page/limit default
        });

        it('deve repassar queries de cliente e mes corretas para o servico (GET /faturas)', async () => {
            mockInvoicesService.findAll.mockResolvedValue([]);

            await controller.getInvoices('123', 'JAN');

            expect(service.findAll).toHaveBeenCalledWith('123', 'JAN', 1, 20);
        });

        it('deve estourar BadRequestException se buscar (GET /faturas) puramente sem filtros', async () => {
            // Validando a reestruturação amigavel do Frontend
            await expect(controller.getInvoices(undefined, undefined)).rejects.toThrow(BadRequestException);
        });

        it('deve acionar getDashboardData sem parametros na rota Global (GET /faturas/dashboard)', async () => {
            mockInvoicesService.getDashboardData.mockResolvedValue({});

            await controller.getDashboardMetricsGlobal();

            expect(service.getDashboardData).toHaveBeenCalledWith(); // Zero args
        });

        it('deve acionar getDashboardData passando o parametro na rota Individual (GET /faturas/dashboard/:numero_cliente)', async () => {
            mockInvoicesService.getDashboardData.mockResolvedValue({});

            await controller.getDashboardMetricsClient('123');

            expect(service.getDashboardData).toHaveBeenCalledWith('123'); // Com arg
        });
    });
});
