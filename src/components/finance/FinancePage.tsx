"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartColumn,
  ChartPie,
  Check,
  CirclePause,
  FileSpreadsheet,
  Landmark,
  Paperclip,
  Pause,
  PiggyBank,
  Play,
  Plus,
  Receipt,
  ReceiptText,
  Tags,
  Undo2,
  Wallet,
} from "lucide-react";
import { useCallback, useState, useTransition } from "react";
import { setBillActive, undoLastPayment } from "@/app/actions/bills";
import { formatDay, todayISO } from "@/lib/dates";
import { ACCOUNT_LOOK, billLook, categoryLook } from "@/lib/finance-look";
import type { FinancePageData } from "@/lib/finance-page";
import { addInterval, dueInfo, FREQ_LABEL } from "@/lib/schedule";
import { BILL_DAYS, spendable, type Spendable } from "@/lib/spendable";
import { useOpenNewFromUrl } from "@/lib/use-open-new";
import { ACCOUNT_TYPE_LABEL, TX_TYPE_LABEL, type AccountWithBalance, type BillRow, type CategoryOption, type CategoryWithBudget, type CatKind, type TxRow } from "@/lib/types";
import { cn, formatRM, percent } from "@/lib/utils";
import { Attachments } from "../Attachments";
import { BillForm, PayForm } from "./BillForms";
import { Modal } from "../Modal";
import { Board, BoardCard, FlowLegend, KpiCard } from "../panes/board";
import { Actions, Amount, Bar, Box, DetailHead, dueTone, Field, Figure, FileBox, History, MainButton, NoteBox, Pill, Ring, SectionTitle, SoftButton, Tile } from "../panes/parts";
import { FootLink, NumberWidget, PanesPage, RingRow, Widget, type PaneItem } from "../panes/PanesPage";
import { AccountForm, SetBalanceForm } from "./AccountForm";
import { BudgetForm } from "./BudgetForm";
import { CategoryForm } from "./CategoryForm";
import { CashflowChart, CategoryBars } from "./Charts";
import { MonthSwitcher } from "./MonthSwitcher";
import { TransactionFilters } from "./TransactionFilters";
import { TransactionForm } from "./TransactionForm";
import { txAccount, txAmount, txTitle } from "./tx-text";

type Open =
  | { mode: "tx"; tx?: TxRow }
  | { mode: "bill"; bill?: BillRow }
  | { mode: "pay"; bill: BillRow }
  | { mode: "account"; account?: AccountWithBalance }
  | { mode: "balance"; account: AccountWithBalance }
  | { mode: "category"; category?: CategoryOption; kind: CatKind }
  | { mode: "limits" }
  | null;

const TITLE = (o: NonNullable<Open>) =>
  o.mode === "tx" ? (o.tx ? "Edit record" : "New record") :
  o.mode === "bill" ? (o.bill ? "Edit bill" : "New bill") :
  o.mode === "pay" ? `Pay ${o.bill.name}` :
  o.mode === "balance" ? `Set ${o.account.name} balance` :
  o.mode === "account" ? (o.account ? "Edit account" : "New account") :
  o.mode === "category" ? (o.category ? "Edit category" : "New category") : "Monthly budget";

const inDays = (n: number) => addInterval(todayISO(), "DAY", n);
// "Paid" until the next due date comes near again; then "Mark paid" is back.
const paidThisRound = (b: BillRow) => !!b.payments[0] && b.payments[0].paidDate >= inDays(-31) && b.nextDueDate > inDays(7);

/** How "Can spend" is worked out, shown under the number. */
function SpendSum({ sum }: { sum: Spendable }) {
  const rows = [["Balance", formatRM(sum.balance)], [`Bills, ${BILL_DAYS} days`, `− ${formatRM(sum.bills)}`], ["Savings", `− ${formatRM(sum.savings)}`]];
  return (
    <span className="mt-1 grid gap-[3px] text-[12.5px] tabular-nums">
      {rows.map(([label, value]) => (
        <span key={label} className="flex flex-wrap justify-between gap-x-2"><span>{label}</span><span className="whitespace-nowrap text-[var(--color-ink)]">{value}</span></span>
      ))}
    </span>
  );
}

