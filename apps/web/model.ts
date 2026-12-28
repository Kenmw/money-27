import type { LedgerData, Form } from "./Ledger.tsx";
import type { Loan } from "./Debt.tsx";
import type { metrics } from "../../packages/domain/budget.ts";
export type State = LedgerData & {
  items: import("../../packages/domain/worksheet.ts").PlanItem[];
  links: { item: string; entry: string; value: string }[];
  start: string;
  limits: {
    start: string;
    category: string;
    planned: string;
    fixed: boolean;
    override_limit: boolean;
  }[];
  forecasts: { start: string; line: string; expected: string }[];
  revisions: {
    start: string;
    category: string;
    planned: string;
    fixed: boolean;
    changed: string;
  }[];
  reopened: { start: string; reason: string; created: string }[];
  allocations: {
    category: string;
    amount: string;
    quarters: string[];
    n: number;
    assigned: string;
    room: string;
  }[];
  archive: string[];
  loans: Loan[];
  worth: string;
  health: {
    localOnly?: boolean;
    usage: number;
    success: string;
    verified: string;
    offsite: string;
    failed: string;
    warning: string;
  };
  vision: boolean;
  provider?: {
    name: string;
    model: string;
    loan_model: string;
    verified?: string;
    tests: number;
    requests: number;
  };
  recoveryEnabled: boolean;
  gmailEnabled?: boolean;
  mailReady: boolean;
  allowedHost?: string;
  alerts: { category: string; threshold: number }[];
  stats: ReturnType<typeof metrics>;
  setup?: boolean;
  owner?: { step: number; annual: string; fy: number; preferences: string[] };
  date: string;
  end: string;
  year: string;
};
export type Entry = State["history"][number];
export type Category = State["rows"][number];
export type Save = (
  data: Record<string, string>,
  label?: string,
) => Promise<boolean>;
export type Editor = {
  s: State;
  form: Form;
  save: Save;
  notify: (message: string) => void;
  route: string[];
};
