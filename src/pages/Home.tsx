import { useNear } from "../useNear";
import { useRadio } from "../Radio";
import { Link } from "react-router";
import { AudioLines, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button, Kicker, Cards, catalog, icons, Reel } from "../ui";
import { Gallery } from "../Photos";
import { beatPack, productPath } from "../beat-pack";
import { films } from "../films";
import HeroPhotos from "../HeroPhotos";
import { Projects } from "../Projects";
import { divisions } from "../model";

export default function Home() {
  const radio = useRadio();
  const { root, ready } = useNear();
  return (
    <>
      <section className="home-hero wrap">
        <div className="home-hero-copy">
          <Kicker>
            Creative & technical studio <b>/</b> NYC + remote
          </Kicker>
          <h1>
            What can we help
            <br className="desktop" /> you <em>accomplish?</em>
          </h1>
          <p>
            Finish the record. Give it a look. Build the site and the systems
            behind it.
          </p>
          <div className="row actions">
            <Button to="/services">Find a service</Button>
            <Button secondary to="/request/custom">
              Start a custom project
            </Button>
          </div>
        </div>
        <HeroPhotos />
      </section>
      <div className="wrap">
        <nav className="division-strip" aria-label="Studio disciplines">
          {divisions.map((division) => {
            const Icon = icons[division];
            return (
              <Link to={"/services/" + division.toLowerCase()} key={division}>
                <Icon size={22} />
                <span>{division}</span>
                <ArrowUpRight size={17} />
              </Link>
            );
          })}
        </nav>
        <section className="home-projects">
          <div className="row section-title">
            <h2>Selected work</h2>
            <Link className="text-link" to="/work">
              View all work <ArrowRight />
            </Link>
          </div>
          <Projects />
        </section>
        <section className="popular">
          <div className="row section-title">
            <h2>Popular services</h2>
            <Link className="text-link" to="/services">
              View all services <ArrowRight />
            </Link>
          </div>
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
          <div className="art-link film-card">
            <img src={films.studio.poster} alt="" loading="lazy" />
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
