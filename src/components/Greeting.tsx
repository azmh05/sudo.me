"use client";

import { useEffect, useState } from "react";

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

const dateFmt = new Intl.DateTimeFormat("en-MY", { weekday: "long", day: "numeric", month: "long" });

// "Good afternoon, Zakwan" with today's date. Renders after mount so server and laptop clocks never clash.
export function Greeting({ name, dueThisWeek }: { name: string; dueThisWeek: number }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const due = dueThisWeek ? `${dueThisWeek} thing${dueThisWeek === 1 ? "" : "s"} due this week` : "Nothing due this week";
  return (
    <header className="mb-9">
      <h1 className="title-page">{now ? greetingFor(now.getHours()) : "Welcome"}, {name}</h1>
      <p className="mt-1 min-h-[21px] text-[14px] text-muted">{now ? `${dateFmt.format(now)} · ${due}` : ""}</p>
    </header>
  );
}
