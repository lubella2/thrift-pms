import {
  Home,
  Shirt,
  ScanLine,
  Package,
  Users,
  Clock,
  ArrowLeftRight,
  BarChart3,
  Settings,
  type LucideProps,
} from "lucide-react";
import type { NavItem } from "@/lib/nav";

const ICONS: Record<NavItem["icon"], React.ComponentType<LucideProps>> = {
  home: Home,
  shirt: Shirt,
  scan: ScanLine,
  package: Package,
  users: Users,
  clock: Clock,
  arrows: ArrowLeftRight,
  chart: BarChart3,
  settings: Settings,
};

export function NavIcon({ name, ...props }: { name: NavItem["icon"] } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon {...props} />;
}
