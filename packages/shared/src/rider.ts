import type { Kobo } from "./money";

/** Shapes for the rider app (apps/rider) at /api/v1/rider. Money is kobo. */

export interface RiderMeDto {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  phone: string;
  kindLabel: string;
  greeting: string;
  onDuty: boolean;
  stats: { delivered: number; onDutyLabel: string; cashHeld: Kobo };
}

export type RiderDeliveryStage = "assigned" | "accepted" | "at_branch" | "en_route" | "problem";

export interface RiderDeliveryDto {
  id: string;
  orderNumber: string;
  stage: RiderDeliveryStage;
  branch: { name: string; address: string; phone: string | null; latitude: number | null; longitude: number | null };
  /** "Ready in about 5 minutes", "Packed" */
  readyLabel: string;
  packed: boolean;
  /** "Packing, 5 min", "Packed" */
  packingBadge: string;
  customer: { name: string; firstName: string; phone: string | null };
  dropOff: {
    line: string;
    area: string | null;
    landmark: string | null;
    note: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  distanceKm: number | null;
  /** "About 15 minutes away" */
  awayLabel: string | null;
  etaMinutes: number | null;
  payOnDelivery: boolean;
  /** Pay on delivery: what to collect. */
  collect: Kobo;
  bags: number;
  items: number;
  /** What's in the bags. */
  lines: { name: string; quantity: number }[];
  assignedBy: string;
}

export interface RiderHomeDto {
  me: RiderMeDto;
  current: RiderDeliveryDto | null;
  upNext: RiderDeliveryDto[];
  /** An assignment the rider hasn't accepted yet: the "New delivery" screen. */
  incoming: RiderDeliveryDto | null;
}

export interface RiderHistoryDto {
  range: "today" | "week";
  dateLabel: string;
  delivered: number;
  averageLabel: string;
  onDutyLabel: string;
  cashToHandIn: Kobo;
  rows: { orderNumber: string; place: string; time: string; amountLabel: string; cash: boolean }[];
}

export interface RiderAccountDto {
  me: RiderMeDto;
  usualArea: string;
  lastHandIn: string | null;
  week: { deliveries: number; avgMinutes: number | null };
  branchManagerPhone: string | null;
  headOfficePhone: string | null;
  handIns: { amount: Kobo; to: string; when: string }[];
}

export type CantDeliverReason = "not_answering" | "wrong_address" | "refused" | "other";
