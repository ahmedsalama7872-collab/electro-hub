"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAdminOrders, updateOrderStatus } from "@/lib/api";
import { money } from "@/lib/format";
import type {
  AdminOrder,
  AdminOrdersResponse,
  OrderStatus,
} from "@/lib/types";

const REFRESH_MS = 20_000;
const VISIBLE_ITEMS = 4;

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Placed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const STATUS_OPTIONS = Object.keys(STATUS_LABELS) as OrderStatus[];

function timeAgo(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

function shortId(id: string): string {
  return `#${id.slice(-6).toUpperCase()}`;
}

export default function LiveOrdersPanel() {
  const [data, setData] = useState<AdminOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [newIds, setNewIds] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const seenIds = useRef<Set<string> | null>(null);
  const inFlight = useRef(false);

  const applySnapshot = useCallback((next: AdminOrdersResponse) => {
    setData(next);
    setLoadError("");
    setNow(Date.now());
    const previous = seenIds.current;
    seenIds.current = new Set(next.orders.map((order) => order.id));
    if (!previous) return;
    const arrived = next.orders
      .filter((order) => !previous.has(order.id))
      .map((order) => order.id);
    setNewIds((current) => {
      const stillListed = current.filter((id) =>
        next.orders.some((order) => order.id === id),
      );
      return [...stillListed, ...arrived];
    });
  }, []);

  const load = useCallback(
    async (manual = false) => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (manual) setRefreshing(true);
      try {
        applySnapshot(await getAdminOrders());
      } catch (caught) {
        setLoadError(
          caught instanceof Error
            ? caught.message
            : "We couldn't load orders.",
        );
      } finally {
        inFlight.current = false;
        setLoading(false);
        if (manual) setRefreshing(false);
      }
    },
    [applySnapshot],
  );

  useEffect(() => {
    let active = true;
    inFlight.current = true;
    getAdminOrders()
      .then((next) => {
        if (active) applySnapshot(next);
      })
      .catch((caught: unknown) => {
        if (active)
          setLoadError(
            caught instanceof Error
              ? caught.message
              : "We couldn't load orders.",
          );
      })
      .finally(() => {
        inFlight.current = false;
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  useEffect(() => {
    const tick = () => {
      if (!document.hidden) void load();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  async function changeStatus(order: AdminOrder, status: OrderStatus) {
    if (status === order.status || savingId) return;
    const previous = order.status;
    setActionError("");
    setSavingId(order.id);
    setData((current) =>
      current
        ? {
            ...current,
            orders: current.orders.map((row) =>
              row.id === order.id ? { ...row, status } : row,
            ),
          }
        : current,
    );
    try {
      await updateOrderStatus(order.id, status);
    } catch (caught) {
      setData((current) =>
        current
          ? {
              ...current,
              orders: current.orders.map((row) =>
                row.id === order.id ? { ...row, status: previous } : row,
              ),
            }
          : current,
      );
      setActionError(
        caught instanceof Error
          ? caught.message
          : "We couldn't change that order's status.",
      );
    } finally {
      setSavingId(null);
    }
  }

  const orders = data?.orders ?? [];
  const summary = data?.summary;
  const updatedAt = data
    ? new Date(data.serverTime).toLocaleTimeString("en-GB")
    : "";

  return (
    <section className="table-wrap live-orders">
      <div className="live-orders-head">
        <div>
          <h2>Live orders</h2>
          <p>
            Every order customers place, newest first. It updates on its own
            every 20 seconds.
          </p>
        </div>
        <div className="live-orders-tools">
          <span className="live-dot" aria-hidden="true" />
          <span role="status">
            {data ? `Updated ${updatedAt}` : "Connecting…"}
          </span>
          <button
            type="button"
            className="live-refresh"
            onClick={() => void load(true)}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {summary && (
        <p className="live-orders-meta">
          <span>
            <b>{summary.ordersToday}</b>{" "}
            {summary.ordersToday === 1 ? "order" : "orders"} today
          </span>
          <span>
            <b>{money(summary.revenueToday)}</b> today
          </span>
          <span>
            <b>{summary.openOrders}</b> awaiting fulfilment
          </span>
          <span>
            {summary.lastOrderAt
              ? `last order ${timeAgo(summary.lastOrderAt, now)}`
              : "no orders yet"}
          </span>
        </p>
      )}

      {loadError && (
        <p className="field-error" role="alert">
          {loadError}
        </p>
      )}
      {actionError && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}

      {loading && <p role="status">Loading orders…</p>}

      {!loading && orders.length === 0 && !loadError && (
        <div className="empty compact">
          <h3>No orders yet</h3>
          <p>
            Orders show up here the moment a customer checks out. Leave this
            page open and new ones appear without a reload.
          </p>
        </div>
      )}

      {orders.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Placed</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const isNew = newIds.includes(order.id);
              return (
                <tr
                  key={order.id}
                  className={isNew ? "order-row-new" : undefined}
                >
                  <td title={order.id}>
                    <b className="order-id">{shortId(order.id)}</b>
                    {isNew && <span className="new-badge">New</span>}
                  </td>
                  <td className="order-when">
                    <span>{timeAgo(order.createdAt, now)}</span>
                    <small>
                      {new Date(order.createdAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  </td>
                  <td className="order-customer">
                    <b>{order.customer?.name ?? "Account removed"}</b>
                    <small>{order.customer?.email ?? "No account"}</small>
                    <small>
                      {order.shippingAddress.city} · {order.shippingAddress.phone}
                    </small>
                  </td>
                  <td className="order-items">
                    {order.items.slice(0, VISIBLE_ITEMS).map((line) => (
                      <span key={line.productId}>
                        {line.count} × {line.name}
                      </span>
                    ))}
                    {order.items.length > VISIBLE_ITEMS && (
                      <small>+{order.items.length - VISIBLE_ITEMS} more</small>
                    )}
                    <small className="order-items-count">
                      {order.itemCount}{" "}
                      {order.itemCount === 1 ? "item" : "items"}
                    </small>
                  </td>
                  <td className="order-total">{money(order.total)}</td>
                  <td>
                    <select
                      className="status-select"
                      data-status={order.status}
                      value={order.status}
                      disabled={savingId === order.id}
                      aria-label={`Status for order ${shortId(order.id)}`}
                      onChange={(event) =>
                        void changeStatus(
                          order,
                          event.target.value as OrderStatus,
                        )
                      }
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
