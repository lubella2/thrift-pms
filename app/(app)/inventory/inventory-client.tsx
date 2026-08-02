"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, Category, InventoryItem, ItemGrade, ItemStatus } from "@/lib/types/database";
import { Plus, Search, X } from "lucide-react";

const STATUS_STYLES: Record<ItemStatus, string> = {
  available: "bg-thread-green/10 text-thread-green",
  reserved: "bg-mustard/15 text-mustard-ink",
  sold: "bg-thread-rust/10 text-thread-rust",
};

export function InventoryClient({
  initialItems,
  categories,
  branches,
  canManage,
  profileId,
}: {
  initialItems: InventoryItem[];
  categories: Category[];
  branches: Branch[];
  canManage: boolean;
  profileId: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (branchFilter !== "all" && it.branch_id !== branchFilter) return false;
      if (statusFilter !== "all" && it.status !== statusFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        (it.brand ?? "").toLowerCase().includes(q) ||
        (it.color ?? "").toLowerCase().includes(q) ||
        (it.size ?? "").toLowerCase().includes(q) ||
        it.item_code.toLowerCase().includes(q)
      );
    });
  }, [items, query, branchFilter, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Inventory</h1>
          <p className="text-sm text-ink/50">{items.length} items tracked</p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium active:scale-[0.97]"
          >
            <Plus size={16} /> Add item
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, brand, size, color…"
            className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-denim"
          />
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="shrink-0 rounded-xl border border-line bg-white px-3 py-2 text-sm"
        >
          <option value="all">All branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="shrink-0 rounded-xl border border-line bg-white px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="available">Available</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((item) => (
          <div key={item.id} className="tag-card p-3.5 flex gap-3">
            <div className="h-16 w-16 rounded-lg bg-chalk border border-line overflow-hidden shrink-0 flex items-center justify-center text-ink/25 text-xs">
              {item.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.photo_url} alt={item.name} className="h-full w-full object-cover" />
              ) : (
                "No photo"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-sm truncate">{item.name}</p>
                <span className="grade-badge shrink-0 text-denim">{item.grade}</span>
              </div>
              <p className="text-xs text-ink/45">{item.item_code} · {item.size ?? "—"} · {item.color ?? "—"}</p>
              <div className="flex items-center justify-between mt-2">
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${STATUS_STYLES[item.status]}`}>
                  {item.status}
                </span>
                <span className="font-display font-semibold text-sm">{Number(item.selling_price).toLocaleString()} ETB</span>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full text-center text-sm text-ink/45 py-10">No items match your search.</p>
        )}
      </div>

      {showAdd && (
        <AddItemModal
          categories={categories}
          branches={branches}
          profileId={profileId}
          onClose={() => setShowAdd(false)}
          onCreated={(item) => {
            setItems((prev) => [item, ...prev]);
            setShowAdd(false);
          }}
        />
      )}
    </div>
  );
}

function AddItemModal({
  categories,
  branches,
  profileId,
  onClose,
  onCreated,
}: {
  categories: Category[];
  branches: Branch[];
  profileId: string;
  onClose: () => void;
  onCreated: (item: InventoryItem) => void;
}) {
  const supabase = createClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    category_id: categories[0]?.id ?? "",
    size: "",
    color: "",
    brand: "",
    grade: "B" as ItemGrade,
    purchase_cost: "",
    selling_price: "",
    branch_id: branches[0]?.id ?? "",
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { data, error } = await supabase
      .from("inventory_items")
      .insert({
        name: form.name,
        category_id: form.category_id,
        size: form.size || null,
        color: form.color || null,
        brand: form.brand || null,
        grade: form.grade,
        purchase_cost: Number(form.purchase_cost) || 0,
        selling_price: Number(form.selling_price) || 0,
        branch_id: form.branch_id,
        created_by: profileId,
      })
      .select("*, category:categories(id,name), branch:branches(id,name)")
      .single();

    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    onCreated(data as InventoryItem);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40 px-0 md:px-4">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full md:max-w-md max-h-[90vh] overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold">Add item</h2>
          <button onClick={onClose} className="p-1 text-ink/50"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Item name">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Grade">
              <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value as ItemGrade })} className="input">
                <option value="A">A</option><option value="B">B</option><option value="C">C</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Size"><input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="input" /></Field>
            <Field label="Color"><input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="input" /></Field>
          </div>
          <Field label="Brand"><input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Purchase cost (ETB)">
              <input type="number" min="0" value={form.purchase_cost} onChange={(e) => setForm({ ...form, purchase_cost: e.target.value })} className="input" />
            </Field>
            <Field label="Selling price (ETB)">
              <input required type="number" min="0" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="input" />
            </Field>
          </div>
          <Field label="Branch">
            <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>

          {error && <p className="text-sm text-thread-rust">{error}</p>}

          <button type="submit" disabled={saving} className="w-full rounded-xl bg-denim text-white font-medium py-3 mt-2 disabled:opacity-60">
            {saving ? "Saving…" : "Add to inventory"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-ink/60 mb-1">{label}</span>
      {children}
    </label>
  );
}
