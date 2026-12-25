// Tabs this device has opened, kept in localStorage (there are no accounts).

export interface RecentTab {
  slug: string;
  title: string;
  lastVisited: number;
}

const KEY = "evenly_recent_tabs";
const LIMIT = 12;
const NONE: RecentTab[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: RecentTab[] = NONE;

/** Snapshot for useSyncExternalStore: the same array until storage changes. */
export function readRecentTabs(): RecentTab[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed = JSON.parse(raw || "[]");
      cached = Array.isArray(parsed) ? parsed.filter((t) => t && typeof t.slug === "string") : NONE;
    } catch {
      cached = NONE;
    }
  }
  return cached;
}

export const serverRecentTabs = () => NONE;

export function subscribeRecentTabs(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function write(tabs: RecentTab[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tabs.slice(0, LIMIT)));
  } catch {
    // Storage full or blocked (private mode): history is a convenience only.
  }
  listeners.forEach((listener) => listener());
}

export function rememberTab(slug: string, title: string) {
  write([{ slug, title, lastVisited: Date.now() }, ...readRecentTabs().filter((t) => t.slug !== slug)]);
}

export function forgetTab(slug: string) {
  write(readRecentTabs().filter((t) => t.slug !== slug));
}