export function FinancePage({ data }: { data: FinancePageData }) {
  const { accounts, categories, bills, budgets, totals, cashflow, spending, records, monthRecords, month, filter } = data;
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  useOpenNewFromUrl(() => setOpen({ mode: "bill" }));

  const activeAccounts = accounts.filter((a) => !a.archived);
  const sum = spendable(accounts, bills);
  const activeBills = bills.filter((b) => b.active);
  const due = activeBills.filter((b) => b.nextDueDate <= inDays(7));
  const limited = budgets.filter((b) => b.monthlyBudget !== null);
  const budgetTotal = limited.reduce((s, b) => s + (b.monthlyBudget ?? 0), 0);
  const budgetUsed = limited.reduce((s, b) => s + b.used, 0);
  const account = accounts.find((a) => String(a.id) === filter.account);

  const items: PaneItem[] = [
    ...bills.map((b): PaneItem => {
      const info = dueInfo(b.nextDueDate);
      return {
        id: `b${b.id}`,
        title: b.name,
        sub: !b.active ? "Paused" : info.days < 0 ? info.label : `${info.days <= 7 ? "Due" : "Next:"} ${formatDay(b.nextDueDate)}`,
        find: `${b.categoryName ?? ""} ${b.note ?? ""}`,
        ...billLook(b.name),
        right: <Amount className={b.active && info.days < 0 ? "text-negative" : ""}>{formatRM(b.amount)}</Amount>,
        views: [b.active ? "bills" : "paused"],
        group: !b.active ? undefined : info.days < 0 ? "Overdue" : info.days <= 7 ? "Due in the next 7 days" : "Coming later",
        detail: () => <BillDetail bill={b} onOpen={setOpen} />,
      };
    }),
    ...records.map((t): PaneItem => ({
      id: `t${t.id}`,
      title: txTitle(t),
      sub: [t.note && t.categoryName, txAccount(t)].filter(Boolean).join(" · "),
      find: t.categoryName ?? "",
      ...categoryLook(t.categoryName, t.type),
      right: (
        <span className="flex items-center gap-1.5">
          {t.files.length + t.billFiles.length > 0 && <Paperclip className="size-[13px] text-muted group-data-[on]:text-white" aria-label="Has a receipt" />}
          <Amount className={t.type === "INCOME" ? "text-positive" : ""}>{txAmount(t)}</Amount>
        </span>
      ),
      views: ["records", ...(filter.account ? [`acc:${filter.account}`] : [])],
      group: formatDay(t.date),
      detail: () => <TxDetail tx={t} onEdit={() => setOpen({ mode: "tx", tx: t })} />,
    })),
    ...budgets.map((c): PaneItem => {
      const pct = percent(c.used, c.monthlyBudget ?? 0);
      const over = c.monthlyBudget !== null && c.used > c.monthlyBudget;
      return {
        id: `g${c.id}`,
        title: c.name,
        sub: c.monthlyBudget === null ? `Spent ${formatRM(c.used)}` : over ? `${formatRM(c.used - c.monthlyBudget)} over` : `${formatRM(c.monthlyBudget - c.used)} left`,
        ...categoryLook(c.name),
        right: c.monthlyBudget === null ? <span className="text-[12.5px] text-muted group-data-[on]:text-white">No limit</span> : over ? <Pill tone="bad">{pct}%</Pill> : <Amount>{pct}%</Amount>,
        views: ["budget"],
        group: c.monthlyBudget === null ? "No limit" : "With a limit",
        detail: () => <BudgetDetail row={c} records={monthRecords.filter((t) => t.categoryId === c.id)} onEdit={() => setOpen({ mode: "limits" })} />,
      };
    }).sort((a, b) => (a.group === b.group ? 0 : a.group === "With a limit" ? -1 : 1)),
    ...accounts.map((a): PaneItem => ({
      id: `a${a.id}`,
      title: a.name,
      sub: ACCOUNT_TYPE_LABEL[a.type],
      ...ACCOUNT_LOOK[a.type],
      right: <Amount className={a.balance < 0 ? "text-negative" : ""}>{formatRM(a.balance)}</Amount>,
      views: ["accounts"],
      group: a.archived ? "Archived" : "In use",
      detail: () => <AccountDetail account={a} onEdit={() => setOpen({ mode: "account", account: a })} onSet={() => setOpen({ mode: "balance", account: a })} />,
    })),
    ...categories.map((c): PaneItem => ({
      id: `c${c.id}`,
      title: c.name,
      sub: c.archived ? "Archived" : c.kind === "EXPENSE" ? "Spending" : "Income",
      ...categoryLook(c.name, c.kind),
      views: ["categories"],
      group: c.kind === "EXPENSE" ? "Spending" : "Income",
      detail: () => <CategoryDetail category={c} spent={budgets.find((b) => b.id === c.id)?.used} onEdit={() => setOpen({ mode: "category", category: c, kind: c.kind })} />,
    })).sort((a, b) => (a.group === b.group ? 0 : a.group === "Spending" ? -1 : 1)),
  ];

  const filters = <TransactionFilters key={filter.query} values={filter} months={data.months} categories={categories} />;
  const recordsBelow = records.length === 500 && <p className="text-center text-[12.5px] text-muted">Showing the latest 500. Pick a month or filter to see older records.</p>;
  const addRow = "btn h-[32px] flex-1 bg-fill !px-2 text-[13px]";
  const hasFilter = Boolean(filter.type || filter.category || filter.q);

  return (
    <>
      <PanesPage
        title="Finance"
        status={due.length ? <Pill tone="warn">{due.length} due this week</Pill> : activeBills.length > 0 && <Pill tone="ok" icon={Check}>No bills due</Pill>}
        actions={
          <>
            <SoftButton onClick={() => setOpen({ mode: "tx" })}><Plus /> Add record</SoftButton>
            <MainButton onClick={() => setOpen({ mode: "bill" })}><Plus /> Add bill</MainButton>
          </>
        }
        find="Search finance"
        onFindEnter={(q) => router.push(`/finance/transactions?month=all&q=${encodeURIComponent(q)}`)}
        view={data.view === "records" && account ? `acc:${account.id}` : data.view}
        widgetsView={data.view === "records" && account ? `acc:${account.id}` : data.view}
        tiles={[
          { id: "bills", label: "Bills", icon: Receipt, color: "#ff9500", href: "/finance/bills", count: due.length || activeBills.length, empty: "No bills yet. Add rent, phone, internet or anything you pay regularly." },
          { id: "records", label: "Records", icon: ReceiptText, color: "#007aff", href: "/finance/transactions", count: monthRecords.length, above: filters, below: recordsBelow, empty: hasFilter ? "Nothing matches. Try clearing the filters." : "No records this month. Use “Add record” to log your first income or expense." },
          {
            id: "budget", label: "Budget", icon: ChartPie, color: "#af52de", href: "/finance/budget", count: budgetTotal ? `${percent(budgetUsed, budgetTotal)}%` : "–",
            above: (
              <div className="flex items-center gap-2 text-[13px]">
                <span className="min-w-0 flex-1 text-muted"><b className="font-semibold tabular-nums text-ink">{formatRM(budgetUsed)}</b> of {formatRM(budgetTotal)}</span>
                <button type="button" onClick={() => setOpen({ mode: "limits" })} className="font-medium text-accent">Set limits</button>
              </div>
            ),
          },
          { id: "overview", label: "Overview", icon: ChartColumn, color: "#34c759", href: "/finance/overview", count: "", wide: <Overview data={data} sum={sum} budgetTotal={budgetTotal} /> },
        ]}
        groups={[
          {
            title: "Accounts",
            views: activeAccounts.map((a) => ({
              id: `acc:${a.id}`,
              label: a.name,
              ...ACCOUNT_LOOK[a.type],
              count: formatRM(a.balance),
              href: `/finance/transactions?month=all&account=${a.id}`,
              above: <>{filters}</>,
              below: recordsBelow,
              empty: "No records in this account yet.",
            })),
          },
          {
            title: "Set up",
            views: [
              { id: "accounts", label: "Edit accounts", icon: Landmark, color: "#8e8e93", href: "/finance/accounts", above: <button type="button" onClick={() => setOpen({ mode: "account" })} className={cn(addRow, "w-full widgets:w-auto")}><Plus className="size-4" /> Add account</button> },
              {
                id: "categories", label: "Categories", icon: Tags, color: "#8e8e93", href: "/finance/categories",
                above: (
                  <div className="flex gap-1.5 widgets:w-72">
                    <button type="button" onClick={() => setOpen({ mode: "category", kind: "EXPENSE" })} className={addRow}><Plus className="size-4" /> Spending</button>
                    <button type="button" onClick={() => setOpen({ mode: "category", kind: "INCOME" })} className={addRow}><Plus className="size-4" /> Income</button>
                  </div>
                ),
              },
              ...(bills.some((b) => !b.active) ? [{ id: "paused", label: "Paused bills", icon: CirclePause, color: "#8e8e93" }] : []),
            ],
          },
        ]}
        base="/finance"
        foot={<FootLink icon={FileSpreadsheet} href={`/api/export/records?${filter.query}`} download>Export to Excel</FootLink>}
        items={items}
        widgets={
          <>
            <NumberWidget icon={Wallet} title="Can spend" color="var(--accent)" value={formatRM(sum.canSpend)} hint={<SpendSum sum={sum} />} href="/finance/accounts" />
            <NumberWidget icon={Receipt} title="Bills due" color="var(--warning)" value={formatRM(due.reduce((s, b) => s + b.amount, 0))} hint={due.length ? `${due.length} in the next 7 days` : "Nothing in the next 7 days"} href="/finance/bills" />
            <Widget icon={ChartPie} title="Budget" color="var(--purple)" href="/finance/budget">
              {budgetTotal ? (
                <RingRow ring={<Ring value={percent(budgetUsed, budgetTotal)} color={budgetUsed > budgetTotal ? "#ff3b30" : "#af52de"}>{percent(budgetUsed, budgetTotal)}%</Ring>} title={formatRM(Math.abs(budgetTotal - budgetUsed))}>
                  {budgetUsed > budgetTotal ? "over this month" : "left this month"}
                </RingRow>
              ) : (
                <p className="mt-3.5 text-muted">Set monthly limits to see how you&apos;re tracking.</p>
              )}
            </Widget>
            <NumberWidget icon={ArrowDownLeft} title={`Income · ${month.short}`} color="var(--positive)" value={formatRM(totals.income)} hint={`Spent ${formatRM(totals.expense)}`} href="/finance/transactions" />
            <Widget wide tall icon={ChartColumn} title="Cash flow" color="var(--accent)" right={<FlowLegend />}>
              <CashflowChart data={cashflow} height={270} />
            </Widget>
            <Widget wide tall icon={Landmark} title="Accounts" color="var(--positive)" right={<Link href="/finance/accounts">Edit</Link>}>
              <div className="-mx-2 mt-1.5">
                {activeAccounts.slice(0, 5).map((a) => (
                  <Link key={a.id} href={`/finance/transactions?month=all&account=${a.id}`} scroll={false} className="flex items-center gap-3 rounded-[14px] px-2 py-2.5 hover:bg-fill">
                    <Tile {...ACCOUNT_LOOK[a.type]} size={40} />
                    <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                    <Amount className={a.balance < 0 ? "text-negative" : ""}>{formatRM(a.balance)}</Amount>
                  </Link>
                ))}
              </div>
            </Widget>
          </>
        }
      />

      <Modal open={open !== null} onClose={close} title={open ? TITLE(open) : ""}>
        {open?.mode === "tx" && <TransactionForm initial={open.tx} accounts={accounts} categories={categories} onDone={close} />}
        {open?.mode === "bill" && <BillForm bill={open.bill} accounts={accounts} categories={categories} onDone={close} />}
        {open?.mode === "pay" && <PayForm bill={open.bill} accounts={accounts} onDone={close} />}
        {open?.mode === "account" && <AccountForm account={open.account} onDone={close} />}
        {open?.mode === "balance" && <SetBalanceForm account={open.account} onDone={close} />}
        {open?.mode === "category" && <CategoryForm category={open.category} kind={open.kind} onDone={close} />}
        {open?.mode === "limits" && <BudgetForm rows={budgets} onDone={close} />}
      </Modal>
    </>
  );
}

