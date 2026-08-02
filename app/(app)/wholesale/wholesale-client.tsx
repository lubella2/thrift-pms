"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  Branch,
  Customer,
  InventoryItem,
  PackageTemplate,
  PaymentMethod,
} from "@/lib/types/database";
import { CheckCircle2, Search, X } from "lucide-react";

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "mobile_payment", label: "Mobile payment" },
];

type Step = "setup" | "picking" | "done";

export function WholesaleClient({
  templates,
  availableItems,
  branches,
  defaultBranchId,
  cashierId,
}: {
  templates: PackageTemplate[];
  availableItems: InventoryItem[];
  branches: Branch[];
  defaultBranchId: string;
  cashierId: string;
}) {
  const supabase = createClient();
  const [step, setStep] = useState<Step>("setup");

  // setup state
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // picking state
  const [packageId, setPackageId] = useState<string | null>(null);
  const [poolByCategory, setPoolByCategory] = useState<Record<string, InventoryItem[]>>({});
  const [pickedByCategory, setPickedByCategory] = useState<Record<string, InventoryItem[]>>({});
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [itemQuery, setItemQuery] = useState("");
  const [pickError, setPickError] = useState<string | null>(null);

  const template = templates.find((t) => t.id === templateId);

  async function searchCustomers(q: string) {
    setCustomerQuery(q);
    if (!q.trim()) { setCustomerResults([]); return; }
    const { data } = await supabase
      .from("customers")
      .select("*")
      .or(`name.ilike.%${q}%,phone.ilike.%${q}%,shop_name.ilike.%${q}%`)
      .limit(6);
    setCustomerResults(data ?? []);
  }

  async function startPackage() {
    if (!template) return;
    setError(null);

    let cust = customer;
    if (!cust) {
      if (!newCustomerName.trim()) {
        setError("Select or enter a customer.");
        return;
      }
      const { data, error: custErr } = await supabase
        .from("customers")
        .insert({ name: newCustomerName.trim() })
        .select("*")
        .single();
      if (custErr || !data) { setError(custErr?.message ?? "Could not create customer"); return; }
      cust = data;
    }
    if (!cust) { setError("Select or enter a customer."); return; }

    setStarting(true);

    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        branch_id: branchId,
        cashier_id: cashierId,
        customer_id: cust.id,
        sale_type: "wholesale",
        payment_method: payment,
        total_amount: template.price,
      })
      .select("id")
      .single();

    if (saleErr || !sale) { setError(saleErr?.message ?? "Could not create sale"); setStarting(false); return; }

    const { data: pkg, error: pkgErr } = await supabase
      .from("wholesale_packages")
      .insert({
        sale_id: sale.id,
        package_template_id: template.id,
        customer_id: cust.id,
        branch_id: branchId,
        cashier_id: cashierId,
        total_price: template.price,
      })
      .select("id")
      .single();

    setStarting(false);
    if (pkgErr || !pkg) { setError(pkgErr?.message ?? "Could not start package"); return; }

    const pool: Record<string, InventoryItem[]> = {};
    const picked: Record<string, InventoryItem[]> = {};
    (template.details ?? []).forEach((d) => {
      pool[d.category_id] = availableItems.filter((i) => i.category_id === d.category_id && i.branch_id === branchId);
      picked[d.category_id] = [];
    });

    setPoolByCategory(pool);
    setPickedByCategory(picked);
    setPackageId(pkg.id);
    setActiveCategory(template.details?.[0]?.category_id ?? null);
    setStep("picking");
  }

  const totals = useMemo(() => {
    if (!template) return { selected: 0, required: 0 };
    const required = (template.details ?? []).reduce((s, d) => s + d.allowed_qty, 0);
    const selected = Object.values(pickedByCategory).reduce((s, arr) => s + arr.length, 0);
    return { selected, required };
  }, [pickedByCategory, template]);

  const allComplete = totals.required > 0 && totals.selected >= totals.required;

  async function pickItem(item: InventoryItem) {
    if (!packageId) return;
    setPickError(null);
    const { error } = await supabase.from("wholesale_package_items").insert({
      wholesale_package_id: packageId,
      inventory_item_id: item.id,
      category_id: item.category_id,
    });
    if (error) { setPickError(error.message); return; }

    setPickedByCategory((prev) => ({
      ...prev,
      [item.category_id]: [...(prev[item.category_id] ?? []), item],
    }));
    setPoolByCategory((prev) => ({
      ...prev,
      [item.category_id]: (prev[item.category_id] ?? []).filter((i) => i.id !== item.id),
    }));
    setItemQuery("");
  }

  if (step === "setup") {
    return (
      <div className="space-y-5 max-w-lg">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Wholesale package</h1>
          <p className="text-sm text-ink/50">Choose a customer and package to begin.</p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-ink/60">Customer</label>
          {customer ? (
            <div className="tag-card flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm font-medium">{customer.name}</p>
                <p className="text-xs text-ink/45">{customer.phone ?? "—"}</p>
              </div>
              <button onClick={() => setCustomer(null)} className="text-ink/40"><X size={16} /></button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
                <input
                  value={customerQuery}
                  onChange={(e) => searchCustomers(e.target.value)}
                  placeholder="Search by name, phone, shop…"
                  className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-denim"
                />
              </div>
              {customerResults.length > 0 && (
                <div className="tag-card divide-y divide-line">
                  {customerResults.map((c) => (
                    <button key={c.id} onClick={() => { setCustomer(c); setCustomerResults([]); }} className="w-full text-left px-4 py-2.5 text-sm">
                      <span className="font-medium">{c.name}</span> <span className="text-ink/45">{c.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              {customerQuery && customerResults.length === 0 && (
                <input
                  value={newCustomerName || customerQuery}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="New customer name"
                  className="input"
                />
              )}
            </>
          )}
        </div>

        <div>
          <label className="text-xs font-medium text-ink/60">Package type</label>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            {templates.map((t) => (
              <button
                key={t.id}
                onClick={() => setTemplateId(t.id)}
                className={`tag-card p-3 text-left ${templateId === t.id ? "ring-2 ring-denim" : ""}`}
              >
                <p className="font-medium text-sm">{t.name}</p>
                <p className="text-xs text-ink/45">{Number(t.price).toLocaleString()} ETB</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-ink/60">Branch</label>
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input mt-1.5">
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-ink/60">Payment method</label>
          <div className="flex gap-2 mt-1.5">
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
        </div>

        {error && <p className="text-sm text-thread-rust">{error}</p>}

        <button
          onClick={startPackage}
          disabled={starting || !template}
          className="w-full rounded-xl bg-denim text-white font-medium py-3.5 disabled:opacity-60"
        >
          {starting ? "Starting…" : "Start package"}
        </button>
      </div>
    );
  }

  if (step === "picking" && template) {
    const activeDetail = (template.details ?? []).find((d) => d.category_id === activeCategory);
    const activePicked = activeCategory ? pickedByCategory[activeCategory] ?? [] : [];
    const activePool = activeCategory
      ? (poolByCategory[activeCategory] ?? []).filter((i) => i.name.toLowerCase().includes(itemQuery.toLowerCase()))
      : [];

    return (
      <div className="space-y-4 pb-28">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">{template.name}</h1>
          <p className="text-sm text-ink/50">
            {totals.selected} / {totals.required} pieces · {Math.round((totals.selected / (totals.required || 1)) * 100)}% complete
          </p>
          <div className="h-1.5 rounded-full bg-line mt-2 overflow-hidden">
            <div className="h-full bg-mustard transition-all" style={{ width: `${Math.min(100, (totals.selected / (totals.required || 1)) * 100)}%` }} />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto -mx-1 px-1">
          {(template.details ?? []).map((d) => {
            const picked = pickedByCategory[d.category_id]?.length ?? 0;
            const full = picked >= d.allowed_qty;
            return (
              <button
                key={d.category_id}
                onClick={() => { setActiveCategory(d.category_id); setItemQuery(""); }}
                className={`shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                  activeCategory === d.category_id ? "bg-denim text-white border-denim" : full ? "bg-thread-green/10 text-thread-green border-thread-green/30" : "border-line text-ink/60"
                }`}
              >
                {d.category?.name} · {picked}/{d.allowed_qty}
              </button>
            );
          })}
        </div>

        {activeDetail && (
          <div className="space-y-2">
            {activePicked.length >= activeDetail.allowed_qty ? (
              <div className="tag-card p-4 text-center text-sm text-thread-green font-medium">
                {activeDetail.category?.name} completed
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" size={16} />
                <input
                  value={itemQuery}
                  onChange={(e) => setItemQuery(e.target.value)}
                  placeholder={`Search ${activeDetail.category?.name}…`}
                  className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-denim"
                />
              </div>
            )}
            {pickError && <p className="text-sm text-thread-rust">{pickError}</p>}

            {activePicked.length < activeDetail.allowed_qty && (
              <div className="tag-card divide-y divide-line max-h-72 overflow-y-auto">
                {activePool.slice(0, 30).map((item) => (
                  <button key={item.id} onClick={() => pickItem(item)} className="w-full flex items-center justify-between px-4 py-3 text-left text-sm active:bg-chalk">
                    <span>{item.name} <span className="text-ink/45">· {item.item_code}</span></span>
                    <span className="grade-badge text-denim text-xs">{item.grade}</span>
                  </button>
                ))}
                {activePool.length === 0 && <p className="px-4 py-3 text-sm text-ink/45">No available items in this category.</p>}
              </div>
            )}

            {activePicked.length > 0 && (
              <div>
                <p className="text-xs font-medium text-ink/50 mb-1.5">Selected</p>
                <div className="flex flex-wrap gap-1.5">
                  {activePicked.map((i) => (
                    <span key={i.id} className="text-xs bg-chalk border border-line rounded-full px-2.5 py-1">{i.item_code}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {allComplete && (
          <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:left-60 bg-white border-t border-line p-4">
            <div className="max-w-5xl mx-auto flex items-center justify-between">
              <div>
                <p className="text-sm text-ink/60">Package total</p>
                <p className="font-display text-xl font-semibold">{Number(template.price).toLocaleString()} ETB</p>
              </div>
              <button onClick={() => setStep("done")} className="rounded-xl bg-thread-green text-white font-medium px-6 py-3.5">
                Finish package
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
      <CheckCircle2 className="text-thread-green" size={48} />
      <h1 className="font-display text-2xl font-semibold">Package complete</h1>
      <p className="text-ink/60">{template?.name} sold for {Number(template?.price ?? 0).toLocaleString()} ETB</p>
      <button onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-denim text-white px-6 py-3 font-medium">
        New package
      </button>
    </div>
  );
}
