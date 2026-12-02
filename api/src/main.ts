import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );

  // Swagger / OpenAPI docs. Disable in production with SWAGGER_ENABLED=false.
  if (process.env.SWAGGER_ENABLED !== 'false') {
    const config = new DocumentBuilder()
      .setTitle('App Builder API')
      .setDescription('REST API for managing app builder projects (JSON component trees).')
      .setVersion('0.1.0')
      .addTag('projects', 'Create, read, update and delete projects')
      .addTag('health', 'Service health check')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    // UI at /api/docs, raw spec at /api/docs-json
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
      swaggerOptions: { persistAuthorization: true },
    });
  }

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`API running on http://localhost:${port}/api`);
  if (process.env.SWAGGER_ENABLED !== 'false') {
    console.log(`Swagger docs on http://localhost:${port}/api/docs`);
  }
}
bootstrap();
