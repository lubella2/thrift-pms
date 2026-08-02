import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { ReservationsClient } from "./reservations-client";

export default async function ReservationsPage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();

  const [reservations, availableItems, customers, branches] = await Promise.all([
    supabase
      .from("reservations")
      .select("*, customer:customers(id,name,phone), reservation_items(id, inventory_item:inventory_items(id,name,item_code,selling_price))")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("inventory_items").select("*, category:categories(id,name)").eq("status", "available").order("name").limit(300),
    supabase.from("customers").select("*").order("name").limit(200),
    supabase.from("branches").select("*").order("name"),
  ]);

  return (
    <ReservationsClient
      initialReservations={reservations.data ?? []}
      availableItems={availableItems.data ?? []}
      customers={customers.data ?? []}
      branches={branches.data ?? []}
      defaultBranchId={profile.branch_id ?? branches.data?.[0]?.id ?? ""}
      profileId={profile.id}
    />
  );
}
