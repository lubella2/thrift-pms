"use client";

import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { UserRole } from "@/lib/types/database";

export function MobileTopBar({ name, role }: { name: string; role: UserRole }) {
  const router = useRouter();
  const supabase = createClient();

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="md:hidden fixed top-0 inset-x-0 z-40 bg-white border-b border-line h-14 flex items-center justify-between px-4">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-denim flex items-center justify-center">
          <div className="h-2 w-2 rounded-full bg-mustard" />
        </div>
        <div className="leading-none">
          <div className="text-xs font-semibold text-denim">PSD Thrift</div>
          <div className="text-[10px] text-ink/50 capitalize">{name} · {role}</div>
        </div>
      </div>
      <button onClick={signOut} aria-label="Sign out" className="p-2 text-ink/60">
        <LogOut size={18} />
      </button>
    </header>
  );
}
