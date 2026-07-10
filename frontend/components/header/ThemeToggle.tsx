"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const [mounted, setMounted] = React.useState(false);
  const { resolvedTheme, setTheme } = useTheme();

  React.useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setMounted(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const isDarkTheme = mounted && resolvedTheme === "dark";
  const nextTheme = isDarkTheme ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="shrink-0"
      onClick={() => setTheme(nextTheme)}
      aria-label={mounted ? `Switch to ${nextTheme} theme` : "Toggle theme"}
      aria-pressed={mounted ? isDarkTheme : undefined}
    >
      <Sun
        className={cn(
          "h-4 w-4 transition-opacity duration-200",
          isDarkTheme ? "hidden" : "block"
        )}
      />
      <Moon
        className={cn(
          "h-4 w-4 transition-opacity duration-200",
          isDarkTheme ? "block" : "hidden"
        )}
      />
    </Button>
  );
}
