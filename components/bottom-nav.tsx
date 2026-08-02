"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, MOBILE_PRIMARY } from "@/lib/nav";
import { NavIcon } from "@/components/nav-icon";
import type { UserRole } from "@/lib/types/database";

export function BottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter(
    (i) => MOBILE_PRIMARY.includes(i.href) && i.roles.includes(role)
  );

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line pb-[env(safe-area-inset-bottom)]">
      <ul className="flex">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                  active ? "text-denim" : "text-ink/50"
                }`}
              >
                <NavIcon name={item.icon} size={22} strokeWidth={active ? 2.4 : 2} />
                {item.label.split(" ")[0]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
