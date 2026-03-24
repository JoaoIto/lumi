import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet()); // Oculta cabeçalhos do Express (como X-Powered-By) e adiciona proteções vitais (XSS, Sniffing)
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
