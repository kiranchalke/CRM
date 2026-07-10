"use client";

import {
  BarChart3,
  Briefcase,
  Building,
  Target,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

const nav = [
  { href: "/leads",         label: "Leads",         icon: Target    },
  { href: "/opportunities", label: "Opportunities", icon: Briefcase },
  { href: "/accounts",      label: "Accounts",      icon: Building  },
  { href: "/contacts",      label: "Contacts",      icon: Users     },
  { href: "/analytics",     label: "Reports",       icon: BarChart3 },
];

const USER_NAME = "Aisha Sharma";

function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const colors = ["#4F46E5", "#0EA5E9", "#D4537E", "#D97757", "#6366F1"];
  const bg = colors[name.length % colors.length];
  return (
    <div
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ backgroundColor: bg }}
    >
      {initials}
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className={[
        "hidden h-full shrink-0 flex-col md:flex md:w-[200px]",
        // Light mode: white with a subtle blue-gray tint + right border
        "bg-white border-r border-[#E2EAF4]",
        // Dark mode: deep navy
        "dark:bg-[#0F172A] dark:border-[#1E293B]",
      ].join(" ")}
    >
      {/* ── Logo ─────────────────────────────────────────────────── */}
      <div
        className={[
          "flex h-[64px] items-center gap-2.5 border-b px-5",
          "border-[#E2EAF4]",
          "dark:border-[#1E293B]",
        ].join(" ")}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-sm font-bold text-white shadow-sm">
          R
        </div>
        <span className="text-[13px] font-bold tracking-tight text-[#1E293B] dark:text-white">
          RealEstate CRM
        </span>
      </div>

      {/* ── Nav ──────────────────────────────────────────────────── */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={[
                "flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-semibold transition-colors",
                isActive
                  ? // Active — solid light-blue pill in light; indigo-tinted in dark
                    "bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-white"
                  : // Idle — muted text; hover → light-blue background
                    "text-[#64748B] dark:text-[#94A3B8] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] dark:hover:bg-[#172033] dark:hover:text-white",
              ].join(" ")}
            >
              <item.icon
                className={[
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  isActive
                    ? "text-[#2563EB] dark:text-[#818CF8]"
                    : "text-[#94A3B8] dark:text-[#64748B]",
                ].join(" ")}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* ── User footer ──────────────────────────────────────────── */}
      <div
        className={[
          "border-t px-4 py-3.5",
          "border-[#E2EAF4]",
          "dark:border-[#1E293B]",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <UserAvatar name={USER_NAME} />
          <span className="truncate text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {USER_NAME}
          </span>
        </div>
      </div>
    </aside>
  );
}
