import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post } from "@nestjs/common";
import { ZodPipe } from "../common/validation";
import { ShopperPhone } from "../common/shopper";
import { CheckoutService, couponErrorMessage } from "./checkout.service";
import { createOrderSchema, quoteSchema, type CreateOrderInput, type QuoteInput } from "./checkout.schemas";

@Controller()
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Get("areas")
  areas() {
    return this.checkout.listAreas();
  }

  @Get("promotions/:code")
  async promotion(@Param("code") code: string, @ShopperPhone() phone: string | null) {
    const result = await this.checkout.findCoupon(code, await this.checkout.shopperIdForPhone(phone));
    if ("error" in result)
      throw new NotFoundException({ code: result.error, message: couponErrorMessage(result.error) });
    return result.coupon;
  }

  @Post("checkout/quote")
  @HttpCode(200)
  async quote(@Body(new ZodPipe(quoteSchema)) body: QuoteInput, @ShopperPhone() phone: string | null) {
    const { promotionId: _promotionId, ...quote } = await this.checkout.quote(
      body,
      await this.checkout.shopperIdForPhone(phone),
    );
    return { ...quote, couponMessage: quote.couponError ? couponErrorMessage(quote.couponError) : null };
  }

  @Post("orders")
  createOrder(@Body(new ZodPipe(createOrderSchema)) body: CreateOrderInput) {
    return this.checkout.createOrder(body);
  }

  @Get("me")
  async me(@ShopperPhone() phone: string | null) {
    return { shopper: phone ? await this.checkout.shopper(phone) : null };
  }

  @Get("me/addresses")
  myAddresses(@ShopperPhone() phone: string | null) {
    return phone ? this.checkout.addresses(phone) : [];
  }

  @Get("me/orders/:orderNumber")
  async trackOrder(@Param("orderNumber") orderNumber: string, @ShopperPhone() phone: string | null) {
    const order = phone ? await this.checkout.trackOrder(phone, orderNumber.toUpperCase()) : null;
    if (!order) throw new NotFoundException("Order not found");
    return order;
  }

  @Get("me/active-order")
  async activeOrder(@ShopperPhone() phone: string | null) {
    return { order: phone ? await this.checkout.activeOrder(phone) : null };
  }
}
