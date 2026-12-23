"use client";

import { Archive, CalendarDays, Infinity as NoDate, ListChecks, Minus, Plus, ShieldCheck, ShoppingBag, Target, X } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { addContribution, deleteContribution, deleteGoal, saveGoal, setGoalArchived } from "@/app/actions/goals";
import { formatDay, todayISO } from "@/lib/dates";
import { monthlyNeeded } from "@/lib/goal-math";
import { senToInput } from "@/lib/money";
import type { ActionResult, GoalRow } from "@/lib/types";
import { cn, formatRM, formatSignedRM, percent } from "@/lib/utils";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { Actions, Amount, Box, DetailHead, Field, Figure, History, IconButton, MainButton, NoteBox, Pill, Ring, SectionTitle, SoftButton } from "../panes/parts";
import { NumberWidget, PanesPage, RingRow, useOpenItem, Widget, type PaneItem } from "../panes/PanesPage";
import { MoneyInput } from "../MoneyInput";
import { GOAL_LOOK } from "./goal-look";
import { useOpenNewFromUrl } from "@/lib/use-open-new";

const TYPE_INFO = {
  SAVINGS: { label: "Savings", ...GOAL_LOOK.SAVINGS },
  EMERGENCY: { label: "Emergency fund", ...GOAL_LOOK.EMERGENCY },
  PURCHASE: { label: "Future purchase", ...GOAL_LOOK.PURCHASE },
} as const;

type Open =
  | { mode: "new" }
  | { mode: "edit"; goal: GoalRow }
  | { mode: "add" | "withdraw"; goal: GoalRow }
  | null;

const monthYear = (iso: string) =>
  new Intl.DateTimeFormat("en-MY", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export function GoalsManager({ goals, avgSpending }: { goals: GoalRow[]; avgSpending: number }) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  useOpenNewFromUrl(() => setOpen({ mode: "new" }));
  const active = goals.filter((g) => !g.archived);
  const totalSaved = active.reduce((s, g) => s + g.saved, 0);
  const plans = active.map((g) => monthlyNeeded(g)).filter((x) => x !== null);
  const perMonth = plans.reduce((sum, x) => sum + x.perMonth, 0);

  const items: PaneItem[] = goals.map((g) => {
    const { icon, color } = TYPE_INFO[g.type];
    return {
      id: String(g.id),
      title: g.name,
      sub: `${formatRM(g.saved)} of ${formatRM(g.targetAmount)}`,
      find: `${TYPE_INFO[g.type].label} ${g.note ?? ""}`,
      icon,
      color,
      right: g.saved >= g.targetAmount ? <Pill tone="ok">Reached</Pill> : <Amount>{percent(g.saved, g.targetAmount)}%</Amount>,
      views: g.archived ? ["archived"] : ["all", g.type, g.targetDate ? "dated" : "open"],
      detail: () => <GoalDetail goal={g} onOpen={setOpen} />,
    };
  });

  return (
    <>
      <PanesPage
        title="Goals"
        status={active.length > 0 && <Pill tone="ok">{formatRM(totalSaved)} saved</Pill>}
        actions={
          <MainButton onClick={() => setOpen({ mode: "new" })}>
            <Plus /> New goal
          </MainButton>
        }
        find="Search goals"
        view="all"
        tiles={[
          { id: "all", label: "All", icon: ListChecks, color: "#007aff", empty: "No goals yet. Set a target, like an emergency fund, a new laptop or a trip." },
          { id: "dated", label: "With a date", icon: CalendarDays, color: "#ff3b30" },
          { id: "open", label: "No date", icon: NoDate, color: "#8e8e93" },
        ]}
        groups={[
          { title: "Type", views: (Object.keys(TYPE_INFO) as GoalRow["type"][]).map((t) => ({ id: t, ...TYPE_INFO[t] })) },
          { title: "More", views: goals.some((g) => g.archived) ? [{ id: "archived", label: "Archived", icon: Archive, color: "#8e8e93" }] : [] },
        ]}
        items={items}
        widgets={
          <>
            {active.slice(0, 7).map((g) => <GoalWidget key={g.id} goal={g} />)}
            <NumberWidget icon={CalendarDays} title="To stay on track" color="var(--negative)" value={formatRM(perMonth)} hint={plans.length ? `a month, ${plans.length} goal${plans.length === 1 ? "" : "s"} with a date` : "Add a date to a goal to see this"} />
          </>
        }
      />

      <Modal
        open={open !== null}
        onClose={close}
        title={
          open?.mode === "new" ? "New goal" :
          open?.mode === "edit" ? "Edit goal" :
          open ? open.goal.name : ""
        }
      >
        {open?.mode === "add" || open?.mode === "withdraw" ? (
          <ContributionForm goal={open.goal} initialDirection={open.mode} onDone={close} />
        ) : open ? (
          <GoalForm goal={open.mode === "edit" ? open.goal : undefined} avgSpending={avgSpending} onDone={close} />
        ) : null}
      </Modal>
    </>
  );
}

