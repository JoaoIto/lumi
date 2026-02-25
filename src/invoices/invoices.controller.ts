import {
    Controller,
    Get,
    Post,
    Query,
    UseInterceptors,
    UploadedFile,
    ParseFilePipe,
    MaxFileSizeValidator,
    FileTypeValidator,
    BadRequestException,
    Param
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';

@ApiTags('Faturas')
@Controller('faturas')
export class InvoicesController {
    constructor(private readonly invoicesService: InvoicesService) { }

    @Post('upload')
    @ApiOperation({ summary: 'Upload e Processamento via IA', description: 'Recebe uma fatura CEMIG em PDF. Um modelo de Visão Computacional extrai os dados, realiza os cálculos contábeis e salva no banco de dados isolado.' })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        description: 'Fatura Original em PDF (Máx 5MB).',
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({ status: 201, description: 'Fatura da Cemig extraída, calculada e salva com sucesso.' })
    @ApiResponse({ status: 409, description: 'Conflito: Fatura deste Cliente neste respectivo Mês já está cadastrada.' })
    @ApiResponse({ status: 422, description: 'Entidade Improcessável: Formato de arquivo recusado, não anexado, ou o LLM não conseguiu identificar a leitura.' })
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

    @Get('clientes')
    @ApiOperation({ summary: 'Listar Todos os Clientes com Agregação', description: 'Retorna uma lista única de todos os clientes registrados, somando o histórico financeiro e de consumo de cada um (Lifetime Value).' })
    @ApiResponse({ status: 200, description: 'Lista de clientes com dados de faturas contabilizados.' })
    async getClients() {
        return this.invoicesService.getClientsAggregatedData();
    }

    @Get('all')
    @ApiOperation({ summary: 'Listar Catálogo Global (Sem Filtros)', description: 'Retorna absolutamente todas as faturas do banco de dados (Cuidado com retornos pesados).' })
    @ApiResponse({ status: 200, description: 'Lista completa retornada contendo todas as linhas.' })
    async getAllInvoices() {
        return this.invoicesService.findAll();
    }

    @Get('dashboard')
    @ApiOperation({ summary: 'Relatório Agregado Geral para Dashboards', description: 'Traz a totalidade do consumo em kWh consolidado de TODOS os clientes como Big Data.' })
    @ApiResponse({ status: 200, description: 'Tabela condensada Global (Consumo x Financeiro) servido em Data Aggregation.' })
    async getDashboardMetricsGlobal() {
        return this.invoicesService.getDashboardData();
    }

    @Get('dashboard/:numero_cliente')
    @ApiOperation({ summary: 'Relatório Agregado Individual para Dashboards', description: 'Gera um BI exato apenas para 1 cliente unificado (Baseado no seu número de instalação).' })
    @ApiResponse({ status: 200, description: 'Tabela condensada Individual (Consumo x Financeiro) servido em Data Aggregation.' })
    async getDashboardMetricsClient(
        @Param('numero_cliente') clientNumber: string,
    ) {
        return this.invoicesService.getDashboardData(clientNumber);
    }

    @Get()
    @ApiOperation({ summary: 'Listar Biblioteca Individual com Filtros', description: 'Ao contrário da rota /all, esta rota OBRIGA a inserção de ao menos 1 parâmetro de filtro para varrer faturas específicas no sistema.' })
    @ApiQuery({ name: 'numero_cliente', required: false, description: 'Identificador do número da instalação/cliente.' })
    @ApiQuery({ name: 'mes_referencia', required: false, description: 'Nome exato correspondente ao layout "Mês/Ano". Ex: JAN/2024.' })
    @ApiResponse({ status: 200, description: 'Lista de faturas correspondentes injetada com sucesso.' })
    @ApiResponse({ status: 400, description: 'Nenhum parâmetro de filtro foi informado.' })
    async getInvoices(
        @Query('numero_cliente') clientNumber?: string,
        @Query('mes_referencia') referenceMonth?: string,
    ) {
        if (!clientNumber && !referenceMonth) {
            throw new BadRequestException('Você acessar a rota de Biblioteca Direta. Informe `numero_cliente` ou `mes_referencia`. Se deseja obter TODAS as matrizes ignorando performance, utilize a rota: /faturas/all');
        }
        return this.invoicesService.findAll(clientNumber, referenceMonth);
    }
}
