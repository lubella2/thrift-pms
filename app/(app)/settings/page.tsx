import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();
  if (profile.role !== "owner") redirect("/dashboard");

  const [templates, categories, branches, users, settingsRows] = await Promise.all([
    supabase.from("package_templates").select("*, details:package_template_details(*, category:categories(id,name))").order("price"),
    supabase.from("categories").select("*").eq("is_active", true).order("name"),
    supabase.from("branches").select("*").order("name"),
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("settings").select("*"),
  ]);

  const settingsMap: Record<string, unknown> = {};
  (settingsRows.data ?? []).forEach((s) => { settingsMap[s.key] = s.value; });

  return (
    <SettingsClient
      templates={templates.data ?? []}
      categories={categories.data ?? []}
      branches={branches.data ?? []}
      users={users.data ?? []}
      settingsMap={settingsMap}
    />
  );
}
