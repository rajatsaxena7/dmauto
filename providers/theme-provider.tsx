"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

// next-themes injects an inline <script> to set the theme class before
// hydration, avoiding a flash of the wrong theme. React's canary added a
// warning for script tags rendered by components; this one is a false
// positive (it's server-rendered HTML that runs before hydration, not a
// client-side insertion) and next-themes hasn't shipped a fix — see
// https://github.com/pacocoursey/next-themes/issues/387.
if (typeof window !== "undefined") {
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes("Encountered a script tag while rendering")) {
      return;
    }
    originalError(...args);
  };
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
