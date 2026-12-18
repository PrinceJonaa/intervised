import { ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import { Back, Kicker, Missing } from "../ui";
const entries = [
  [
    "attention",
    "Attention",
    "What do you hear when you let the last note fade?",
    "Pick one sound in the space around you. Stay with it until you can name something about it that escaped you at first.",
  ],
  [
    "care",
    "Care",
    "Whose hands will hold the work next?",
    "Imagine turning a project over at the end of the day. What could you leave for the next person that would make tomorrow easier?",
  ],
  [
    "enough",
    "Enough",
    "When is a piece finished?",
    "Think of an edit you could make but might choose to leave undone. What would the work lose if you made it?",
  ],
];
export default function Field() {
  const { slug } = useParams(),
    index = entries.findIndex((a) => a[0] === slug);
  if (slug && index === -1) return <Missing />;
  return (
    <section
      style={{
        background:
          "radial-gradient(ellipse at 85% 115%, #ae873e, #063957 39%,#000a14 78%)",
        minHeight: "82vh",
      }}
    >
      <div className="wrap page narrow">
        <Back to="/">Return to the surface</Back>
        <Kicker>The Field · {entries[index]?.[1] || "Reflections"}</Kicker>
        <h1>
          <em>{entries[index]?.[2] || "Take a moment."}</em>
        </h1>
        <p className="lead">
          {entries[index]?.[3] ||
            "A collection of questions about making things together. Choose a place to begin."}
        </p>
        <div className="ways">
          {entries.map(
            ([id, title], i) =>
              i !== index && (
                <Link key={id} to={"/field/" + id}>
                  {title} <ArrowUpRight size="0.88em" />
                </Link>
              ),
          )}
        </div>
      </div>
    </section>
  );
}
