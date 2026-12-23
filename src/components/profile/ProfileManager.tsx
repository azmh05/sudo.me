"use client";

import { useSearchParams } from "next/navigation";
import { Award, BadgeCheck, Briefcase, GraduationCap, ImageIcon, Paperclip, Plus, Sparkles, UserRound, type LucideIcon } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { deleteProfileEntry, saveProfileEntry, saveProfileInfo } from "@/app/actions/profile";
import { formatLongDate, formatMonthYear, todayISO } from "@/lib/dates";
import type { ActionResult, ProfileEntryRow, ProfileInfoRow, ProfileKind, ProfilePhotoRow } from "@/lib/types";
import { Avatar } from "../Avatar";
import { PhotoPicker } from "./PhotoPicker";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { FileDrop } from "../Attachments";
import { Box, DetailHead, Field, FileBox, MainButton, NoteBox, Pill, SoftButton } from "../panes/parts";
import { FootButton, NumberWidget, PanesPage, useOpenItem, Widget, WidgetIcons, WidgetRows, type PaneItem, type PaneView } from "../panes/PanesPage";
import { cn } from "@/lib/utils";

type KindConfig = {
  label: string;
  icon: LucideIcon;
  add: string;
  title: [string, string];
  organisation?: [string, string];
  detail?: [string, string];
  dates: "range" | "single" | "issued" | "none";
  currentLabel?: string;
  empty: string;
};

const KIND: Record<ProfileKind, KindConfig> = {
  EDUCATION: {
    label: "Education",
    icon: GraduationCap,
    add: "Add education",
    title: ["Qualification / programme", "e.g. Diploma in Computer Science"],
    organisation: ["Institution", "e.g. UiTM, Politeknik, SMK …"],
    detail: ["Result", "e.g. CGPA 3.72, 8A"],
    dates: "range",
    currentLabel: "I'm currently studying here",
    empty: "Schools, diplomas, degrees.",
  },
  WORK: {
    label: "Work & internships",
    icon: Briefcase,
    add: "Add experience",
    title: ["Role", "e.g. IT Intern"],
    organisation: ["Company / organisation", "e.g. Telekom Malaysia"],
    detail: ["Type", "e.g. Internship, Part-time"],
    dates: "range",
    currentLabel: "I currently work here",
    empty: "Internships, part-time and full-time jobs.",
  },
  SKILL: {
    label: "Skills",
    icon: Sparkles,
    add: "Add skill",
    title: ["Skill", "e.g. Python, Video editing"],
    detail: ["Level (optional)", "e.g. Beginner, Intermediate, Advanced"],
    dates: "none",
    empty: "Languages, tools and things you're good at.",
  },
  CERTIFICATION: {
    label: "Certifications",
    icon: BadgeCheck,
    add: "Add certification",
    title: ["Certificate", "e.g. Google IT Support"],
    organisation: ["Issued by", "e.g. Coursera, Cisco"],
    detail: ["Credential ID (optional)", ""],
    dates: "issued",
    empty: "Courses and professional certificates.",
  },
  ACHIEVEMENT: {
    label: "Achievements",
    icon: Award,
    add: "Add achievement",
    title: ["Achievement", "e.g. Dean's List, Hackathon 2nd place"],
    organisation: ["Awarded by / event (optional)", ""],
    dates: "single",
    empty: "Awards, competitions and milestones you're proud of.",
  },
};

const ORDER: ProfileKind[] = ["EDUCATION", "WORK", "SKILL", "CERTIFICATION", "ACHIEVEMENT"];

type Open = { mode: "info" } | { mode: "photo" } | { mode: "entry"; kind: ProfileKind; entry?: ProfileEntryRow } | null;

