"use client";

import { Attachments, FileDrop } from "../Attachments";
import { BatteryCharging, Bell, Bike, Car, Check, CircleDot, Disc3, Droplets, Gauge, Link as LinkIcon, Play, Plus, Receipt, Snowflake, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import {
  deleteVehicle,
  deleteVehicleItem,
  logVehicleService,
  saveVehicle,
  saveVehicleItem,
  setVehicleArchived,
  setVehicleItemActive,
  updateOdometer,
} from "@/app/actions/vehicles";
import { formatDay, todayISO } from "@/lib/dates";
import { formatKm, kmStatus } from "@/lib/km";
import { daysUntil } from "@/lib/schedule";
import type { AccountOption, ActionResult, CategoryOption, VehicleItemRow, VehicleRow } from "@/lib/types";
import { formatRM } from "@/lib/utils";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { Actions, Amount, Box, DetailHead, Field, Figure, History, MainButton, NoteBox, Pill, Ring, SectionTitle, SoftButton } from "../panes/parts";
import { FootButton, NumberWidget, PanesPage, Widget, WidgetRows, type PaneItem, type PaneView } from "../panes/PanesPage";
import { MoneyInput } from "../MoneyInput";

const ITEM_SUGGESTIONS = [
  "Engine oil",
  "Oil filter",
  "Gearbox oil",
  "Chain & sprocket",
  "Front tyre",
  "Rear tyre",
  "Brake pads",
  "Spark plug",
  "Air filter",
  "Coolant",
  "Battery",
];

type Open =
  | { mode: "vehicle"; vehicle?: VehicleRow }
  | { mode: "odometer"; vehicle: VehicleRow }
  | { mode: "item"; vehicle: VehicleRow; item?: VehicleItemRow }
  | { mode: "service"; vehicle: VehicleRow; item: VehicleItemRow }
  | null;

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

function updatedLabel(iso: string | null) {
  if (!iso) return "not updated yet";
  const days = -daysUntil(iso);
  return days <= 0 ? "updated today" : days === 1 ? "updated yesterday" : `updated ${days} days ago`;
}

const LOOKS: [RegExp, { icon: LucideIcon; color: string }][] = [
  [/oil|minyak|coolant|fluid/i, { icon: Droplets, color: "#c77700" }],
  [/tyre|tire|tayar|wheel/i, { icon: CircleDot, color: "#48484a" }],
  [/air ?con|filter|cabin/i, { icon: Snowflake, color: "#32ade6" }],
  [/brake|brek/i, { icon: Disc3, color: "#d1343f" }],
  [/chain|sprocket|belt/i, { icon: LinkIcon, color: "#8e8e93" }],
  [/batter|bateri|spark/i, { icon: BatteryCharging, color: "#34c759" }],
];
const lookOf = (name: string) => LOOKS.find(([words]) => words.test(name))?.[1] ?? { icon: Wrench, color: "#5856d6" };
const vehicleIcon = (v: VehicleRow) => (/wave|motor|bike|honda|yamaha|suzuki|kawasaki|lc|ex5|y15|vario/i.test(`${v.name} ${v.note ?? ""}`) ? Bike : Car);
const vehicleName = (v: VehicleRow) => (v.plate ? `${v.name} · ${v.plate}` : v.name);
const statusOf = (v: VehicleRow, i: VehicleItemRow) => (i.active ? kmStatus(v.odometer, i.nextDueKm, i.lastDoneKm, i.intervalKm) : null);
const RING = { overdue: "#ff3b30", soon: "#ff9500", later: "#34c759" };

export function VehiclesManager({
  vehicles,
  accounts,
  categories,
}: {
  vehicles: VehicleRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  const active = vehicles.filter((v) => !v.archived);
  const archived = vehicles.filter((v) => v.archived);

  const title =
    open?.mode === "vehicle" ? (open.vehicle ? "Edit vehicle" : "New vehicle") :
    open?.mode === "odometer" ? "Update km" :
    open?.mode === "item" ? (open.item ? "Edit service" : "New service") :
    open?.mode === "service" ? `Service done: ${open.item.name}` : "";

  const left = (v: VehicleRow, i: VehicleItemRow) => (!i.active ? 9e9 : statusOf(v, i)?.left ?? 8e9);
  const all = [...active, ...archived].flatMap((v) => [...v.items].sort((a, b) => left(v, a) - left(v, b)).map((i) => ({ v, i, st: statusOf(v, i) })));
  const soon = all.filter(({ v, st }) => !v.archived && st && st.tone !== "later");
  const year = todayISO().slice(0, 4);
  const logs = all.flatMap(({ i }) => i.logs).filter((l) => l.doneDate.startsWith(year));

  const items = all.map(({ v, i, st }): PaneItem => ({
    id: String(i.id),
    title: i.name,
    sub: !i.active ? "Paused" : st?.label ?? "No target set",
    find: `${vehicleName(v)} ${i.note ?? ""}`,
    ...lookOf(i.name),
    right: st && <Ring value={st.progress ?? (st.left < 0 ? 100 : 0)} size={32} width={4.5} color={RING[st.tone]} />,
    views: [`v${v.id}`, ...(v.archived ? [] : ["all"]), ...(!v.archived && st && st.tone !== "later" ? ["soon"] : [])],
    group: vehicleName(v),
    detail: () => <ServiceDetail vehicle={v} item={i} onOpen={setOpen} />,
  }));

  const vehicleView = (v: VehicleRow): PaneView => ({
    id: `v${v.id}`,
    label: v.name,
    icon: vehicleIcon(v),
    color: v.archived ? "#8e8e93" : vehicleIcon(v) === Bike ? "#ff3b30" : "#30b0c7",
    count: formatKm(v.odometer),
    empty: "No services yet. Add one, like Engine oil every 2,000 km.",
    above: (
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">Km {updatedLabel(v.odometerDate)}</span>
        {!v.archived && <button type="button" className="btn h-[30px] bg-fill !px-2.5 text-[13px]" onClick={() => setOpen({ mode: "odometer", vehicle: v })}><Gauge className="size-4" /> Update km</button>}
        <button type="button" className="btn h-[30px] bg-fill !px-2.5 text-[13px]" onClick={() => setOpen({ mode: "vehicle", vehicle: v })} aria-label={`Edit ${v.name}`}>Edit</button>
      </div>
    ),
  });

  return (
    <>
      <PanesPage
        title="Maintenance"
        status={soon.length ? <Pill tone={soon.some((s) => s.st!.tone === "overdue") ? "bad" : "warn"}>{soon.length} due soon</Pill> : items.length > 0 && <Pill tone="ok">All good</Pill>}
        actions={
          active.length ? (
            <>
              <SoftButton className="mac:@min-[900px]:hidden" onClick={() => setOpen({ mode: "vehicle" })}><Plus /> Add vehicle</SoftButton>
              <SoftButton onClick={() => setOpen({ mode: "odometer", vehicle: active[0] })}><Gauge /> Update km</SoftButton>
              <MainButton onClick={() => setOpen({ mode: "item", vehicle: active[0] })}><Plus /> Add service</MainButton>
            </>
          ) : (
            <MainButton onClick={() => setOpen({ mode: "vehicle" })}><Plus /> Add vehicle</MainButton>
          )
        }
        find="Search services"
        view="all"
        tiles={[
          { id: "all", label: "All", icon: Wrench, color: "#007aff", empty: active.length ? "No services yet. Add one, like Engine oil every 2,000 km." : "No vehicles yet. Add your motorcycle or car first." },
          { id: "soon", label: "Due soon", icon: Bell, color: "#ff9500", empty: "Nothing due soon." },
        ]}
        groups={[
          { title: "Vehicles", views: active.map(vehicleView) },
          { title: "Archived", views: archived.map(vehicleView) },
        ]}
        foot={
          <>
            <FootButton icon={Plus} onClick={() => setOpen({ mode: "vehicle" })}>Add vehicle</FootButton>
            <p className="px-[9px] pb-1 pt-2 text-[12px] text-faint">Update the km now and then, like when you refuel, so the “km left” stays right.</p>
          </>
        }
        items={items}
        widgets={
          <>
            {active.map((v) => <VehicleWidget key={v.id} vehicle={v} onKm={() => setOpen({ mode: "odometer", vehicle: v })} next={all.find((x) => x.v.id === v.id && x.st)} />)}
            <Widget wide icon={Bell} title="Due soon" color="var(--warning)">
              <WidgetRows ids={soon.slice(0, 2).map(({ i }) => String(i.id))} empty="Nothing due soon." />
            </Widget>
            <NumberWidget icon={Wallet} title="Spent this year" color="var(--positive)" value={formatRM(logs.reduce((s, l) => s + (l.cost ?? 0), 0))} hint={`${logs.length} service${logs.length === 1 ? "" : "s"}`} />
            <NumberWidget icon={Receipt} title="Receipts kept" color="var(--accent)" value={`${logs.filter((l) => l.files.length).length} of ${logs.length}`} hint={`services in ${year}`} />
          </>
        }
      />

      <Modal open={open !== null} onClose={close} title={title}>
        {open?.mode === "vehicle" && <VehicleForm vehicle={open.vehicle} onDone={close} />}
        {open?.mode === "odometer" && <OdometerForm vehicles={active} first={open.vehicle} onDone={close} />}
        {open?.mode === "item" && <ItemForm vehicle={open.vehicle} vehicles={active} item={open.item} onDone={close} />}
        {open?.mode === "service" && (
          <ServiceForm vehicle={open.vehicle} item={open.item} accounts={accounts} categories={categories} onDone={close} />
        )}
      </Modal>
    </>
  );
}

function ServiceDetail({ vehicle: v, item: i, onOpen }: { vehicle: VehicleRow; item: VehicleItemRow; onOpen: (o: Open) => void }) {
  const [busy, start] = useTransition();
  const st = statusOf(v, i);
  return (
    <>
      <DetailHead {...lookOf(i.name)} title={i.name} sub={vehicleName(v)} onEdit={() => onOpen({ mode: "item", vehicle: v, item: i })} />
      <Figure
        left={st && <Ring value={st.progress ?? (st.left < 0 ? 100 : 0)} size={104} width={11} color={RING[st.tone]}>{Math.round(st.progress ?? (st.left < 0 ? 100 : 0))}%</Ring>}
        value={st ? formatKm(Math.abs(st.left)) : i.active ? "No target" : "Paused"}
        sub={st ? (st.left < 0 ? "past the service target" : "left until the next service") : i.active ? "Set “Every (km)” or “Next at (km)” to track it" : "Not counted until you resume it"}
      >
        {st && <Pill tone={st.tone === "overdue" ? "bad" : st.tone === "soon" ? "warn" : "ok"}>{st.tone === "overdue" ? "Overdue" : st.tone === "soon" ? "Due soon" : "All good"}</Pill>}
      </Figure>
      {!v.archived && (
        <Actions>
          {i.active ? (
            <MainButton onClick={() => onOpen({ mode: "service", vehicle: v, item: i })}><Check /> Mark serviced</MainButton>
          ) : (
            <MainButton disabled={busy} onClick={() => start(async () => void (await setVehicleItemActive(i.id, true)))}><Play /> Resume</MainButton>
          )}
          <SoftButton onClick={() => onOpen({ mode: "odometer", vehicle: v })}><Gauge /> Update km</SoftButton>
        </Actions>
      )}
      <Box>
        <Field label="Next at">{i.nextDueKm !== null && formatKm(i.nextDueKm)}</Field>
        <Field label="Repeats">{i.intervalKm && `Every ${formatKm(i.intervalKm)}`}</Field>
        <Field label="Last done">{[i.lastDoneDate && formatDay(i.lastDoneDate), i.lastDoneKm !== null && `at ${formatKm(i.lastDoneKm)}`].filter(Boolean).join(" ")}</Field>
        <Field label="Km now">{formatKm(v.odometer)}</Field>
      </Box>
      <NoteBox>{i.note}</NoteBox>
      {i.logs.length > 0 && <SectionTitle>Service history</SectionTitle>}
      <History
        rows={i.logs.map((l) => ({
          id: l.id,
          title: formatDay(l.doneDate),
          sub: [formatKm(l.odometer), l.note].filter(Boolean).join(" · "),
          right: l.cost !== null && <Amount>{formatRM(l.cost)}</Amount>,
          below: <Attachments target="vehicleServiceLog" id={l.id} files={l.files} className="mt-2" />,
        }))}
      />
    </>
  );
}

function VehicleWidget({ vehicle: v, next, onKm }: { vehicle: VehicleRow; next?: { i: VehicleItemRow; st: ReturnType<typeof statusOf> }; onKm: () => void }) {
  const st = next?.st;
  return (
    <Widget wide icon={vehicleIcon(v)} title={vehicleName(v)} color="var(--teal)" right={<button type="button" onClick={onKm} className="text-accent">Update km</button>}>
      <div className="mt-3.5 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-[26px] font-bold leading-[1.15] tracking-[-0.03em] tabular-nums">{formatKm(v.odometer)}</div>
          <div className="text-muted">Km {updatedLabel(v.odometerDate)}</div>
        </div>
        {next && st && (
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <Ring value={st.progress ?? (st.left < 0 ? 100 : 0)} color={RING[st.tone]}>{Math.round(st.progress ?? (st.left < 0 ? 100 : 0))}%</Ring>
            <div className="min-w-0">
              <div className="truncate font-semibold">{next.i.name}</div>
              <div className="text-[12.5px] text-muted">{st.label}</div>
            </div>
          </div>
        )}
      </div>
    </Widget>
  );
}

/** Which vehicle a form is for; only shown when there's a choice. */
function VehicleSelect({ vehicles, value, onChange }: { vehicles: VehicleRow[]; value: number; onChange: (id: number) => void }) {
  if (vehicles.length < 2) return <input type="hidden" name="vehicleId" value={value} />;
  return (
    <div>
      <label htmlFor="vehicleId" className="label">Vehicle</label>
      <select id="vehicleId" name="vehicleId" value={value} onChange={(e) => onChange(Number(e.target.value))} className="input">
        {vehicles.map((v) => <option key={v.id} value={v.id}>{vehicleName(v)}</option>)}
      </select>
    </div>
  );
}

function VehicleForm({ vehicle, onDone }: { vehicle?: VehicleRow; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveVehicle, undefined);
  const { result, busy, run } = useRun(onDone);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {vehicle && <input type="hidden" name="id" value={vehicle.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="name" className="label">Name</label>
          <input id="name" name="name" autoComplete="off" defaultValue={vehicle?.name ?? ""} maxLength={60} placeholder="e.g. Motorcycle" className="input" required autoFocus={!vehicle} />
        </div>
        <div>
          <label htmlFor="plate" className="label">Plate (optional)</label>
          <input id="plate" name="plate" autoComplete="off" defaultValue={vehicle?.plate ?? ""} maxLength={20} placeholder="e.g. WXY 1234" className="input uppercase" />
        </div>
      </div>
      <div>
        <label htmlFor="odometer" className="label">Current odometer (km)</label>
        <input id="odometer" name="odometer" inputMode="numeric" defaultValue={vehicle ? vehicle.odometer : ""} placeholder="e.g. 12500" className="input tabular-nums" />
      </div>
      <div>
        <label htmlFor="note" className="label">Note (optional)</label>
        <input id="note" name="note" autoComplete="off" defaultValue={vehicle?.note ?? ""} maxLength={255} placeholder="e.g. Honda Wave 125, usual workshop" className="input" />
      </div>
      <FormError message={state?.error ?? result?.error} />
      <div className="flex flex-wrap items-center gap-2">
        {vehicle && (
          <>
            <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteVehicle(vehicle.id))} />
            <button type="button" disabled={busy} onClick={() => run(() => setVehicleArchived(vehicle.id, !vehicle.archived))} className="btn-ghost h-10 px-3 text-[14px]">
              {vehicle.archived ? "Restore" : "Archive"}
            </button>
          </>
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : vehicle ? "Save changes" : "Add vehicle"}
        </button>
      </div>
    </form>
  );
}

function OdometerForm({ vehicles, first, onDone }: { vehicles: VehicleRow[]; first: VehicleRow; onDone: () => void }) {
  const [id, setId] = useState(first.id);
  const vehicle = vehicles.find((v) => v.id === id) ?? first;
  const [state, action, saving] = useActionState(updateOdometer, undefined);
  const [value, setValue] = useState("");
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const typed = Number(value.replace(/[,\s]/g, ""));
  const lower = value.trim() !== "" && Number.isFinite(typed) && typed < vehicle.odometer;

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <VehicleSelect vehicles={vehicles} value={vehicle.id} onChange={setId} />
      <p className="text-[13px] text-muted">
        Last reading: <span className="font-medium tabular-nums text-ink">{formatKm(vehicle.odometer)}</span> · {updatedLabel(vehicle.odometerDate)}
      </p>
      <div>
        <label htmlFor="odometer" className="label">Odometer now</label>
        <div className="relative">
          <input
            id="odometer"
            name="odometer"
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={String(vehicle.odometer)}
            className="input h-14 pr-12 text-[22px] font-semibold tabular-nums"
            autoFocus
            required
          />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[15px] text-muted">km</span>
        </div>
        {lower && <p className="mt-1.5 text-[12px] text-warning">That&apos;s lower than the last reading. Fine if you&apos;re correcting a mistake.</p>}
      </div>
      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? "Saving…" : "Update"}</button>
    </form>
  );
}

