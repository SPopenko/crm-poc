import type { Sale } from "../types";

export const salesName = (
  sale?: Pick<Sale, "first_name" | "last_name"> | null,
) => (sale ? [sale.first_name, sale.last_name].filter(Boolean).join(" ") : "");
