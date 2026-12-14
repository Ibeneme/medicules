"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { io } from "socket.io-client";
import { Bike, CheckCircle2, CreditCard, Pencil, Truck, X, Loader2, Package, Phone, Settings2, ShoppingBag, XCircle } from "lucide-react";
import api, { getAccessToken, getErrorMessage } from "@/api/services";
import { API_CONFIG } from "@/api/config";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useTheme } from "@/contexts/theme-context";
import { useToast } from "@/contexts/toast-context";
import { ActionButton } from "@/components/ui/items";
import { Header, Tabs } from "@/components/clinical/ModuleChrome";
import { StoreChats } from "@/components/pharmacy/StoreChats";

/* Pharmacy → Store orders: new orders arrive live; confirm (takes stock), ready, deliver, complete. */

type Status = "new" | "confirmed" | "ready" | "out_for_delivery" | "completed" | "cancelled";
type Order = {
  _id: string;
  orderNumber: string;
  trackingCode: string;
  customer: { name: string; phone: string; address?: string };
  patientMrn?: string;
  fulfilment: "pickup" | "delivery";
  items: { name: string; price: number; qty: number; requiresPrescription: boolean }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  note?: string;
  status: Status;
  payment?: { status: "pending" | "paid" | "failed"; reference?: string; paidAt?: string; channel?: string; refundDue?: boolean };
  dispatch?: { partner: "own" | "pickars"; riderName?: string; riderPhone?: string; vehicle?: string; plateNumber?: string; note?: string; dispatchedAt?: string };
  createdAt: string;
};

type RiderForm = { riderName: string; riderPhone: string; vehicle: string; plateNumber: string; note: string };

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const LABEL: Record<Status, string> = {
  new: "New",
  confirmed: "Confirmed",
  ready: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  completed: "Completed",
  cancelled: "Cancelled",
};
const TONE: Record<Status, string> = {
  new: "bg-blue-500/15 text-blue-600",
  confirmed: "bg-indigo-500/15 text-indigo-600",
  ready: "bg-amber-500/15 text-amber-600",
  out_for_delivery: "bg-amber-500/15 text-amber-600",
  completed: "bg-green-500/15 text-green-600",
  cancelled: "bg-red-500/15 text-red-600",
};

