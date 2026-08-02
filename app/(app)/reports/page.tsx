import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, canManage } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReportsClient } from "./reports-client";

export default async function ReportsPage() {
  const { profile } = await getCurrentProfile();
  if (!canManage(profile.role)) redirect("/dashboard");

  const supabase = await createClient();
  const [branches, categories] = await Promise.all([
    supabase.from("branches").select("*").order("name"),
    supabase.from("categories").select("*").order("name"),
  ]);

  return <ReportsClient branches={branches.data ?? []} categories={categories.data ?? []} />;
}
