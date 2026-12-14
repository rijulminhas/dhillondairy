"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Menu, LogOut } from "lucide-react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/app/actions/auth";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BOTTOM_NAV, NAV_ITEMS } from "./nav-config";
import { Brand } from "./brand";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ dairyName }: { dairyName: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [pending, start] = useTransition();

  return (
    <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground md:flex">
      <div className="px-5 py-5 text-sidebar-primary">
        <Brand name={dairyName} />
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent",
              isActive(pathname, href) && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary",
            )}
          >
            <Icon className="size-4.5" />
            {t(key)}
          </Link>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => { await logoutAction(); window.location.href = "/login"; })}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-sidebar-accent disabled:opacity-60"
        >
          <LogOut className="size-4.5" /> {t("logout")}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({ dairyName }: { dairyName: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const bottom = NAV_ITEMS.filter((n) => BOTTOM_NAV.includes(n.key));
  const more = NAV_ITEMS.filter((n) => !BOTTOM_NAV.includes(n.key));
  const moreActive = more.some((n) => isActive(pathname, n.href));

  return (
    <>
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {bottom.map(({ href, key, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium text-muted-foreground",
              isActive(pathname, href) && "text-primary",
            )}
          >
            <Icon className="size-5" />
            <span className="max-w-full truncate">{t(key)}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium text-muted-foreground",
            moreActive && "text-primary",
          )}
        >
          <Menu className="size-5" />
          <span>{t("more")}</span>
        </button>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>{dairyName}</SheetTitle>
          </SheetHeader>
          <div className="grid gap-1 p-4 pt-0">
            {more.map(({ href, key, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted",
                  isActive(pathname, href) && "bg-accent text-accent-foreground",
                )}
              >
                <Icon className="size-5" /> {t(key)}
              </Link>
            ))}
            <button
              type="button"
              disabled={pending}
              onClick={() => start(async () => { await logoutAction(); window.location.href = "/login"; })}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-destructive hover:bg-muted"
            >
              <LogOut className="size-5" /> {t("logout")}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
