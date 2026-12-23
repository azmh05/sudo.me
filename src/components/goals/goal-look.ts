import { ShieldCheck, ShoppingBag, Target } from "lucide-react";

export const GOAL_LOOK = {
  SAVINGS: { icon: Target, color: "#30b0c7" },
  EMERGENCY: { icon: ShieldCheck, color: "#34c759" },
  PURCHASE: { icon: ShoppingBag, color: "#ff9500" },
} as const;
