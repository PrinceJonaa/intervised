import { Link } from "react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Button, Kicker, Cards, catalog, icons } from "../ui";
import { Gallery } from "../Photos";
import HeroPhotos from "../HeroPhotos";
import { Projects } from "../Projects";
import { divisions } from "../model";

export default function Home() {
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
          <Cards items={catalog.slice(0, 4)} />
        </section>
        <Gallery home />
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