function BillDetail({ bill: b, onOpen }: { bill: BillRow; onOpen: (o: Open) => void }) {
  const [busy, start] = useTransition();
  const info = dueInfo(b.nextDueDate);
  const paid = paidThisRound(b);
  return (
    <>
      <DetailHead {...billLook(b.name)} title={b.name} sub={`${FREQ_LABEL[b.frequency]} bill`} onEdit={() => onOpen({ mode: "bill", bill: b })} />
      <Figure
        label={paid || !b.active ? "Usual amount" : "To pay"}
        value={formatRM(b.amount)}
        right={!b.active ? <Pill>Paused</Pill> : paid ? <Pill tone="ok" icon={Check}>Paid</Pill> : <Pill tone={dueTone(info.tone)}>{info.label}</Pill>}
      />
      <Actions>
        {b.active && (paid
          ? <SoftButton onClick={() => onOpen({ mode: "pay", bill: b })}><Check /> Pay again</SoftButton>
          : <MainButton onClick={() => onOpen({ mode: "pay", bill: b })}><Check /> Mark paid</MainButton>)}
        <SoftButton disabled={busy} onClick={() => start(async () => void (await setBillActive(b.id, !b.active)))}>
          {b.active ? <><Pause /> Pause bill</> : <><Play /> Resume bill</>}
        </SoftButton>
      </Actions>
      <Box>
        <Field label="Next due">{formatDay(b.nextDueDate)}</Field>
        <Field label="Paid from">{b.accountName}</Field>
        <Field label="Category">{b.categoryName}</Field>
        <Field label="Remind me">{b.remindDays === 0 ? "On the day" : `${b.remindDays} day${b.remindDays === 1 ? "" : "s"} before`}</Field>
      </Box>
      <NoteBox>{b.note}</NoteBox>
      {b.payments.length > 0 && (
        <SectionTitle
          action={
            <button type="button" disabled={busy} onClick={() => confirm("Undo the last payment? Its expense record is removed too.") && start(async () => void (await undoLastPayment(b.id)))} className="inline-flex items-center gap-1 font-medium text-accent disabled:opacity-60">
              <Undo2 className="size-3.5" /> Undo last payment
            </button>
          }
        >
          Payment history
        </SectionTitle>
      )}
      <History
        rows={b.payments.map((p) => ({
          id: p.id,
          title: `Paid ${formatDay(p.paidDate)}`,
          sub: p.recorded ? `For ${formatDay(p.dueDate)}` : `For ${formatDay(p.dueDate)} · not recorded as expense`,
          right: <Amount>{formatRM(p.amount)}</Amount>,
          below: <Attachments target="billPayment" id={p.id} files={p.files} className="mt-2" />,
        }))}
      />
    </>
  );
}

