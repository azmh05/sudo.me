import {
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  Car,
  Clapperboard,
  CreditCard,
  Droplets,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Music,
  PiggyBank,
  Receipt,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { AccountKind, TxKind } from "./types";

// Icons and colours for money items. Picked from words in the name, so your own categories and bills get one too.
export type Look = { icon: LucideIcon; color: string };

const CATEGORY: [RegExp, Look][] = [
  [/food|drink|makan|dining|cafe/i, { icon: Utensils, color: "#af52de" }],
  [/grocer|market|barang dapur/i, { icon: ShoppingBasket, color: "#34c759" }],
  [/transport|petrol|fuel|toll|minyak/i, { icon: Fuel, color: "#30b0c7" }],
  [/subscri/i, { icon: Repeat, color: "#5856d6" }],
  [/phone|internet|telco/i, { icon: Smartphone, color: "#0a6bd6" }],
  [/shop|cloth|baju/i, { icon: ShoppingBag, color: "#007aff" }],
  [/bill|utilit|rent|sewa/i, { icon: Receipt, color: "#ff9500" }],
  [/educat|school|study|book|class/i, { icon: GraduationCap, color: "#5856d6" }],
  [/entertain|movie|game|fun/i, { icon: Clapperboard, color: "#fa2d48" }],
  [/health|clinic|medic/i, { icon: HeartPulse, color: "#ff2d55" }],
  [/personal|care|hair/i, { icon: Sparkles, color: "#c2185b" }],
  [/gift|donat|sedekah/i, { icon: Gift, color: "#d1343f" }],
];

const BILL: [RegExp, Look][] = [
  [/internet|wifi|wi-fi|unifi|fibre|broadband/i, { icon: Wifi, color: "#ff7a00" }],
  [/phone|hotlink|maxis|celcom|digi|u mobile|telco/i, { icon: Smartphone, color: "#e2231a" }],
  [/insur|takaful/i, { icon: ShieldCheck, color: "#34c759" }],
  [/road tax|\bcar\b|vehicle|kereta/i, { icon: Car, color: "#30b0c7" }],
  [/rent|sewa|house|room|hostel/i, { icon: House, color: "#5856d6" }],
  [/spotify|music|youtube/i, { icon: Music, color: "#1f9d45" }],
  [/netflix|disney|movie/i, { icon: Clapperboard, color: "#d1343f" }],
  [/electric|tnb|power/i, { icon: Zap, color: "#e0a800" }],
  [/water|syabas|air selangor/i, { icon: Droplets, color: "#007aff" }],
  [/loan|ptptn|card/i, { icon: CreditCard, color: "#0a6bd6" }],
];

const find = (list: [RegExp, Look][], name: string) => list.find(([words]) => words.test(name))?.[1];

export function categoryLook(name: string | null, type: TxKind = "EXPENSE"): Look {
  if (type === "INCOME") return { icon: ArrowDownLeft, color: "#1f9d45" };
  if (type === "TRANSFER") return { icon: ArrowLeftRight, color: "#8e8e93" };
  return (name && find(CATEGORY, name)) || { icon: Tag, color: "#8e8e93" };
}

export const billLook = (name: string): Look => find(BILL, name) ?? { icon: Receipt, color: "#ff9500" };

export const ACCOUNT_LOOK: Record<AccountKind, Look> = {
  BANK: { icon: Landmark, color: "#e0a800" },
  EWALLET: { icon: Smartphone, color: "#0a6bd6" },
  CASH: { icon: Banknote, color: "#34c759" },
  CARD: { icon: CreditCard, color: "#5856d6" },
  SAVINGS: { icon: PiggyBank, color: "#d1343f" },
  OTHER: { icon: Wallet, color: "#8e8e93" },
};
