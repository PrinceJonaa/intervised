import { useState } from "react";
import { Link, useLocation } from "react-router";
import {
  CalendarDays,
  Disc3,
  Globe,
  ShoppingBag,
  Store,
  CloudSun,
  Database,
  Contact,
  Warehouse,
  CreditCard,
  PanelsTopLeft,
} from "lucide-react";
import { VisualLesson } from "./VisualLesson";

import { apiScenes as scenes } from "../learningModel";
import { mark } from "../learningStore";
const uses = [
  [
    "Bookings",
    PanelsTopLeft,
    CalendarDays,
    "What times are free?",
    "The calendar returns available slots.",
  ],
  [
    "Checkout",
    ShoppingBag,
    CreditCard,
    "Can I take a payment?",
    "Square returns a checkout link. A separate update confirms payment.",
  ],
  [
    "Weather",
    Globe,
    CloudSun,
    "Will it rain during my shoot?",
    "The weather service returns a forecast.",
  ],
  [
    "Inventory",
    Store,
    Warehouse,
    "Is this shirt in stock?",
    "The warehouse returns a quantity.",
  ],
  [
    "Contacts",
    Contact,
    Database,
    "Can you save this inquiry?",
    "The customer database returns a record ID.",
  ],
] as const;
const records = ["Nightfall", "Daybreak", "Afterglow", "Blue hour"];
function Sleeve({ index }: { index: number }) {
  return (
    <div className="sleeve">
      <svg viewBox="0 0 100 100" aria-hidden="true" key={index}>
        <rect
          width="100"
          height="100"
          fill={["#292747", "#cf6732", "#922f4a", "#174c68"][index]}
        />
        <circle cx={index % 2 ? 58 : 37} cy="40" r="25" fill="#ffe0a1" />
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            stroke="#171414"
            strokeWidth="3"
            fill="none"
            d={`M-5 ${49 + i * 4} Q30 ${20 + i * 6} 60 ${54 + i * 3} T110 ${40 + i * 5}`}
          />
        ))}
      </svg>
      {records[index]}
    </div>
  );
}
function Wire({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 70 60"
      aria-hidden="true"
      className={active ? "wire active" : "wire"}
    >
      <path d="M1 20h65l-7-7m7 7-7 7M69 40H4l7 7m-7-7 7-7" />
      {active && (
        <>
          <circle cx="6" cy="20" r="4" />
          <circle cx="64" cy="40" r="4" />
        </>
      )}
    </svg>
  );
}
type LessonProps = { onApply?: (brief: string) => void; savedNotes?: string };
function Brief({ onApply, savedNotes }: LessonProps) {
  const [from, setFrom] = useState("My website"),
    [to, setTo] = useState("Music platform"),
    [action, setAction] = useState("");
  const previous = useLocation().state?.notes;
  const brief =
    from.trim() && to.trim() && action.trim()
      ? from.trim() + " / " + to.trim() + " — " + action.trim()
      : "";
  const saved = savedNotes ?? (typeof previous === "string" ? previous : "");
  const notes = saved.includes(brief)
    ? saved
    : [saved, brief].filter(Boolean).join("\n");
  return (
    <div className="connection">
      <p>
        What should one app ask the other to do? Use public names only. Leave
        out passwords and keys.
      </p>
      <div className="pair">
        <label>
          My platform
          <input
            maxLength={80}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Connect to
          <input
            maxLength={80}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      <label>
        What should happen?
        <textarea
          rows={2}
          maxLength={600}
          placeholder="Show my newest song when someone opens my site."
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
      </label>
      <p>
        One supported request in an existing project fits the base package.
        Multiple steps, background updates or payments? Ask for a custom scope.
      </p>
      {onApply ? (
        <button
          type="button"
          className="apply"
          disabled={!brief}
          onClick={() => {
            mark("api", 5, "tried");
            onApply(brief);
          }}
        >
          Add to checkout brief
        </button>
      ) : notes.length > 2000 ? (
        <p>Use a custom request for a brief over 2,000 characters.</p>
      ) : (
        <Link
          className="text-link"
          to="/services/api-integration?item=api"
          state={{ notes }}
        >
          View service and pricing
        </Link>
      )}
      <Link
        className="text-link"
        to="/request/api-integration"
        state={{ notes }}
      >
        Request custom work with this idea
      </Link>
    </div>
  );
}
export default function ApiLesson({ onApply, savedNotes }: LessonProps) {
  const [asked, ask] = useState(false),
    [connected, connect] = useState(false),
    [release, publish] = useState(1),
    [manual, copy] = useState(0),
    [example, pick] = useState(0);
  const [, Left, Right, question, answer] = uses[example];
  return (
    <VisualLesson id="api" title="API basics · Simulation" scenes={scenes}>
      {(step) => {
        const linked = step === 1 || step === 2 || (step === 3 && connected);
        const song = step === 3 ? release : 1;
        const site =
          step === 2 && asked
            ? 1
            : step === 3
              ? connected
                ? release
                : manual
              : 0;
        return (
          <>
            {step < 4 && (
              <div className="devices" aria-live="polite">
                <div>
                  <span>
                    <Globe aria-hidden="true" />
                    Website
                  </span>
                  <Sleeve index={site} />
                </div>
                <Wire active={linked} />
                <div>
                  <span>
                    <Disc3 aria-hidden="true" />
                    Platform
                  </span>
                  <Sleeve index={song} />
                </div>
              </div>
            )}
            {step === 0 && (
              <>
                <p>
                  You just released Daybreak. Your site still shows Nightfall.
                  Each time you release a song, you have to copy the cover,
                  title and link by hand.
                </p>
              </>
            )}
            {step === 1 && (
              <p>
                An API (application programming interface) tells one app what it
                can ask another app to do and how to ask. Connecting them gives
                your website a way to check for a new song.
              </p>
            )}
            {step === 2 && (
              <>
                <p>
                  Request · Your site asks the platform for your newest song.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    mark("api", 2, "tried");
                    ask(!asked);
                  }}
                >
                  {asked ? "Reset example" : "Get latest release"}
                </button>
                <p role="status">
                  {asked
                    ? "Response · Daybreak, cover artwork and a listening link. Your site uses the answer to update the page."
                    : "The platform needs to allow the request. Without access, the old song stays visible."}
                </p>
              </>
            )}
            {step === 3 && (
              <>
                <div className="modes">
                  {["Manual", "Connected"].map((m, i) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={connected === !!i}
                      onClick={() => connect(!!i)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <p>
                  {connected
                    ? "Each visit checks the platform. Try a new release and the next simulated visit updates the site."
                    : "Publish a song, then copy it yourself. Switch to Connected to compare."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    mark("api", 3, "tried");
                    publish((release + 1) % records.length);
                  }}
                >
                  Release a new song
                </button>
                {!connected && (
                  <button
                    type="button"
                    disabled={manual === release}
                    onClick={() => copy(release)}
                  >
                    Copy to site
                  </button>
                )}
              </>
            )}
            {step === 4 && (
              <>
                <div className="devices">
                  <Left aria-hidden="true" />
                  <Wire active />
                  <Right aria-hidden="true" />
                </div>
                <label>
                  Try another example
                  <select
                    value={example}
                    onChange={(e) => {
                      mark("api", 4, "tried");
                      pick(Number(e.target.value));
                    }}
                  >
                    {uses.map(([name], i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <p aria-live="polite">
                  {question} {answer}
                </p>
                <p>
                  Check for a built-in connection first. You may already have
                  what you need.
                </p>
              </>
            )}
            <div hidden={step !== 5}>
              <Brief onApply={onApply} savedNotes={savedNotes} />
            </div>
          </>
        );
      }}
    </VisualLesson>
  );
}
