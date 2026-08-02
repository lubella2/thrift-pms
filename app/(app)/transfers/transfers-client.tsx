"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, InventoryItem, Transfer, TransferStatus } from "@/lib/types/database";
import { Plus, Search, X, ArrowRight } from "lucide-react";
import { format } from "date-fns";

type TransferRow = Transfer & {
  source?: Branch;
  destination?: Branch;
  transfer_items?: { id: string; inventory_item: InventoryItem }[];
};

const STATUS_STYLES: Record<TransferStatus, string> = {
  pending: "bg-mustard/15 text-mustard-ink",
  completed: "bg-thread-green/10 text-thread-green",
  cancelled: "bg-ink/5 text-ink/50",
};

export function TransfersClient({
  initialTransfers,
  branches,
  availableItems,
  profileId,
}: {
  initialTransfers: TransferRow[];
  branches: Branch[];
  availableItems: InventoryItem[];
  profileId: string;
}) {
  const supabase = createClient();
  const [transfers, setTransfers] = useState(initialTransfers);
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function complete(id: string) {
    setBusyId(id);
    const { error } = await supabase.from("transfers").update({ status: "completed" }).eq("id", id);
    setBusyId(null);
    if (!error) setTransfers((prev) => prev.map((t) => (t.id === id ? { ...t, status: "completed" as TransferStatus } : t)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Transfers</h1>
          <p className="text-sm text-ink/50">Move stock between branches.</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium">
          <Plus size={16} /> New transfer
        </button>
      </div>

      <div className="space-y-2">
        {transfers.map((t) => (
          <div key={t.id} className="tag-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                {t.source?.name} <ArrowRight size={14} className="text-ink/40" /> {t.destination?.name}
              </div>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${STATUS_STYLES[t.status]}`}>{t.status}</span>
            </div>
            <p className="text-xs text-ink/45 mt-1">{format(new Date(t.created_at), "MMM d, h:mm a")} · {(t.transfer_items ?? []).length} items</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(t.transfer_items ?? []).map((ti) => (
                <span key={ti.id} className="text-xs bg-chalk border border-line rounded-full px-2.5 py-1">{ti.inventory_item?.item_code}</span>
              ))}
            </div>
            {t.status === "pending" && (
              <button disabled={busyId === t.id} onClick={() => complete(t.id)} className="mt-3 w-full rounded-lg bg-thread-green/10 text-thread-green text-xs font-medium py-2">
                Confirm transfer received
              </button>
            )}
          </div>
        ))}
        {transfers.length === 0 && <p className="text-center text-sm text-ink/45 py-10">No transfers yet.</p>}
      </div>

      {showAdd && (
        <AddTransferModal
          branches={branches}
          availableItems={availableItems}
          profileId={profileId}
          onClose={() => setShowAdd(false)}
          onCreated={(t) => { setTransfers((prev) => [t, ...prev]); setShowAdd(false); }}
        />
      )}
    </div>
  );
}

function AddTransferModal({
  branches,
  availableItems,
  profileId,
  onClose,
  onCreated,
}: {
  branches: Branch[];
  availableItems: InventoryItem[];
  profileId: string;
  onClose: () => void;
  onCreated: (t: TransferRow) => void;
}) {
  const supabase = createClient();
  const [sourceId, setSourceId] = useState(branches[0]?.id ?? "");
  const [destId, setDestId] = useState(branches[1]?.id ?? branches[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<InventoryItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableItems.filter((i) => {
      if (i.branch_id !== sourceId) return false;
      if (selected.find((s) => s.id === i.id)) return false;
      if (!q) return true;
      return i.name.toLowerCase().includes(q) || i.item_code.toLowerCase().includes(q);
    });
  }, [availableItems, query, sourceId, selected]);

  async function submit() {
    if (sourceId === destId) { setError("Source and destination must differ."); return; }
    if (selected.length === 0) { setError("Choose at least one item."); return; }
    setSaving(true);
    setError(null);

    const { data: transfer, error: tErr } = await supabase
      .from("transfers")
      .insert({ source_branch_id: sourceId, destination_branch_id: destId, transferred_by: profileId })
      .select("*, source:branches!transfers_source_branch_id_fkey(id,name), destination:branches!transfers_destination_branch_id_fkey(id,name)")
      .single();

    if (tErr || !transfer) { setError(tErr?.message ?? "Could not create transfer"); setSaving(false); return; }

    const rows = selected.map((item) => ({ transfer_id: transfer.id, inventory_item_id: item.id }));
    const { error: itemsErr } = await supabase.from("transfer_items").insert(rows);
    setSaving(false);
    if (itemsErr) { setError(itemsErr.message); return; }

    onCreated({ ...transfer, transfer_items: selected.map((s, idx) => ({ id: String(idx), inventory_item: s })) } as TransferRow);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full md:max-w-md max-h-[90vh] overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold">New transfer</h2>
          <button onClick={onClose} className="p-1 text-ink/50"><X size={20} /></button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="input">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={destId} onChange={(e) => setDestId(e.target.value)} className="input">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items at source branch…"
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
            {saving ? "Saving…" : "Create transfer"}
          </button>
        </div>
      </div>
    </div>
  );
}
