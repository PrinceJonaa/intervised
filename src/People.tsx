import { publishedCredits } from "./publicCredits";
import { ProofViewer } from "./ProofViewer";
import { projectProof } from "./proof";
import { Link, useSearchParams } from "react-router";
import { featuredProjects } from "./portfolio";
import { Kicker } from "./ui";

const founders = [
  {
    id: "prince-jona",
    name: "Prince Jona",
    role: "Jonathan Bonner · Founder",
    image: "band-jacket",
    bio: "Jona founded Intervised in New York City. As an artist, producer and developer, he works on both sides of a release, from recording vocals to building the site where listeners discover the record.",
    detail:
      "His work starts with a question he also faces as a recording artist. Once someone hears a song, how do they find the rest of the music or book a show?",
  },
  {
    id: "reina-hondo",
    name: "Reina Hondo",
    role: "Co-creator · Musician and educator",
    image: "violin-detail",
    bio: "Reina joined as Intervised grew and helps shape the studio today. Her independent work spans violin, piano accompaniment and music education.",
    detail:
      "Reina teaches strings in the classroom and piano in individual lessons. As an accompanist, she works alongside other performers, listening for their phrasing and timing.",
  },
];
const groups = [
  {
    id: "black-boy-band",
    name: "Black Boy Band",
    role: "Artist collective",
    detail:
      "Prince Jona, Noel and Mel make up Black Boy Band. Their interactive site brings the group’s music, videos and individual artist pages together.",
  },
  {
    id: "isms",
    name: "ISMS",
    role: "Past collaboration",
    detail:
      "Intervised built an earlier version of the group’s website. This credit covers that original build.",
  },
];
export const hasProfile = (id: string | null) =>
  [...founders, ...groups].some((p) => p.id === id);
const credits = publishedCredits([...founders, ...groups], featuredProjects, [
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
]);
const profile = (id: string) => "/about?profile=" + id;

export function Credits({ slug }: { slug: string }) {
  const rows = credits.filter((c) => c.project === slug);
  if (!rows.length) return null;
  return (
    <details className="studio-credits">
      <summary>Project credits</summary>
      {rows.map((c) => {
        const person = [...founders, ...groups].find((p) => p.id === c.person);
        return (
          person && (
            <Link key={c.person} to={profile(person.id)}>
              {person.name}
              <small>{c.scope}</small>
            </Link>
          )
        );
      })}
    </details>
  );
}

export function People() {
  const [query] = useSearchParams();
  const selected =
    founders.find((p) => p.id === query.get("profile")) ??
    groups.find((p) => p.id === query.get("profile"));
  if (selected)
    return (
      <div className="wrap page">
        <Link className="text-link" to="/about#founders">
          ← Meet the studio
        </Link>
        <div className="split rule">
          <div>
            <Kicker>{selected.role}</Kicker>
            <h1>{selected.name}</h1>
            {"bio" in selected && typeof selected.bio === "string" && (
              <p className="lead">{selected.bio}</p>
            )}
            <p>{selected.detail}</p>
          </div>
          {selected.id !== "isms" && (
            <img
              className="wide"
              src={
                "/photos/" +
                ("image" in selected ? selected.image : "band-stoop") +
                ".webp"
              }
              alt={
                selected.id === "black-boy-band"
                  ? "Black Boy Band on the stoop"
                  : ""
              }
            />
          )}
        </div>
        {credits.some((c) => c.person === selected.id) && (
          <section className="rule">
            <h2>Selected credits</h2>
            <div className="people-pair">
              {credits
                .filter((c) => c.person === selected.id)
                .map((c) => {
                  const project = featuredProjects.find(
                    (p) => p.slug === c.project,
                  );
                  return (
                    project && (
                      <article key={c.project}>
                        <Link className="text-link" to={"/work/" + c.project}>
                          <span>
                            {project.title}
                            <small className="credit-scope">{c.scope}</small>
                          </span>
                          ↗
                        </Link>
                        {projectProof[c.project] && (
                          <ProofViewer proof={projectProof[c.project]} />
                        )}
                      </article>
                    )
                  );
                })}
            </div>
          </section>
        )}
        <Link className="text-link rule" to="/work-with-us">
          Work with us ↗
        </Link>
      </div>
    );
  return (
    <section className="rule" id="founders">
      <h2>Meet the studio</h2>
      <div className="people-pair">
        {founders.map((p) => (
          <article key={p.id}>
            <img loading="lazy" src={"/photos/" + p.image + ".webp"} alt="" />
            <h3>{p.name}</h3>
            <small>{p.role}</small>
            <p>{p.bio}</p>
            <Link className="text-link" to={profile(p.id)}>
              View {p.name}’s profile ↗
            </Link>
          </article>
        ))}
      </div>
      <h2 className="rule">Collaborators</h2>
      <div className="people-pair">
        {groups.map((g) => (
          <Link className="studio-group" key={g.id} to={profile(g.id)}>
            {g.id === "isms" ? (
              <span aria-hidden="true">ISMS</span>
            ) : (
              <img loading="lazy" src="/photos/band-stoop-small.webp" alt="" />
            )}
            <div>
              {g.name} ↗<small className="credit-scope">{g.role}</small>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
