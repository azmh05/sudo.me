"use client";

import { Bell, CalendarDays, CalendarPlus, Check, CirclePause, ClipboardList, Droplet, Eye, History as HistoryIcon, IdCard, Play, Plus, Repeat, Smile, Stethoscope, Syringe, type LucideIcon } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import {
  completeAppointment,
  deleteAppointment,
  deleteCheckup,
  saveAppointment,
  saveCheckup,
  saveHealthProfile,
  setCheckupActive,
} from "@/app/actions/health";
import { formatDay, formatTime, todayISO } from "@/lib/dates";
import { checkupStage, relativeDay } from "@/lib/health-math";
import { intervalLabel, UNIT_LABEL } from "@/lib/schedule";
import {
  BOOKED_VIA_LABEL,
  type AccountOption,
  type ActionResult,
  type AppointmentRow,
  type BookedViaKey,
  type CategoryOption,
  type CheckupRow,
  type HealthProfileRow,
} from "@/lib/types";
import { formatRM } from "@/lib/utils";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { MoneyInput } from "../MoneyInput";
import { Actions, Amount, Box, DetailHead, Field, Figure, MainButton, NoteBox, Pill, SoftButton, Tile } from "../panes/parts";
import { NumberWidget, PanesPage, useOpenItem, Widget, type PaneItem } from "../panes/PanesPage";
import { useOpenNewFromUrl } from "@/lib/use-open-new";

type Open =
  | { mode: "checkup"; checkup?: CheckupRow }
  | { mode: "appointment"; appointment?: AppointmentRow; checkup?: CheckupRow }
  | { mode: "complete"; appointment: AppointmentRow }
  | { mode: "profile" }
  | null;

const CHECKUP_SUGGESTIONS = ["Dental scaling", "Dental check-up", "General health screening", "Eye test", "Blood test", "Vaccination"];

function useRun(onDone: () => void) {
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r?.ok) onDone();
      else setResult(r);
    });
  return { result, busy, run };
}

function when(a: AppointmentRow) {
  return `${formatDay(a.date)}${a.time ? `, ${formatTime(a.time)}` : ""}`;
}

