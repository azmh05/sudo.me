"use client";

import { useEffect, useState } from "react";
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
    <div className="inline-flex rounded-[9px] border border-line p-[3px] text-[12.5px]">
      {(["dark", "light", "auto"] as const).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => pick(t)}
          className={cn("rounded-md px-3 py-[5px] capitalize transition-colors", theme === t ? "bg-subtle text-ink" : "text-muted hover:text-ink")}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
