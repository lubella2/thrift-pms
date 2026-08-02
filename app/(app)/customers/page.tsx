import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "./customers-client";

export default async function CustomersPage() {
  const supabase = await createClient();
  const { data: customers } = await supabase
    .from("customers")
    .select("*, sales(total_amount, sale_type)")
    .order("created_at", { ascending: false })
    .limit(200);

  return <CustomersClient initialCustomers={customers ?? []} />;
}
