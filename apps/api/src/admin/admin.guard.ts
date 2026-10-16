import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import type { Request } from "express";

/**
 * Pre-launch guard for the admin API: the x-admin-key header must match ADMIN_API_KEY.
 * Open in development when no key is set; in production a missing key locks the admin API
 * rather than exposing shoppers' details. Replace with staff sign-in once the dashboard is designed.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const key = process.env.ADMIN_API_KEY;
    if (!key) {
      if (process.env.NODE_ENV !== "production") return true;
      throw new UnauthorizedException("The admin API is locked: set ADMIN_API_KEY.");
    }
    const header = context.switchToHttp().getRequest<Request>().headers["x-admin-key"];
    const given = Buffer.from(typeof header === "string" ? header : "");
    const expected = Buffer.from(key);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new UnauthorizedException("Invalid admin key");
    }
    return true;
  }
}
