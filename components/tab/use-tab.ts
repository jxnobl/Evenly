"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/errors";
import { fetchTab, type TabData } from "@/lib/tab-data";
import { rememberTab } from "@/lib/recent-tabs";

type TabState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; data: TabData };

/**
 * Loads a tab and keeps it live: any change to its rows, from any device,
 * reloads it. Overlapping reloads collapse into one.
 */
export function useTab(slug: string) {
  const [state, setState] = useState<TabState>({ status: "loading" });
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const reload = useCallback(async () => {
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const run = (async () => {
      do {
        again.current = false;
        try {
          const data = await fetchTab(slug);
          if (!data) {
            setState({ status: "missing" });
          } else {
            setState({ status: "ready", data });
            rememberTab(data.tab.slug, data.tab.title);
          }
        } catch (err) {
          console.error("Loading tab failed:", err);
          setState((prev) =>
            prev.status === "ready" ? prev : { status: "error", message: getErrorMessage(err, "Couldn't load this tab.") }
          );
        }
      } while (again.current);
    })();
    inFlight.current = run;
    try {
      await run;
    } finally {
      inFlight.current = null;
    }
  }, [slug]);

  const tabId = state.status === "ready" ? state.data.tab.id : null;

  // The tab row itself (rename, fund holder). Its first SUBSCRIBED does the initial load.
  useEffect(() => {
    if (!slug) return;
    const onChange = () => void reload();
    const channel = supabase
      .channel(`tab-${slug}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tabs", filter: `slug=eq.${slug}` }, onChange)
      .subscribe((status) => {
        if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") onChange();
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [slug, reload]);

  // Everything inside the tab. Inserts and updates are filtered to this tab;
  // deletes can't be (a deleted row only carries its id), so any delete
  // reloads. Reloading once subscribed catches changes made in between.
  useEffect(() => {
    if (!tabId) return;
    const onChange = () => void reload();
    const filter = `tab_id=eq.${tabId}`;
    let channel = supabase.channel(`tab-rows-${tabId}`);
    for (const table of ["tab_members", "expenses", "payments"]) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, onChange)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, onChange)
        .on("postgres_changes", { event: "DELETE", schema: "public", table }, onChange);
    }
    channel.subscribe((status) => {
        if (status === "SUBSCRIBED") onChange();
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tabId, reload]);

  return { state, reload };
}
