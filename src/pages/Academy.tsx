import { useState } from "react";
import { Kicker, Button } from "../ui";
const tracks = [
  [
    "Audio",
    "Balance a mix",
    "Use your own stems to create a 20-second mix. Match the loudness of a reference before you compare.",
    "Listen on a second device. Which element disappears first?",
  ],
  [
    "Visuals",
    "Cut for a beat",
    "Record three shots of an object you own. Try a wide, a detail and a reveal. Cut them against the same rhythm.",
    "Play the cut silently. Can another viewer follow the action?",
  ],
  [
    "Web",
    "Test a layout",
    "Build a single page for a fictional artist. Make the most important action easy to reach on a phone.",
    "Try it at 320 pixels and navigate with a keyboard.",
  ],
  [
    "Systems",
    "Design a safe retry",
    "Sketch a workflow that records a fictional request once, even when a connection drops.",
    "Replay the same input twice. Can you prove only one record exists?",
  ],
  [
    "Operations",
    "Plan a handoff",
    "Write restore instructions for a sample project and list the tools a new maintainer needs.",
    "Ask a consenting peer to try the steps in isolation.",
  ],
  [
    "Education",
    "Teach one technique",
    "Demonstrate a shortcut in a tool you know. Then create a different example for a learner.",
    "Describe what support was useful and what to try later.",
  ],
];
export default function Academy() {
  const [index, select] = useState(0),
    [name, goal, task, check] = tracks[index];
  return (
    <div className="wrap page">
      <Kicker>Academy</Kicker>
      <h1>Learn with us</h1>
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
          <h3>Check your work</h3>
          <p>{check}</p>
          <Button to={"/contact?topic=Training%20in%20" + name}>
            Ask about training
          </Button>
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
