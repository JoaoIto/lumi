import { Injectable, Logger, UnprocessableEntityException, ServiceUnavailableException, BadGatewayException, RequestTimeoutException } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface ExtractedInvoiceData {
    clientNumber: string;
    referenceMonth: string;
    electricalEnergyKwh: number;
    electricalEnergyValue: number;
    sceeEnergyKwh: number;
    sceeEnergyValue: number;
    compensatedEnergyKwh: number;
    compensatedEnergyValue: number;
    municipalLightingValue: number;
}

@Injectable()
export class LlmService {
    private readonly logger = new Logger(LlmService.name);
    private ai: GoogleGenerativeAI;

    // Cascata de modelos (do mais veloz/ideal para o fallback mais antigo)
    private readonly modelsFallbacks = [
        'gemini-2.5-flash',
        'gemini-1.5-flash',
        'gemini-2.5-pro',
        'gemini-1.5-pro',
        'gemini-pro-vision',
    ];

    constructor() {
        this.ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
    }



    /**
     * Extrai os dados valiosos de uma fatura PDF em Buffer Base64
     */
    async extractInvoiceData(fileBase64: string): Promise<ExtractedInvoiceData> {
        this.logger.log('Enviando documento para a API Gemini (Iniciando tentativa em cascata de modelos)...');

        const prompt = "Você é um extrator de dados de contabilidade. Extraia da fatura as chaves a seguir em formato estrito JSON (SEM MARKDOWN, SEM BACKTICKS, NENHUM OUTRO TEXTO NA RESPOSTA). Retorne a string json puramente do começo ao fim:\n\n{\"clientNumber\": \"string\", \"referenceMonth\": \"string\", \"electricalEnergyKwh\": 0.0, \"electricalEnergyValue\": 0.0, \"sceeEnergyKwh\": 0.0, \"sceeEnergyValue\": 0.0, \"compensatedEnergyKwh\": 0.0, \"compensatedEnergyValue\": 0.0, \"municipalLightingValue\": 0.0}.\n\nSubstitua vírgulas por pontos nos valores numéricos. Valores negativos devolva em positivo na conversão numérico. Use 0 se não encontrar algo tributável.";

        const pdfPart = {
            inlineData: {
                data: fileBase64,
                mimeType: "application/pdf"
            },
        };

        let lastError: any;

        for (const modelName of this.modelsFallbacks) {
            try {
                this.logger.log(`Tentando extração usando o modelo: ${modelName}`);
                const model = this.ai.getGenerativeModel({
                    model: modelName,
                    generationConfig: {
                        temperature: 0, // Determinismo Absoluto melhora performance substancialmente sem estourar compatibilidade
                    }
                });

                // Utiliza Promise.race para criar um "Timeout de Segurança" (Maximum Execution Time).
                // Evita que a API fique travando infinitamente aguardando o Gemini caso a rede da Google sofra demoras (Hanging).
                // Quem responder primeiro ganha: se passar de 25s, o Timeout vence e rejeita disparando RequestTimeoutException.
                const result = await Promise.race([
                    model.generateContent([prompt, pdfPart]),
                    new Promise<any>((_, reject) =>
                        setTimeout(() => reject(new RequestTimeoutException(`O modelo ${modelName} excedeu o tempo limite de segurança de 25 segundos e foi interrompido. Tente enviar novamente.`)), 25000)
                    )
                ]);
                const response = await result.response;
                const text = response.text();

                if (!text) {
                    throw new Error('A resposta do modelo de IA retornou vazia.');
                }

                this.logger.log(`JSON obtido com sucesso pelo LLM no modelo ${modelName}!`);
                const clearJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
                const parsedData: ExtractedInvoiceData = JSON.parse(clearJson);

                return parsedData;

            } catch (error: any) {
                this.logger.warn(`Falha na extração com o modelo ${modelName} -> ${error?.message || 'Erro desconhecido'}`);
                lastError = error;

                // Stop cascade early if quota is exceeded or API Key is completely invalid
                const errMsg = String(error?.message).toLowerCase();
                if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('resource exhausted')) {
                    lastError = new ServiceUnavailableException('A API da Google AI está sobrecarregada ou sem cota temporária (Rate Limit 429). Tente novamente em alguns minutos.');
                    break;
                }
                if (errMsg.includes('api key not valid') || errMsg.includes('403')) {
                    lastError = new ServiceUnavailableException('Chave de API do servidor de IA inválida ou sem permissão.');
                    break;
                }
                // Continua o loop testando o próximo modelo na cascata
            }
        }

        this.logger.error(`=== ERROR NO LLM (TODOS OS MODELOS FALHARAM) ===`);

        // Se a quebra do laço foi intencional com HttpException clara, a repasse pro NestJS
        if (lastError instanceof ServiceUnavailableException) {
            throw lastError;
        }

        // Do contrário, foi um erro 500+ na rede ou recusa de compreensão
        throw new BadGatewayException('Falha de Comunicação: ' + (lastError?.message || 'Não foi possível ler o PDF com nenhum dos modelos de Visão Computacional habilitados.'));
    }
}
