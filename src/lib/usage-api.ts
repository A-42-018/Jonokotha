import { api } from "@/lib/api-client";
import type { AllUsage, Statement } from "@/lib/usage";

/** Browser calls for usage (BM-3). The database decides who may read what. */
export const fetchStatement = (constituency: string, month: string) =>
  api<Statement>(`/office/plan/statement?constituency=${encodeURIComponent(constituency)}&month=${month}`).then((r) => r.data);
export const fetchAllUsage = (month: string) => api<AllUsage>(`/admin/usage?month=${month}`).then((r) => r.data);
