"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "dark" | "light" | "auto";

export function applyTheme(t: Theme) {
  const dark = t === "auto" ? window.matchMedia("(prefers-color-scheme: dark)").matches : t === "dark";
  document.documentElement.classList.toggle("dark", dark);
}

// Dark, Light or Auto (follows the laptop's setting). Lives in Settings.
export function ThemePicker() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    setTheme(saved === "light" || saved === "auto" ? saved : "dark");
  }, []);

  function pick(t: Theme) {
    try {
      localStorage.setItem("theme", t);
    } catch {}
    applyTheme(t);
    setTheme(t);
  }

  return (
    <div className="inline-flex rounded-[9px] bg-subtle p-[2px] text-[12.5px]">
      {(["dark", "light", "auto"] as const).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => pick(t)}
          className={cn("rounded-[7px] px-3 py-[5px] capitalize transition-colors", theme === t ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink")}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

type Layout = "mac" | "widgets";
const LAYOUTS: { id: Layout; name: string; text: string }[] = [
  { id: "mac", name: "Mac", text: "Side menu and a window, like a MacBook app" },
  { id: "widgets", name: "Widgets", text: "Widgets and a dock, like an iPad home screen" },
];

// Mac or Widgets. Saved on this laptop (like the theme) and applied at once to every page.
export function LayoutPicker() {
  const [layout, setLayout] = useState<Layout | null>(null);

  useEffect(() => {
    setLayout(localStorage.getItem("ui") === "widgets" ? "widgets" : "mac");
  }, []);

  function pick(l: Layout) {
    try {
      localStorage.setItem("ui", l);
      document.cookie = `ui=${l};path=/;max-age=31536000;samesite=lax`;
    } catch {}
    document.documentElement.dataset.ui = l;
    setLayout(l);
  }

  return (
    <div role="radiogroup" aria-label="Layout" className="mt-4 grid gap-4 sm:grid-cols-2">
      {LAYOUTS.map((l) => {
        const on = layout === l.id;
        return (
          <button key={l.id} type="button" role="radio" aria-checked={on} onClick={() => pick(l.id)} className="group text-left">
            <span
              className={cn(
                "relative block overflow-hidden rounded-xl transition-shadow",
                on ? "shadow-[0_0_0_3px_var(--accent)]" : "shadow-[0_0_0_1px_var(--line)] group-hover:shadow-[0_0_0_1px_var(--muted)]",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/ui/${l.id}.jpg`} alt="" className="block aspect-[16/10] w-full object-cover object-top" />
              {on && (
                <span className="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-full bg-accent text-white">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="mt-2.5 block text-[14px] font-semibold">{l.name}</span>
            <span className="block text-[12.5px] text-muted">{l.text}</span>
          </button>
        );
      })}
    </div>
  );
}

// Lamp login on or off (on by default). When off, the password box shows straight away.
export function LampLoginToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => setOn(localStorage.getItem("lampLogin") !== "off"), []);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label="Lamp login"
      onClick={() => {
        const next = !on;
        try {
          localStorage.setItem("lampLogin", next ? "on" : "off");
        } catch {}
        setOn(next);
      }}
      className={cn("relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors", on ? "bg-[#34c759]" : "bg-sand")}
    >
      <span className={cn("absolute top-[2px] size-[22px] rounded-full bg-white shadow transition-[left]", on ? "left-[20px]" : "left-[2px]")} />
    </button>
  );
}
