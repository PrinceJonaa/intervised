export type Bill = {
  number: string;
  amount: number;
  due: string;
  url?: string;
  order?: string;
  payment?: string;
  refund: number;
  paidAt?: string;
  receiptUrl?: string;
};
export type Deal = {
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
