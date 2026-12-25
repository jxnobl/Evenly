"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { IconButton } from "@/components/ui/controls";

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readIsDark(): boolean {
  const saved = localStorage.getItem("theme");
  return saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

export function ThemeToggle() {
  // null on the server, so the first client render matches the server HTML.
  const isDark = useSyncExternalStore<boolean | null>(subscribe, readIsDark, () => null);

  useEffect(() => {
    if (isDark === null) return;
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const toggleTheme = () => {
    localStorage.setItem("theme", isDark ? "light" : "dark");
    listeners.forEach((listener) => listener());
  };

  if (isDark === null) {
    return <span className="inline-block size-10" aria-hidden />;
  }

  return (
    <IconButton label={isDark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>
      {isDark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </IconButton>
  );
}