function age(dob: string) {
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = todayISO().split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

function period(e: ProfileEntryRow, mode: KindConfig["dates"]) {
  if (mode === "none") return null;
  if (mode === "single") return e.startDate ? formatMonthYear(e.startDate) : null;
  if (mode === "issued") {
    return [e.startDate ? `Issued ${formatMonthYear(e.startDate)}` : null, e.endDate ? `expires ${formatMonthYear(e.endDate)}` : null]
      .filter(Boolean)
      .join(" · ") || null;
  }
  if (!e.startDate && !e.endDate && !e.current) return null;
  return `${e.startDate ? formatMonthYear(e.startDate) : "?"} – ${e.current ? "Present" : e.endDate ? formatMonthYear(e.endDate) : "?"}`;
}

const COLOR: Record<ProfileKind, string> = { EDUCATION: "#5856d6", WORK: "#ff9500", SKILL: "#007aff", CERTIFICATION: "#34c759", ACHIEVEMENT: "#e0a800" };
const SHORT: Record<ProfileKind, string> = { EDUCATION: "Education", WORK: "Work", SKILL: "Skills", CERTIFICATION: "Certificates", ACHIEVEMENT: "Achievements" };

export function ProfileManager({ info, entries, photos, userName }: { info: ProfileInfoRow; entries: ProfileEntryRow[]; photos: ProfilePhotoRow[]; userName: string }) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  const params = useSearchParams();
  const name = info.fullName || userName || "Your name";
  const of = (k: ProfileKind) => entries.filter((e) => e.kind === k);
  const view = params.get("view");
  const addKind = ORDER.find((k) => k === view) ?? "EDUCATION";
  const now = entries.find((e) => e.current && e.kind === "EDUCATION") ?? entries.find((e) => e.current);
  const tagline =
    (now && [now.title, now.organisation].filter(Boolean).join(", ")) ||
    [info.preferredName ? `Goes by ${info.preferredName}` : null, info.dateOfBirth ? `${age(info.dateOfBirth)} years old` : null].filter(Boolean).join(" · ") ||
    "Add your details";
  const result = of("EDUCATION").find((e) => e.detail);

  const items: PaneItem[] = [
    ...entries.map((e): PaneItem => ({
      id: String(e.id),
      title: e.title,
      sub: [e.organisation ?? (e.kind === "SKILL" ? e.detail : null), period(e, KIND[e.kind].dates)].filter(Boolean).join(" · "),
      find: `${e.detail ?? ""} ${e.description ?? ""}`,
      icon: KIND[e.kind].icon,
      color: COLOR[e.kind],
      right: e.current ? <Pill tone="ok">Now</Pill> : e.files.length > 0 && <Paperclip className="size-[13px] text-muted group-data-[on]:text-white" aria-label="Has a file" />,
      views: [e.kind],
      detail: () => <EntryDetail entry={e} onEdit={() => setOpen({ mode: "entry", kind: e.kind, entry: e })} />,
    })),
    {
      id: "about",
      title: "Personal details",
      sub: "Name, contact and a short summary",
      icon: UserRound,
      color: "#8e8e93",
      views: ["about"],
      detail: () => <AboutDetail info={info} onEdit={() => setOpen({ mode: "info" })} />,
    },
  ];

  const kindView = (k: ProfileKind): PaneView => ({
    id: k,
    label: SHORT[k],
    icon: KIND[k].icon,
    color: COLOR[k],
    empty: `Nothing here yet. ${KIND[k].empty}`,
    above: (
      <button type="button" onClick={() => setOpen({ mode: "entry", kind: k })} className="btn h-[32px] w-full bg-fill text-[13px] widgets:w-auto widgets:rounded-full widgets:px-3.5">
        <Plus className="size-4" /> {KIND[k].add}
      </button>
    ),
  });

  const picture = (className: string) => (
    <button type="button" onClick={() => setOpen({ mode: "photo" })} className="group/pic relative shrink-0 rounded-full" title="Change picture">
      <Avatar photoId={info.photoId} name={info.preferredName || name} className={cn("anim-pop anim-glow bg-[linear-gradient(135deg,#f0a875,#c06c84)] text-[#1a120c]", className)} />
      <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-[10.5px] font-medium text-white opacity-0 transition group-hover/pic:opacity-100">Change</span>
    </button>
  );

  return (
    <>
      <PanesPage
        title="Profile"
        actions={<MainButton onClick={() => setOpen({ mode: "entry", kind: addKind })}><Plus /> {KIND[addKind].add}</MainButton>}
        find="Search profile"
        view="EDUCATION"
        side={
          <div className="mb-3.5 flex items-center gap-3 px-1">
            {picture("size-12 text-[19px]")}
            <div className="min-w-0">
              <p className="truncate font-semibold">{info.preferredName || name}</p>
              <p className="truncate text-[12.5px] text-muted" title={tagline}>{tagline}</p>
            </div>
          </div>
        }
        tiles={ORDER.filter((k) => k !== "ACHIEVEMENT").map(kindView)}
        groups={[{ title: "More", views: [kindView("ACHIEVEMENT"), { id: "about", label: "About me", icon: UserRound, color: "#8e8e93", count: "" }] }]}
        foot={<FootButton icon={ImageIcon} onClick={() => setOpen({ mode: "photo" })}>Your pictures</FootButton>}
        items={items}
        widgets={
          <>
            <Widget wide>
              <div className="flex h-full items-center gap-5">
                {picture("size-[104px] text-[40px]")}
                <div className="min-w-0">
                  <p className="truncate text-[21px] font-bold tracking-[-0.02em]">{name}</p>
                  <p className="line-clamp-2 text-muted">{tagline}</p>
                  <AboutButton />
                </div>
              </div>
            </Widget>
            {result ? (
              <NumberWidget icon={GraduationCap} title="Result" color="var(--violet)" value={result.detail!.replace(/^CGPA\s*/i, "")} hint={result.title} href="/profile?view=EDUCATION" />
            ) : (
              <NumberWidget icon={Award} title="Achievements" color="var(--warning)" value={of("ACHIEVEMENT").length} hint="awards and milestones" href="/profile?view=ACHIEVEMENT" />
            )}
            <Widget icon={BadgeCheck} title="Certificates" color="var(--positive)">
              <WidgetRows ids={of("CERTIFICATION").slice(0, 2).map((e) => String(e.id))} empty="No certificates yet." />
            </Widget>
            <Widget wide icon={Briefcase} title="Education and work" color="var(--warning)">
              <WidgetRows columns ids={[...of("EDUCATION").slice(0, 2), ...of("WORK").slice(0, 2)].map((e) => String(e.id))} empty="Add your school, diploma or job." />
            </Widget>
            <Widget wide icon={Sparkles} title="Skills" color="var(--accent)">
              <WidgetIcons ids={of("SKILL").slice(0, 4).map((e) => String(e.id))} empty="No skills yet." />
            </Widget>
          </>
        }
      />

      <Modal
        open={open !== null}
        onClose={close}
        title={open?.mode === "info" ? "Personal details" : open?.mode === "photo" ? "Profile picture" : open ? `${open.entry ? "Edit" : "Add"} · ${KIND[open.kind].label}` : ""}
      >
        {open?.mode === "info" && <InfoForm info={info} onDone={close} />}
        {open?.mode === "photo" && <PhotoPicker currentId={info.photoId} photos={photos} name={info.preferredName || info.fullName || "?"} />}
        {open?.mode === "entry" && <EntryForm kind={open.kind} entry={open.entry} onDone={close} />}
      </Modal>
    </>
  );
}

