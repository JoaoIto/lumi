import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

let cachedServer: express.Express;

async function bootstrapServer() {
    if (!cachedServer) {
        const expressApp = express();
        const app = await NestFactory.create(
            AppModule,
            new ExpressAdapter(expressApp),
        );
        app.enableCors(); // Habilita requisições do frontend

        const configBuilder = new DocumentBuilder()
            .setTitle('BillLens API - Leitor de Faturas com IA')
            .setDescription(
                'Documentação técnica da BillLens API, responsável pelo processamento inteligente de faturas de energia elétrica.',
            )
            .setVersion('1.0.0');

        // Adiciona dinamicamente a URL base de acordo com o ambiente
        if (process.env.VERCEL) {
            configBuilder.addServer('https://billlens-coral.vercel.app', 'Produção - Vercel');
        } else {
            configBuilder.addServer('http://localhost:3000', 'Local - Desenvolvimento');
        }

        const config = configBuilder.build();

        const document = SwaggerModule.createDocument(app, config);

        // Configuração especial do Swagger para Serverless (Vercel)
        // Usa CDN para carregar os arquivos visuais em vez de buscar arquivos estáticos que a Vercel corta
        SwaggerModule.setup('api/docs', app, document, {
            customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui.min.css',
            customJs: [
                'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui-bundle.js',
                'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui-standalone-preset.js',
            ],
        });

        await app.init();
        cachedServer = expressApp;
    }
    return cachedServer;
}

export default async function handler(req: any, res: any) {
    try {
        const server = await bootstrapServer();
        return server(req, res);
    } catch (error: any) {
        console.error('SERVERLESS BOOTSTRAP ERROR:', error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
}
