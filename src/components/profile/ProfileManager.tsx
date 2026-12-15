"use client";

import { Award, BadgeCheck, Briefcase, GraduationCap, Mail, MapPin, Pencil, Phone, Plus, Sparkles, type LucideIcon } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { deleteProfileEntry, saveProfileEntry, saveProfileInfo } from "@/app/actions/profile";
import { formatLongDate, formatMonthYear, todayISO } from "@/lib/dates";
import type { ActionResult, ProfileEntryRow, ProfileInfoRow, ProfileKind, ProfilePhotoRow } from "@/lib/types";
import { Avatar } from "../Avatar";
import { PhotoPicker } from "./PhotoPicker";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { Attachments, FileDrop } from "../Attachments";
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

type Tab = ProfileKind | "ABOUT";
const TABS: Tab[] = [...ORDER, "ABOUT"];
const STAT: [ProfileKind, string, string][] = [
  ["EDUCATION", "Education", "Education"],
  ["WORK", "Experience", "Experience"],
  ["SKILL", "Skill", "Skills"],
  ["CERTIFICATION", "Certificate", "Certificates"],
];

export function ProfileManager({ info, entries, photos, userName }: { info: ProfileInfoRow; entries: ProfileEntryRow[]; photos: ProfilePhotoRow[]; userName: string }) {
  const [open, setOpen] = useState<Open>(null);
  const [tab, setTab] = useState<Tab>("EDUCATION");
  const close = useCallback(() => setOpen(null), []);
  const name = info.fullName || userName || "Your name";
  const contact: [LucideIcon, string | null][] = [
    [Phone, info.phone],
    [Mail, info.email],
    [MapPin, info.address],
  ];
  const count = (k: ProfileKind) => entries.filter((e) => e.kind === k).length;
  const skills = entries.filter((e) => e.kind === "SKILL");
  const certs = entries.filter((e) => e.kind === "CERTIFICATION").slice(0, 2);
  const tagline =
    [info.preferredName ? `Goes by ${info.preferredName}` : null, info.dateOfBirth ? `${age(info.dateOfBirth)} years old` : null].filter(Boolean).join(" · ") ||
    "Add your details";

  return (
    <>
      {/* Hero: picture, name and a few counts */}
      <section className="anim-up flex flex-wrap items-center gap-[26px]">
        <button type="button" onClick={() => setOpen({ mode: "photo" })} className="group relative shrink-0 rounded-full" title="Change picture">
          <Avatar
            photoId={info.photoId}
            name={info.preferredName || name}
            className="anim-pop anim-glow size-24 bg-[linear-gradient(135deg,#f0a875,#c06c84)] text-[36px] text-[#1a120c]"
          />
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
            Change
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] font-medium leading-tight tracking-[-0.025em]">{name}</h1>
          <p className="mt-1 text-[14px] text-muted">{tagline}</p>
          <div className="mt-4 flex flex-wrap gap-[22px]">
            {STAT.map(([k, one, many], idx) => (
              <div key={k} className={idx ? "border-l border-line pl-[22px]" : ""}>
                <p className="text-[24px] font-medium leading-none tracking-[-0.02em] tabular-nums">{count(k)}</p>
                <p className="mt-1 text-[12.5px] text-faint">{count(k) === 1 ? one : many}</p>
              </div>
            ))}
          </div>
        </div>
        <button type="button" onClick={() => setOpen({ mode: "info" })} className="btn-primary shrink-0">
          <Pencil className="size-3.5" /> Edit details
        </button>
      </section>

      {/* Tabs */}
      <nav className="anim-up -mx-4 mt-[30px] overflow-x-auto px-4 [animation-delay:.15s] sm:mx-0 sm:px-0">
        <div className="flex gap-[26px] border-b border-line">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                "-mb-px whitespace-nowrap border-b-[1.5px] pb-[11px] text-[13.5px] transition-colors",
                tab === k ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {k === "ABOUT" ? "About me" : KIND[k].label}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-12 @3xl:grid-cols-[1.3fr_1fr] @3xl:gap-14">
        {/* key={tab} replays the animation each time you switch tabs */}
        <div key={tab}>
          {tab === "ABOUT" ? (
            <AboutTab info={info} contact={contact} onEdit={() => setOpen({ mode: "info" })} />
          ) : (
            <EntriesTab kind={tab} list={entries.filter((e) => e.kind === tab)} onAdd={() => setOpen({ mode: "entry", kind: tab })} onEdit={(e) => setOpen({ mode: "entry", kind: tab, entry: e })} />
          )}
        </div>

        {/* At a glance */}
        <aside className="anim-up [animation-delay:.35s]">
          <h2 className="title-section mb-2">Skills</h2>
          {skills.length ? (
            <div className="flex flex-wrap gap-1.5">
              {skills.map((e, i) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setOpen({ mode: "entry", kind: "SKILL", entry: e })}
                  style={{ animationDelay: `${0.5 + i * 0.07}s` }}
                  className="anim-pop rounded-full border border-line px-3 py-1.5 text-[13px] transition-colors hover:bg-subtle"
                >
                  {e.title}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-faint">No skills yet.</p>
          )}
          <h2 className="title-section mb-1 mt-7">Latest certificates</h2>
          {certs.length ? (
            <ul>
              {certs.map((e) => (
                <li key={e.id} className="row-line min-h-[64px] flex-wrap py-2">
                  <button type="button" onClick={() => setOpen({ mode: "entry", kind: "CERTIFICATION", entry: e })} className="min-w-0 text-left">
                    <span className="block text-[14px]">{e.title}</span>
                    <span className="block text-[12.5px] text-faint">{[e.organisation, period(e, "issued")].filter(Boolean).join(" · ")}</span>
                  </button>
                  {e.files.length > 0 && <Attachments target="profileEntry" id={e.id} files={e.files.slice(0, 1)} canAdd={false} className="ml-auto" />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-faint">No certificates yet.</p>
          )}
        </aside>
      </div>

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

function EntriesTab({
  kind,
  list,
  onAdd,
  onEdit,
}: {
  kind: ProfileKind;
  list: ProfileEntryRow[];
  onAdd: () => void;
  onEdit: (e: ProfileEntryRow) => void;
}) {
  const cfg = KIND[kind];
  const Icon = cfg.icon;
  const head = (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="title-section flex items-center gap-2">
        <Icon className="size-4 text-faint" strokeWidth={1.6} /> {cfg.label}
      </h2>
      <button type="button" onClick={onAdd} className="btn-outline h-8 px-2.5 text-[12.5px]">
        <Plus className="size-3.5" /> {cfg.add}
      </button>
    </div>
  );

  if (!list.length)
    return (
      <div className="anim-up">
        {head}
        <p className="row-line text-[13.5px] text-faint">{cfg.empty}</p>
      </div>
    );

  if (kind === "SKILL")
    return (
      <div className="anim-up">
        {head}
        <ul>
          {list.map((e, i) => (
            <li key={e.id} className="anim-up row-line flex-wrap py-2.5" style={{ animationDelay: `${0.1 + i * 0.06}s` }}>
              <button type="button" onClick={() => onEdit(e)} className="text-left text-[14px] hover:opacity-80">
                {e.title}
                {e.detail && <span className="text-faint"> · {e.detail}</span>}
              </button>
              <Attachments target="profileEntry" id={e.id} files={e.files} className="ml-auto" />
            </li>
          ))}
        </ul>
      </div>
    );

  // A timeline: the line draws down, then each entry slides up in turn.
  return (
    <div className="anim-up">
      {head}
      <div className="relative pl-7 before:absolute before:bottom-2 before:left-1.5 before:top-2 before:w-[1.5px] before:origin-top before:animate-[draw_1.1s_.3s_both] before:bg-line">
        {list.map((e, i) => {
          const when = period(e, cfg.dates);
          return (
            <div
              key={e.id}
              className="anim-up relative border-b border-line pb-[18px] pt-3.5 before:absolute before:-left-[27px] before:top-5 before:size-[11px] before:rounded-full before:border-2 before:border-accent before:bg-bg"
              style={{ animationDelay: `${0.4 + i * 0.15}s` }}
            >
              <button type="button" onClick={() => onEdit(e)} className="block w-full text-left">
                <span className="flex items-baseline gap-3">
                  <span className="text-[14px] font-medium">{e.title}</span>
                  {when && <span className="ml-auto shrink-0 text-[12.5px] text-faint">{when}</span>}
                </span>
                {(e.organisation || e.detail) && <span className="mt-0.5 block text-[13.5px] text-muted">{[e.organisation, e.detail].filter(Boolean).join(" · ")}</span>}
                {e.description && <span className="mt-1.5 line-clamp-3 block whitespace-pre-line text-[13px] text-muted">{e.description}</span>}
              </button>
              <Attachments target="profileEntry" id={e.id} files={e.files} className="mt-2.5" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AboutTab({ info, contact, onEdit }: { info: ProfileInfoRow; contact: [LucideIcon, string | null][]; onEdit: () => void }) {
  const rows: [string, string | null][] = [
    ["Full name", info.fullName],
    ["Goes by", info.preferredName],
    ["Born", info.dateOfBirth ? formatLongDate(info.dateOfBirth).replace(/^\w+, /, "") : null],
  ];
  return (
    <div className="anim-up">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="title-section">About me</h2>
        <button type="button" onClick={onEdit} className="btn-outline h-8 px-2.5 text-[12.5px]">
          <Pencil className="size-3.5" /> Edit
        </button>
      </div>
      {info.about ? <p className="mb-4 whitespace-pre-line text-[14px] leading-relaxed">{info.about}</p> : <p className="mb-4 text-[13.5px] text-faint">A short summary, handy when writing a resume.</p>}
      <ul>
        {rows.map(([k, v], i) => (
          <li key={k} className="anim-up row-line" style={{ animationDelay: `${0.1 + i * 0.06}s` }}>
            <span className="w-[120px] text-[13.5px] text-muted">{k}</span>
            <span className="text-[14px]">{v || "—"}</span>
          </li>
        ))}
        {contact.map(([Icon, v], i) => (
          <li key={i} className="anim-up row-line" style={{ animationDelay: `${0.28 + i * 0.06}s` }}>
            <span className="w-[120px] text-muted">
              <Icon className="size-4" strokeWidth={1.6} />
            </span>
            <span className="text-[14px]">{v || "—"}</span>
          </li>
        ))}
      </ul>
    </div>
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