function AboutButton() {
  const openItem = useOpenItem();
  return <SoftButton className="mt-2.5" onClick={() => openItem("about")}>About me</SoftButton>;
}

function EntryDetail({ entry: e, onEdit }: { entry: ProfileEntryRow; onEdit: () => void }) {
  const cfg = KIND[e.kind];
  return (
    <div className="anim-up">
      <DetailHead icon={cfg.icon} color={COLOR[e.kind]} title={e.title} sub={e.organisation ?? cfg.label} onEdit={onEdit} />
      <Box>
        <Field label="Dates">{period(e, cfg.dates)}</Field>
        <Field label={cfg.detail?.[0].replace(" (optional)", "") ?? "Details"}>{e.detail}</Field>
        <Field label="Section">{cfg.label}</Field>
      </Box>
      <NoteBox label="Description">{e.description}</NoteBox>
      <FileBox target="profileEntry" id={e.id} files={e.files} />
    </div>
  );
}

function AboutDetail({ info, onEdit }: { info: ProfileInfoRow; onEdit: () => void }) {
  return (
    <div className="anim-up">
      <DetailHead icon={UserRound} color="#8e8e93" title="Personal details" sub="Handy when writing a resume" onEdit={onEdit} />
      <Box>
        <Field label="Full name">{info.fullName ?? "Not set"}</Field>
        <Field label="Goes by">{info.preferredName}</Field>
        <Field label="Born">{info.dateOfBirth && `${formatLongDate(info.dateOfBirth).replace(/^\w+, /, "")} (${age(info.dateOfBirth)})`}</Field>
        <Field label="Phone">{info.phone}</Field>
        <Field label="Email">{info.email}</Field>
        <Field label="Address">{info.address}</Field>
      </Box>
      <NoteBox label="About me">{info.about}</NoteBox>
    </div>
  );
}

