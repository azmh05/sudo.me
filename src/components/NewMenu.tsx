"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftRight, BookOpen, CalendarDays, CheckSquare, FolderLock, HeartPulse, Plus, Receipt, Target } from "lucide-react";
import type { AccountOption, CategoryOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Modal } from "./Modal";
import { TransactionForm } from "./finance/TransactionForm";
import { usePlannerEditor } from "./planner/PlannerUI";

// One "+ New" button for everything you can add.
export function NewMenu({
  accounts,
  categories,
  rail = false,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
  rail?: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const closeTx = useCallback(() => setTxOpen(false), []);
  const { setEditing, modal: plannerModal } = usePlannerEditor();
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const row = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] text-ink transition-colors hover:bg-subtle";
  const icon = "size-[17px] text-muted";
  const pick = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setMenu((m) => !m)}
        aria-expanded={menu}
        title="New"
        className={cn("btn-primary h-10 w-full rounded-xl text-[14px]", rail && "px-0")}
      >
        <Plus className="size-[18px]" strokeWidth={2} />
        {!rail && "New"}
      </button>

      {menu && (
        <div
          role="menu"
          className={cn(
            "card absolute z-50 w-60 p-1.5 shadow-xl",
            rail ? "left-[calc(100%+10px)] top-0" : "left-0 right-0 top-[calc(100%+6px)] w-auto",
          )}
        >
          <button type="button" className={row} onClick={pick(() => setTxOpen(true))}>
            <ArrowLeftRight className={icon} strokeWidth={1.75} /> Income or expense
          </button>
          <button type="button" className={row} onClick={pick(() => setEditing({ kind: "task" }))}>
            <CheckSquare className={icon} strokeWidth={1.75} /> Task
          </button>
          <button type="button" className={row} onClick={pick(() => setEditing({ kind: "event" }))}>
            <CalendarDays className={icon} strokeWidth={1.75} /> Event
          </button>
          <div className="my-1 border-t border-line" />
          <Link href="/bills?new=1" className={row} onClick={() => setMenu(false)}>
            <Receipt className={icon} strokeWidth={1.75} /> Bill
          </Link>
          <Link href="/goals?new=1" className={row} onClick={() => setMenu(false)}>
            <Target className={icon} strokeWidth={1.75} /> Savings goal
          </Link>
          <Link href="/health?new=1" className={row} onClick={() => setMenu(false)}>
            <HeartPulse className={icon} strokeWidth={1.75} /> Appointment
          </Link>
          <Link href="/records?new=1" className={row} onClick={() => setMenu(false)}>
            <FolderLock className={icon} strokeWidth={1.75} /> Document
          </Link>
          <Link href="/planner/journal" className={row} onClick={() => setMenu(false)}>
            <BookOpen className={icon} strokeWidth={1.75} /> Journal entry
          </Link>
        </div>
      )}

      <Modal open={txOpen} onClose={closeTx} title="New record">
        <TransactionForm accounts={accounts} categories={categories} onDone={closeTx} />
      </Modal>
      {plannerModal}
    </div>
  );
}
