import { getCurrentProfile } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { MobileTopBar } from "@/components/mobile-top-bar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getCurrentProfile();

  return (
    <div className="min-h-screen bg-chalk">
      <Sidebar role={profile.role} name={profile.full_name} />
      <MobileTopBar name={profile.full_name} role={profile.role} />
      <main className="md:pl-60 pt-14 md:pt-0 pb-20 md:pb-0">
        <div className="max-w-5xl mx-auto px-4 py-5 md:px-8 md:py-8">{children}</div>
      </main>
      <BottomNav role={profile.role} />
    </div>
  );
}
