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

        const config = new DocumentBuilder()
            .setTitle('Lumi API - Leitor de Faturas com IA')
            .setDescription('API para extração de dados de faturas Cemig e cálculos de energia usando LLM multimodal.')
            .setVersion('1.0')
            .build();

        const document = SwaggerModule.createDocument(app, config);
        SwaggerModule.setup('api/docs', app, document);

        await app.init();
        cachedServer = expressApp;
    }
    return cachedServer;
}

export default async function handler(req: any, res: any) {
    const server = await bootstrapServer();
    return server(req, res);
}
