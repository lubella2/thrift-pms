"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, Customer, InventoryItem, Reservation, ReservationStatus } from "@/lib/types/database";
import { Plus, Search, X } from "lucide-react";
import { format, addDays } from "date-fns";

type ReservationRow = Reservation & {
  customer?: Customer;
  reservation_items?: { id: string; inventory_item: InventoryItem }[];
};

const STATUS_STYLES: Record<ReservationStatus, string> = {
  active: "bg-mustard/15 text-mustard-ink",
  completed: "bg-thread-green/10 text-thread-green",
  expired: "bg-thread-rust/10 text-thread-rust",
  cancelled: "bg-ink/5 text-ink/50",
};

export function ReservationsClient({
  initialReservations,
  availableItems,
  customers,
  branches,
  defaultBranchId,
  profileId,
}: {
  initialReservations: ReservationRow[];
  availableItems: InventoryItem[];
  customers: Customer[];
  branches: Branch[];
  defaultBranchId: string;
  profileId: string;
}) {
  const supabase = createClient();
  const [reservations, setReservations] = useState(initialReservations);
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateStatus(id: string, status: ReservationStatus) {
    setBusyId(id);
    const { error } = await supabase.from("reservations").update({ status }).eq("id", id);
    setBusyId(null);
    if (!error) {
      setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Reservations</h1>
          <p className="text-sm text-ink/50">Reserved items are held until expiry or cancellation.</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium active:scale-[0.97]"
        >
          <Plus size={16} /> Reserve
        </button>
      </div>

      <div className="space-y-2">
        {reservations.map((r) => (
          <div key={r.id} className="tag-card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium">{r.customer?.name ?? "Unknown customer"}</p>
                <p className="text-xs text-ink/45">
                  Expires {format(new Date(r.expiration_date), "MMM d, h:mm a")}
                </p>
              </div>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${STATUS_STYLES[r.status]}`}>
                {r.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(r.reservation_items ?? []).map((ri) => (
                <span key={ri.id} className="text-xs bg-chalk border border-line rounded-full px-2.5 py-1">
                  {ri.inventory_item?.name}
                </span>
              ))}
            </div>
            {r.status === "active" && (
              <div className="flex gap-2 mt-3">
                <button
                  disabled={busyId === r.id}
                  onClick={() => updateStatus(r.id, "completed")}
                  className="flex-1 rounded-lg bg-thread-green/10 text-thread-green text-xs font-medium py-2"
                >
                  Mark completed
                </button>
                <button
                  disabled={busyId === r.id}
                  onClick={() => updateStatus(r.id, "cancelled")}
                  className="flex-1 rounded-lg bg-thread-rust/10 text-thread-rust text-xs font-medium py-2"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ))}
        {reservations.length === 0 && <p className="text-center text-sm text-ink/45 py-10">No reservations yet.</p>}
      </div>

      {showAdd && (
        <AddReservationModal
          availableItems={availableItems}
          customers={customers}
          branches={branches}
          defaultBranchId={defaultBranchId}
          profileId={profileId}
          onClose={() => setShowAdd(false)}
          onCreated={(r) => { setReservations((prev) => [r, ...prev]); setShowAdd(false); }}
        />
      )}
    </div>
  );
}

function AddReservationModal({
  availableItems,
  customers,
  branches,
  defaultBranchId,
  profileId,
  onClose,
  onCreated,
}: {
  availableItems: InventoryItem[];
  customers: Customer[];
  branches: Branch[];
  defaultBranchId: string;
  profileId: string;
  onClose: () => void;
  onCreated: (r: ReservationRow) => void;
}) {
  const supabase = createClient();
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [expiration, setExpiration] = useState(format(addDays(new Date(), 3), "yyyy-MM-dd'T'HH:mm"));
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<InventoryItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableItems.filter((i) => {
      if (i.branch_id !== branchId) return false;
      if (selected.find((s) => s.id === i.id)) return false;
      if (!q) return true;
      return i.name.toLowerCase().includes(q) || i.item_code.toLowerCase().includes(q);
    });
  }, [availableItems, query, branchId, selected]);

  async function submit() {
    if (selected.length === 0 || !customerId) { setError("Pick a customer and at least one item."); return; }
    setSaving(true);
    setError(null);

    const { data: reservation, error: resErr } = await supabase
      .from("reservations")
      .insert({
        customer_id: customerId,
        branch_id: branchId,
        reserved_by: profileId,
        expiration_date: new Date(expiration).toISOString(),
      })
      .select("*, customer:customers(id,name,phone)")
      .single();

    if (resErr || !reservation) { setError(resErr?.message ?? "Could not create reservation"); setSaving(false); return; }

    const rows = selected.map((item) => ({ reservation_id: reservation.id, inventory_item_id: item.id }));
    const { error: itemsErr } = await supabase.from("reservation_items").insert(rows);
    setSaving(false);
    if (itemsErr) { setError(itemsErr.message); return; }

    onCreated({ ...reservation, reservation_items: selected.map((s, idx) => ({ id: String(idx), inventory_item: s })) } as ReservationRow);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full md:max-w-md max-h-[90vh] overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold">New reservation</h2>
          <button onClick={onClose} className="p-1 text-ink/50"><X size={20} /></button>
        </div>
        <div className="space-y-3">
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input">
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <label className="block">
            <span className="block text-xs font-medium text-ink/60 mb-1">Expires</span>
            <input type="datetime-local" value={expiration} onChange={(e) => setExpiration(e.target.value)} className="input" />
          </label>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items to reserve…"
              className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-2.5 text-sm"
            />
          </div>
          {query && (
            <div className="tag-card divide-y divide-line max-h-40 overflow-y-auto">
              {results.slice(0, 15).map((item) => (
                <button key={item.id} onClick={() => { setSelected((s) => [...s, item]); setQuery(""); }} className="w-full text-left px-3 py-2 text-sm">
                  {item.name} <span className="text-ink/45">· {item.item_code}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {selected.map((s) => (
              <span key={s.id} className="text-xs bg-chalk border border-line rounded-full px-2.5 py-1 flex items-center gap-1">
                {s.item_code}
                <button onClick={() => setSelected((prev) => prev.filter((i) => i.id !== s.id))}><X size={12} /></button>
              </span>
            ))}
          </div>

          {error && <p className="text-sm text-thread-rust">{error}</p>}
          <button onClick={submit} disabled={saving} className="w-full rounded-xl bg-denim text-white font-medium py-3 disabled:opacity-60">
            {saving ? "Saving…" : "Create reservation"}
          </button>
        </div>
      </div>
    </div>
  );
}
