"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Plus, ShoppingCart, Store, Truck } from "lucide-react";
import {
  DELIVERY_ETA_MINUTES,
  PICKUP_READY_MINUTES,
  formatNaira,
  type SavedAddressDto,
  type ShopperDto,
} from "@sidi/shared";
import { Button, OptionCard, PhoneField, TextField, buttonClassName, cx } from "@sidi/ui";
import { useCart } from "@/lib/cart";
import { formatAddress, formatPhone, useCheckout, type NewAddress } from "@/lib/checkout";
import { useQuote } from "@/lib/useQuote";
import { EmptyState } from "../StoreUnavailable";
import { AddressForm } from "./AddressForm";
import { OrderSummary } from "./OrderSummary";
import styles from "./Checkout.module.css";

const PHONE_PATTERN = /^(\+?234|0)?[789][01]\d{8}$/;

/** "Checkout 1: Delivery" from the design. */
export function DeliveryStep({
  shopper,
  savedAddresses,
}: {
  shopper: ShopperDto | null;
  savedAddresses: SavedAddressDto[];
}) {
  const router = useRouter();
  const cart = useCart();
  const checkout = useCheckout();
  const { quote, error, loading } = useQuote(checkout, savedAddresses);
  const [editing, setEditing] = useState<Partial<NewAddress> | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const { update, ready, addressChoice } = checkout;

  // Preselect the shopper's default address the first time they arrive.
  useEffect(() => {
    if (!ready || addressChoice) return;
    const preferred = savedAddresses.find((address) => address.isDefault) ?? savedAddresses[0];
    if (preferred) update({ addressChoice: preferred.id });
  }, [ready, addressChoice, savedAddresses, update]);

  const closeForm = useCallback(() => setEditing(null), []);

  if (!cart.ready || !checkout.ready) return null;
  if (cart.lines.length === 0) {
    return (
      <div style={{ gridColumn: "1 / -1" }}>
        <EmptyState
          icon={<ShoppingCart aria-hidden strokeWidth={2} />}
          title="Your cart is empty"
          action={
            <Link href="/" className={buttonClassName({ variant: "primary", size: "medium" })}>
              Start shopping
            </Link>
          }
        >
          Add a few things, then come back to check out.
        </EmptyState>
      </div>
    );
  }

  const delivery = checkout.fulfillment === "delivery";
  const hasAddress = Boolean(
    checkout.addressChoice &&
      (checkout.addressChoice === "new"
        ? checkout.newAddress
        : savedAddresses.some((a) => a.id === checkout.addressChoice)),
  );
  const contactValid =
    Boolean(shopper) ||
    (checkout.contact.fullName.trim().length >= 2 && PHONE_PATTERN.test(checkout.contact.phone.replace(/\s/g, "")));
  const unavailable = quote?.lines.some((line) => !line.available) ?? false;
  const blocker =
    delivery && !hasAddress
      ? "Add a delivery address to continue."
      : !delivery && !contactValid
        ? "Add your name and phone number so we can tell you when it's ready."
        : unavailable
          ? "Some items don't have enough stock. Reduce or remove them in your cart."
          : error;

  const continueToPayment = () => {
    if (blocker || loading || !quote) {
      setShowErrors(true);
      return;
    }
    router.push("/checkout/review");
  };

  const deliveryMeta = quote?.distanceKm != null && delivery ? formatNaira(quote.deliveryFee) : "By distance";

  return (
    <>
      <div className={styles.form}>
        <h1 className={styles.heading}>How would you like to get your order?</h1>

        <section className={styles.card} aria-label="Delivery or pickup">
          <div className={styles.methods} role="radiogroup" aria-label="Delivery or pickup">
            <OptionCard
              name="fulfillment"
              value="delivery"
              checked={delivery}
              onChange={() => update({ fulfillment: "delivery" })}
              title="Delivery"
              description="Our riders bring it to your door, usually within the hour."
              meta={deliveryMeta}
            />
            <OptionCard
              name="fulfillment"
              value="pickup"
              checked={!delivery}
              onChange={() => update({ fulfillment: "pickup" })}
              title="Pickup"
              description={`Collect it from the store. Ready in about ${PICKUP_READY_MINUTES} minutes.`}
              meta="Free"
            />
          </div>
        </section>

        {delivery ? (
          <section className={styles.card} aria-labelledby="address-heading">
            <h2 id="address-heading" className={styles.cardTitle}>
              Delivery address
            </h2>
            <div role="radiogroup" aria-labelledby="address-heading" style={{ display: "contents" }}>
              {savedAddresses.map((address) => (
                <OptionCard
                  key={address.id}
                  name="address"
                  value={address.id}
                  checked={checkout.addressChoice === address.id}
                  onChange={(value) => update({ addressChoice: value })}
                  title={address.name ?? address.label}
                  description={`${formatAddress({ line1: address.line1, area: address.area ?? "", city: address.city })}. ${formatPhone(address.phone)}`}
                  meta="Edit"
                  metaLabel={`Edit ${address.name ?? address.label} address`}
                  onMetaClick={() =>
                    setEditing({
                      label: address.label,
                      name: address.name ?? undefined,
                      fullName: address.fullName,
                      phone: formatPhone(address.phone).replace(/^0/, ""),
                      line1: address.line1,
                      area: address.area ?? "",
                      city: address.city,
                      landmark: address.landmark ?? undefined,
                      latitude: address.latitude ?? undefined,
                      longitude: address.longitude ?? undefined,
                    })
                  }
                />
              ))}
              {checkout.newAddress && (
                <OptionCard
                  name="address"
                  value="new"
                  checked={checkout.addressChoice === "new"}
                  onChange={() => update({ addressChoice: "new" })}
                  title={checkout.newAddress.name || checkout.newAddress.label}
                  description={`${formatAddress(checkout.newAddress)}. ${formatPhone(checkout.newAddress.phone)}`}
                  meta="Edit"
                  metaLabel="Edit new address"
                  onMetaClick={() => setEditing(checkout.newAddress)}
                />
              )}
            </div>
            <button type="button" className={cx(styles.textLink, styles.addLink)} onClick={() => setEditing({})}>
              <Plus aria-hidden strokeWidth={2.25} />
              Add a new address
            </button>
            {quote?.distanceKm != null && hasAddress && (
              <p className={styles.note}>
                <Truck aria-hidden strokeWidth={2} />
                {quote.distanceKm}km from the store. Delivery is {formatNaira(quote.deliveryFee)} and should arrive in
                about {DELIVERY_ETA_MINUTES.min} to {DELIVERY_ETA_MINUTES.max} minutes.
              </p>
            )}
          </section>
        ) : (
          <section className={styles.card} aria-labelledby="pickup-heading">
            <h2 id="pickup-heading" className={styles.cardTitle}>
              Pickup
            </h2>
            <p className={styles.note}>
              <Store aria-hidden strokeWidth={2} />
              Collect from Sidi and Sons, Abuja. We'll text you when it's ready, usually within {
                PICKUP_READY_MINUTES
              }{" "}
              minutes.
            </p>
            {!shopper && (
              <div className={styles.contactRow}>
                <TextField
                  label="Full name"
                  placeholder="For example: Ada Okafor"
                  autoComplete="name"
                  value={checkout.contact.fullName}
                  onChange={(event) => update({ contact: { ...checkout.contact, fullName: event.target.value } })}
                  error={showErrors && checkout.contact.fullName.trim().length < 2 ? "Enter your name." : null}
                />
                <PhoneField
                  label="Phone number"
                  placeholder="803 123 4567"
                  value={checkout.contact.phone}
                  onChange={(event) => update({ contact: { ...checkout.contact, phone: event.target.value } })}
                  helper="We text your pickup updates here."
                  error={
                    showErrors && !PHONE_PATTERN.test(checkout.contact.phone.replace(/\s/g, ""))
                      ? "Enter a valid phone number."
                      : null
                  }
                />
              </div>
            )}
          </section>
        )}

        <section className={styles.card}>
          <TextField
            label={delivery ? "Delivery note (optional)" : "Note for the store (optional)"}
            placeholder={
              delivery
                ? "For example: call me when you get to the gate"
                : "For example: please pack fragile items separately"
            }
            value={checkout.note}
            maxLength={500}
            onChange={(event) => update({ note: event.target.value })}
          />
        </section>
      </div>

      <OrderSummary
        quote={quote}
        loading={loading}
        fulfillment={checkout.fulfillment}
        onEditCart={cart.open}
        action={
          <>
            {showErrors && blocker && (
              <p className={cx(styles.note, styles.noteError)} role="alert">
                <AlertCircle aria-hidden strokeWidth={2} />
                {blocker}
              </p>
            )}
            <Button fullWidth onClick={continueToPayment} aria-disabled={Boolean(blocker) || undefined}>
              Continue to payment
            </Button>
          </>
        }
      />

      {editing && (
        <AddressForm
          initial={editing}
          onCancel={closeForm}
          onSave={(address) => {
            update({ newAddress: address, addressChoice: "new" });
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
