"use client";

import { usePath } from "@/hooks/user-nav";
import { MobileNav } from "./mobile-nav";
import { ModeToggle } from "@/components/mode-toggle";

const PAGE_TITLES: Record<string, string> = {
  home: "Overview",
  automations: "Automations",
  integrations: "Integrations",
  conversations: "Conversations",
  catalog: "Catalog",
  orders: "Orders",
  settings: "Settings",
};

export function Topbar() {
  const { page } = usePath();
  const title = PAGE_TITLES[page] ?? "Dashboard";

  return (
    <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <MobileNav />
          <h2 className="truncate font-heading text-base font-semibold tracking-tight">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
