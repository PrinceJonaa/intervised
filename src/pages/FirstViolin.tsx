import { useEffect, useRef, useState } from "react";

const strings = [
  { name: "G", hz: 196, position: "lowest" },
  { name: "D", hz: 293.66, position: "second lowest" },
  { name: "A", hz: 440, position: "second highest" },
  { name: "E", hz: 659.26, position: "highest" },
];

export function FirstViolin({ next }: { next: () => void }) {
  const audio = useRef<AudioContext | null>(null);
  const [silent, setSilent] = useState(false);
  const [tried, setTried] = useState<number[]>([]);
  const [selected, select] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [exploring, explore] = useState(false);

  useEffect(() => () => {
    void audio.current?.close();
    audio.current = null;
  }, []);

  function move(open: boolean) {
    explore(open);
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
      <div className="study-label">Violin / {exploring ? "02 of 02" : "01 of 02"}</div>
      <h3 ref={heading} tabIndex={-1}>{exploring ? "What does each string sound like?" : "Get comfortable with your violin"}</h3>
      {!exploring ? (
        <>
          <p>Leave the bow in its case for now. Try this sitting or standing.</p>
          <ol className="violin-hold">
            <li><strong>Start with both feet on the floor.</strong> Let your shoulders drop. Hold the neck gently in your left hand and support the body with your right.</li>
            <li><strong>Bring the violin up to you.</strong> Rest it on your left collarbone with the scroll pointing out to your left. Keep supporting the neck.</li>
            <li><strong>Rest your jaw lightly on the chin rest.</strong> Keep your left thumb soft and your fingers off the strings. If you feel yourself squeezing, lower the violin and try again.</li>
          </ol>
          <p>Put it down, then bring it back up. What felt easier the second time?</p>
          <button className="button" onClick={() => move(true)}>Explore open strings</button>
        </>
      ) : (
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
            <button className="text-link" onClick={() => move(false)}>Review the hold</button>
            <button className="button" onClick={next}>Next, find D and A</button>
          </div>
        </>
      )}
    </div>
  );
}
