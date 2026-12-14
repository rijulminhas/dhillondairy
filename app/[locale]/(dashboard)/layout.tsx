import { eq } from "drizzle-orm";
import { requirePageOwner } from "@/lib/auth/guard";
import { dairySettings } from "@/lib/db/schema";
import { Sidebar, MobileNav } from "@/components/layout/app-nav";
import { OfflineIndicator } from "@/components/layout/offline-indicator";
import { Brand } from "@/components/layout/brand";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { ownerId, db } = await requirePageOwner();
  const [settings] = await db.select().from(dairySettings).where(eq(dairySettings.ownerId, ownerId));
  const dairyName = settings?.dairyName || "DhillonDairy";

  return (
    <div className="min-h-dvh">
      <Sidebar dairyName={dairyName} />
      <div className="md:pl-64">
        <OfflineIndicator />
        <header className="no-print sticky top-0 z-20 flex items-center border-b bg-primary px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-primary-foreground md:hidden">
          <Brand name={dairyName} />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-5 pb-24 md:px-8 md:py-8 md:pb-10">{children}</main>
      </div>
      <MobileNav dairyName={dairyName} />
    </div>
  );
}
