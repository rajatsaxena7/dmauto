import { SIDEBAR_MENU } from "@/consts/menu";
import { cn } from "@/lib/utils";
import Link from "next/link";
import React from "react";

type Props = {
  page: string;
  slug: string;
};

const Items = ({ page, slug }: Props) => {
  return SIDEBAR_MENU.map((item) => {
    const isActive = page === item.label || (page === slug && item.label === "home");

    return (
      <Link
        key={item.id}
        href={`/dashboard/${slug}${item.label === "home" ? "" : `/${item.label}`}`}
        className={cn(
          "capitalize flex items-center gap-x-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
          isActive
            ? "gradient-brand-bg text-white shadow-lg"
            : "text-sidebar-foreground/65 hover:text-sidebar-foreground hover:bg-sidebar-accent"
        )}
      >
        <span className="[&>svg]:size-5">{item.icon}</span>
        {item.label}
      </Link>
    );
  });
};

export default Items;
