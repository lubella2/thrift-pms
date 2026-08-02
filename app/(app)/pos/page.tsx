import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { PosClient } from "./pos-client";

export default async function PosPage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();

  const branchFilter = profile.branch_id;

  const [items, branches] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("*, category:categories(id,name)")
      .eq("status", "available")
      .order("name")
      .limit(300),
    supabase.from("branches").select("*").order("name"),
  ]);

  return (
    <PosClient
      availableItems={items.data ?? []}
      branches={branches.data ?? []}
      defaultBranchId={branchFilter ?? branches.data?.[0]?.id ?? ""}
      cashierId={profile.id}
    />
  );
}
