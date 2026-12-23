"use client";

import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import type { AccountOption, CategoryOption } from "@/lib/types";
import { Modal } from "../Modal";
import { TransactionForm } from "./TransactionForm";

export function AddRecordButton({
  accounts,
  categories,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn mt-2 h-[34px] w-full bg-fill text-[13.5px] widgets:rounded-full">
        <Plus className="size-4" strokeWidth={2} /> Add record
      </button>
      <Modal open={open} onClose={close} title="New record">
        <TransactionForm accounts={accounts} categories={categories} onDone={close} />
      </Modal>
    </>
  );
}
