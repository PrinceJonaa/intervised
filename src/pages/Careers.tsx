import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { Button, Kicker } from "../ui";
export default function Careers() {
  return (
    <div className="wrap page split">
      <div>
        <Kicker>Careers</Kicker>
        <h1>Join the team</h1>
        <p className="lead">
          Show us the kind of work you’d like to do and what you’ve already
          made.
        </p>
        <p>
          Tell us which roles interest you and include a public portfolio link
          if you have one. We don’t request unpaid client work or trial
          assignments.
        </p>
        <Button to="/contact?topic=Team%20interest">Share your interest</Button>
      </div>
      <div className="scope">
        <img
          src="/photos/production-detail-small.webp"
          className="wide"
          alt=""
        />
        <h2>How project work starts</h2>
        <p>
          A project needs a match between your skills, availability and the
          brief. Review written responsibilities, compensation and timing before
          accepting. You can decline.
        </p>
        <Link className="text-link" to="/academy">
          Explore learning paths <ArrowUpRight size="0.88em" />
        </Link>
      </div>
    </div>
  );
}