function ItemForm({ vehicle, vehicles, item, onDone }: { vehicle: VehicleRow; vehicles: VehicleRow[]; item?: VehicleItemRow; onDone: () => void }) {
  const [vehicleId, setVehicleId] = useState(vehicle.id);
  const [state, action, saving] = useActionState(saveVehicleItem, undefined);
  const { result, busy, run } = useRun(onDone);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <div className="space-y-5">
      <form action={action} autoComplete="off" className="space-y-4">
        {item ? <input type="hidden" name="id" value={item.id} /> : <VehicleSelect vehicles={vehicles} value={vehicleId} onChange={setVehicleId} />}
        <div>
          <label htmlFor="name" className="label">What needs servicing?</label>
          <input id="name" name="name" list="vehicle-items" autoComplete="off" defaultValue={item?.name ?? ""} maxLength={80} placeholder="e.g. Engine oil" className="input" required autoFocus={!item} />
          <datalist id="vehicle-items">
            {ITEM_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
          </datalist>
        </div>
        <div>
          <label htmlFor="intervalKm" className="label">Every (km)</label>
          <input id="intervalKm" name="intervalKm" inputMode="numeric" defaultValue={item?.intervalKm ?? ""} placeholder="e.g. 2000" className="input tabular-nums" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="lastDoneKm" className="label">Last done at (km)</label>
            <input id="lastDoneKm" name="lastDoneKm" inputMode="numeric" defaultValue={item?.lastDoneKm ?? ""} placeholder="e.g. 12500" className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor="nextDueKm" className="label">Next at (km)</label>
            <input id="nextDueKm" name="nextDueKm" inputMode="numeric" defaultValue={item?.nextDueKm ?? ""} placeholder="auto" className="input tabular-nums" />
          </div>
        </div>
        <p className="-mt-2 text-[12px] text-muted">Leave “Next at” empty and it&apos;s worked out as “Last done at” + the interval.</p>
        <div>
          <label htmlFor="note" className="label">Note (optional)</label>
          <input id="note" name="note" autoComplete="off" defaultValue={item?.note ?? ""} maxLength={255} placeholder="e.g. Motul 10W-40, 0.8 L" className="input" />
        </div>
        <FormError message={state?.error ?? result?.error} />
        <div className="flex flex-wrap items-center gap-2">
          {item && (
            <>
              <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteVehicleItem(item.id))} />
              <button type="button" disabled={busy} onClick={() => run(() => setVehicleItemActive(item.id, !item.active))} className="btn-ghost h-10 px-3 text-[14px]">
                {item.active ? "Pause" : "Resume"}
              </button>
            </>
          )}
          <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
            {saving ? "Saving…" : item ? "Save changes" : "Add item"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ServiceForm({
  vehicle,
  item,
  accounts,
  categories,
  onDone,
}: {
  vehicle: VehicleRow;
  item: VehicleItemRow;
  accounts: AccountOption[];
  categories: CategoryOption[];
  onDone: () => void;
}) {
  const [state, action, saving] = useActionState(logVehicleService, undefined);
  const [odometer, setOdometer] = useState(String(vehicle.odometer || ""));
  const [cost, setCost] = useState("");
  const [record, setRecord] = useState(true);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const expenseCats = categories.filter((c) => c.kind === "EXPENSE" && !c.archived);
  const usableAccounts = accounts.filter((a) => !a.archived);
  const odo = Number(odometer.replace(/[,\s]/g, ""));
  const autoNext = item.intervalKm && odometer.trim() && Number.isFinite(odo) ? odo + item.intervalKm : null;

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <input type="hidden" name="itemId" value={item.id} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="odometer" className="label">Odometer at service (km)</label>
          <input id="odometer" name="odometer" inputMode="numeric" value={odometer} onChange={(e) => setOdometer(e.target.value)} className="input tabular-nums" required autoFocus />
        </div>
        <div>
          <label htmlFor="doneDate" className="label">Date</label>
          <input id="doneDate" name="doneDate" type="date" defaultValue={todayISO()} className="input" required />
        </div>
      </div>

      <div>
        <label htmlFor="nextDueKm" className="label">Next service at (km)</label>
        <input id="nextDueKm" name="nextDueKm" inputMode="numeric" placeholder={autoNext ? String(autoNext) : "e.g. 16500"} className="input tabular-nums" />
        <p className="mt-1.5 text-[12px] text-muted">
          {autoNext
            ? <>Leave empty for <span className="font-medium text-ink tabular-nums">{formatKm(autoNext)}</span> (+{formatKm(item.intervalKm!)}).</>
            : "No interval set for this item, so type the next target if there is one."}
        </p>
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
                  {usableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="categoryId" className="label">Category</label>
                <select id="categoryId" name="categoryId" defaultValue={expenseCats.find((c) => c.name === "Transport")?.id ?? ""} className="input">
                  <option value="">No category</option>
                  {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          )}
        </>
      )}

      <div>
        <label htmlFor="note" className="label">Note (optional)</label>
        <input id="note" name="note" autoComplete="off" maxLength={255} placeholder="e.g. Changed oil + filter" className="input" />
      </div>

      <FileDrop />

      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? "Saving…" : "Log service"}</button>
    </form>
  );
}
