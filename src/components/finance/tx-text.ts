import { TX_TYPE_LABEL, type TxRow } from "@/lib/types";
import { formatRM, formatSignedRM } from "@/lib/utils";

// How a money record reads in a list.
export const txTitle = (t: TxRow) => (t.type === "TRANSFER" ? t.note ?? "Transfer" : t.note ?? t.categoryName ?? TX_TYPE_LABEL[t.type]);
export const txAccount = (t: TxRow) => (t.type === "TRANSFER" ? `${t.accountName} → ${t.toAccountName}` : t.accountName);
export const txAmount = (t: TxRow) => (t.type === "INCOME" ? formatSignedRM(t.amount, "+") : t.type === "EXPENSE" ? formatSignedRM(t.amount, "-") : formatRM(t.amount));
