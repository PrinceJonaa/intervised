import { useSearchParams, Link } from "react-router";
import { useState } from "react";
import { Kicker, Button } from "../ui";
import { tracks } from "../tracks";
export default function Academy() {
  const [params] = useSearchParams();
  const [index, select] = useState(() =>
      Math.max(
        0,
        tracks.findIndex(([t]) => t === params.get("track")),
      ),
    ),
    [name, goal, task, check] = tracks[index];
  return (
    <div className="wrap page">
      <Kicker>Academy</Kicker>
      <h1>Learn with us</h1><p className="fine">Practice · Evidence · Feedback · Independent capability</p>
      <p>
        <Link className="text-link" to="/academy/workspace">
          Open Academy workspace
        </Link>
      </p>
      <p className="lead">
        Choose one skill to practice. Start with your own example or try an
        exercise. You can use tools, ask for support and change paths at any
        time.
      </p>
      <div className="tabs">
        {tracks.map(([track], i) => (
          <button
            key={track}
            aria-pressed={i === index}
            onClick={() => select(i)}
          >
            {track}
          </button>
        ))}
      </div>
      <div className="split rule">
        <div aria-live="polite">
          <h2>{goal}</h2>
          <p className="lead">{task}</p>
          <Link
            className="text-link"
            to={"/academy/workspace?view=Learn&q=" + name}
          >
            Find methods for {name}
          </Link>
          <h3>Check your work</h3>
          <p>{check}</p>
          <Button to={"/contact?topic=Training%20in%20" + name}>
            Ask about training
          </Button>
          <p>
            <Link className="text-link" to={"/contact?review=" + name}>
              Request a work sample review
            </Link>
          </p>
          <p className="fine">
            Practice only. This does not qualify or assign you to client work.
          </p>
        </div>
        <img
          className="wide"
          alt=""
          src={
            "/photos/" +
            [
              "violin-detail",
              "production-detail",
              "artist-detail",
              "session-detail",
              "live-stage",
              "violin-detail",
            ][index] +
            "-small.webp"
          }
        />
      </div>
    </div>
  );
}
