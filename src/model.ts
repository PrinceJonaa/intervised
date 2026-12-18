export const divisions = ["Audio", "Visuals", "Web", "Systems"] as const;
export type Division = (typeof divisions)[number];
export type Service = {
  slug: string;
  name: string;
  division: Division;
  summary: string;
  deliverable: string;
  needs: string;
  excluded: string;
  location: string;
  timing: string;
  model: "from" | "session" | "hour";
  image: string;
  revision: number;
  terms: string;
};
export const path = (s: Service) => "/services/" + s.slug;
