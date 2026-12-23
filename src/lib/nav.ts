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
  Car,
  type LucideIcon,
} from "lucide-react";

// color: the app-icon colour, used by the Widgets layout (dock and page titles).
export type NavItem = { href: string; label: string; icon: LucideIcon; color: string };
export type NavGroup = { label: string; items: NavItem[] };

// The left menu, in groups. Settings sits on its own at the bottom; Profile opens from your picture.
export const NAV_GROUPS: NavGroup[] = [
  { label: "Home", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard, color: "#8e8e93" }] },
  {
    label: "Money",
    items: [
      { href: "/finance", label: "Finance", icon: Wallet, color: "#34c759" },
      { href: "/goals", label: "Goals", icon: Target, color: "#ff9500" },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/planner", label: "Planner", icon: CalendarCheck, color: "#ff3b30" },
      { href: "/health", label: "Health", icon: HeartPulse, color: "#ff2d55" },
      { href: "/maintenance", label: "Maintenance", icon: Car, color: "#5ac8fa" },
    ],
  },
  {
    label: "Me",
    items: [
      { href: "/records", label: "Records", icon: FolderLock, color: "#007aff" },
      { href: "/music", label: "Music", icon: Music, color: "#fa2d48" },
      { href: "/vault", label: "Vault", icon: KeyRound, color: "#5856d6" },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings, color: "#8e8e93" };
export const PROFILE_ITEM: NavItem = { href: "/profile", label: "Profile", icon: UserRound, color: "#007aff" };

// Every page, flat (used by search and the phone menu).
export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), PROFILE_ITEM, SETTINGS_ITEM];

// Shown directly in the phone's bottom bar; the rest go under "More".
export const MOBILE_PRIMARY = ["/", "/finance", "/planner", "/music"];

// Sub-pages, so search can jump straight to them.
export const SUB_PAGES: { href: string; label: string; parent: string }[] = [
  { href: "/finance/bills", label: "Bills", parent: "Finance" },
  { href: "/finance/overview", label: "Overview", parent: "Finance" },
  { href: "/finance/transactions", label: "Records (all income & spending)", parent: "Finance" },
  { href: "/finance/accounts", label: "Accounts", parent: "Finance" },
  { href: "/finance/budget", label: "Budget", parent: "Finance" },
  { href: "/finance/categories", label: "Categories", parent: "Finance" },
  { href: "/planner/tasks", label: "Tasks", parent: "Planner" },
  { href: "/planner/calendar", label: "Calendar", parent: "Planner" },
  { href: "/planner/journal", label: "Journal", parent: "Planner" },
  { href: "/settings/security", label: "Security & password", parent: "Settings" },
  { href: "/settings/appearance", label: "Appearance: layout, theme, lamp login", parent: "Settings" },
  { href: "/settings/notifications", label: "Notifications", parent: "Settings" },
  { href: "/settings/data", label: "Export & backups", parent: "Settings" },
  { href: "/settings/activity", label: "Activity", parent: "Settings" },
];

// The page you're on (the longest matching link), for page titles in the Widgets layout.
export function currentNav(pathname: string): NavItem | undefined {
  return NAV.filter((n) => isActive(pathname, n.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
