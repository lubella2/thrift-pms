import type { UserRole } from "@/lib/types/database";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "shirt" | "scan" | "package" | "users" | "clock" | "arrows" | "chart" | "settings";
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home", roles: ["owner", "manager", "cashier"] },
  { href: "/pos", label: "Retail POS", icon: "scan", roles: ["owner", "manager", "cashier"] },
  { href: "/wholesale", label: "Wholesale", icon: "package", roles: ["owner", "manager", "cashier"] },
  { href: "/inventory", label: "Inventory", icon: "shirt", roles: ["owner", "manager", "cashier"] },
  { href: "/customers", label: "Customers", icon: "users", roles: ["owner", "manager", "cashier"] },
  { href: "/reservations", label: "Reservations", icon: "clock", roles: ["owner", "manager", "cashier"] },
  { href: "/transfers", label: "Transfers", icon: "arrows", roles: ["owner", "manager"] },
  { href: "/reports", label: "Reports", icon: "chart", roles: ["owner", "manager"] },
  { href: "/settings", label: "Settings", icon: "settings", roles: ["owner"] },
];

// Primary 5 shown in the mobile bottom tab bar; rest live under "More".
export const MOBILE_PRIMARY = ["/dashboard", "/pos", "/wholesale", "/inventory", "/reservations"];
