import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false }),
  );
  app.enableCors({ origin: 'http://localhost:5173' });
  await app.listen(3001, '0.0.0.0');
  console.log('Backend running → http://localhost:3001');
}
bootstrap();
