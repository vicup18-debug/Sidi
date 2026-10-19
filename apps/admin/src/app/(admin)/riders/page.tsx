"use client";

import { useState } from "react";
import { MoreHorizontal, Plus, Truck } from "lucide-react";
import type { AdminRiderRow } from "@sidi/shared";
import { Button } from "@sidi/ui";
import { api } from "@/lib/api";
import { formatNaira, formatPhone } from "@/lib/format";
import { useAdmin } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { Popover } from "@/components/Shell";
import {
  Avatar,
  Card,
  ChipTabs,
  ErrorNote,
  Loading,
  PageHeader,
  SelectChip,
  Stat,
  Stats,
  StatusBadge,
} from "@/components/ui";
import table from "@/components/table.module.css";
import { RiderDrawer } from "./RiderDrawer";
import styles from "./riders.module.css";

type Range = "today" | "7d" | "30d";

/** "Admin: Riders" and "Add rider". */
export default function RidersPage() {
  const { branch, session } = useAdmin();
  const [tab, setTab] = useState<"in_house" | "third_party">("in_house");
  const [range, setRange] = useState<Range>("today");
  const [editing, setEditing] = useState<AdminRiderRow | "new" | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data, error: loadError, reload } = useLoad(() => api.riders(range, branch), `${range}:${branch}`);

  const handIn = async (row: AdminRiderRow) => {
    setMenu(null);
    setError(null);
    try {
      const result = await api.cashHandIn(row.id);
      setNotice(`${row.name.split(" ")[0]} handed in ${formatNaira(result.amount)} cash.`);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work.");
    }
  };
  const toggleOffers = async (row: AdminRiderRow) => {
    setMenu(null);
    await api
      .updateRider(row.id, { canBeOffered: !row.canBeOffered })
      .catch((caught: Error) => setError(caught.message));
    await reload();
  };

  const rows = data ? (tab === "in_house" ? data.inHouse : data.thirdParty) : [];
  const rangeWord = range === "today" ? "Today" : range === "7d" ? "7 days" : "30 days";

  return (
    <>
      <PageHeader
        title="Riders"
        subtitle="One shared pool of in-house riders across all branches, plus third-party riders when it gets busy."
        actions={
          <Button
            variant="brand"
            size="medium"
            icon={<Plus aria-hidden strokeWidth={2} />}
            onClick={() => setEditing("new")}
          >
            Add rider
          </Button>
        }
      />
      {data && (
        <Stats>
          <Stat label="On duty now" value={data.stats.onDuty} />
          <Stat label="Available" value={data.stats.available} tone="success" />
          <Stat label="On a delivery" value={data.stats.onDelivery} tone="warning" />
          <Stat label="Third-party deliveries today" value={data.stats.thirdPartyToday} />
        </Stats>
      )}
      {(loadError || error) && <ErrorNote>{loadError ?? error}</ErrorNote>}
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      <div className={styles.columns}>
        <Card flush className={styles.grow}>
          <div className={table.toolbar}>
            <ChipTabs
              label="Rider type"
              value={tab}
              onChange={setTab}
              options={[
                { value: "in_house", label: `In-house (${data?.inHouse.length ?? 0})` },
                { value: "third_party", label: `Third-party (${data?.thirdParty.length ?? 0})` },
              ]}
            />
            <SelectChip
              label="Period"
              value={range}
              onChange={setRange}
              options={[
                { value: "today", label: "Today" },
                { value: "7d", label: "Last 7 days" },
                { value: "30d", label: "Last 30 days" },
              ]}
            />
          </div>
          {!data ? (
            !loadError && <Loading />
          ) : (
            <table className={table.table}>
              <thead>
                <tr>
                  <th>Rider</th>
                  <th style={{ width: 130 }}>Status</th>
                  <th>Current order</th>
                  <th style={{ width: 90 }}>{rangeWord}</th>
                  <th style={{ width: 90 }}>Avg time</th>
                  <th style={{ width: 24 }}>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr className={table.empty}>
                    <td colSpan={6}>No riders here yet. Add one to start assigning deliveries.</td>
                  </tr>
                )}
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className={styles.rider}>
                        <Avatar name={row.name} />
                        <span className={table.two}>
                          <span>{row.name}</span>
                          <span>{formatPhone(row.phone)}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <StatusBadge
                        label={row.statusLabel}
                        tone={
                          row.status === "available" ? "success" : row.status === "on_delivery" ? "warning" : "neutral"
                        }
                      />
                    </td>
                    <td>
                      {row.currentOrder || row.cashHeld > 0 ? (
                        <span className={table.two}>
                          <span>{row.currentOrder?.title ?? ""}</span>
                          <span>
                            {[
                              row.currentOrder?.detail,
                              row.cashHeld > 0 ? `Holds ${formatNaira(row.cashHeld)} cash` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      ) : null}
                    </td>
                    <td>{row.today}</td>
                    <td>{row.avgMinutes !== null ? `${row.avgMinutes} min` : ""}</td>
                    <td>
                      <Popover open={menu === row.id} onClose={() => setMenu(null)}>
                        <button
                          type="button"
                          className={table.more}
                          aria-label={`More for ${row.name}`}
                          aria-expanded={menu === row.id}
                          onClick={() => setMenu(menu === row.id ? null : row.id)}
                        >
                          <MoreHorizontal aria-hidden strokeWidth={2} />
                        </button>
                        {menu === row.id && (
                          <ul className={styles.menu} role="menu">
                            <li>
                              <button type="button" role="menuitem" onClick={() => (setMenu(null), setEditing(row))}>
                                Edit rider
                              </button>
                            </li>
                            {row.cashHeld > 0 && (
                              <li>
                                <button type="button" role="menuitem" onClick={() => void handIn(row)}>
                                  Confirm cash hand-in ({formatNaira(row.cashHeld)})
                                </button>
                              </li>
                            )}
                            <li>
                              <button type="button" role="menuitem" onClick={() => void toggleOffers(row)}>
                                {row.canBeOffered ? "Stop offering orders" : "Start offering orders"}
                              </button>
                            </li>
                            <li>
                              <a role="menuitem" href={`tel:${row.phone.replace(/\s/g, "")}`}>
                                Call {row.name.split(" ")[0]}
                              </a>
                            </li>
                          </ul>
                        )}
                      </Popover>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Third-party riders" className={styles.side}>
          <p className={styles.fine}>
            Freelance riders we call when our own riders are busy. Paid per delivery. Customers see the same tracking.
          </p>
          <ul className={styles.tp}>
            {data?.thirdPartySummary.map((rider) => {
              const row = data.thirdParty.find((r) => r.id === rider.id);
              return (
                <li key={rider.id}>
                  <button type="button" className={styles.tpCard} onClick={() => row && setEditing(row)}>
                    <Truck aria-hidden strokeWidth={2} />
                    <span className={styles.tpText}>
                      <strong>{rider.name}</strong>
                      <span>{rider.detail}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Button variant="tonal" size="medium" fullWidth onClick={() => setEditing("new")}>
            Add a third-party rider
          </Button>
        </Card>
      </div>
      {editing && (
        <RiderDrawer
          rider={editing === "new" ? null : editing}
          defaultKind={tab}
          branches={session.branches}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            setNotice(message);
            await reload();
          }}
        />
      )}
    </>
  );
}
