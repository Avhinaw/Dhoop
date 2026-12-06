import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

/** Everything that makes the app behave like the real one; shared with the e2e tests. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const swaggerEnabled = config.getOrThrow<boolean>('SWAGGER_ENABLED');

  if (config.getOrThrow<boolean>('TRUST_PROXY')) app.set('trust proxy', 1);

  // The API only serves JSON, so a CSP only matters for the Swagger UI page, which needs inline scripts.
  app.use(helmet({ contentSecurityPolicy: swaggerEnabled ? false : undefined }));
  app.enableCors({
    origin: config
      .getOrThrow<string>('CORS_ORIGIN')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  });
  // Whole project trees are sent as JSON, so allow more than Express's 100 kB default.
  app.useBodyParser('json', { limit: '5mb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, stopAtFirstError: true }),
  );

  if (swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Dhoop API')
        .setDescription('Auth, users and projects for the Dhoop app builder.')
        .setVersion('0.2.0')
        .addBearerAuth()
        .build(),
    );
    // UI at /api/docs, raw spec at /api/docs-json
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
      swaggerOptions: { persistAuthorization: true },
    });
  }
}
