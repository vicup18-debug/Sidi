import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { ZodType, ZodTypeDef } from "zod";

/** Validates a request body or query against a zod schema; 400 with field errors otherwise. */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: "Invalid request",
        errors: result.error.flatten().fieldErrors,
      });
    }
    return result.data;
  }
}
