import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/stat-card";
import Link from "next/link";
import { ScanLine, Package, PlusCircle, Clock } from "lucide-react";
import { format, startOfDay, startOfMonth } from "date-fns";

export default async function DashboardPage() {
  const supabase = await createClient();
  const todayStart = startOfDay(new Date()).toISOString();
  const monthStart = startOfMonth(new Date()).toISOString();

  const [
    todaySales,
    monthSales,
    branches,
    availableCount,
    reservedCount,
    completedPackages,
    recentSales,
  ] = await Promise.all([
    supabase.from("sales").select("total_amount, sale_type, branch_id").gte("created_at", todayStart).eq("is_voided", false),
    supabase.from("sales").select("total_amount, sale_type").gte("created_at", monthStart).eq("is_voided", false),
    supabase.from("branches").select("id, name"),
    supabase.from("inventory_items").select("id", { count: "exact", head: true }).eq("status", "available"),
    supabase.from("inventory_items").select("id", { count: "exact", head: true }).eq("status", "reserved"),
    supabase.from("wholesale_packages").select("id", { count: "exact", head: true }).eq("completion_status", "completed").gte("created_at", monthStart),
    supabase
      .from("sales")
      .select("receipt_number, total_amount, sale_type, payment_method, created_at, customers(name)")
      .eq("is_voided", false)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const todayTotal = (todaySales.data ?? []).reduce((s, r) => s + Number(r.total_amount), 0);
  const monthTotal = (monthSales.data ?? []).reduce((s, r) => s + Number(r.total_amount), 0);
  const retailToday = (todaySales.data ?? []).filter((r) => r.sale_type === "retail").reduce((s, r) => s + Number(r.total_amount), 0);
  const wholesaleToday = (todaySales.data ?? []).filter((r) => r.sale_type === "wholesale").reduce((s, r) => s + Number(r.total_amount), 0);

  const branchTotals = (branches.data ?? []).map((b) => ({
    name: b.name,
    total: (todaySales.data ?? []).filter((s) => s.branch_id === b.id).reduce((s, r) => s + Number(r.total_amount), 0),
  }));

  const fmt = (n: number) => `${n.toLocaleString()} ETB`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-denim">Dashboard</h1>
        <p className="text-sm text-ink/50">{format(new Date(), "EEEE, MMMM d")}</p>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <QuickAction href="/pos" icon={<ScanLine size={18} />} label="New sale" />
        <QuickAction href="/wholesale" icon={<Package size={18} />} label="New package" />
        <QuickAction href="/inventory" icon={<PlusCircle size={18} />} label="Add item" />
        <QuickAction href="/reservations" icon={<Clock size={18} />} label="Reserve item" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Today's sales" value={fmt(todayTotal)} />
        <StatCard label="Monthly sales" value={fmt(monthTotal)} accent="mustard" />
        <StatCard label="Retail today" value={fmt(retailToday)} />
        <StatCard label="Wholesale today" value={fmt(wholesaleToday)} />
        <StatCard label="Available stock" value={String(availableCount.count ?? 0)} accent="green" />
        <StatCard label="Reserved items" value={String(reservedCount.count ?? 0)} accent="mustard" />
        <StatCard label="Packages completed (mo.)" value={String(completedPackages.count ?? 0)} accent="green" />
        {branchTotals.map((b) => (
          <StatCard key={b.name} label={`${b.name} — today`} value={fmt(b.total)} />
        ))}
      </div>

      <div className="tag-card p-4">
        <h2 className="font-display text-lg font-semibold mb-3">Recent sales</h2>
        <div className="divide-y divide-line">
          {(recentSales.data ?? []).length === 0 && (
            <p className="text-sm text-ink/50 py-4">No sales yet — the first sale of the day will show up here.</p>
          )}
          {(recentSales.data ?? []).map((s) => (
            <div key={s.receipt_number} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <div className="font-medium">{s.receipt_number}</div>
                <div className="text-ink/45 text-xs capitalize">
                  {s.sale_type} · {(s as unknown as { customers?: { name: string } }).customers?.name ?? "Walk-in"}
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium">{fmt(Number(s.total_amount))}</div>
                <div className="text-ink/45 text-xs">{format(new Date(s.created_at), "h:mm a")}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="tag-card flex flex-col items-center justify-center gap-2 py-5 text-sm font-medium active:scale-[0.97] transition"
    >
      <span className="text-denim">{icon}</span>
      {label}
    </Link>
  );
}
