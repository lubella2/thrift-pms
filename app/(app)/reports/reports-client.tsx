"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, Category } from "@/lib/types/database";
import { format, startOfDay, startOfWeek, startOfMonth, subDays } from "date-fns";
import { StatCard } from "@/components/stat-card";

type RangeKey = "today" | "week" | "month" | "30d";

export function ReportsClient({ branches, categories }: { branches: Branch[]; categories: Category[] }) {
  const supabase = createClient();
  const [range, setRange] = useState<RangeKey>("month");
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<{ total_amount: number; sale_type: string; branch_id: string; payment_method: string; cashier_id: string; customer_id: string | null; created_at: string }[]>([]);
  const [cashierNames, setCashierNames] = useState<Record<string, string>>({});
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const [inventoryStats, setInventoryStats] = useState<{ available: number; reserved: number; sold: number; value: number }>({ available: 0, reserved: 0, sold: 0, value: 0 });
  const [bestCategories, setBestCategories] = useState<{ name: string; count: number }[]>([]);

  const since = useMemo(() => {
    const now = new Date();
    switch (range) {
      case "today": return startOfDay(now);
      case "week": return startOfWeek(now);
      case "30d": return subDays(now, 30);
      case "month": default: return startOfMonth(now);
    }
  }, [range]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const { data: salesData } = await supabase
        .from("sales")
        .select("total_amount, sale_type, branch_id, payment_method, cashier_id, customer_id, created_at")
        .eq("is_voided", false)
        .gte("created_at", since.toISOString());

      const { data: profiles } = await supabase.from("profiles").select("id, full_name");
      const { data: customers } = await supabase.from("customers").select("id, name");

      const { count: available } = await supabase.from("inventory_items").select("id", { count: "exact", head: true }).eq("status", "available");
      const { count: reserved } = await supabase.from("inventory_items").select("id", { count: "exact", head: true }).eq("status", "reserved");
      const { count: sold } = await supabase.from("inventory_items").select("id", { count: "exact", head: true }).eq("status", "sold");
      const { data: valueRows } = await supabase.from("inventory_items").select("selling_price").eq("status", "available");

      const { data: wsItems } = await supabase
        .from("wholesale_package_items")
        .select("category_id, created_at, categories:category_id(name)")
        .gte("created_at", since.toISOString());
      const { data: saleItems } = await supabase
        .from("sale_items")
        .select("created_at, inventory_items(category_id, categories:category_id(name))")
        .gte("created_at", since.toISOString());

      if (!active) return;

      setSales(salesData ?? []);
      setCashierNames(Object.fromEntries((profiles ?? []).map((p) => [p.id, p.full_name])));
      setCustomerNames(Object.fromEntries((customers ?? []).map((c) => [c.id, c.name])));
      setInventoryStats({
        available: available ?? 0,
        reserved: reserved ?? 0,
        sold: sold ?? 0,
        value: (valueRows ?? []).reduce((s, r) => s + Number(r.selling_price), 0),
      });

      const catCounts: Record<string, number> = {};
      (wsItems ?? []).forEach((r: unknown) => {
        const row = r as { categories?: { name: string } };
        const name = row.categories?.name ?? "Unknown";
        catCounts[name] = (catCounts[name] ?? 0) + 1;
      });
      (saleItems ?? []).forEach((r: unknown) => {
        const row = r as { inventory_items?: { categories?: { name: string } } };
        const name = row.inventory_items?.categories?.name ?? "Unknown";
        catCounts[name] = (catCounts[name] ?? 0) + 1;
      });
      setBestCategories(Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count })));

      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [since, supabase]);

  const fmt = (n: number) => `${n.toLocaleString()} ETB`;
  const totalRevenue = sales.reduce((s, r) => s + Number(r.total_amount), 0);
  const retailRevenue = sales.filter((s) => s.sale_type === "retail").reduce((s, r) => s + Number(r.total_amount), 0);
  const wholesaleRevenue = sales.filter((s) => s.sale_type === "wholesale").reduce((s, r) => s + Number(r.total_amount), 0);

  const branchTotals = branches.map((b) => ({
    name: b.name,
    total: sales.filter((s) => s.branch_id === b.id).reduce((s, r) => s + Number(r.total_amount), 0),
  }));

  const topCustomers = useMemo(() => {
    const totals: Record<string, number> = {};
    sales.forEach((s) => { if (s.customer_id) totals[s.customer_id] = (totals[s.customer_id] ?? 0) + Number(s.total_amount); });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, total]) => ({ name: customerNames[id] ?? "Unknown", total }));
  }, [sales, customerNames]);

  const cashierTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    sales.forEach((s) => { totals[s.cashier_id] = (totals[s.cashier_id] ?? 0) + Number(s.total_amount); });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([id, total]) => ({ name: cashierNames[id] ?? "Unknown", total }));
  }, [sales, cashierNames]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-denim">Reports</h1>
          <p className="text-sm text-ink/50">Since {format(since, "MMM d, yyyy")}</p>
        </div>
        <select value={range} onChange={(e) => setRange(e.target.value as RangeKey)} className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
          <option value="today">Today</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="30d">Last 30 days</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-ink/45">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Total revenue" value={fmt(totalRevenue)} />
            <StatCard label="Retail revenue" value={fmt(retailRevenue)} />
            <StatCard label="Wholesale revenue" value={fmt(wholesaleRevenue)} accent="mustard" />
            <StatCard label="Inventory value" value={fmt(inventoryStats.value)} accent="green" />
            <StatCard label="Available stock" value={String(inventoryStats.available)} />
            <StatCard label="Reserved" value={String(inventoryStats.reserved)} accent="mustard" />
            <StatCard label="Sold (all-time)" value={String(inventoryStats.sold)} />
            <StatCard label="Unsold inventory" value={String(inventoryStats.available)} accent="rust" />
          </div>

          <Section title="Branch comparison">
            {branchTotals.map((b) => <RowStat key={b.name} label={b.name} value={fmt(b.total)} />)}
          </Section>

          <Section title="Best-selling categories">
            {bestCategories.length === 0 && <p className="text-sm text-ink/45">No sales in range.</p>}
            {bestCategories.map((c) => <RowStat key={c.name} label={c.name} value={`${c.count} pieces`} />)}
          </Section>

          <Section title="Top customers">
            {topCustomers.length === 0 && <p className="text-sm text-ink/45">No purchases in range.</p>}
            {topCustomers.map((c) => <RowStat key={c.name} label={c.name} value={fmt(c.total)} />)}
          </Section>

          <Section title="Sales by cashier">
            {cashierTotals.map((c) => <RowStat key={c.name} label={c.name} value={fmt(c.total)} />)}
          </Section>
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="tag-card p-4">
      <h2 className="font-display text-lg font-semibold mb-2">{title}</h2>
      <div className="divide-y divide-line">{children}</div>
    </div>
  );
}

function RowStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm">
      <span className="text-ink/70">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