function TxDetail({ tx: t, onEdit }: { tx: TxRow; onEdit: () => void }) {
  return (
    <>
      <DetailHead {...categoryLook(t.categoryName, t.type)} title={txTitle(t)} sub={t.categoryName ?? TX_TYPE_LABEL[t.type]} onEdit={onEdit} />
      <Figure label={t.type === "INCOME" ? "Money in" : t.type === "EXPENSE" ? "Money out" : "Moved"} value={formatRM(t.amount)} />
      <Box>
        <Field label="Date">{formatDay(t.date)}</Field>
        <Field label={t.type === "TRANSFER" ? "From" : "Account"}>{t.accountName}</Field>
        <Field label="To">{t.toAccountName}</Field>
        <Field label="Category">{t.categoryName ?? (t.type === "TRANSFER" ? "" : "No category")}</Field>
      </Box>
      <FileBox title="Bill receipt" target="transaction" id={t.id} files={t.billFiles} readOnly />
      <FileBox title="Receipt" target="transaction" id={t.id} files={t.files} />
    </>
  );
}

function BudgetDetail({ row: c, records, onEdit }: { row: CategoryWithBudget; records: TxRow[]; onEdit: () => void }) {
  const look = categoryLook(c.name);
  const limit = c.monthlyBudget;
  const over = limit !== null && c.used > limit;
  const pct = percent(c.used, limit ?? 0);
  return (
    <>
      <DetailHead {...look} title={c.name} sub="Monthly budget" onEdit={onEdit} editLabel={limit === null ? "Set limit" : "Edit"} />
      <Figure
        left={limit !== null && <Ring value={pct} size={104} width={11} color={over ? "#ff3b30" : look.color}>{pct}%</Ring>}
        value={formatRM(c.used)}
        sub={limit === null ? "spent this month, no limit" : `spent of ${formatRM(limit)}`}
      >
        {limit !== null && (over ? <Pill tone="bad">{formatRM(c.used - limit)} over</Pill> : <Pill tone="ok">{formatRM(limit - c.used)} left</Pill>)}
      </Figure>
      {records.length > 0 && <SectionTitle>Spent this month</SectionTitle>}
      <History rows={records.map((t) => ({ id: t.id, title: txTitle(t), sub: `${formatDay(t.date)} · ${t.accountName}`, right: <Amount>{formatRM(t.amount)}</Amount> }))} />
    </>
  );
}

