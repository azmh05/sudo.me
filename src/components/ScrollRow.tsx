"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const EDGE = 44; // room for an arrow, so the selected button never sits under one

type Props = {
  /** The box around the row (place in the page, border). */
  className?: string;
  /** The row itself: gaps and padding. */
  rowClassName?: string;
  /** Makes it a <nav> with this name. */
  label?: string;
  children: React.ReactNode;
};

/**
 * One line of buttons that scrolls sideways. When some don't fit, the edge fades and shows an arrow.
 * The selected button (`data-on` or `.on`) is always brought fully into view.
 */
export function ScrollRow({ className, rowClassName, label, children }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const shown = useRef<Element | null>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);

  const showSelected = useCallback((behavior: ScrollBehavior) => {
    const el = row.current;
    const on = el?.querySelector("[data-on], .on");
    if (!el || !on) return;
    const box = el.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (b.right > box.right - EDGE) el.scrollBy({ left: b.right - box.right + EDGE, behavior });
    else if (b.left < box.left + EDGE) el.scrollBy({ left: b.left - box.left - EDGE, behavior });
  }, []);

  // Runs after every change, but only moves when another button was picked.
  useEffect(() => {
    const on = row.current?.querySelector("[data-on], .on") ?? null;
    if (on !== shown.current) {
      showSelected(shown.current ? "smooth" : "instant");
      shown.current = on;
    }
    measure();
  });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      showSelected("instant");
      measure();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [measure, showSelected]);

  const arrow = (side: "left" | "right") => {
    const Icon = side === "left" ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        // The keyboard already moves through the buttons themselves.
        tabIndex={-1}
        aria-hidden
        title={side === "left" ? "Show previous" : "Show more"}
        onClick={() => row.current?.scrollBy({ left: (side === "left" ? -0.7 : 0.7) * row.current.clientWidth, behavior: "smooth" })}
        className={cn(
          "absolute top-1/2 z-10 grid size-[30px] -translate-y-1/2 place-items-center rounded-full bg-surface text-ink shadow-[0_0_0_1px_var(--line),0_2px_8px_rgb(0_0_0/0.18)] transition hover:scale-105",
          side === "left" ? "left-1" : "right-1",
        )}
      >
        <Icon className="size-4" strokeWidth={2.4} />
      </button>
    );
  };

  const Box = label ? "nav" : "div";
  return (
    <Box aria-label={label} className={cn("relative min-w-0", className)}>
      <div ref={row} onScroll={measure} data-left={more.left || undefined} data-right={more.right || undefined} className={cn("scroll-row", rowClassName)}>
        {children}
      </div>
      {more.left && arrow("left")}
      {more.right && arrow("right")}
    </Box>
  );
}
