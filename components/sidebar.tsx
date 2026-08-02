"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";
import { NavIcon } from "@/components/nav-icon";
import type { UserRole } from "@/lib/types/database";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export function Sidebar({ role, name }: { role: UserRole; name: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const items = NAV_ITEMS.filter((i) => i.roles.includes(role));

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-line bg-white">
      <div className="px-5 py-6 flex items-center gap-2.5">
        <div className="h-8 w-8 rounded-full bg-denim flex items-center justify-center shrink-0">
          <div className="h-2.5 w-2.5 rounded-full bg-mustard" />
        </div>
        <span className="font-display text-lg font-semibold text-denim leading-tight">
          PSD Thrift
        </span>
      </div>

      <nav className="flex-1 px-3 space-y-0.5">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                active ? "bg-denim text-white" : "text-ink/70 hover:bg-chalk"
              }`}
            >
              <NavIcon name={item.icon} size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-line">
        <div className="px-3 py-2 text-xs text-ink/50 capitalize">{name} · {role}</div>
        <button
          onClick={signOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink/70 hover:bg-chalk"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
