"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Customer } from "@/lib/types/database";
import { Search, Plus, X } from "lucide-react";

type CustomerWithSales = Customer & { sales?: { total_amount: number; sale_type: string }[] };

export function CustomersClient({ initialCustomers }: { initialCustomers: CustomerWithSales[] }) {
  const supabase = createClient();
  const [customers, setCustomers] = useState(initialCustomers);
  const [query, setQuery] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.shop_name ?? "").toLowerCase().includes(q)
    );
  }, [customers, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Customers</h1>
          <p className="text-sm text-ink/50">{customers.length} on file</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium active:scale-[0.97]"
        >
          <Plus size={16} /> Add
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, phone, shop…"
          className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-denim"
        />
      </div>

      <div className="space-y-2">
        {filtered.map((c) => {
          const totalSpent = (c.sales ?? []).reduce((s, r) => s + Number(r.total_amount), 0);
          const wholesaleCount = (c.sales ?? []).filter((s) => s.sale_type === "wholesale").length;
          const retailCount = (c.sales ?? []).filter((s) => s.sale_type === "retail").length;
          return (
            <div key={c.id} className="tag-card p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-ink/45">{c.phone ?? "No phone"}{c.shop_name ? ` · ${c.shop_name}` : ""}</p>
                </div>
                <p className="font-display font-semibold text-denim">{totalSpent.toLocaleString()} ETB</p>
              </div>
              <div className="flex gap-4 mt-2 text-xs text-ink/50">
                <span>{retailCount} retail purchase{retailCount === 1 ? "" : "s"}</span>
                <span>{wholesaleCount} wholesale package{wholesaleCount === 1 ? "" : "s"}</span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <p className="text-center text-sm text-ink/45 py-10">No customers match your search.</p>}
      </div>

      {showAdd && (
        <AddCustomerModal
          onClose={() => setShowAdd(false)}
          onCreated={(c) => { setCustomers((prev) => [{ ...c, sales: [] }, ...prev]); setShowAdd(false); }}
          supabase={supabase}
        />
      )}
    </div>
  );
}

function AddCustomerModal({
  onClose,
  onCreated,
  supabase,
}: {
  onClose: () => void;
  onCreated: (c: Customer) => void;
  supabase: ReturnType<typeof createClient>;
}) {
  const [form, setForm] = useState({ name: "", shop_name: "", phone: "", city: "", address: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { data, error } = await supabase
      .from("customers")
      .insert({
        name: form.name,
        shop_name: form.shop_name || null,
        phone: form.phone || null,
        city: form.city || null,
        address: form.address || null,
        notes: form.notes || null,
      })
      .select("*")
      .single();
    setSaving(false);
    if (error) { setError(error.message); return; }
    onCreated(data as Customer);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full md:max-w-md max-h-[90vh] overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold">Add customer</h2>
          <button onClick={onClose} className="p-1 text-ink/50"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          <input placeholder="Shop name (optional)" value={form.shop_name} onChange={(e) => setForm({ ...form, shop_name: e.target.value })} className="input" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" />
          <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input" />
          <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" />
          <textarea placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} />
          {error && <p className="text-sm text-thread-rust">{error}</p>}
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-denim text-white font-medium py-3 disabled:opacity-60">
            {saving ? "Saving…" : "Add customer"}
          </button>
        </form>
      </div>
    </div>
  );
}
