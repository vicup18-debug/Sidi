import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file: rely on the real environment (production, Docker).
  }
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api/v1");
  const origins = (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins });
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`Sidi API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
