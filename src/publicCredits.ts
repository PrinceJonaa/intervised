// Inputs contain only publishable records. Withdraw by removing a record and rebuilding.
// Never include private drafts, review notes or consent documents in client inputs.
export function publishedCredits<
  T extends { person: string; project: string; scope: string },
>(
  profiles: readonly { id: string }[],
  projects: readonly { slug: string }[],
  rows: readonly T[],
) {
  return rows.filter(
    (row) =>
      row.scope.trim() &&
      profiles.some((p) => p.id === row.person) &&
      projects.some((p) => p.slug === row.project),
  );
}
