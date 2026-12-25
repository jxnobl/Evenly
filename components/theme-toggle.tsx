"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";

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
    return <div className="w-9 h-9" />;
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label="Toggle theme"
      className="p-2 rounded-xl bg-black/5 dark:bg-white/[0.04] border border-black/5 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-emerald-500 dark:hover:text-emerald-400 active:scale-95 transition"
    >
      {isDark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
