import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet()); // Oculta cabeçalhos do Express (como X-Powered-By) e adiciona proteções vitais (XSS, Sniffing)
  app.enableCors(); // Habilita requisições do frontend

  const configBuilder = new DocumentBuilder()
    .setTitle('Lumi API - Leitor de Faturas com IA')
    .setDescription('API para extração de dados de faturas Cemig e cálculos de energia usando LLM multimodal.')
    .setVersion('1.0');

  // Adiciona dinamicamente a URL base de acordo com o ambiente
  if (process.env.VERCEL) {
    configBuilder.addServer('https://lumi-coral.vercel.app', 'Produção - Vercel');
  } else {
    configBuilder.addServer('http://localhost:3000', 'Local - Desenvolvimento');
  }

  const config = configBuilder.build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui.min.css',
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui-bundle.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.0.0/swagger-ui-standalone-preset.js',
    ],
  });

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
bootstrap();
