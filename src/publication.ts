export const projectCredits = [
  {
    person: "prince-jona",
    project: "heartz4sale",
    scope: "Web development · Release catalog and booking",
  },
  {
    person: "prince-jona",
    project: "black-boy-band",
    scope: "Web development · Interactive channel navigation",
  },
  {
    person: "black-boy-band",
    project: "black-boy-band",
    scope: "Featured artists",
  },
];

// Public permissions only. Remove a scope to withdraw it at the next build.
// Never put unpublished identities, consent records or private source URLs here.
const scopes: Record<string, readonly string[]> = {
  "prince-jona": ["profile", "heartz4sale", "black-boy-band"],
  "reina-hondo": ["profile"],
  "black-boy-band": ["profile", "black-boy-band", "band-stoop"],
  isms: ["profile"],
};
export function canPublish(id: string, scope: string) {
  return (
    Object.hasOwn(scopes, id) &&
    scopes[id].includes("profile") &&
    scopes[id].includes(scope)
  );
}
export const frameCredits = [
  {
    subject: "band-stoop",
    person: "black-boy-band",
    label: "Black Boy Band",
    role: "Featured artists",
  },
].filter((c) => canPublish(c.person, c.subject));
