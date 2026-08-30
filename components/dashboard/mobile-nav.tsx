"use client";

import { Menu } from "lucide-react";

import { usePath } from "@/hooks/user-nav";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import Items from "@/components/global/sidebar/items";
import Logo from "@/components/global/logo";
import { ModeToggle } from "@/components/mode-toggle";
import ClerkAuthState from "@/components/global/clerk-auth-state";

export function MobileNav() {
  const { page, slug } = usePath();

  return (
    <Sheet>
      <SheetTrigger
        render={<Button variant="outline" size="icon" className="lg:hidden" />}
        aria-label="Open navigation"
      >
        <Menu />
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader className="flex-row items-center px-6 pt-6">
          <SheetTitle className="flex items-center">
            <Logo height={44} />
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-3 py-2">
          <Items page={page} slug={slug} />
        </nav>
        <div className="mt-auto flex items-center justify-between border-t border-border px-6 py-5">
          <ClerkAuthState />
          <ModeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
