import {
  CalendarCheck,
  ChartCandlestick,
  FolderLock,
  Gamepad2,
  HeartPulse,
  LayoutDashboard,
  Music,
  Receipt,
  Settings,
  Target,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

// The left menu, in groups. Settings sits on its own at the bottom.
export const NAV_GROUPS: NavGroup[] = [
  { label: "Home", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Money",
    items: [
      { href: "/finance", label: "Finance", icon: Wallet },
      { href: "/bills", label: "Bills & Maintenance", icon: Receipt },
      { href: "/goals", label: "Goals", icon: Target },
      { href: "/stocks", label: "Stocks", icon: ChartCandlestick },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/planner", label: "Planner", icon: CalendarCheck },
      { href: "/health", label: "Health", icon: HeartPulse },
    ],
  },
  {
    label: "Me",
    items: [
      { href: "/records", label: "Records", icon: FolderLock },
      { href: "/profile", label: "Profile", icon: UserRound },
      { href: "/music", label: "Music", icon: Music },
      { href: "/games", label: "Games", icon: Gamepad2 },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings };

// Every page, flat (used by search and the phone menu).
export const NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];

// Shown directly in the phone's bottom bar; the rest go under "More".
export const MOBILE_PRIMARY = ["/", "/finance", "/bills", "/planner"];

// Sub-pages, so search can jump straight to them.
export const SUB_PAGES: { href: string; label: string; parent: string }[] = [
  { href: "/finance/transactions", label: "Records (all income & spending)", parent: "Finance" },
  { href: "/finance/accounts", label: "Accounts", parent: "Finance" },
  { href: "/finance/budget", label: "Budget", parent: "Finance" },
  { href: "/finance/categories", label: "Categories", parent: "Finance" },
  { href: "/bills/maintenance", label: "Home & Devices", parent: "Bills & Maintenance" },
  { href: "/bills/vehicles", label: "Vehicles", parent: "Bills & Maintenance" },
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
