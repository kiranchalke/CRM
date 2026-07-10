"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 text-foreground">
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">
          Current tenant
        </div>
        <div className="truncate text-lg font-semibold text-foreground">
          Company A
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline">Notifications</Button>
        <Button variant="secondary">User</Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
