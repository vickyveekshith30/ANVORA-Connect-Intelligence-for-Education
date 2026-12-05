"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
      className={cn(
        "cursor-pointer inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition",
        "border-[#4B64BF]/30 bg-white/80 text-slate-800 hover:border-[#02EEFF]/70 hover:bg-white shadow-sm",
        "dark:border-[#A3A3A3]/30 dark:bg-[#0A0A0A] dark:text-white dark:hover:bg-[#171717] dark:hover:border-[#A3A3A3]/65",
        className
      )}
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-[#A3A3A3]" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#4B64BF]" />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
