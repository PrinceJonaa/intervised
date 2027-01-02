import { ViolinDynamics } from "./ViolinDynamics";
import { FirstViolin } from "./FirstViolin";
import { useEffect, useRef, useState } from "react";

const instruments = {
  Violin: {
    notes: ["G", "D", "A", "E"],
    guide: "Read the open strings from lowest to highest in pitch. D is the second string, and A is the third. Play them without pressing a finger down.",
    clue: ["Count two strings from the low G.", "Move one string higher than D, toward E."],
    prompt: "Show someone how to find the two middle strings. Can they point to A first and then D?",
  },
  Piano: {
    notes: ["C", "D", "E", "F", "G", "A", "B"],
    guide: "Find a pair of black keys. D is the white key between them. In the next group of three black keys, A is between the second and third.",
    clue: ["Look between the pair of black keys.", "Look in the right-hand gap in the group of three black keys."],
    prompt: "Find another group of black keys on a piano. Can you explain how to locate A and D without counting from C?",
  },
};

type Instrument = keyof typeof instruments;
const targets = ["D", "A"];

function Practice({ instrument }: { instrument: Instrument }) {
  const first = useRef<HTMLButtonElement>(null);
  const lesson = instruments[instrument];
  const violin = instrument === "Violin";
  const key = "academy-find-notes-v1-" + instrument;
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState("");
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(key));
      if (Number.isInteger(saved) && saved > 0 && saved <= 3) setStep(saved);
    } catch { /* Practice works without storage. */ }
  }, [key]);

  function advance(next: number) {
    setHint("");
    setShow(false);
    setStep(next);
    if (next < 2) first.current?.focus();
    try { sessionStorage.setItem(key, String(next)); } catch { /* Optional. */ }
  }

  const testing = step === 1 || step === 2;
  const target = targets[step - 1];
  const labels = !testing || show;
  const unit = violin ? "string" : "white key";
  function pick(note: string) {
    if (!testing) {
      setHint(violin ? "Open " + note + " string." : "White key " + note + ".");
    } else if (note === target) {
      advance(step + 1);
    } else {
      setHint("You chose " + note + ". " + lesson.clue[step - 1]);
    }
  }

  return (
    <div className="note-practice">
      <div className="study-line">
        <span className="study-label">{instrument} / {step === 0 ? "Explore" : step === 3 ? "Teach back" : "Practice"}</span>
        <small>{Math.max(0, step - 1)} of 2 found</small>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h3>{step === 0 ? "Find your landmarks" : step === 3 ? "You found both notes" : (step === 2 ? "D is right. Now find A." : "Find D.")}</h3>
        <p>{testing && hint ? hint : step === 0 ? lesson.guide : step === 3 ? lesson.prompt :
          violin ? "Choose a string. Numbers show positions from low to high, starting on the left." :
          "Choose a white key. Count from C on the left, or use the black keys as landmarks."}</p>
        {!testing && hint && <p>{hint}</p>}
      </div>
      <div className={violin ? "note-strings" : "note-keys"} role="group"
        aria-label={violin ? "Open violin strings from low to high" : "Seven white keys starting on C"}>
        {lesson.notes.map((note, index) => (
          <button key={note} ref={index === 0 ? first : undefined} type="button" onClick={() => pick(note)}
            aria-label={unit + " " + (index + 1) + (labels ? ", " + note : "")}
            data-found={(step > 1 && note === "D") || (step === 3 && note === "A")}>
            <span>{labels ? note : index + 1}</span>
          </button>
        ))}
      </div>
      {violin && <div className="study-line"><small>Low pitch</small><small>High pitch</small></div>}
      <div className="study-line note-actions">
        {step === 0 && <button className="button" onClick={() => advance(1)}>Practice without labels</button>}
        {testing && <button className="text-link" onClick={() => setShow(!show)}>{show ? "Hide notes" : "Show notes"}</button>}
        {step > 0 && <button className="text-link" onClick={() => advance(0)}>Start over</button>}
        {step === 3 && <a className="text-link" href="#teach-technique">Try teaching it</a>}
      </div>
      <small>Progress stays in this tab.</small>
      {violin && step === 3 && (
        <details className="violin-extension">
          <summary>Listen next · Dynamics and vibrato</summary>
          <ViolinDynamics later />
        </details>
      )}
    </div>
  );
}

export function InstrumentLesson() {
  const [instrument, setInstrument] = useState<Instrument>("Violin");
  const [followUp, setFollowUp] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const first = instrument === "Violin" && !followUp;
  useEffect(() => {
    try { setFollowUp(sessionStorage.getItem("violin-follow-up") === "yes"); } catch { /* Optional. */ }
  }, []);
  function changeLesson(value: boolean) {
    setFollowUp(value);
    try { sessionStorage.setItem("violin-follow-up", value ? "yes" : "no"); } catch { /* Optional. */ }
    title.current?.focus();
    title.current?.scrollIntoView({block: "start"});
  }
  return (
    <section className="instrument-lesson" aria-labelledby="lesson-heading">
      <div>
        <div className="study-label">Music foundations / Lesson {instrument === "Violin" && followUp ? "02" : "01"}</div>
        <h2 id="lesson-heading" ref={title} tabIndex={-1}>{first ? "Meet your violin" : "Find D and A"}</h2>
        <p>{first ? "Explore the open strings, get comfortable holding the violin and bow, then make soft and loud sounds." : "Learn two notes by sight, then teach a friend how to find them."}</p>
        <div className="study-picker" role="group" aria-label="Choose an instrument">
          {(["Violin", "Piano"] as const).map(name =>
            <button key={name} aria-pressed={instrument === name} onClick={() => setInstrument(name)}>{name}</button>)}
        </div>
        {instrument === "Violin" && followUp && <button className="text-link" onClick={() => changeLesson(false)}>Back to holding the violin</button>}
      </div>
      {first ? <FirstViolin next={() => changeLesson(true)} /> : <Practice key={instrument} instrument={instrument} />}
    </section>
  );
}