function InfoForm({ info, onDone }: { info: ProfileInfoRow; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveProfileInfo, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label htmlFor="fullName" className="label">Full name</label>
          <input id="fullName" name="fullName" autoComplete="off" defaultValue={info.fullName ?? ""} maxLength={120} className="input" />
        </div>
        <div>
          <label htmlFor="preferredName" className="label">Preferred name</label>
          <input id="preferredName" name="preferredName" autoComplete="off" defaultValue={info.preferredName ?? ""} maxLength={60} className="input" />
        </div>
        <div>
          <label htmlFor="dateOfBirth" className="label">Date of birth</label>
          <input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={info.dateOfBirth ?? ""} className="input" />
        </div>
        <div>
          <label htmlFor="phone" className="label">Phone</label>
          <input id="phone" name="phone" autoComplete="off" inputMode="tel" defaultValue={info.phone ?? ""} maxLength={30} className="input" />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" autoComplete="off" inputMode="email" defaultValue={info.email ?? ""} maxLength={120} className="input" />
        </div>
        <div className="col-span-2">
          <label htmlFor="address" className="label">Address</label>
          <textarea id="address" name="address" rows={2} maxLength={300} defaultValue={info.address ?? ""} className="input h-auto py-2.5" />
        </div>
        <div className="col-span-2">
          <label htmlFor="about" className="label">About me (optional)</label>
          <textarea id="about" name="about" rows={3} maxLength={5000} defaultValue={info.about ?? ""} placeholder="A short summary — handy when writing a resume." className="input h-auto py-2.5" />
        </div>
      </div>
      <p className="text-[12px] text-muted">Your IC number belongs in Records, where it&apos;s stored encrypted.</p>
      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? "Saving…" : "Save"}</button>
    </form>
  );
}

function EntryForm({ kind, entry, onDone }: { kind: ProfileKind; entry?: ProfileEntryRow; onDone: () => void }) {
  const cfg = KIND[kind];
  const [state, action, saving] = useActionState(saveProfileEntry, undefined);
  const [current, setCurrent] = useState(entry?.current ?? false);
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const month = (iso: string | null) => (iso ? iso.slice(0, 7) : "");
  const startLabel = cfg.dates === "issued" ? "Issued" : cfg.dates === "single" ? "Date" : "Start";
  const endLabel = cfg.dates === "issued" ? "Expires (optional)" : "End";

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <input type="hidden" name="kind" value={kind} />
      <div>
        <label htmlFor="title" className="label">{cfg.title[0]}</label>
        <input id="title" name="title" autoComplete="off" defaultValue={entry?.title ?? ""} maxLength={160} placeholder={cfg.title[1]} className="input" required autoFocus={!entry} />
      </div>
      {cfg.organisation && (
        <div>
          <label htmlFor="organisation" className="label">{cfg.organisation[0]}</label>
          <input id="organisation" name="organisation" autoComplete="off" defaultValue={entry?.organisation ?? ""} maxLength={160} placeholder={cfg.organisation[1]} className="input" />
        </div>
      )}
      {cfg.detail && (
        <div>
          <label htmlFor="detail" className="label">{cfg.detail[0]}</label>
          <input id="detail" name="detail" autoComplete="off" defaultValue={entry?.detail ?? ""} maxLength={120} placeholder={cfg.detail[1]} className="input" />
        </div>
      )}
      {cfg.dates !== "none" && (
        <div className="grid grid-cols-2 gap-3">
          <div className={cfg.dates === "single" ? "col-span-2" : ""}>
            <label htmlFor="startDate" className="label">{startLabel}</label>
            <input id="startDate" name="startDate" type="month" defaultValue={month(entry?.startDate ?? null)} placeholder="YYYY-MM" className="input" />
          </div>
          {(cfg.dates === "range" || cfg.dates === "issued") && (
            <div>
              <label htmlFor="endDate" className="label">{endLabel}</label>
              <input id="endDate" name="endDate" type="month" defaultValue={month(entry?.endDate ?? null)} placeholder="YYYY-MM" disabled={current} className="input disabled:opacity-50" />
            </div>
          )}
        </div>
      )}
      {cfg.currentLabel && (
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" name="current" checked={current} onChange={(e) => setCurrent(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          {cfg.currentLabel}
        </label>
      )}
      {kind !== "SKILL" && (
        <div>
          <label htmlFor="description" className="label">Description (optional)</label>
          <textarea id="description" name="description" rows={3} maxLength={5000} defaultValue={entry?.description ?? ""} placeholder="What you did, learned or achieved." className="input h-auto py-2.5" />
        </div>
      )}
      <FileDrop name="file" label={kind === "CERTIFICATION" ? "Certificate file (optional)" : "Attach a file (optional)"} />
      <FormError message={state?.error ?? result?.error} />
      <div className="flex items-center gap-2">
        {entry && (
          <ConfirmDelete
            pending={busy}
            onConfirm={() =>
              start(async () => {
                const r = await deleteProfileEntry(entry.id);
                if (r?.ok) onDone();
                else setResult(r);
              })
            }
          />
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : entry ? "Save changes" : "Add"}
        </button>
      </div>
    </form>
  );
}
