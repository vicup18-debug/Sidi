import { Controller, Get, Module } from "@nestjs/common";
import { DatabaseModule } from "./db/database.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CheckoutModule } from "./checkout/checkout.module";
import { AdminModule } from "./admin/admin.module";

@Controller("health")
class HealthController {
  @Get()
  health() {
    return { status: "ok" };
  }
}

@Module({
  imports: [DatabaseModule, CatalogModule, CheckoutModule, AdminModule],
  controllers: [HealthController],
})
export class AppModule {}
