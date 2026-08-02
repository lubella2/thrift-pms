"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Branch, Category, PackageStatus, PackageTemplate, Profile, UserRole } from "@/lib/types/database";
import { Plus, Trash2, X } from "lucide-react";

type Tab = "packages" | "branches" | "users" | "business";

export function SettingsClient({
  templates,
  categories,
  branches,
  users,
  settingsMap,
}: {
  templates: PackageTemplate[];
  categories: Category[];
  branches: Branch[];
  users: Profile[];
  settingsMap: Record<string, unknown>;
}) {
  const [tab, setTab] = useState<Tab>("packages");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-denim">Settings</h1>
        <p className="text-sm text-ink/50">Owner-only controls.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-1 px-1">
        {([
          ["packages", "Package templates"],
          ["branches", "Branches"],
          ["users", "User accounts"],
          ["business", "Business"],
        ] as [Tab, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium ${tab === key ? "bg-denim text-white" : "bg-white border border-line text-ink/60"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "packages" && <PackageTemplatesTab templates={templates} categories={categories} />}
      {tab === "branches" && <BranchesTab branches={branches} />}
      {tab === "users" && <UsersTab users={users} branches={branches} />}
      {tab === "business" && <BusinessTab settingsMap={settingsMap} />}
    </div>
  );
}

// ---------------- Package Templates ----------------
function PackageTemplatesTab({ templates: initial, categories }: { templates: PackageTemplate[]; categories: Category[] }) {
  const supabase = createClient();
  const [templates, setTemplates] = useState(initial);
  const [showAdd, setShowAdd] = useState(false);

  async function toggleStatus(t: PackageTemplate) {
    const newStatus: PackageStatus = t.status === "active" ? "inactive" : "active";
    const { error } = await supabase.from("package_templates").update({ status: newStatus }).eq("id", t.id);
    if (!error) setTemplates((prev) => prev.map((p) => (p.id === t.id ? { ...p, status: newStatus } : p)));
  }

  return (
    <div className="space-y-3">
      <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium">
        <Plus size={16} /> New package template
      </button>

      {templates.map((t) => (
        <div key={t.id} className="tag-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">{t.name}</p>
              <p className="text-xs text-ink/45">{Number(t.price).toLocaleString()} ETB fixed price</p>
            </div>
            <button
              onClick={() => toggleStatus(t)}
              className={`text-[11px] font-medium px-2.5 py-1 rounded-full capitalize ${t.status === "active" ? "bg-thread-green/10 text-thread-green" : "bg-ink/5 text-ink/50"}`}
            >
              {t.status}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(t.details ?? []).map((d) => (
              <span key={d.id} className="text-xs bg-chalk border border-line rounded-full px-2.5 py-1">
                {d.category?.name} · {d.allowed_qty}
              </span>
            ))}
          </div>
        </div>
      ))}

      {showAdd && (
        <AddTemplateModal
          categories={categories}
          onClose={() => setShowAdd(false)}
          onCreated={(t) => { setTemplates((prev) => [...prev, t]); setShowAdd(false); }}
        />
      )}
    </div>
  );
}

function AddTemplateModal({
  categories,
  onClose,
  onCreated,
}: {
  categories: Category[];
  onClose: () => void;
  onCreated: (t: PackageTemplate) => void;
}) {
  const supabase = createClient();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!name.trim() || !price) { setError("Name and price are required."); return; }
    const entries = Object.entries(quantities).filter(([, v]) => Number(v) > 0);
    if (entries.length === 0) { setError("Set an allowed quantity for at least one category."); return; }

    setSaving(true);
    setError(null);

    const { data: tmpl, error: tErr } = await supabase
      .from("package_templates")
      .insert({ name: name.trim(), price: Number(price) })
      .select("*")
      .single();

    if (tErr || !tmpl) { setError(tErr?.message ?? "Could not create template"); setSaving(false); return; }

    const rows = entries.map(([category_id, qty]) => ({
      package_template_id: tmpl.id,
      category_id,
      allowed_qty: Number(qty),
    }));
    const { error: dErr } = await supabase.from("package_template_details").insert(rows);
    setSaving(false);
    if (dErr) { setError(dErr.message); return; }

    const details = entries.map(([category_id, qty]) => ({
      id: crypto.randomUUID(),
      package_template_id: tmpl.id,
      category_id,
      allowed_qty: Number(qty),
      category: categories.find((c) => c.id === category_id),
    }));

    onCreated({ ...tmpl, details });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40">
      <div className="bg-white rounded-t-2xl md:rounded-2xl w-full md:max-w-md max-h-[90vh] overflow-y-auto p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold">New package template</h2>
          <button onClick={onClose} className="p-1 text-ink/50"><X size={20} /></button>
        </div>
        <div className="space-y-3">
          <input placeholder="Package name (e.g. 150,000 ETB Package)" value={name} onChange={(e) => setName(e.target.value)} className="input" />
          <input type="number" min="0" placeholder="Fixed price (ETB)" value={price} onChange={(e) => setPrice(e.target.value)} className="input" />
          <p className="text-xs font-medium text-ink/60">Allowed quantity per category</p>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3">
                <span className="text-sm">{c.name}</span>
                <input
                  type="number"
                  min="0"
                  value={quantities[c.id] ?? ""}
                  onChange={(e) => setQuantities((q) => ({ ...q, [c.id]: e.target.value }))}
                  className="w-20 rounded-lg border border-line px-2 py-1.5 text-sm text-right"
                />
              </div>
            ))}
          </div>
          {error && <p className="text-sm text-thread-rust">{error}</p>}
          <button onClick={submit} disabled={saving} className="w-full rounded-xl bg-denim text-white font-medium py-3 disabled:opacity-60">
            {saving ? "Saving…" : "Create template"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Branches ----------------
function BranchesTab({ branches: initial }: { branches: Branch[] }) {
  const supabase = createClient();
  const [branches, setBranches] = useState(initial);

  async function rename(id: string, name: string) {
    setBranches((prev) => prev.map((b) => (b.id === id ? { ...b, name } : b)));
  }

  async function save(b: Branch) {
    await supabase.from("branches").update({ name: b.name, address: b.address }).eq("id", b.id);
  }

  return (
    <div className="space-y-3">
      {branches.map((b) => (
        <div key={b.id} className="tag-card p-4 space-y-2">
          <input
            value={b.name}
            onChange={(e) => rename(b.id, e.target.value)}
            onBlur={() => save(b)}
            className="input font-medium"
          />
          <p className="text-xs text-ink/45 capitalize">{b.type} branch</p>
        </div>
      ))}
    </div>
  );
}

// ---------------- Users ----------------
function UsersTab({ users: initial, branches }: { users: Profile[]; branches: Branch[] }) {
  const supabase = createClient();
  const [users, setUsers] = useState(initial);

  async function updateRole(id: string, role: UserRole) {
    const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
    if (!error) setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
  }

  async function updateBranch(id: string, branch_id: string) {
    const { error } = await supabase.from("profiles").update({ branch_id: branch_id || null }).eq("id", id);
    if (!error) setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, branch_id } : u)));
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink/45">New accounts sign up as Cashier by default — promote them here. Creating logins happens in the Supabase Auth dashboard.</p>
      {users.map((u) => (
        <div key={u.id} className="tag-card p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium text-sm truncate">{u.full_name}</p>
            <p className="text-xs text-ink/45">{u.phone ?? "—"}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <select value={u.role} onChange={(e) => updateRole(u.id, e.target.value as UserRole)} className="rounded-lg border border-line px-2 py-1.5 text-xs">
              <option value="owner">Owner</option>
              <option value="manager">Manager</option>
              <option value="cashier">Cashier</option>
            </select>
            <select value={u.branch_id ?? ""} onChange={(e) => updateBranch(u.id, e.target.value)} className="rounded-lg border border-line px-2 py-1.5 text-xs">
              <option value="">All branches</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------- Business ----------------
function BusinessTab({ settingsMap }: { settingsMap: Record<string, unknown> }) {
  const supabase = createClient();
  const [businessName, setBusinessName] = useState((settingsMap.business_name as string) ?? "");
  const [saved, setSaved] = useState(false);

  async function save() {
    await supabase.from("settings").upsert({ key: "business_name", value: businessName });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="tag-card p-4 space-y-3 max-w-md">
      <label className="block">
        <span className="block text-xs font-medium text-ink/60 mb-1">Business name</span>
        <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="input" />
      </label>
      <button onClick={save} className="rounded-xl bg-denim text-white px-4 py-2.5 text-sm font-medium">
        {saved ? "Saved" : "Save"}
      </button>
    </div>
  );
}
