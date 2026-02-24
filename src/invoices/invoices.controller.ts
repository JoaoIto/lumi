import {
    Controller,
    Get,
    Post,
    Query,
    UseInterceptors,
    UploadedFile,
    ParseFilePipe,
    MaxFileSizeValidator,
    FileTypeValidator
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InvoicesService } from './invoices.service';

@Controller('faturas')
export class InvoicesController {
    constructor(private readonly invoicesService: InvoicesService) { }

    @Post('upload')
    @UseInterceptors(FileInterceptor('file'))
    async uploadInvoice(
        @UploadedFile(
            new ParseFilePipe({
                validators: [
                    new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB MAX
                    new FileTypeValidator({ fileType: 'application/pdf' }), // APENAS PDF
                ],
            }),
        )
        file: Express.Multer.File,
    ) {
        return this.invoicesService.processInvoiceUpload(file);
    }

    @Get()
    async getInvoices(
        @Query('numero_cliente') clientNumber?: string,
        @Query('mes_referencia') referenceMonth?: string,
    ) {
        return this.invoicesService.findAll(clientNumber, referenceMonth);
    }

    @Get('dashboard')
    async getDashboardMetrics(
        @Query('numero_cliente') clientNumber?: string,
    ) {
        return this.invoicesService.getDashboardData(clientNumber);
    }
}
