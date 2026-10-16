import { distanceKm, roundKm, type LatLng, type PickupBranchDto } from "@sidi/shared";
import type { branches } from "../db/schema";

type Branch = typeof branches.$inferSelect;

/** Branches further than this from the shopper aren't offered for pickup. */
const PICKUP_RADIUS_KM = 50;

/** Minutes since midnight in Lagos (branch hours are local). */
function lagosMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** "20:00" → "8pm", "08:30" → "8:30am" */
export function clockLabel(hhmm: string): string {
  const total = toMinutes(hhmm);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const suffix = hour >= 12 ? "pm" : "am";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return minute ? `${h12}:${String(minute).padStart(2, "0")}${suffix}` : `${h12}${suffix}`;
}

export function isOpen(branch: Pick<Branch, "opensAt" | "closesAt">, now: Date): boolean {
  const minutes = lagosMinutes(now);
  return minutes >= toMinutes(branch.opensAt) && minutes < toMinutes(branch.closesAt);
}

/** "Open until 8pm", or "Closed now. Opens 8am". */
export function hoursLabel(branch: Pick<Branch, "opensAt" | "closesAt">, now: Date): string {
  return isOpen(branch, now)
    ? `Open until ${clockLabel(branch.closesAt)}`
    : `Closed now. Opens ${clockLabel(branch.opensAt)}`;
}

export function branchLabel(branch: Pick<Branch, "name" | "area" | "city">): string {
  return [branch.name, branch.area, branch.city].filter(Boolean).join(", ");
}

/** "Choose a branch": pickup branches, nearest first, the nearest marked "Closest". */
export function pickupBranches(rows: Branch[], from: LatLng | null, now: Date): PickupBranchDto[] {
  const list = rows
    .filter((branch) => branch.isActive && branch.offersPickup)
    .map((branch) => {
      const km =
        from && branch.latitude && branch.longitude
          ? roundKm(distanceKm(from, { latitude: Number(branch.latitude), longitude: Number(branch.longitude) }))
          : null;
      return { branch, km };
    })
    .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.branch.city.localeCompare(b.branch.city));
  // Only branches within reach of the address (e.g. not Kaduna for an Abuja address), unless none are.
  const nearby = list.filter(({ km }) => km !== null && km <= PICKUP_RADIUS_KM);
  return (nearby.length ? nearby : list).map(({ branch, km }, index) => ({
    id: branch.id,
    label: branchLabel(branch),
    address: branch.address,
    distanceKm: km,
    hoursLabel: hoursLabel(branch, now),
    isOpen: isOpen(branch, now),
    closest: index === 0 && km !== null,
  }));
}