function AccountDetail({ account: a, onEdit, onSet }: { account: AccountWithBalance; onEdit: () => void; onSet: () => void }) {
  return (
    <>
      <DetailHead {...ACCOUNT_LOOK[a.type]} title={a.name} sub={a.archived ? `${ACCOUNT_TYPE_LABEL[a.type]} · Archived` : ACCOUNT_TYPE_LABEL[a.type]} onEdit={onEdit} />
      <Figure label="Balance" value={<span className={a.balance < 0 ? "text-negative" : ""}>{formatRM(a.balance)}</span>} />
      <Actions>
        <MainButton onClick={onSet}><Wallet /> Set balance</MainButton>
        <Link href={`/finance/transactions?month=all&account=${a.id}`} className="btn h-[34px] bg-fill widgets:rounded-full"><ReceiptText className="size-4" /> See records</Link>
      </Actions>
      <Box>
        <Field label="Balance set">{a.balanceDate ? formatDay(a.balanceDate) : "Not yet"}</Field>
        <Field label="Note">{a.note}</Field>
      </Box>
      <p className="mt-3 text-[12.5px] text-muted">{a.balanceDate ? "Records from before that day are kept as history and don't change the balance." : "Set the balance to what the account holds today. Older records stay as history, and new ones update it from then on."}</p>
    </>
  );
}

