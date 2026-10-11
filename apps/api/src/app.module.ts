import { Controller, Get, Module } from "@nestjs/common";
import { DatabaseModule } from "./db/database.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CheckoutModule } from "./checkout/checkout.module";

@Controller("health")
class HealthController {
  @Get()
  health() {
    return { status: "ok" };
  }
}

@Module({
  imports: [DatabaseModule, CatalogModule, CheckoutModule],
  controllers: [HealthController],
})
export class AppModule {}
