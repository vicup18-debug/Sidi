import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

/** Simple pre-launch guard: checks x-admin-key header against ADMIN_API_KEY env var. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const key = process.env.ADMIN_API_KEY;
    if (!key) return true; // No key configured — open in dev
    const req = context.switchToHttp().getRequest<Request>();
    const header = req.headers['x-admin-key'];
    if (header !== key) throw new UnauthorizedException('Invalid admin key');
    return true;
  }
}