function CategoryDetail({ category: c, spent, onEdit }: { category: CategoryOption; spent?: number; onEdit: () => void }) {
  return (
    <>
      <DetailHead {...categoryLook(c.name, c.kind)} title={c.name} sub={c.kind === "EXPENSE" ? "Spending category" : "Income category"} onEdit={onEdit} />
      <Box>
        <Field label="Status">{c.archived ? "Archived" : "In use"}</Field>
        {spent !== undefined && <Field label="This month">{formatRM(spent)}</Field>}
      </Box>
      <Actions>
        <Link href={`/finance/transactions?month=all&category=${c.id}`} className="btn h-[34px] bg-fill widgets:rounded-full"><ReceiptText className="size-4" /> See records</Link>
      </Actions>
    </>
  );
}

function Overview({ data, sum, budgetTotal }: { data: FinancePageData; sum: Spendable; budgetTotal: number }) {
  const { totals, month, cashflow, spending, budgets, accounts } = data;
  const active = accounts.filter((a) => !a.archived);
  const limited = budgets.filter((b) => b.monthlyBudget !== null);
  return (
    <>
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-bold tracking-[-0.02em]">{month.label}</h2>
        <MonthSwitcher month={month.key} basePath="/finance/overview" />
      </div>
      <Board>
        <KpiCard icon={Wallet} color="#007aff" ink="var(--accent)" label="Can spend" value={formatRM(sum.canSpend)} hint={<SpendSum sum={sum} />} href="/finance/accounts" />
        <KpiCard icon={ArrowDownLeft} color="#34c759" ink="var(--positive)" label={`Income · ${month.short}`} value={formatRM(totals.income)} href={`/finance/transactions?month=${month.key}&type=INCOME`} />
        <KpiCard icon={ArrowUpRight} color="#ff9500" ink="var(--warning)" label={`Spent · ${month.short}`} value={formatRM(totals.expense)} hint={budgetTotal ? `${percent(totals.expense, budgetTotal)}% of ${formatRM(budgetTotal)} budget` : "No budget set"} href={`/finance/transactions?month=${month.key}&type=EXPENSE`} />
        <KpiCard icon={PiggyBank} color="#af52de" ink="var(--purple)" label="Kept" value={`${percent(Math.max(0, totals.net), totals.income)}%`} hint={totals.net >= 0 ? `${formatRM(totals.net)} left over` : `${formatRM(-totals.net)} more than you received`} href="/goals" />
        <BoardCard icon={ChartColumn} ink="var(--accent)" title="Cash flow" right={<FlowLegend />}>
          <CashflowChart data={cashflow} height={170} />
        </BoardCard>
        <BoardCard icon={ChartPie} ink="var(--purple)" title="Where it went" right={month.label}>
          {spending.length ? <CategoryBars items={spending} limit={5} /> : <p className="py-3 text-muted">Expenses you record for {month.label} are broken down here.</p>}
        </BoardCard>
        <BoardCard icon={Landmark} ink="var(--positive)" title="Accounts" right={<Link href="/finance/accounts">Edit</Link>}>
          <ul className="mt-2">
            {active.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-1.5">
                <Tile {...ACCOUNT_LOOK[a.type]} size={32} />
                <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                <Amount className={a.balance < 0 ? "text-negative" : ""}>{formatRM(a.balance)}</Amount>
              </li>
            ))}
          </ul>
        </BoardCard>
        <BoardCard icon={ChartPie} ink="var(--purple)" title="Budget" right={<Link href="/finance/budget">{limited.length ? "All" : "Set up"}</Link>}>
          {limited.length ? (
            <ul className="mt-2">
              {[...limited].sort((a, b) => percent(b.used, b.monthlyBudget!) - percent(a.used, a.monthlyBudget!)).slice(0, 5).map((b) => (
                <li key={b.id} className="py-1.5">
                  <div className="mb-1 flex justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium">{b.name}</span>
                    <span className={cn("shrink-0 tabular-nums", b.used > b.monthlyBudget! ? "text-negative" : "text-muted")}>{formatRM(b.used)} of {formatRM(b.monthlyBudget!)}</span>
                  </div>
                  <Bar value={percent(b.used, b.monthlyBudget!)} color={b.used > b.monthlyBudget! ? "#ff3b30" : categoryLook(b.name).color} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-muted">No budget yet. Set monthly limits per category to see how you&apos;re tracking.</p>
          )}
        </BoardCard>
      </Board>
    </>
  );
}
