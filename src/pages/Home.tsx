import { useNear } from "../useNear";
import { useRadio } from "../Radio";
import { Link } from "react-router";
import { AudioLines, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button, Kicker, Cards, catalog, Reel } from "../ui";
import { Gallery } from "../Photos";
import { beatPack, productPath } from "../beat-pack";
import { films } from "../films";
import Cinema from "../Cinema";
import { Projects } from "../Projects";
import { DivisionArt } from "../DivisionArt";
import { divisions } from "../model";

export default function Home() {
  const radio = useRadio();
  const { root, ready } = useNear();
  const explainer = useNear();
  return (
    <>
      <Cinema />
      <div className="wrap">
        <section className="home-projects">
          <div className="discovery-links"><Link className="text-link home-booking" to="/booking">
            Book a recording session <ArrowRight aria-hidden="true" />
          </Link>
          <Link className="text-link" to="/academy">Explore Academy <ArrowRight aria-hidden="true" /></Link></div>
          <div className="row section-title">
            <h2>
              Selected <em>work</em>
            </h2>
            <Link className="text-link" to="/work">
              View all work <ArrowRight />
            </Link>
          </div>
          <Projects />
        </section>
        <section className="popular">
          <div className="row section-title">
            <h2>
              Popular <em>services</em>
            </h2>
            <Link className="text-link" to="/services">
              View all services <ArrowRight />
            </Link>
          </div>
          <nav className="division-strip" aria-label="Studio disciplines">
            {divisions.map((division) => {
              return (
                <Link
                  to={"/services/" + division.toLowerCase()}
                  key={division}
                  data-division={division}
                >
                  <span>{division}</span>
                  <DivisionArt division={division} />
                  <ArrowUpRight size={17} />
                </Link>
              );
            })}
          </nav>
          <Cards defer items={catalog.slice(0, 4)} />
        </section>
        {beatPack && (
          <div ref={root} className="broadcast">
            <Link className="home-beats" to={productPath(beatPack)}>
              <img
                src={ready ? beatPack.artwork : undefined}
                alt=""
                loading="lazy"
              />
              <div>
                <Kicker>Beat pack</Kicker>
                <h2>{beatPack.name}</h2>
                <p>
                  Listen to {beatPack.tracks.length} instrumentals and download
                  the MP3 pack.
                </p>
              </div>
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <button
              className="tune"
              aria-label="Open Intervised radio"
              onClick={radio.open}
            >
              <span aria-hidden="true">
                <AudioLines size={16} strokeWidth={1.7} />
              </span>{" "}
              Radio
            </button>
          </div>
        )}
        <Gallery home />
        <section className="studio-pair">
          <div>
            <Kicker>How we work</Kicker>
            <h2>{films.studio.title}</h2>
            <p>
              See one Black Boy Band portrait go from the camera original to the
              finished edit, then explore the band’s music page.
            </p>
          </div>
          <div ref={explainer.root} className="art-link film-card">
            <img
              src={explainer.ready ? films.studio.poster : undefined}
              alt=""
              loading="lazy"
            />
            <Reel film={films.studio} />
          </div>
        </section>
        <section className="project-callout">
          <h2>Tell us what you’re making.</h2>
          <p>
            We’ll talk through what you need and agree on scope, timing and
            price.
          </p>
          <Button to="/request/custom">Tell us about your project</Button>
        </section>
      </div>
    </>
  );
}
