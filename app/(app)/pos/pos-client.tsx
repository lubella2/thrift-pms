"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, InventoryItem, PaymentMethod } from "@/lib/types/database";
import { Search, Trash2, CheckCircle2 } from "lucide-react";

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "mobile_payment", label: "Mobile payment" },
];

export function PosClient({
  availableItems,
  branches,
  defaultBranchId,
  cashierId,
}: {
  availableItems: InventoryItem[];
  branches: Branch[];
  defaultBranchId: string;
  cashierId: string;
}) {
  const supabase = createClient();
  const [query, setQuery] = useState("");
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [cart, setCart] = useState<InventoryItem[]>([]);
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [customerPhone, setCustomerPhone] = useState("");
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<{ number: string; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableItems.filter((it) => {
      if (it.branch_id !== branchId) return false;
      if (cart.find((c) => c.id === it.id)) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        (it.brand ?? "").toLowerCase().includes(q) ||
        it.item_code.toLowerCase().includes(q)
      );
    });
  }, [availableItems, query, branchId, cart]);

  const total = cart.reduce((s, i) => s + Number(i.selling_price), 0);

  async function checkout() {
    if (cart.length === 0) return;
    setProcessing(true);
    setError(null);

    let customerId: string | null = null;
    if (customerPhone.trim()) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("phone", customerPhone.trim())
        .maybeSingle();
      if (existing) {
        customerId = existing.id;
      } else {
        const { data: created } = await supabase
          .from("customers")
          .insert({ name: customerPhone.trim(), phone: customerPhone.trim() })
          .select("id")
          .single();
        customerId = created?.id ?? null;
      }
    }

    const { data: sale, error: saleError } = await supabase
      .from("sales")
      .insert({
        branch_id: branchId,
        cashier_id: cashierId,
        customer_id: customerId,
        sale_type: "retail",
        payment_method: payment,
      })
      .select("id, receipt_number")
      .single();

    if (saleError || !sale) {
      setError(saleError?.message ?? "Could not start sale");
      setProcessing(false);
      return;
    }

    const rows = cart.map((item) => ({
      sale_id: sale.id,
      inventory_item_id: item.id,
      price_at_sale: item.selling_price,
    }));

    const { error: itemsError } = await supabase.from("sale_items").insert(rows);
    setProcessing(false);

    if (itemsError) {
      setError(itemsError.message);
      return;
    }

    setReceipt({ number: sale.receipt_number, total });
    setCart([]);
    setCustomerPhone("");
  }

  if (receipt) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
        <CheckCircle2 className="text-thread-green" size={48} />
        <h1 className="font-display text-2xl font-semibold">Sale complete</h1>
        <p className="text-ink/60">Receipt {receipt.number}</p>
        <p className="font-display text-3xl font-semibold text-denim">{receipt.total.toLocaleString()} ETB</p>
        <button
          onClick={() => setReceipt(null)}
          className="mt-4 rounded-xl bg-denim text-white px-6 py-3 font-medium"
        >
          New sale
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-32">
      <div>
        <h1 className="font-display text-2xl font-semibold text-denim">Retail POS</h1>
        <select
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          className="mt-2 rounded-xl border border-line bg-white px-3 py-2 text-sm"
        >
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search item to add…"
          className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-denim"
        />
      </div>

      {query && (
        <div className="tag-card divide-y divide-line max-h-64 overflow-y-auto">
          {results.slice(0, 20).map((item) => (
            <button
              key={item.id}
              onClick={() => { setCart((c) => [...c, item]); setQuery(""); }}
              className="w-full flex items-center justify-between px-4 py-3 text-left text-sm active:bg-chalk"
            >
              <span>
                <span className="font-medium">{item.name}</span>
                <span className="text-ink/45"> · {item.item_code}</span>
              </span>
              <span className="font-medium">{Number(item.selling_price).toLocaleString()} ETB</span>
            </button>
          ))}
          {results.length === 0 && <p className="px-4 py-3 text-sm text-ink/45">No matching available items.</p>}
        </div>
      )}

      <div>
        <h2 className="text-sm font-medium text-ink/60 mb-2">Cart ({cart.length})</h2>
        <div className="space-y-2">
          {cart.map((item) => (
            <div key={item.id} className="tag-card flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-ink/45">{item.item_code}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-sm">{Number(item.selling_price).toLocaleString()} ETB</span>
                <button onClick={() => setCart((c) => c.filter((i) => i.id !== item.id))} className="text-thread-rust p-1">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
          {cart.length === 0 && <p className="text-sm text-ink/45 py-6 text-center">Search above to add items.</p>}
        </div>
      </div>

      {cart.length > 0 && (
        <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:left-60 bg-white border-t border-line p-4 space-y-3">
          <div className="max-w-5xl mx-auto space-y-3">
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Customer phone (optional)"
              className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
            />
            <div className="flex gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setPayment(m.value)}
                  className={`flex-1 rounded-xl border px-2 py-2.5 text-xs font-medium ${
                    payment === m.value ? "bg-denim text-white border-denim" : "border-line text-ink/60"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {error && <p className="text-sm text-thread-rust">{error}</p>}
            <button
              onClick={checkout}
              disabled={processing}
              className="w-full rounded-xl bg-denim text-white font-medium py-3.5 text-base disabled:opacity-60"
            >
              {processing ? "Processing…" : `Complete sale · ${total.toLocaleString()} ETB`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
