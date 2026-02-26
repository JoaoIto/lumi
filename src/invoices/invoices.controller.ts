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
    RequestTimeoutException,
    Param
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CacheInterceptor } from '@nestjs/cache-manager';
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
    @ApiResponse({ status: 400, description: 'Bad Request: O formulário form-data está quebrado, vazio ou superior ao limite paramétrico de 5MB.' })
    @ApiResponse({ status: 409, description: 'Conflict: Fatura deste Cliente nesta Instalação já foi processada neste Mês (Duplicada).' })
    @ApiResponse({ status: 422, description: 'Unprocessable Entity: Formato de arquivo recusado, criptografado ou o LLM não pôde ler a fatura corretamente.' })
    @ApiResponse({ status: 502, description: 'Bad Gateway: Falha de comunicação genérica com os servidores da Inteligência Artificial por Timeout.' })
    @ApiResponse({ status: 503, description: 'Service Unavailable: O LLM está indisponível ou estourou sua cota de taxa limite de requisições de Hardware (HTTP 429).' })
    @UseInterceptors(FileInterceptor('file', {
        limits: {
            fileSize: 5 * 1024 * 1024, // 5 MB no Buffer Nativo para impedir OOM (Out Of Memory)
        }
    }))
    async uploadInvoice(
        @UploadedFile(
            new ParseFilePipe({
                validators: [
                    new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB MAX
                    new FileTypeValidator({ fileType: 'application/pdf' }), // APENAS PDF
                ],
                fileIsRequired: true,
                exceptionFactory: (error) => new BadRequestException(`O Upload foi rejeitado antes da Visão Computacional: O Arquivo falhou na pré-validação do servidor (${error}). Verifique se é um arquivo de form-data puro .PDF menor que 5MB.`),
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
    @ApiOperation({ summary: 'Listar Catálogo Global (Paginado)', description: 'Retorna todas as faturas do banco de dados paginadas. Preserva a V8 Memory do Node.js.' })
    @ApiQuery({ name: 'page', required: false, description: 'Página atual (default: 1)' })
    @ApiQuery({ name: 'limit', required: false, description: 'Tamanho limite da página (default: 20)' })
    @ApiResponse({ status: 200, description: 'Lista paginada retornada contendo metadata.' })
    async getAllInvoices(
        @Query('page') page: string = '1',
        @Query('limit') limit: string = '20',
    ) {
        return this.invoicesService.findAll(undefined, undefined, Number(page), Number(limit));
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
    @ApiOperation({ summary: 'Listar Biblioteca Individual com Filtros e Paginação', description: 'Obriga filtragem e pagina os resultados encontrados.' })
    @ApiQuery({ name: 'numero_cliente', required: false, description: 'Identificador do número da instalação/cliente.' })
    @ApiQuery({ name: 'mes_referencia', required: false, description: 'Nome exato correspondente ao layout "Mês/Ano". Ex: JAN/2024.' })
    @ApiQuery({ name: 'page', required: false, description: 'Página atual (default: 1)' })
    @ApiQuery({ name: 'limit', required: false, description: 'Tamanho limite da página (default: 20)' })
    @ApiResponse({ status: 200, description: 'Lista de faturas correspondentes injetada com sucesso.' })
    @ApiResponse({ status: 400, description: 'Nenhum parâmetro de filtro foi informado.' })
    async getInvoices(
        @Query('numero_cliente') clientNumber?: string,
        @Query('mes_referencia') referenceMonth?: string,
        @Query('page') page: string = '1',
        @Query('limit') limit: string = '20',
    ) {
        if (!clientNumber && !referenceMonth) {
            throw new BadRequestException('Você deve acessar informando `numero_cliente` ou `mes_referencia`.');
        }
        return this.invoicesService.findAll(clientNumber, referenceMonth, Number(page), Number(limit));
    }
}
