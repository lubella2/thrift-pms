import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";
import { redirect } from "next/navigation";

export async function getCurrentProfile(): Promise<{ profile: Profile; email: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  return { profile: profile as Profile, email: user.email ?? "" };
}

export function canManage(role: Profile["role"]) {
  return role === "owner" || role === "manager";
}

export function isOwner(role: Profile["role"]) {
  return role === "owner";
}
