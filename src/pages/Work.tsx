import { Credits } from "../People";
import { ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import { Back, Button, Kicker, Missing, Reel } from "../ui";
import { featuredProjects } from "../portfolio";
import { films } from "../films";
import { Projects } from "../Projects";
import { Gallery } from "../Photos";
import { projectProof } from "../proof";
import { ProofViewer } from "../ProofViewer";
const work = [
  [
    "studio-signal",
    "Studio signal",
    "Visuals · Motion",
    "live-stage",
    "An edit from the studio’s photo archive, with performance, production and artist photography.",
    "/services/short-form-video-editing?item=edit-1",
  ],
  [
    "signal-room",
    "Signal room",
    "Audio · Interactive",
    "violin-detail",
    "Build a rhythm one beat at a time. The Lab instrument turns a grid into a repeating phrase with a kick, a snare and a hi-hat. All sound is synthesized on your device.",
    "/lab/signal-room",
  ],
  [
    "the-service-finder",
    "The service finder",
    "Web · Systems",
    "production-detail",
    "A visitor with a broken form can find the right service, review the scope and reach a request form in three actions. Search and share a filtered view without an account.",
    "/services?q=form",
  ],
];
export default function Work() {
  const { slug } = useParams(),
    item = work.find((a) => a[0] === slug);
  const client = featuredProjects.find((project) => project.slug === slug);
  if (client)
    return (
      <div className="wrap page">
        <Back to="/work">Selected work</Back>
        <div className="split">
          <div>
            <Kicker>{client.type}</Kicker>
            <h1>{client.title}</h1>
            <p className="lead">{client.description}</p>
            <Button to={"/services/artist-website?item="+(client.slug==="black-boy-band"?"signature":"professional")+"&project="+client.slug}>Build a site like this</Button>
          </div>
          <div className="panel">
            {client.slug === "black-boy-band" && (
              <div className="art-link film-card">
                <img src={films.band.poster} alt="" />
                <Reel film={films.band} />
              </div>
            )}
            <h2>About the project</h2>
            {projectProof[client.slug] && (
              <ProofViewer proof={projectProof[client.slug]} />
            )}
            <p>{client.detail}</p>
            <Credits slug={client.slug} />
            <a className="text-link" href={client.link}>
              Visit the project site <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
      </div>
    );
  if (slug && !item) return <Missing />;
  return (
    <div className="wrap page">
      {item ? (
        <>
          <Back to="/work">Work</Back>
          <div className="split">
            <div>
              <Kicker>{item[2]}</Kicker>
              <h1>{item[1]}</h1>
              <p className="lead">{item[4]}</p>
              <Button to={item[5]}>
                {item === work[0]
                  ? "Choose an edit"
                  : item === work[1]
                    ? "Play the instrument"
                    : "Try the search"}
              </Button>
            </div>
            <div className="art-link">
              <img src={"/photos/" + item[3] + "-small.webp"} alt="" />
              {item === work[0] && <Reel />}
            </div>
          </div>
        </>
      ) : (
        <>
          <Kicker>Intervised portfolio</Kicker>
          <h1>Selected work</h1>
          <nav className="tabs work-section-tabs" aria-label="Work sections">
            <Link to="/work#web">Websites</Link>
            <Link to="/photography">Photography</Link>
            <Link to="/work#studies">Studio studies</Link>
            <Link to="/systems">Systems</Link>
          </nav>
          <div id="web" />
          <Projects />
          <Gallery home work />
          <section className="after-dark">
            <div>
              <Kicker>Photo essay · 01</Kicker>
              <h2>After Dark</h2>
              <p>{films.afterDark.description}</p>
              <Link className="text-link" to="/photography?series=Artwork">
                Browse cover and poster art <ArrowUpRight />
              </Link>
            </div>
            <div className="art-link film-card">
              <img loading="lazy" alt="" src={films.afterDark.poster} />
              <Reel film={films.afterDark} />
            </div>
          </section>
          <div className="studies" id="studies">
            <h2>Studio studies</h2>
            <p>Explore the archive reel and two interactive projects.</p>
          </div>
          <div className="stack">
            {work.map(([id, name, type, img]) => (
              <Link className="feature" to={"/work/" + id} key={id}>
                <div className="art-link">
                  <img
                    alt=""
                    loading="lazy"
                    src={"/photos/" + img + "-small.webp"}
                  />
                </div>
                <div>
                  <Kicker>{type}</Kicker>
                  <h2>
                    {name} <ArrowUpRight size="0.88em" />
                  </h2>
                </div>
              </Link>
            ))}
          </div>
          <Button to="/request/custom">Start a similar project</Button>
        </>
      )}
    </div>
  );
}