function GoalWidget({ goal: g }: { goal: GoalRow }) {
  const open = useOpenItem();
  return (
    <Widget title={g.name} onClick={() => open(String(g.id))}>
      <RingRow
        ring={<Ring value={percent(g.saved, g.targetAmount)} color={TYPE_INFO[g.type].color}>{percent(g.saved, g.targetAmount)}%</Ring>}
        title={formatRM(g.saved)}
      >
        of {formatRM(g.targetAmount)}
      </RingRow>
    </Widget>
  );
}

function GoalDetail({ goal: g, onOpen }: { goal: GoalRow; onOpen: (o: Open) => void }) {
  const { label, icon, color } = TYPE_INFO[g.type];
  const [busy, start] = useTransition();
  const pct = percent(g.saved, g.targetAmount);
  const reached = g.saved >= g.targetAmount;
  const plan = monthlyNeeded(g);
  return (
    <>
      <DetailHead icon={icon} color={color} title={g.name} sub={g.archived ? `${label} · Archived` : label} onEdit={() => onOpen({ mode: "edit", goal: g })} />
      <Figure left={<Ring value={pct} size={116} width={12} color={color}>{pct}%</Ring>} value={formatRM(g.saved)} sub={`saved of ${formatRM(g.targetAmount)}`}>
        {reached ? <Pill tone="ok">Goal reached</Pill> : `${formatRM(g.targetAmount - g.saved)} to go`}
      </Figure>
      {!g.archived && (
        <Actions>
          <MainButton onClick={() => onOpen({ mode: "add", goal: g })}><Plus /> Add money</MainButton>
          <SoftButton onClick={() => onOpen({ mode: "withdraw", goal: g })}><Minus /> Take out</SoftButton>
        </Actions>
      )}
      <Box>
        <Field label="Target date">{g.targetDate ? monthYear(g.targetDate) : "No date"}</Field>
        {!reached && (
          <Field label="To stay on track">
            {plan?.late ? <span className="text-negative">Target date passed</span> : plan ? `${formatRM(plan.perMonth)} a month for ${plan.months} month${plan.months === 1 ? "" : "s"}` : "Add a date to see this"}
          </Field>
        )}
      </Box>
      <NoteBox>{g.note}</NoteBox>
      {g.contributions.length > 0 && <SectionTitle>History</SectionTitle>}
      <History
        rows={g.contributions.map((c) => ({
          id: c.id,
          title: c.note || (c.amount > 0 ? "Added" : "Taken out"),
          sub: formatDay(c.date),
          right: (
            <>
              <Amount className={c.amount > 0 ? "text-positive" : ""}>{formatSignedRM(c.amount, c.amount > 0 ? "+" : "-")}</Amount>
              <IconButton label="Remove this entry" disabled={busy} onClick={() => confirm("Remove this entry?") && start(async () => void (await deleteContribution(c.id)))}><X /></IconButton>
            </>
          ),
        }))}
      />
    </>
  );
}

