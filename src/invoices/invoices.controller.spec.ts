import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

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

        it('deve repassar queries de cliente e mes corretas para o servico (GET /faturas)', async () => {
            mockInvoicesService.findAll.mockResolvedValue([]);

            await controller.getInvoices('123', 'JAN');

            expect(service.findAll).toHaveBeenCalledWith('123', 'JAN');
        });

        it('deve acionar getDashboardData corretamente sem parametros se faltarem (GET /faturas/dashboard)', async () => {
            mockInvoicesService.getDashboardData.mockResolvedValue({});

            await controller.getDashboardMetrics();

            expect(service.getDashboardData).toHaveBeenCalledWith(undefined);
        });
    });
});
