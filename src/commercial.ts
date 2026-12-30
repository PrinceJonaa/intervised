export type Bill = {
  environment?: "production" | "sandbox";
  number: string;
  amount: number;
  due: string;
  url?: string;
  order?: string;
  linkId?: string;
  closed?: boolean;
  payment?: string;
  refund: number;
  paidAt?: string;
  receiptUrl?: string;
};
export type Deal = {
  readiness?: Record<string, string>;
  started?: string;
  blocked?: string;
  verified?: string;
  closed?: string;

  thread?: {
    version: number;
    note: string;
    by: "Studio" | "Client";
    file?: { title: string; mime: string; key: string };
  }[];
  allowance?: number;
  used?: number;
  ended?: boolean;
  changes?: {
    kind: string;
    scope: string;
    approval: string;
    units: number;
    amount: number;
  }[];
  resources?: {
    dependency: string;
    evidence: string;
    state: string;
    reference: string;
  }[];
  entries?: Entry[];
  handoff?: {
    artifacts: string;
    rights: string;
    instructions: string;
    operator: string;
    restore?: string;
  };
  receipt: string;
  version: number;
  revision: number;
  scope: string;
  terms: string;
  total: number;
  deposit: number;
  acceptance?: string;
  project?: string;
  start?: string;
  end?: string;
  delivery?: string;
  cancelled?: string;
  bills: Bill[];
};
export function totals(d: Deal) {
  const posted = d.bills.filter((b) => b.payment);
  const sum = (rows: Bill[]) => rows.reduce((n, b) => n + b.amount, 0);
  const invoiced = sum(d.bills),
    received = sum(posted),
    refunded = posted.reduce((n, b) => n + b.refund, 0);
  return {
    invoiced,
    received,
    refunded,
    net: received - refunded,
    outstanding: invoiced - received,
  };
}

export const categories = [
  "Earned",
  "Direct cost",
  "Restricted",
  "Compensation due",
  "Obligation",
  "Reserve proposal",
  "Development proposal",
  "Gift",
  "Discount",
  "Training",
  "Sponsorship",
  "Investment",
  "Chargeback",
] as const;
export type Entry = {
  category: (typeof categories)[number];
  amount: number;
  evidence: string;
  reference: string;
};
export function balances(d: Deal) {
  const entries = d.entries ?? [];
  const sum = (category: Entry["category"]) =>
    entries
      .filter((e) => e.category === category)
      .reduce((n, e) => n + e.amount, 0);
  const { net } = totals(d);
  const restricted = sum("Restricted"),
    owed = sum("Compensation due") + sum("Obligation"),
    proposed = sum("Reserve proposal") + sum("Development proposal"),
    cost = sum("Direct cost"),
    reversed = sum("Chargeback");
  return {
    restricted,
    owed,
    proposed,
    cost,
    reversed,
    earned: entries.some((e) => e.category === "Earned") ? sum("Earned") : null,
    remaining: Math.max(0, d.total - net + reversed),
    available: net - restricted - owed - cost - proposed - reversed,
  };
}

export const prerequisites = [
  "Scope",
  "Authority",
  "Resources",
  "Capability",
  "Capacity",
  "Funding",
] as const;
