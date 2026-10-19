import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { PaymentsModule } from "../payments/payments.module";
import { AdminAuthController, StaffDirectory } from "./admin-auth.controller";
import { AdminDashboardController } from "./admin-dashboard.controller";
import { AdminDashboardService } from "./admin-dashboard.service";
import { AdminOrdersController } from "./admin-orders.controller";
import { AdminOrdersService } from "./admin-orders.service";
import { AdminRidersController } from "./admin-riders.controller";
import { AdminCatalogueController } from "./admin-catalogue.controller";
import { AdminInventoryController } from "./admin-inventory.controller";
import { AdminPromotionsController } from "./admin-promotions.controller";
import { AdminCustomersController } from "./admin-customers.controller";
import { AdminReportsController } from "./admin-reports.controller";
import { AdminSettingsController } from "./admin-settings.controller";
import { StockSyncService } from "./stock-sync.service";
import { MainAdminGuard, StaffGuard } from "./staff";

/** The store admin (apps/admin): staff sign in with their own session (sidi_staff cookie). */
@Module({
  imports: [OrdersModule, PaymentsModule],
  controllers: [
    AdminAuthController,
    AdminDashboardController,
    AdminOrdersController,
    AdminRidersController,
    AdminCatalogueController,
    AdminInventoryController,
    AdminPromotionsController,
    AdminCustomersController,
    AdminReportsController,
    AdminSettingsController,
  ],
  providers: [StaffDirectory, AdminDashboardService, AdminOrdersService, StockSyncService, StaffGuard, MainAdminGuard],
  exports: [AdminOrdersService],
})
export class AdminModule {}
