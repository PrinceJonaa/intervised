import { People } from "../People";
import { useSearchParams } from "react-router";
import { Button, Kicker } from "../ui";
import { Link } from "react-router";
import { divisions } from "../model";
import { ArrowUpRight } from "lucide-react";
export default function About() {
  const [query] = useSearchParams();
  if (
    ["prince-jona", "reina-hondo", "black-boy-band", "isms"].includes(
      query.get("profile") ?? "",
    )
  )
    return <People />;
  return (
    <div className="wrap page">
      <div className="split">
        <div>
          <Kicker>About Intervised</Kicker>
          <h1>
            Mutually <em>Envisioned</em>
          </h1>
          <p className="lead">
            Jonathan founded Intervised. Jonathan and Reina now shape the studio
            together as co-creators.
          </p>
          <p>
            We bring recording, visual storytelling, websites and intelligent
            systems into one conversation. That might mean a single vocal
            session or a plan for how a whole release reaches its audience.
          </p>
          <p>
            We work remotely and in person in New York City, depending on the
            project and availability.
          </p>
          <Button to="/work-with-us">Work with us</Button>
        </div>
        <img
          className="wide"
          src="/photos/violin-detail.webp"
          alt="Violin and bow against a dark wall with flowers"
        />
      </div>
      <People />
      <div className="ways rule">
        <h2>Explore the studio</h2>
        {divisions.map((d) => (
          <Link key={d} to={"/services/" + d.toLowerCase()}>
            {d}
            <ArrowUpRight />
          </Link>
        ))}
      </div>
    </div>
  );
}