const LOOKS: [RegExp, { icon: LucideIcon; color: string }][] = [
  [/dent|teeth|scaling|gigi/i, { icon: Smile, color: "#30b0c7" }],
  [/blood|darah/i, { icon: Droplet, color: "#d1343f" }],
  [/eye|mata|optic/i, { icon: Eye, color: "#5856d6" }],
  [/vaccin|jab|inject/i, { icon: Syringe, color: "#34c759" }],
  [/screen|x-ray|scan/i, { icon: ClipboardList, color: "#ff9500" }],
];
const lookOf = (name: string) => LOOKS.find(([words]) => words.test(name))?.[1] ?? { icon: Stethoscope, color: "#ff2d55" };
const weekday = (iso: string) => new Intl.DateTimeFormat("en-MY", { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const TONE_PILL = { overdue: "bad", soon: "warn", later: "ok" } as const;

export function HealthManager({
  checkups,
  upcoming,
  pending,
  past,
  profile,
  accounts,
  categories,
}: {
  checkups: CheckupRow[];
  upcoming: AppointmentRow[];
  pending: AppointmentRow[];
  past: AppointmentRow[];
  profile: HealthProfileRow;
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  useOpenNewFromUrl(() => setOpen({ mode: "appointment" }));
  const activeCheckups = checkups.filter((c) => c.active);
  const toBook = activeCheckups.filter((c) => checkupStage(c).stage === "book");
  const year = todayISO().slice(0, 4);
  const pastThisYear = past.filter((a) => a.date.startsWith(year));

  const title =
    open?.mode === "checkup" ? (open.checkup ? "Edit check-up" : "New recurring check-up") :
    open?.mode === "appointment" ? (open.appointment ? "Edit appointment" : open.checkup ? `Book: ${open.checkup.name}` : "New appointment") :
    open?.mode === "complete" ? `Done: ${open.appointment.title}` :
    open?.mode === "profile" ? "Medical card" : "";

  const appointment = (a: AppointmentRow, view: string, group: string | undefined, right: React.ReactNode): PaneItem => ({
    id: `a${a.id}`,
    title: a.title,
    sub: [`${formatDay(a.date)}${a.time ? ` · ${formatTime(a.time)}` : ""}`, a.place].filter(Boolean).join(" · "),
    find: `${a.note ?? ""} ${a.outcome ?? ""}`,
    ...lookOf(a.title),
    right,
    views: [view],
    group,
    detail: () => <AppointmentDetail appt={a} onOpen={setOpen} />,
  });

  const items: PaneItem[] = [
    ...pending.map((a) => appointment(a, "upcoming", "How did it go?", <Pill tone="warn">Mark done</Pill>)),
    ...upcoming.map((a) => appointment(a, "upcoming", pending.length ? "Coming up" : undefined, <Pill tone="ok">{relativeDay(a.date)}</Pill>)),
    ...[...activeCheckups, ...checkups.filter((c) => !c.active)].map((c): PaneItem => {
      const st = checkupStage(c);
      return {
        id: `c${c.id}`,
        title: c.name,
        sub: st.stage === "booked" ? st.label : c.nextDueDate ? `${st.stage === "book" ? "Due" : "Next"} ${formatDay(c.nextDueDate)}` : "No due date",
        find: `${c.place ?? ""} ${c.note ?? ""}`,
        ...lookOf(c.name),
        right: !c.active ? <Pill>Paused</Pill> : st.stage === "booked" ? <Pill tone="ok">Booked</Pill> : st.stage === "book" ? <Pill tone={TONE_PILL[st.tone]}>Book now</Pill> : null,
        views: c.active ? ["checkups", ...(st.stage === "book" ? ["book"] : [])] : ["paused"],
        detail: () => <CheckupDetail checkup={c} onOpen={setOpen} />,
      };
    }),
    ...past.map((a) => appointment(a, "past", a.date.slice(0, 4), a.cost !== null && <Amount>{formatRM(a.cost)}</Amount>)),
    {
      id: "card",
      title: "Medical card",
      sub: "Blood type, allergies, emergency contact",
      icon: IdCard,
      color: "#af52de",
      views: ["card"],
      detail: () => <CardDetail profile={profile} onEdit={() => setOpen({ mode: "profile" })} />,
    },
  ];

  const next = upcoming[0];
  return (
    <>
      <PanesPage
        title="Health"
        status={
          <>
            {pending.length > 0 && <Pill tone="warn">{pending.length} to mark done</Pill>}
            {toBook.length > 0 ? <Pill tone="warn">{toBook.length} to book</Pill> : activeCheckups.length > 0 && !pending.length && <Pill tone="ok">Up to date</Pill>}
          </>
        }
        actions={
          <>
            <SoftButton onClick={() => setOpen({ mode: "checkup" })}><Plus /> Add check-up</SoftButton>
            <MainButton onClick={() => setOpen({ mode: "appointment" })}><Plus /> Add appointment</MainButton>
          </>
        }
        find="Search health"
        view="upcoming"
        widgetsView="checkups"
        tiles={[
          { id: "upcoming", label: "Upcoming", icon: CalendarDays, color: "#ff2d55", empty: "Nothing booked. After booking in MySejahtera or by phone, add it here to get reminders." },
          { id: "checkups", label: "Check-ups", icon: Repeat, color: "#30b0c7", empty: "No check-ups yet. Add things you do regularly, like dental scaling every 6 months." },
          { id: "book", label: "To book", icon: Bell, color: "#ff9500", empty: "Nothing to book right now." },
          { id: "past", label: "Past", icon: HistoryIcon, color: "#8e8e93", empty: "Appointments you mark done are kept here." },
        ]}
        groups={[
          {
            title: "Me",
            views: [
              { id: "card", label: "Medical card", icon: IdCard, color: "#af52de", count: "" },
              ...(activeCheckups.length < checkups.length ? [{ id: "paused", label: "Paused check-ups", icon: CirclePause, color: "#8e8e93" }] : []),
            ],
          },
        ]}
        items={items}
        widgets={
          <>
            <NextWidget appt={next} onAdd={() => setOpen({ mode: "appointment" })} />
            <CardWidget profile={profile} />
            {activeCheckups.slice(0, 3).map((c) => <CheckupWidget key={c.id} checkup={c} />)}
            <NumberWidget icon={HistoryIcon} title="Past visits" color="var(--muted)" value={pastThisYear.length} hint="this year" href="/health?view=past" />
          </>
        }
      />

      <Modal open={open !== null} onClose={close} title={title}>
        {open?.mode === "checkup" && <CheckupForm checkup={open.checkup} onDone={close} />}
        {open?.mode === "appointment" && (
          <AppointmentForm appointment={open.appointment} checkup={open.checkup} checkups={activeCheckups} onDone={close} onComplete={(a) => setOpen({ mode: "complete", appointment: a })} />
        )}
        {open?.mode === "complete" && <CompleteForm appointment={open.appointment} accounts={accounts} categories={categories} onDone={close} />}
        {open?.mode === "profile" && <ProfileForm profile={profile} onDone={close} />}
      </Modal>
    </>
  );
}

function DateTile({ iso }: { iso: string }) {
  return (
    <span className="grid size-[72px] shrink-0 content-center justify-items-center rounded-[18px] bg-[#ff2d55] text-white [background-image:linear-gradient(rgb(255_255_255/0.18),rgb(0_0_0/0.1))]">
      <span className="text-[12px] font-semibold uppercase leading-tight">{new Intl.DateTimeFormat("en-MY", { month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))}</span>
      <span className="text-[28px] font-bold leading-none tabular-nums">{Number(iso.slice(8))}</span>
    </span>
  );
}

function AppointmentDetail({ appt: a, onOpen }: { appt: AppointmentRow; onOpen: (o: Open) => void }) {
  const done = a.status === "DONE";
  const canFinish = !done && a.date <= todayISO();
  return (
    <>
      <DetailHead {...lookOf(a.title)} title={a.title} sub={done ? "Past appointment" : "Appointment"} onEdit={() => onOpen({ mode: "appointment", appointment: a })} />
      <Box>
        <div className="flex items-center gap-5 p-[18px]">
          <DateTile iso={a.date} />
          <div>
            <div className="text-[17px] font-semibold">{weekday(a.date)}{a.time ? `, ${formatTime(a.time)}` : ""}</div>
            <div className="text-muted">{relativeDay(a.date)}</div>
          </div>
        </div>
      </Box>
      {!done && (
        <Actions>
          {canFinish && <MainButton onClick={() => onOpen({ mode: "complete", appointment: a })}><Check /> Mark done</MainButton>}
          <SoftButton onClick={() => onOpen({ mode: "appointment", appointment: a })}><CalendarDays /> Change date</SoftButton>
        </Actions>
      )}
      <Box>
        <Field label="Place">{a.place}</Field>
        <Field label="Booked via">{a.bookedVia && BOOKED_VIA_LABEL[a.bookedVia]}</Field>
        <Field label="Reference">{a.reference}</Field>
        <Field label="Cost">{a.cost !== null && formatRM(a.cost)}</Field>
      </Box>
      <NoteBox label="What the doctor said">{a.outcome}</NoteBox>
      <NoteBox label="Prepare / remember">{a.note}</NoteBox>
    </>
  );
}

function CheckupDetail({ checkup: c, onOpen }: { checkup: CheckupRow; onOpen: (o: Open) => void }) {
  const [busy, start] = useTransition();
  const st = checkupStage(c);
  return (
    <>
      <DetailHead {...lookOf(c.name)} title={c.name} sub="Recurring check-up" onEdit={() => onOpen({ mode: "checkup", checkup: c })} />
      <Figure
        label={st.stage === "booked" ? "Booked for" : "Next due"}
        value={st.stage === "booked" ? formatDay(c.booked!.date) : c.nextDueDate ? formatDay(c.nextDueDate) : "Not set"}
        right={!c.active ? <Pill>Paused</Pill> : st.stage === "booked" ? <Pill tone="ok" icon={Check}>Booked</Pill> : st.stage === "book" ? <Pill tone={TONE_PILL[st.tone]}>{st.tone === "overdue" ? "Overdue" : "Time to book"}</Pill> : <Pill tone="ok">All good</Pill>}
      />
      <Actions>
        {!c.active ? (
          <SoftButton disabled={busy} onClick={() => start(async () => void (await setCheckupActive(c.id, true)))}><Play /> Resume check-up</SoftButton>
        ) : st.stage === "booked" ? (
          <SoftButton onClick={() => onOpen({ mode: "appointment", appointment: c.booked! })}><CalendarDays /> View appointment</SoftButton>
        ) : (
          <MainButton onClick={() => onOpen({ mode: "appointment", checkup: c })}><CalendarPlus /> Booked it</MainButton>
        )}
      </Actions>
      <Box>
        <Field label="Repeats">{intervalLabel(c.intervalValue, c.intervalUnit)}</Field>
        <Field label="Last done">{c.lastDoneDate && formatDay(c.lastDoneDate)}</Field>
        <Field label="Usual clinic">{c.place}</Field>
        <Field label="Remind me">{`${c.bookLeadDays} day${c.bookLeadDays === 1 ? "" : "s"} before it's due`}</Field>
      </Box>
      <NoteBox>{c.note}</NoteBox>
    </>
  );
}

const emergency = (p: HealthProfileRow) => (p.emergencyName ? `${p.emergencyName}${p.emergencyRelation ? ` (${p.emergencyRelation})` : ""}${p.emergencyPhone ? ` · ${p.emergencyPhone}` : ""}` : p.emergencyPhone);

function CardDetail({ profile: p, onEdit }: { profile: HealthProfileRow; onEdit: () => void }) {
  const empty = Object.values(p).every((v) => !v);
  return (
    <>
      <DetailHead icon={IdCard} color="#af52de" title="Medical card" sub="Handy for clinic forms" onEdit={onEdit} editLabel={empty ? "Fill in" : "Edit"} />
      {empty ? (
        <Box><p className="px-[18px] py-4 text-muted">Keep your blood type, allergies, medicines and an emergency contact here.</p></Box>
      ) : (
        <>
          <Box>
            <Field label="Blood type">{p.bloodType}</Field>
            <Field label="Allergies">{p.allergies}</Field>
            <Field label="Medicines">{p.medications}</Field>
            <Field label="Conditions">{p.conditions}</Field>
            <Field label="Emergency">{emergency(p)}</Field>
          </Box>
          <NoteBox label="Notes">{p.note}</NoteBox>
        </>
      )}
    </>
  );
}

function NextWidget({ appt: a, onAdd }: { appt?: AppointmentRow; onAdd: () => void }) {
  const openItem = useOpenItem();
  return (
    <Widget wide icon={CalendarDays} title="Next appointment" color="var(--negative)" onClick={a ? () => openItem(`a${a.id}`) : onAdd}>
      {a ? (
        <div className="mt-3.5 flex items-center gap-4">
          <DateTile iso={a.date} />
          <div className="min-w-0">
            <div className="truncate text-[17px] font-semibold">{a.title}</div>
            <div className="truncate text-muted">{[`${weekday(a.date)}${a.time ? `, ${formatTime(a.time)}` : ""}`, a.place].filter(Boolean).join(" · ")}</div>
            {a.note && <div className="truncate text-[12.5px] text-muted">{a.note}</div>}
          </div>
        </div>
      ) : (
        <p className="mt-3.5 text-muted">Nothing booked. Click here to add an appointment.</p>
      )}
    </Widget>
  );
}

function CardWidget({ profile: p }: { profile: HealthProfileRow }) {
  const openItem = useOpenItem();
  return (
    <Widget wide icon={IdCard} title="Medical card" onClick={() => openItem("card")} className="!text-white" style={{ background: "linear-gradient(120deg,#a01c48,#d93a68 60%,#e5636f)" }}>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {([["Blood type", p.bloodType], ["Allergies", p.allergies], ["Medicines", p.medications], ["Emergency", emergency(p)]] as const).map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[12.5px]">{k}</dt>
            <dd className="truncate font-semibold">{v || "Not set"}</dd>
          </div>
        ))}
      </dl>
    </Widget>
  );
}

function CheckupWidget({ checkup: c }: { checkup: CheckupRow }) {
  const openItem = useOpenItem();
  const st = checkupStage(c);
  return (
    <Widget onClick={() => openItem(`c${c.id}`)}>
      <div className="flex items-center gap-2.5">
        <Tile {...lookOf(c.name)} size={40} />
        <span className="min-w-0 truncate font-semibold">{c.name}</span>
      </div>
      <p className="mb-2 mt-3 text-muted">{st.stage === "booked" ? formatDay(c.booked!.date) : c.nextDueDate ? `${st.stage === "book" ? "Due" : "Next"} ${formatDay(c.nextDueDate)}` : "No due date"}</p>
      <div>{st.stage === "booked" ? <Pill tone="ok">Booked</Pill> : st.stage === "book" ? <Pill tone={TONE_PILL[st.tone]}>Book now</Pill> : <Pill tone="ok">All good</Pill>}</div>
    </Widget>
  );
}

function CheckupForm({ checkup, onDone }: { checkup?: CheckupRow; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveCheckup, undefined);
  const { result, busy, run } = useRun(onDone);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {checkup && <input type="hidden" name="id" value={checkup.id} />}
      <div>
        <label htmlFor="name" className="label">Check-up</label>
        <input id="name" name="name" list="checkup-names" autoComplete="off" defaultValue={checkup?.name ?? ""} maxLength={80} placeholder="e.g. Dental scaling" className="input" required autoFocus={!checkup} />
        <datalist id="checkup-names">
          {CHECKUP_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
        </datalist>
      </div>
      <div>
        <span className="label">Repeats every</span>
        <div className="grid grid-cols-2 gap-3">
          <input name="intervalValue" inputMode="numeric" defaultValue={checkup?.intervalValue ?? 6} aria-label="Interval" className="input" required />
          <select name="intervalUnit" defaultValue={checkup?.intervalUnit ?? "MONTH"} aria-label="Interval unit" className="input">
            {Object.entries(UNIT_LABEL).map(([k, [, plural]]) => <option key={k} value={k}>{plural}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="lastDoneDate" className="label">Last done</label>
          <input id="lastDoneDate" name="lastDoneDate" type="date" defaultValue={checkup?.lastDoneDate ?? ""} className="input" />
        </div>
        <div>
          <label htmlFor="nextDueDate" className="label">Next due</label>
          <input id="nextDueDate" name="nextDueDate" type="date" defaultValue={checkup?.nextDueDate ?? ""} className="input" />
        </div>
      </div>
      <p className="-mt-2 text-[12px] text-muted">Leave “Next due” empty and it&apos;s worked out from “Last done”.</p>
      <div>
        <label htmlFor="bookLeadDays" className="label">Remind me to book</label>
        <select id="bookLeadDays" name="bookLeadDays" defaultValue={String(checkup?.bookLeadDays ?? 21)} className="input">
          {[1, 3, 7, 14, 21, 30, 45, 60].map((d) => <option key={d} value={d}>{d === 1 ? "1 day" : `${d} days`} before it&apos;s due</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="place" className="label">Usual clinic (optional)</label>
        <input id="place" name="place" autoComplete="off" defaultValue={checkup?.place ?? ""} maxLength={120} placeholder="e.g. Klinik Pergigian Kerajaan …" className="input" />
      </div>
      <div>
        <label htmlFor="note" className="label">Note (optional)</label>
        <input id="note" name="note" autoComplete="off" defaultValue={checkup?.note ?? ""} maxLength={255} placeholder="e.g. Book via MySejahtera" className="input" />
      </div>
      <FormError message={state?.error ?? result?.error} />
      <div className="flex flex-wrap items-center gap-2">
        {checkup && (
          <>
            <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteCheckup(checkup.id))} />
            <button type="button" disabled={busy} onClick={() => run(() => setCheckupActive(checkup.id, !checkup.active))} className="btn-ghost h-10 px-3 text-[14px]">
              {checkup.active ? "Pause" : "Resume"}
            </button>
          </>
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : checkup ? "Save changes" : "Add check-up"}
        </button>
      </div>
    </form>
  );
}

function AppointmentForm({
  appointment: a,
  checkup,
  checkups,
  onDone,
  onComplete,
}: {
  appointment?: AppointmentRow;
  checkup?: CheckupRow;
  checkups: CheckupRow[];
  onDone: () => void;
  onComplete: (a: AppointmentRow) => void;
}) {
  const [state, action, saving] = useActionState(saveAppointment, undefined);
  const { result, busy, run } = useRun(onDone);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div>
        <label htmlFor="title" className="label">Appointment</label>
        <input id="title" name="title" autoComplete="off" defaultValue={a?.title ?? checkup?.name ?? ""} maxLength={100} placeholder="e.g. Dental scaling, Specialist follow-up" className="input" required autoFocus={!a && !checkup} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="date" className="label">Date</label>
          <input id="date" name="date" type="date" defaultValue={a?.date ?? ""} className="input" required autoFocus={!!checkup} />
        </div>
        <div>
          <label htmlFor="time" className="label">Time (optional)</label>
          <input id="time" name="time" type="time" defaultValue={a?.time ?? ""} className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="place" className="label">Clinic / hospital</label>
        <input id="place" name="place" autoComplete="off" defaultValue={a?.place ?? checkup?.place ?? ""} maxLength={120} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="bookedVia" className="label">Booked via</label>
          <select id="bookedVia" name="bookedVia" defaultValue={a?.bookedVia ?? "MYSEJAHTERA"} className="input">
            {(Object.keys(BOOKED_VIA_LABEL) as BookedViaKey[]).map((k) => <option key={k} value={k}>{BOOKED_VIA_LABEL[k]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="reference" className="label">Reference no.</label>
          <input id="reference" name="reference" autoComplete="off" defaultValue={a?.reference ?? ""} maxLength={60} className="input" />
        </div>
      </div>
      <div>
        <label htmlFor="checkupId" className="label">Part of a recurring check-up?</label>
        <select id="checkupId" name="checkupId" defaultValue={a?.checkupId ?? checkup?.id ?? ""} className="input">
          <option value="">No, one-off</option>
          {checkups.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="note" className="label">Prepare / remember (optional)</label>
        <input id="note" name="note" autoComplete="off" defaultValue={a?.note ?? ""} maxLength={500} placeholder="e.g. Fast 8 hours before, bring IC" className="input" />
      </div>
      <FormError message={state?.error ?? result?.error} />
      <div className="flex flex-wrap items-center gap-2">
        {a && (
          <>
            <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteAppointment(a.id))} />
            {a.status === "BOOKED" && a.date <= todayISO() && (
              <button type="button" onClick={() => onComplete(a)} className="btn-ghost h-10 px-3 text-[14px]">
                <Check className="size-4" /> Mark done
              </button>
            )}
          </>
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : a ? "Save changes" : "Save appointment"}
        </button>
      </div>
    </form>
  );
}

function CompleteForm({
  appointment: a,
  accounts,
  categories,
  onDone,
}: {
  appointment: AppointmentRow;
  accounts: AccountOption[];
  categories: CategoryOption[];
  onDone: () => void;
}) {
  const [state, action, saving] = useActionState(completeAppointment, undefined);
  const [cost, setCost] = useState("");
  const [record, setRecord] = useState(true);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const expenseCats = categories.filter((c) => c.kind === "EXPENSE" && !c.archived);
  const usableAccounts = accounts.filter((x) => !x.archived);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <input type="hidden" name="id" value={a.id} />
      <p className="text-[13px] text-muted">{[when(a), a.place].filter(Boolean).join(" · ")}</p>
      <div>
        <label htmlFor="outcome" className="label">What did the doctor say? (optional)</label>
        <textarea id="outcome" name="outcome" rows={3} maxLength={5000} placeholder="e.g. All good, come back in 6 months" className="input h-auto py-2.5" />
      </div>
      <div>
        <label htmlFor="cost" className="label">Cost (optional)</label>
        <MoneyInput id="cost" name="cost" value={cost} onValueChange={setCost} className="input" />
      </div>
      {cost.trim() !== "" && (
        <>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3.5">
            <input type="checkbox" name="record" checked={record} onChange={(e) => setRecord(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
            <span className="text-[14px]">
              Add as an expense in Finance
              <span className="block text-[12px] text-muted">Updates your balance and budget.</span>
            </span>
          </label>
          {record && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="accountId" className="label">Paid from</label>
                <select id="accountId" name="accountId" defaultValue={usableAccounts[0]?.id} className="input">
                  {usableAccounts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="categoryId" className="label">Category</label>
                <select id="categoryId" name="categoryId" defaultValue={expenseCats.find((c) => c.name === "Health")?.id ?? ""} className="input">
                  <option value="">No category</option>
                  {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          )}
        </>
      )}
      {a.checkupId && <p className="rounded-xl bg-subtle px-3.5 py-2.5 text-[13px] text-muted">The next check-up date will be scheduled automatically.</p>}
      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? "Saving…" : "Mark as done"}</button>
    </form>
  );
}

function ProfileForm({ profile: p, onDone }: { profile: HealthProfileRow; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveHealthProfile, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <div>
        <label htmlFor="bloodType" className="label">Blood type</label>
        <select id="bloodType" name="bloodType" defaultValue={p.bloodType ?? ""} className="input">
          <option value="">Not set</option>
          {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
      {([
        ["allergies", "Allergies", p.allergies, "e.g. Penicillin, peanuts"],
        ["medications", "Regular medicines", p.medications, "e.g. Inhaler as needed"],
        ["conditions", "Conditions", p.conditions, "e.g. Asthma"],
      ] as const).map(([name, label, value, ph]) => (
        <div key={name}>
          <label htmlFor={name} className="label">{label}</label>
          <textarea id={name} name={name} rows={2} maxLength={500} defaultValue={value ?? ""} placeholder={ph} className="input h-auto py-2.5" />
        </div>
      ))}
      <div>
        <span className="label">Emergency contact</span>
        <div className="grid grid-cols-2 gap-3">
          <input name="emergencyName" autoComplete="off" defaultValue={p.emergencyName ?? ""} maxLength={80} placeholder="Name" aria-label="Emergency contact name" className="input" />
          <input name="emergencyRelation" autoComplete="off" defaultValue={p.emergencyRelation ?? ""} maxLength={40} placeholder="e.g. Father" aria-label="Relationship" className="input" />
        </div>
        <input name="emergencyPhone" autoComplete="off" inputMode="tel" defaultValue={p.emergencyPhone ?? ""} maxLength={30} placeholder="Phone number" aria-label="Emergency contact phone" className="input mt-3" />
      </div>
      <div>
        <label htmlFor="note" className="label">Notes</label>
        <textarea id="note" name="note" rows={2} maxLength={500} defaultValue={p.note ?? ""} className="input h-auto py-2.5" />
      </div>
      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? "Saving…" : "Save"}</button>
    </form>
  );
}
