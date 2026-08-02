import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { WholesaleClient } from "./wholesale-client";

export default async function WholesalePage() {
  const supabase = await createClient();
  const { profile } = await getCurrentProfile();

  const [templates, items, branches] = await Promise.all([
    supabase
      .from("package_templates")
      .select("*, details:package_template_details(*, category:categories(id,name))")
      .eq("status", "active")
      .order("price"),
    supabase
      .from("inventory_items")
      .select("*, category:categories(id,name)")
      .eq("status", "available")
      .order("name")
      .limit(500),
    supabase.from("branches").select("*").order("name"),
  ]);

  return (
    <WholesaleClient
      templates={templates.data ?? []}
      availableItems={items.data ?? []}
      branches={branches.data ?? []}
      defaultBranchId={profile.branch_id ?? branches.data?.[0]?.id ?? ""}
      cashierId={profile.id}
    />
  );
}
