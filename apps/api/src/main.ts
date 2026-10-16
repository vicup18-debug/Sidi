import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file: rely on the real environment (production, Docker).
  }
  // rawBody: the Paystack webhook signature is checked against the exact bytes sent.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix("api/v1");
  const origins = (process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  // Credentials: the storefront sends the sign-in cookie with its requests.
  app.enableCors({ origin: origins, credentials: true });
  // Behind a load balancer or proxy, trust it for the shopper's IP (used by rate limits).
  if (process.env.TRUST_PROXY)
    app
      .getHttpAdapter()
      .getInstance()
      .set("trust proxy", Number(process.env.TRUST_PROXY) || 1);
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`Sidi API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
