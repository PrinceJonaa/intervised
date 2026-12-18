import { ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import { Back, Button, Kicker, Missing, Reel } from "../ui";
import { Gallery } from "../Photos";
const work = [
  [
    "studio-signal",
    "Studio signal",
    "Visuals · Motion",
    "studio",
    "A fifteen-second studio ident connects four practices through a single soundtrack. The type moves in time with the music, and a portrait cutout separates the singer from the animated level meters.",
    "/request/short-form-video-editing",
  ],
  [
    "signal-room",
    "Signal room",
    "Audio · Interactive",
    "mix",
    "Build a rhythm one beat at a time. The Lab instrument turns a grid into a repeating phrase with a kick, a snare and a hi-hat. All sound is synthesized on your device.",
    "/lab/signal-room",
  ],
  [
    "the-service-finder",
    "The service finder",
    "Web · Systems",
    "laptop",
    "A visitor with a broken form can find the right service, review the scope and reach a request form in three actions. Search and share a filtered view without an account.",
    "/services?q=form",
  ],
];
export default function Work() {
  const { slug } = useParams(),
    item = work.find((a) => a[0] === slug);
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
                  ? "Request an edit"
                  : item === work[1]
                    ? "Play the instrument"
                    : "Try the search"}
              </Button>
            </div>
            <div className="art-link">
              <img src={"/art/" + item[3] + ".webp"} alt="" />
              {item === work[0] && <Reel />}
            </div>
          </div>
        </>
      ) : (
        <>
          <Gallery />
          <div className="studies">
            <h2>Studio studies</h2>
            <p>
              Explore the reel and two interactive projects. These studies
              include generated imagery.
            </p>
          </div>
          <div className="stack">
            {work.map(([id, name, type, img]) => (
              <Link className="feature" to={"/work/" + id} key={id}>
                <div className="art-link">
                  <img alt="" loading="lazy" src={"/art/" + img + ".webp"} />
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
