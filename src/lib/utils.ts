import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// All money is stored as whole sen (integers) to avoid rounding errors.
// RM 12.50 is stored as 1250.
const rm = new Intl.NumberFormat("en-MY", {
  style: "currency",
  currency: "MYR",
  minimumFractionDigits: 2,
});

const rmWhole = new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR", maximumFractionDigits: 0 });

// "RM 12.50"; with { cents: false } "RM 13" (rounded), for short labels.
export function formatRM(sen: number, { cents = true }: { cents?: boolean } = {}) {
  return (cents ? rm : rmWhole).format(sen / 100);
}

// "+RM 50.00" for income, "−RM 12.50" for spending.
export function formatSignedRM(sen: number, sign: "+" | "-" | "") {
  return `${sign === "-" ? "−" : sign}${rm.format(Math.abs(sen) / 100)}`;
}

export function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}
