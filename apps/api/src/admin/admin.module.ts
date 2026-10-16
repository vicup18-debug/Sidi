import { Module } from "@nestjs/common";
import { DatabaseModule } from "../db/database.module";
import { OrdersModule } from "../orders/orders.module";
import { AdminOrdersController } from "./admin-orders.controller";
import { AdminCatalogueController } from "./admin-catalogue.controller";
import { AdminInventoryController } from "./admin-inventory.controller";
import { AdminPromotionsController } from "./admin-promotions.controller";

@Module({
  imports: [DatabaseModule, OrdersModule],
  controllers: [AdminOrdersController, AdminCatalogueController, AdminInventoryController, AdminPromotionsController],
})
export class AdminModule {}
