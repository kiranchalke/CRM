"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Sidebar } from "@/components/sidebar/Sidebar";

function ThemeToggle() {
  const [mounted, setMounted] = React.useState(false);
  const { theme, setTheme } = useTheme();

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Before mount, render a placeholder so layout doesn't shift
  if (!mounted) {
    return (
      <button
        type="button"
        aria-label="Toggle theme"
        className="fixed top-4 right-4 z-[9999] flex h-9 w-9 items-center justify-center rounded-full bg-[#1E293B] text-[#94A3B8] shadow-lg"
      >
        <Moon className="h-[17px] w-[17px]" />
      </button>
    );
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="fixed top-4 right-4 z-[9999] flex h-9 w-9 items-center justify-center rounded-full bg-[#1E293B] text-[#94A3B8] shadow-lg transition-colors hover:bg-[#334155] hover:text-white"
    >
      {isDark ? (
        <Sun className="h-[17px] w-[17px]" />
      ) : (
        <Moon className="h-[17px] w-[17px]" />
      )}
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) {
    return (
      <main className="min-h-screen bg-background p-4 md:p-8">
        {children}
      </main>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#06142B] dark:text-[#E2E8F0]">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        {children}
      </main>
      <ThemeToggle />
    </div>
  );
}
