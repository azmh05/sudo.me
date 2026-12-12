"use client";

import { useEffect, useState } from "react";

function greetingFor(hour: number) {
  if (hour < 12) return "Morning";
  if (hour < 18) return "Afternoon";
  return "Evening";
}

const dateFmt = new Intl.DateTimeFormat("en-MY", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-MY", { hour: "numeric", minute: "2-digit", hour12: true });

// Live date and clock. Renders after mount so server and phone clocks never clash.
export function Greeting({ name }: { name: string }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="mb-6">
      <p className="min-h-[20px] text-[14px] text-muted">{now ? `${dateFmt.format(now)} · ${timeFmt.format(now)}` : ""}</p>
      <h1 className="mt-1.5 text-[26px] font-semibold leading-tight tracking-[-0.025em] sm:text-[30px]">
        {now ? greetingFor(now.getHours()) : "Welcome"}, {name}. <span className="text-muted">Here&apos;s your month.</span>
      </h1>
    </header>
  );
}
