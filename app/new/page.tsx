"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/errors";
import { rememberTab } from "@/lib/recent-tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, Button, Card, Field, IconButton, TextInput, inputClass } from "@/components/ui/controls";
import { cn } from "@/lib/cn";

function generateSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).substring(2, 6);
  return `${base || "tab"}-${suffix}`;
}

export default function NewTabPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [names, setNames] = useState<string[]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const setName = (index: number, value: string) => setNames((list) => list.map((n, i) => (i === index ? value : n)));

  const addName = () => {
    setNames((list) => [...list, ""]);
    requestAnimationFrame(() => inputs.current[names.length]?.focus());
  };

  const removeName = (index: number) => setNames((list) => (list.length <= 2 ? list : list.filter((_, i) => i !== index)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (!cleanTitle) return setError("Give the tab a name.");
    if (cleanNames.length < 2) return setError("Add at least two people.");
    const lower = cleanNames.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) return setError("Each person needs a different name.");

    setError(null);
    setSaving(true);
    try {
      const slug = generateSlug(cleanTitle);
      const { data: tab, error: tabError } = await supabase
        .from("tabs")
        .insert([{ title: cleanTitle, slug }])
        .select("id, slug, title")
        .single();
      if (tabError) throw tabError;

      const { error: membersError } = await supabase
        .from("tab_members")
        .insert(cleanNames.map((name) => ({ tab_id: tab.id, name })));
      if (membersError) throw membersError;

      rememberTab(tab.slug, tab.title);
      router.push(`/tab/${tab.slug}`);
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err, "Couldn't create the tab. Check your connection and try again."));
      setSaving(false);
    }
  };

  const filled = names.filter((n) => n.trim()).length;

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex h-14 items-center justify-between">
        <Link
          href="/"
          aria-label="Back"
          className="-ml-2 inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.07]"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <ThemeToggle />
      </header>

      <div className="pb-6 pt-4 animate-rise-in">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">New tab</h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">Name it and add who&apos;s in. You can add more people later.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 animate-rise-in [animation-delay:60ms]" noValidate>
        <Card className="p-5">
          <Field label="Tab name">
            {(id) => (
              <TextInput
                id={id}
                autoFocus
                placeholder="Boracay weekend, Samgyup night…"
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                disabled={saving}
              />
            )}
          </Field>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-muted">People</span>
            <span className="text-[12px] tabular-nums text-ink-faint">{filled} added</span>
          </div>

          <ul className="space-y-2">
            {names.map((name, index) => (
              <li key={index} className="flex items-center gap-2.5">
                <Avatar name={name.trim() || String(index + 1)} tone={index} size="md" className="ring-0" />
                <input
                  ref={(el) => {
                    inputs.current[index] = el;
                  }}
                  aria-label={`Person ${index + 1}`}
                  placeholder={index === 0 ? "You" : `Person ${index + 1}`}
                  value={name}
                  maxLength={40}
                  onChange={(e) => setName(index, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && index === names.length - 1 && name.trim()) {
                      e.preventDefault();
                      addName();
                    }
                  }}
                  disabled={saving}
                  className={cn(inputClass, "flex-1")}
                />
                {names.length > 2 && (
                  <IconButton label={`Remove person ${index + 1}`} onClick={() => removeName(index)} disabled={saving}>
                    <X className="size-[18px]" />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={addName}
            disabled={saving}
            className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--field-border)] text-[14px] font-medium text-brand-600 transition hover:bg-brand-500/[0.06] dark:text-brand-300"
          >
            <Plus className="size-4" /> Add person
          </button>
        </Card>

        {error && (
          <p role="alert" className="px-1 text-[14px] text-debit dark:text-debit-soft">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" block loading={saving}>
          Create tab
        </Button>
      </form>
    </main>
  );
}
