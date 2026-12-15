import {
  CalendarCheck,
  FolderLock,
  HeartPulse,
  LayoutDashboard,
  KeyRound,
  Music,
  Settings,
  Target,
  UserRound,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

// The left menu, in groups. Settings sits on its own at the bottom; Profile opens from your picture.
export const NAV_GROUPS: NavGroup[] = [
  { label: "Home", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Money",
    items: [
      { href: "/finance", label: "Finance", icon: Wallet },
      { href: "/goals", label: "Goals", icon: Target },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/planner", label: "Planner", icon: CalendarCheck },
      { href: "/health", label: "Health", icon: HeartPulse },
      { href: "/maintenance", label: "Maintenance", icon: Wrench },
    ],
  },
  {
    label: "Me",
    items: [
      { href: "/records", label: "Records", icon: FolderLock },
      { href: "/music", label: "Music", icon: Music },
      { href: "/vault", label: "Vault", icon: KeyRound },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings };
export const PROFILE_ITEM: NavItem = { href: "/profile", label: "Profile", icon: UserRound };

// Every page, flat (used by search and the phone menu).
export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), PROFILE_ITEM, SETTINGS_ITEM];

// Shown directly in the phone's bottom bar; the rest go under "More".
export const MOBILE_PRIMARY = ["/", "/finance", "/planner", "/music"];

// Sub-pages, so search can jump straight to them.
export const SUB_PAGES: { href: string; label: string; parent: string }[] = [
  { href: "/finance/bills", label: "Bills", parent: "Finance" },
  { href: "/finance/transactions", label: "Records (all income & spending)", parent: "Finance" },
  { href: "/finance/accounts", label: "Accounts", parent: "Finance" },
  { href: "/finance/budget", label: "Budget", parent: "Finance" },
  { href: "/finance/categories", label: "Categories", parent: "Finance" },
  { href: "/planner/tasks", label: "Tasks", parent: "Planner" },
  { href: "/planner/calendar", label: "Calendar", parent: "Planner" },
  { href: "/planner/journal", label: "Journal", parent: "Planner" },
  { href: "/settings", label: "Security & password", parent: "Settings" },
  { href: "/settings/notifications", label: "Notifications", parent: "Settings" },
  { href: "/settings/data", label: "Export & backups", parent: "Settings" },
  { href: "/settings/activity", label: "Activity", parent: "Settings" },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
