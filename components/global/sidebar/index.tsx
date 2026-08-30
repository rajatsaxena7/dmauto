import { usePath } from "@/hooks/user-nav";
import React from "react";
import Items from "./items";
import ClerkAuthState from "../clerk-auth-state";
import Logo from "../logo";
import { CircleHelp } from "lucide-react";

const Sidebar = () => {
  const { page, slug } = usePath();

  return (
    <aside
      className="fixed left-0 top-0 bottom-0 m-3 w-[260px] hidden lg:flex flex-col
      rounded-3xl border border-sidebar-border bg-sidebar/95 backdrop-blur-xl
      overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 gradient-brand-bg opacity-15 blur-2xl" aria-hidden />

      <div className="relative flex items-center px-6 pt-7 pb-5">
        <Logo height={48} />
      </div>

      <nav className="relative flex flex-col gap-1 px-3 py-2 flex-1 overflow-y-auto">
        <Items page={page} slug={slug} />
      </nav>

      <div className="relative border-t border-sidebar-border px-4 py-4 flex flex-col gap-3">
        <div className="flex items-center gap-x-3">
          <ClerkAuthState />
          <p className="text-sm text-sidebar-foreground/70">Profile</p>
        </div>
        <div className="flex items-center gap-x-3 text-sidebar-foreground/70">
          <CircleHelp className="size-5" />
          <p className="text-sm">Help</p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
