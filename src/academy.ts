export const dimensions = [
  "Capability",
  "Authority",
  "Resources",
  "Information",
  "Capacity",
  "Verification method",
];
export type Fields = Record<string, string>;
export type Entry = { step: string; data: Fields; at: number; lead: boolean };
export type Project = {
  id: string;
  phase: string;
  version: number;
  lead: boolean;
  label: string;
  events: Entry[];
  expires: number;
  remaining: number;
  consent: boolean;
};
export const modes = [
  "Supported",
  "Independent",
  "Tool assisted",
  "Retention",
  "Reacquisition",
  "Transfer",
  "Appropriate non-use",
  "Novel contribution",
];
export const questions: Record<string, Record<string, string[]>> = {
  Propose: {
    Objective: [],
    "Context and entity": [],
    Deliverable: [],
    "Acceptance criteria": [],
    Resources: [],
    "Scope and authority": [],
    "Compensation and rights": [],
    "Due and review window": [],
  },
  Accept: {
    "Prior evidence or support needed": [],
    "Available hours": [],
    "Already committed hours": [],
    "Hours needed": [],
  },
  Clarify: { Question: [] },
  Answer: { Response: [] },
  Decline: { Reason: [] },
  Check: Object.fromEntries(
    dimensions.flatMap((k) => [
      [k, ["Unknown", "Satisfied", "Missing", "Not applicable"]],
      [k + " evidence", []],
    ]),
  ),
  Block: { "Missing dependency": [], "Responsible party and next step": [] },
  Resource: {
    Resource: [],
    State: [
      "Proposed",
      "Available",
      "Authorized",
      "Received",
      "Used",
      "Unavailable",
    ],
    "Evidence and next step": [],
  },
  Start: { "First action": [] },
  Progress: { "Work completed": [], "Support and coordination": [] },
  Deliver: {
    "Artifact and revision": [],
    "Delivery receipt": [],
    "Rights and dependencies": [],
    "Restore instructions": [],
    "Baseline and result": [],
    "Known limitations": [],
  },
  Revise: { "Feedback and next step": [] },
  Reuse: {
    "Experiment revision": [],
    "Use or restore": ["Use", "Restore"],
    "Outcome and receipt": [],
  },
  Verify: {
    "Founder intervention minutes": [],
    "Coordination minutes": [],
    "Rework minutes": [],
    "Capability and context": [],
    Observation: modes,
    "Support used": [],
    "Acceptance evidence": [],
    "Recovery or transfer check": [],
  },
  Close: { "Handoff confirmation": [] },
  Credit: { "Display name": [], "Contribution and scope": [] },
  Withdraw: {},
  Grant: { Purpose: [], "Lifetime in hours": [], "Run limit": [] },
  Revoke: {},
  Experiment: {
    "Source and version": [],
    Assumptions: [],
    Baseline: [],
    "Observed value": [],
    Artifact: [],
    "Failure and revert": [],
  },
  Review: {
    "Experiment revision": [],
    Finding: ["Reproduce", "Correct", "Candidate"],
    "Evidence and limitations": [],
  },
};
export function actions(phase: string, lead: boolean, consent: boolean) {
  const stages: Record<string, string[]> = lead
    ? {
        Question: ["Answer"],
        Delivered: ["Verify", "Revise"],
        Verified: ["Close"],
      }
    : {
        Proposed: ["Accept", "Clarify", "Decline"],
        Accepted: ["Check", "Block"],
        Blocked: ["Check"],
        Ready: ["Start", "Block"],
        Working: ["Progress", "Deliver", "Block"],
        Revision: ["Check", "Block"],
        Verified: consent ? ["Withdraw"] : ["Credit"],
        Closed: consent ? ["Withdraw"] : ["Credit"],
      };
  const base = stages[phase] || [];
  if (["Accepted", "Ready", "Working", "Revision", "Blocked"].includes(phase))
    base.push(
      ...(lead ? ["Grant", "Revoke", "Review"] : ["Experiment"]),
      "Resource",
    );
  if (["Accepted", "Ready", "Working", "Revision", "Blocked"].includes(phase))
    base.push("Reuse");
  return base;
}
export function advance(
  phase: string,
  step: string,
  data: Fields,
  lead: boolean,
  consent: boolean,
) {
  if (
    !Object.hasOwn(questions, step) ||
    !(phase === "New"
      ? lead && step === "Propose"
      : actions(phase, lead, consent).includes(step))
  )
    throw Error("Unavailable action");
  const fields = questions[step];
  if (Object.keys(fields).length !== Object.keys(data).length)
    throw Error("Unexpected fields");
  for (const [k, options] of Object.entries(fields)) {
    const value = data[k];
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > 600 ||
      value.includes("\0") ||
      (options.length && !options.includes(value))
    )
      throw Error("Check " + k);
  }
  const number = (k: string, max = 10000) => {
    const n = Number(data[k]);
    if (!Number.isInteger(n) || n < 1 || n > max) throw Error("Check " + k);
    return n;
  };
  if (step === "Accept") {
    const used = Number(data["Already committed hours"]);
    if (
      !Number.isInteger(used) ||
      used < 0 ||
      used + number("Hours needed") > number("Available hours")
    )
      throw Error("Revisit capacity before accepting");
  }
  if (step === "Check")
    return dimensions.every(
      (k) =>
        ["Satisfied", "Not applicable"].includes(data[k]) &&
        (!["Authority", "Capacity", "Verification method"].includes(k) ||
          data[k] === "Satisfied"),
    )
      ? "Ready"
      : "Blocked";
  if (step === "Grant") {
    number("Lifetime in hours", 72);
    number("Run limit", 20);
  }
  if (step === "Verify")
    for (const k of Object.keys(data).filter((k) => k.endsWith(" minutes")))
      if (data[k] !== "Unknown" && !/^\d{1,6}$/.test(data[k]))
        throw Error("Enter whole minutes or Unknown");
  if (step === "Review" || step === "Reuse") number("Experiment revision");
  if (
    step === "Experiment" &&
    !Number.isFinite(Number(data["Observed value"]) - Number(data.Baseline))
  )
    throw Error("Use finite measurements");
  const next: Fields = {
    Propose: "Proposed",
    Accept: "Accepted",
    Clarify: "Question",
    Answer: "Proposed",
    Decline: "Declined",
    Start: "Working",
    Deliver: "Delivered",
    Revise: "Revision",
    Verify: "Verified",
    Close: "Closed",
    Block: "Blocked",
  };
  return next[step] || phase;
}
