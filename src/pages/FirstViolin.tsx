import { ViolinDynamics } from "./ViolinDynamics";
import { useEffect, useRef, useState } from "react";

const strings = [
  { name: "G", hz: 196, position: "lowest" },
  { name: "D", hz: 293.66, position: "second lowest" },
  { name: "A", hz: 440, position: "second highest" },
  { name: "E", hz: 659.26, position: "highest" },
];

const steps = [
  "Get comfortable with your violin",
  "What does each string sound like?",
  "Find a soft bow hold",
  "Let go and try again",
  "Can you play softly and loudly?",
] as const;

export function FirstViolin({ next }: { next: () => void }) {
  const audio = useRef<AudioContext | null>(null);
  const [silent, setSilent] = useState(false);
  const [tried, setTried] = useState<number[]>([]);
  const [selected, select] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(0);

  useEffect(() => () => {
    void audio.current?.close();
    audio.current = null;
  }, []);

  function move(position: typeof step) {
    setStep(position);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  async function pluck(index: number) {
    select(index);
    setTried(previous => previous.includes(index) ? previous : [...previous, index]);
    try {
      const ctx = audio.current ??= new AudioContext();
      if (ctx.state !== "running") await ctx.resume();
      if (ctx !== audio.current) return;
      const tone = ctx.createOscillator();
      const level = ctx.createGain();
      tone.type = "triangle";
      tone.frequency.value = strings[index].hz;
      const now = ctx.currentTime;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(0.12, now + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      tone.connect(level).connect(ctx.destination);
      tone.start(now);
      tone.stop(now + 1.25);
      setSilent(false);
    } catch {
      setSilent(true);
    }
  }

  return (
    <div className="note-practice">
      <div className="study-label">Violin / 0{step + 1} of 05</div>
      <h3 ref={heading} tabIndex={-1}>{steps[step]}</h3>
      {step === 0 && (
        <>
          <p>Start with the violin on its own. We’ll pick up the bow after we explore the strings.</p>
          <ol className="violin-hold">
            <li><strong>Start with both feet on the floor.</strong> Let your shoulders drop. Hold the neck gently in your left hand and support the body with your right.</li>
            <li><strong>Bring the violin up to you.</strong> Rest it on your left collarbone with the scroll pointing out to your left. Keep supporting the neck.</li>
            <li><strong>Rest your jaw lightly on the chin rest.</strong> Keep your left thumb soft and your fingers off the strings. If you feel yourself squeezing, lower the violin and try again.</li>
          </ol>
          <p>Put it down, then bring it back up. What felt easier the second time?</p>
          <button className="button" onClick={() => move(1)}>Explore open strings</button>
        </>
      )}
      {step === 1 && (
        <>
          <p>An open string rings without a finger pressing it down. Keep supporting the neck. Use your right index finger to gently pluck one string over the end of the fingerboard.</p>
          <p>Try any string first. Let it ring, then try its neighbor. Which sounds higher?</p>
          <small>Tap a string below to hear a reference tone.</small>
          <div className="note-strings" role="group" aria-label="Open violin strings from low to high">
            {strings.map(({name}, index) => (
              <button key={name} onClick={() => void pluck(index)} aria-label={"Play open " + name}
                data-found={tried.includes(index)}><span>{name}</span></button>
            ))}
          </div>
          <div className="study-line"><small>Low pitch</small><small>High pitch</small></div>
          <p role="status">{selected === null ? "Pick a string to explore." :
            strings[selected].name + " is the " + strings[selected].position + " of the four strings. " + tried.length + " of 4 explored."}
            {silent && " Audio unavailable. Follow along on your violin."}</p>
          <h3>Make it your own</h3>
          <p>Pick your favorite string. Pluck it softly, then a little louder. What changed? Can you make a sound that reminds you of a raindrop?</p>
          <div className="study-line note-actions">
            <button className="text-link" onClick={() => move(0)}>Review the violin hold</button>
            <button className="button" onClick={() => move(2)}>Try the bow hold</button>
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <p>Set the violin in its case. Read these steps first so you can give the bow both hands. Take your time. A new bow hold can feel strange at first.</p>
          <p>Support the middle of the stick with your left hand. Find the frog, the block near the end where your right hand goes.</p>
          <ol className="violin-hold">
            <li><strong>Curve your right thumb.</strong> Rest its tip under the stick where the grip meets the frog. Keep a little bend in the thumb.</li>
            <li><strong>Let your fingers drape.</strong> Curve your middle finger over the stick across from your thumb. Let your index and ring fingers settle around it.</li>
            <li><strong>Round your pinky.</strong> Rest its tip lightly on top of the stick near the end. Keep supporting the bow with your left hand while you find that curve.</li>
          </ol>
          <p>Notice how much you’re squeezing. Can you soften your grip a little? Set the bow down before moving on.</p>
          <div className="study-line note-actions">
            <button className="text-link" onClick={() => move(1)}>Back to open strings</button>
            <button className="button" onClick={() => move(3)}>Take a break and retry</button>
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <p>With the bow down, gently open and close your right hand. Let your fingers hang in their natural curve.</p>
          <h3>One thing at a time</h3>
          <p>Pick up the bow with your left hand supporting the middle again. This time, focus on just one thing. Is your thumb still bent? Are your fingers relaxed? Is your pinky round?</p>
          <p>Put the bow down. Which part felt easier this time? Which would you like to try again?</p>
          <p>When your hand feels ready, try making your first sound with the bow.</p>
          <div className="study-line note-actions">
            <button className="text-link" onClick={() => move(2)}>Practice the hold again</button>
            <button className="button" onClick={() => move(4)}>Try soft and loud</button>
          </div>
        </>
      )}
      {step === 4 && (
        <>
          <ViolinDynamics />
          <h3>Your turn on the open D string</h3>
          <ol className="violin-hold">
            <li><strong>Find one clear sound.</strong> Keep your left fingers off the strings. Rest the middle of the bow hair on D, between the bridge and fingerboard. Draw a short stroke parallel to the bridge.</li>
            <li><strong>Try a soft sound.</strong> Keep your thumb and pinky curved. Let the bow glide lightly. Can you make a sound just for yourself?</li>
            <li><strong>Play a little louder.</strong> Use more bow in the same amount of time. Keep your hand relaxed. If the sound gets scratchy, ease up and try again.</li>
          </ol>
          <p>Play a sound for someone across the room, then one for a friend right beside you. Can they tell which is which with their eyes closed?</p>
          <div className="study-line note-actions">
            <button className="text-link" onClick={() => move(2)}>Review the bow hold</button>
            <button className="button" onClick={next}>Next, find D and A</button>
          </div>
        </>
      )}
    </div>
  );
}
