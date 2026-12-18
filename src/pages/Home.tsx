import { Link } from "react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Button, Kicker, Cards, catalog, Reel } from "../ui";
import { Gallery, PhotoStack } from "../Photos";
export default function Home() {
  return (
    <>
      <section className="hero">
        <img
          className="hero-image"
          src="/art/studio.webp"
          fetchPriority="high"
          alt=""
        />
        <div className="wrap hero-inner">
          <Kicker>
            New York City <b>/</b> Remote
          </Kicker>
          <h1>
            What can we help
            <br />
            you <em>accomplish?</em>
          </h1>
          <p>
            Music, media, websites and intelligent systems.
            <br className="desktop" /> Built with care, delivered with clarity.
          </p>
          <div className="row actions">
            <Button to="/services">Find a service</Button>
            <Button secondary to="/request/custom">
              Start a custom project
            </Button>
          </div>
          <div className="media-dock">
            <Reel />
            <PhotoStack />
          </div>
        </div>
      </section>
      <div className="wrap">
        <section className="popular">
          <div className="row section-title">
            <h2>Popular services</h2>
            <Link className="text-link" to="/services">
              View all services <ArrowRight />
            </Link>
          </div>
          <Cards items={catalog.slice(0, 4)} />
          <p className="fine">
            We’ll confirm the scope, price and timing with you before work
            begins.
          </p>
        </section>
        <Gallery home />
        <section className="feature">
          <Link to="/work/studio-signal" className="art-link">
            <img
              loading="lazy"
              src="/art/artist.webp"
              alt="Illustrative portrait of a singer in headphones"
            />
            <span className="tag">Studio signal · Motion</span>
          </Link>
          <div>
            <Kicker>About Intervised</Kicker>
            <h2>
              One studio,
              <br />
              <em>four disciplines.</em>
            </h2>
            <p>
              Jonathan founded Intervised. Today, Jonathan and Reina co-create a
              studio where a song, a story, a website and the systems behind
              them can come together.
            </p>
            <Link className="text-link" to="/about">
              About the studio <ArrowRight />
            </Link>
          </div>
        </section>
        <section className="ways">
          <h2>More ways to participate</h2>
          {[
            ["Work", "/work"],
            ["Join the team", "/careers"],
            ["Learn with us", "/academy"],
            ["Explore the Lab", "/lab"],
          ].map(([title, to]) => (
            <Link key={to} to={to}>
              {title}
              <ArrowUpRight />
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
