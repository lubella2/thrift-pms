import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, canManage } from "@/lib/auth";
import { InventoryClient } from "./inventory-client";

export default async function InventoryPage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();

  const [categories, branches, items] = await Promise.all([
    supabase.from("categories").select("*").eq("is_active", true).order("name"),
    supabase.from("branches").select("*").order("name"),
    supabase
      .from("inventory_items")
      .select("*, category:categories(id,name), branch:branches(id,name)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <InventoryClient
      initialItems={items.data ?? []}
      categories={categories.data ?? []}
      branches={branches.data ?? []}
      canManage={canManage(profile.role)}
      profileId={profile.id}
    />
  );
}