function GoalForm({ goal, avgSpending, onDone }: { goal?: GoalRow; avgSpending: number; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveGoal, undefined);
  const [type, setType] = useState<GoalRow["type"]>(goal?.type ?? "SAVINGS");
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r?.ok) onDone();
      else setResult(r);
    });

  return (
    <div className="space-y-5">
      <form action={action} autoComplete="off" className="space-y-4">
        {goal && <input type="hidden" name="id" value={goal.id} />}
        <input type="hidden" name="type" value={type} />

        <div className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
          {(Object.keys(TYPE_INFO) as GoalRow["type"][]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={cn(
                "h-9 rounded-lg text-[13px] transition",
                type === t ? "bg-surface font-medium text-ink shadow-[var(--shadow)]" : "text-muted hover:text-ink",
              )}
            >
              {TYPE_INFO[t].label.replace("Future ", "")}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="name" className="label">Goal name</label>
          <input
            id="name"
            name="name"
            defaultValue={goal?.name ?? (type === "EMERGENCY" ? "Emergency fund" : "")}
            key={goal ? "edit" : type}
            maxLength={80}
            placeholder={type === "PURCHASE" ? "e.g. New laptop" : "e.g. Trip to Japan"}
            className="input"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="targetAmount" className="label">Target (RM)</label>
            <MoneyInput id="targetAmount" name="targetAmount" defaultValue={goal ? senToInput(goal.targetAmount) : ""} className="input" required />
          </div>
          <div>
            <label htmlFor="targetDate" className="label">Target date (optional)</label>
            <input id="targetDate" name="targetDate" type="date" defaultValue={goal?.targetDate ?? ""} min={goal ? undefined : todayISO()} className="input" />
          </div>
        </div>

        {type === "EMERGENCY" && (
          <p className="rounded-xl bg-subtle px-3.5 py-2.5 text-[13px] text-muted">
            {avgSpending > 0 ? (
              <>A common rule is 3–6 months of spending. Yours averages {formatRM(avgSpending)}/month, so about{" "}
                <span className="font-medium text-ink">{formatRM(avgSpending * 3)}–{formatRM(avgSpending * 6)}</span>.</>
            ) : (
              "A common rule is 3–6 months of your usual spending. Once you've recorded a full month of expenses, a suggested amount appears here."
            )}
          </p>
        )}

        {!goal && (
          <div>
            <label htmlFor="startingAmount" className="label">Already saved (optional)</label>
            <MoneyInput id="startingAmount" name="startingAmount" className="input" />
          </div>
        )}

        <div>
          <label htmlFor="note" className="label">Note (optional)</label>
          <input id="note" name="note" defaultValue={goal?.note ?? ""} maxLength={255} placeholder="e.g. Keeping it in Maybank savings" className="input" />
        </div>

        <FormError message={state?.error ?? result?.error} />

        <div className="flex flex-wrap items-center gap-2">
          {goal && (
            <>
              <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteGoal(goal.id))} />
              <button type="button" disabled={busy} onClick={() => run(() => setGoalArchived(goal.id, !goal.archived))} className="btn-ghost h-10 px-3 text-[14px]">
                {goal.archived ? "Restore" : "Archive"}
              </button>
            </>
          )}
          <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
            {saving ? "Saving…" : goal ? "Save changes" : "Create goal"}
          </button>
        </div>
      </form>

    </div>
  );
}

function ContributionForm({ goal, initialDirection, onDone }: { goal: GoalRow; initialDirection: "add" | "withdraw"; onDone: () => void }) {
  const [state, action, saving] = useActionState(addContribution, undefined);
  const [direction, setDirection] = useState(initialDirection);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const plan = monthlyNeeded(goal);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <input type="hidden" name="goalId" value={goal.id} />
      <input type="hidden" name="direction" value={direction} />

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
        {(["add", "withdraw"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDirection(d)}
            className={cn(
              "h-9 rounded-lg text-[14px] transition",
              direction === d ? "bg-surface font-medium text-ink shadow-[var(--shadow)]" : "text-muted hover:text-ink",
            )}
          >
            {d === "add" ? "Add money" : "Take out"}
          </button>
        ))}
      </div>

      <p className="text-[13px] text-muted">
        Saved {formatRM(goal.saved)} of {formatRM(goal.targetAmount)}
        {plan && !plan.late ? ` · suggested ${formatRM(plan.perMonth)} this month` : ""}
      </p>

      <div>
        <label htmlFor="amount" className="label">Amount</label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] text-muted">RM</span>
          <MoneyInput
            id="amount"
            name="amount"
            defaultValue={direction === "add" && plan && !plan.late ? senToInput(plan.perMonth) : ""}
            key={direction}
            placeholder="0.00"
            className="input h-14 pl-12 text-[22px] font-semibold tabular-nums"
            autoFocus
            required
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="date" className="label">Date</label>
          <input id="date" name="date" type="date" defaultValue={todayISO()} className="input" required />
        </div>
        <div>
          <label htmlFor="note" className="label">Note (optional)</label>
          <input id="note" name="note" maxLength={255} className="input" />
        </div>
      </div>

      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? "Saving…" : direction === "add" ? "Add to goal" : "Take out of goal"}
      </button>
      <p className="text-center text-[12px] text-muted">
        Goals track money you&apos;ve set aside. To actually move it, record a transfer in Finance (e.g. Maybank → savings account).
      </p>
    </form>
  );
}
