import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { TransfersClient } from "./transfers-client";

export default async function TransfersPage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();

  const [transfers, branches, items] = await Promise.all([
    supabase
      .from("transfers")
      .select("*, source:branches!transfers_source_branch_id_fkey(id,name), destination:branches!transfers_destination_branch_id_fkey(id,name), transfer_items(id, inventory_item:inventory_items(id,name,item_code))")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("branches").select("*").order("name"),
    supabase.from("inventory_items").select("*, category:categories(id,name)").eq("status", "available").order("name").limit(300),
  ]);

  return (
    <TransfersClient
      initialTransfers={transfers.data ?? []}
      branches={branches.data ?? []}
      availableItems={items.data ?? []}
      profileId={profile.id}
    />
  );
}