export default function StoreOrdersPage() {
  const { facilityId } = useFacilityId();
  const { colors, primaryColor } = useTheme();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"open" | "completed" | "cancelled" | "messages">("open");
  const [chatTick, setChatTick] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    if (!facilityId) return;
    api.get(`/companies/${facilityId}/pharmacy-store/chats`).then((r) => setUnreadChats(r.data.reduce((t: number, c: any) => t + (c.unreadForStore || 0), 0))).catch(() => {});
    if (tab === "messages") return setLoading(false);
    try {
      const r = await api.get(`/companies/${facilityId}/pharmacy-store/orders`, { params: { status: tab } });
      setOrders(r.data);
    } catch (e) {
      showToast(getErrorMessage(e, "Could not load orders"), "error");
    } finally {
      setLoading(false);
    }
  }, [facilityId, tab, showToast]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  // live: the server pushes into this pharmacy's own room
  useEffect(() => {
    if (!facilityId) return;
    const socket = io(API_CONFIG.BASE_URL, { auth: { token: getAccessToken() || "" }, transports: ["websocket", "polling"] });
    socket.on("connect", () => socket.emit("pharmacy:join"));
    socket.on("store:new_order", (p: { orderNumber: string }) => {
      showToast(`New store order ${p.orderNumber}`, "success");
      void load();
    });
    socket.on("store:order_updated", () => void load());
    socket.on("store:chat", () => {
      setChatTick((t) => t + 1);
      void load();
    });
    return () => {
      socket.disconnect();
    };
  }, [facilityId, load, showToast]);

  const [dispatching, setDispatching] = useState<Order | null>(null);
  const [rider, setRider] = useState<RiderForm>({ riderName: "", riderPhone: "", vehicle: "Motorbike", plateNumber: "", note: "" });
  const [sending, setSending] = useState(false);

  function openDispatch(o: Order) {
    setDispatching(o);
    setRider({
      riderName: o.dispatch?.riderName ?? "",
      riderPhone: o.dispatch?.riderPhone ?? "",
      vehicle: o.dispatch?.vehicle ?? "Motorbike",
      plateNumber: o.dispatch?.plateNumber ?? "",
      note: o.dispatch?.note ?? "",
    });
  }

  async function sendDispatch() {
    if (!facilityId || !dispatching) return;
    if (rider.riderName.trim().length < 2) return showToast("Enter the rider's name", "error");
    if (!/^\+?[0-9 ]{7,16}$/.test(rider.riderPhone.trim())) return showToast("Enter the rider's phone number", "error");
    setSending(true);
    try {
      await api.post(`/companies/${facilityId}/pharmacy-store/orders/${dispatching._id}/dispatch`, { partner: "own", ...rider });
      showToast(dispatching.status === "out_for_delivery" ? "Rider details updated" : `${dispatching.orderNumber} dispatched`, "success");
      setDispatching(null);
      void load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not dispatch the order"), "error");
    } finally {
      setSending(false);
    }
  }

  async function move(o: Order, status: Status) {
    if (!facilityId) return;
    setBusy(o._id + status);
    try {
      await api.patch(`/companies/${facilityId}/pharmacy-store/orders/${o._id}/status`, { status });
      showToast(`${o.orderNumber}: ${LABEL[status]}`, "success");
      void load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not update the order"), "error");
    } finally {
      setBusy(null);
    }
  }

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return orders.filter((o) => !t || [o.orderNumber, o.customer.name, o.customer.phone, o.trackingCode, o.patientMrn ?? ""].some((x) => x.toLowerCase().includes(t)));
  }, [orders, q]);

  const card = { background: colors.shadeBg, borderColor: colors.border };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 md:p-6">
      <Header title="Store orders" subtitle="Paid orders from your online store. Confirming takes the stock (first-expiry-first-out); delivery orders go out with a rider." q={q} setQ={setQ} placeholder="Search order, customer or phone..." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as any)}
          primaryColor={primaryColor}
          border={colors.border}
          tabs={[
            { key: "open", label: "Open" },
            { key: "completed", label: "Completed" },
            { key: "cancelled", label: "Cancelled" },
            { key: "messages", label: unreadChats ? `Messages (${unreadChats})` : "Messages" },
          ]}
        />
        <Link href="/dashboard/pharmacy/setup?tab=store" className="flex items-center gap-1 text-sm font-semibold" style={{ color: primaryColor }}>
          <Settings2 size={14} /> Store setup
        </Link>
      </div>

      {tab === "messages" && facilityId ? (
        <StoreChats facilityId={facilityId} tick={chatTick} />
      ) : loading ? (
        <div className="flex justify-center py-14"><Loader2 className="animate-spin opacity-50" /></div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border py-14 text-center text-sm opacity-70" style={card}>
          <ShoppingBag size={22} />
          {tab === "open" ? "No open orders. Share your store link to start selling." : "Nothing here yet."}
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((o) => {
            const rx = o.items.some((i) => i.requiresPrescription);
            return (
              <li key={o._id} className="rounded-2xl border p-4" style={card}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{o.orderNumber}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[o.status]}`}>{LABEL[o.status]}</span>
                      <span className="flex items-center gap-1 text-xs opacity-70">
                        {o.fulfilment === "delivery" ? <Bike size={12} /> : <Package size={12} />} {o.fulfilment === "delivery" ? "Delivery" : "Pickup"}
                      </span>
                      {o.payment?.status === "paid" && (
                        <span className="flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-semibold text-green-600"><CreditCard size={11} /> Paid{o.payment.channel ? ` · ${o.payment.channel.replace("_", " ")}` : ""}</span>
                      )}
                      {o.payment?.refundDue && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-600">Refund due in Paystack</span>}
                      {rx && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-600">Check prescription</span>}
                    </div>
                    <div className="mt-0.5 text-sm">
                      {o.customer.name}{o.patientMrn ? <span className="ml-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-600">Patient {o.patientMrn}</span> : null} ·{" "}
                      <a href={`tel:${o.customer.phone}`} className="inline-flex items-center gap-1" style={{ color: primaryColor }}>
                        <Phone size={12} /> {o.customer.phone}
                      </a>
                    </div>
                    {o.customer.address && <div className="text-xs opacity-70">{o.customer.address}</div>}
                    <div className="text-xs opacity-50">{new Date(o.createdAt).toLocaleString()} · code {o.trackingCode}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold">{naira(o.total)}</div>
                    {o.deliveryFee > 0 && <div className="text-xs opacity-60">incl. {naira(o.deliveryFee)} delivery</div>}
                  </div>
                </div>

                <ul className="mt-3 space-y-1 rounded-xl bg-neutral-500/5 p-3 text-sm">
                  {o.items.map((i, k) => (
                    <li key={k} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        {i.qty} × {i.name} {i.requiresPrescription ? <span className="text-xs text-red-500">(Rx)</span> : null}
                      </span>
                      <span className="shrink-0">{naira(i.price * i.qty)}</span>
                    </li>
                  ))}
                  {o.note && <li className="pt-1 text-xs opacity-70">Note: {o.note}</li>}
                </ul>
                {o.dispatch?.riderName && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-xs" style={{ borderColor: colors.border }}>
                    <Truck size={13} style={{ color: primaryColor }} />
                    <span className="font-semibold">{o.dispatch.riderName}</span>
                    <a href={`tel:${o.dispatch.riderPhone}`} style={{ color: primaryColor }}>{o.dispatch.riderPhone}</a>
                    {o.dispatch.vehicle && <span className="opacity-70">{o.dispatch.vehicle}{o.dispatch.plateNumber ? ` · ${o.dispatch.plateNumber}` : ""}</span>}
                    {o.dispatch.dispatchedAt && <span className="opacity-50">left {new Date(o.dispatch.dispatchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {o.status === "new" && (
                    <ActionButton size="sm" icon={<CheckCircle2 size={13} />} loading={busy === o._id + "confirmed"} onClick={() => move(o, "confirmed")}>
                      Confirm &amp; reserve stock
                    </ActionButton>
                  )}
                  {o.status === "confirmed" && o.fulfilment === "pickup" && (
                    <ActionButton size="sm" loading={busy === o._id + "ready"} onClick={() => move(o, "ready")}>Mark ready for pickup</ActionButton>
                  )}
                  {(o.status === "confirmed" || o.status === "ready") && o.fulfilment === "delivery" && (
                    <ActionButton size="sm" icon={<Truck size={13} />} onClick={() => openDispatch(o)}>Dispatch</ActionButton>
                  )}
                  {o.status === "out_for_delivery" && (
                    <ActionButton size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => openDispatch(o)}>Update rider</ActionButton>
                  )}
                  {(o.status === "ready" || o.status === "out_for_delivery") && (
                    <ActionButton size="sm" icon={<CheckCircle2 size={13} />} loading={busy === o._id + "completed"} onClick={() => move(o, "completed")}>Complete</ActionButton>
                  )}
                  {!["completed", "cancelled"].includes(o.status) && (
                    <ActionButton size="sm" variant="danger" icon={<XCircle size={13} />} loading={busy === o._id + "cancelled"} onClick={() => move(o, "cancelled")}>Cancel</ActionButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dispatching && (
        <div className="fixed inset-0 z-[2147483647] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={() => !sending && setDispatching(null)}>
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl" style={{ background: colors.shadeBg, color: colors.text }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-semibold">{dispatching.status === "out_for_delivery" ? "Update rider" : "Dispatch order"}</h3>
                <p className="text-xs opacity-60">{dispatching.orderNumber} · {dispatching.customer.name}{dispatching.customer.address ? ` · ${dispatching.customer.address}` : ""}</p>
              </div>
              <button onClick={() => setDispatching(null)} className="rounded-full p-1.5 opacity-60 hover:opacity-100" aria-label="Close"><X size={16} /></button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border-2 p-3 text-left text-sm" style={{ borderColor: primaryColor }}>
                <Bike size={16} style={{ color: primaryColor }} />
                <div className="mt-1 font-semibold">Our own rider</div>
                <div className="text-[11px] opacity-60">Enter the rider&apos;s details</div>
              </div>
              <button
                onClick={() => showToast("Pickars delivery is coming soon — for Port Harcourt deliveries only.", "success")}
                className="relative rounded-2xl border p-3 text-left text-sm opacity-80"
                style={{ borderColor: colors.border }}
              >
                <span className="absolute right-2 top-2 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600">Soon</span>
                <Truck size={16} />
                <div className="mt-1 font-semibold">Pickars</div>
                <div className="text-[11px] opacity-60">Port Harcourt only</div>
              </button>
            </div>

            <div className="space-y-2">
              <input value={rider.riderName} onChange={(e) => setRider({ ...rider, riderName: e.target.value })} placeholder="Rider's name, e.g., Chinedu Obi" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm outline-none" style={{ borderColor: colors.border }} />
              <input value={rider.riderPhone} onChange={(e) => setRider({ ...rider, riderPhone: e.target.value })} placeholder="Rider's phone, e.g., 0803 000 0000" type="tel" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm outline-none" style={{ borderColor: colors.border }} />
              <div className="grid grid-cols-2 gap-2">
                <div className="flex gap-1 rounded-xl border p-1" style={{ borderColor: colors.border }}>
                  {["Motorbike", "Car", "Bicycle"].map((v) => (
                    <button key={v} onClick={() => setRider({ ...rider, vehicle: v })} className="flex-1 rounded-lg py-1.5 text-[11px] font-semibold" style={rider.vehicle === v ? { background: primaryColor, color: "#fff" } : undefined}>{v}</button>
                  ))}
                </div>
                <input value={rider.plateNumber} onChange={(e) => setRider({ ...rider, plateNumber: e.target.value.toUpperCase() })} placeholder="Plate no. (optional)" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm outline-none" style={{ borderColor: colors.border }} />
              </div>
              <textarea value={rider.note} onChange={(e) => setRider({ ...rider, note: e.target.value })} rows={2} placeholder="Note (optional), e.g., call on arrival" className="w-full rounded-xl border bg-transparent px-3 py-2.5 text-sm outline-none" style={{ borderColor: colors.border }} />
              <p className="text-[11px] opacity-60">The customer sees the rider&apos;s name, phone and vehicle when they track the order.</p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <ActionButton size="sm" variant="secondary" onClick={() => setDispatching(null)}>Cancel</ActionButton>
              <ActionButton size="sm" icon={<Truck size={13} />} loading={sending} onClick={sendDispatch}>
                {dispatching.status === "out_for_delivery" ? "Save rider" : "Send out"}
              </ActionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
