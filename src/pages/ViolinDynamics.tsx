import { useEffect, useRef, useState } from "react";

const soft = 0.035;
const loud = 0.14;
const examples = {
  Soft: [soft, soft, "A quiet D. Listen for how gently it starts."],
  Loud: [loud, loud, "A stronger D. The note stayed the same."],
  Crescendo: [soft, loud, "The sound grows from soft to loud."],
  Decrescendo: [loud, soft, "The sound fades from loud to soft."],
  Steady: [0.08, 0.08, "The pitch and volume stay steady."],
  Vibrato: [0.08, 0.08, "The pitch moves slightly back and forth while the volume stays steady."],
} as const;
type Example = keyof typeof examples;

export function ViolinDynamics({ later = false }: { later?: boolean }) {
  const context = useRef<AudioContext | null>(null);
  const active = useRef<OscillatorNode | null>(null);
  const request = useRef(0);
  const [feedback, setFeedback] = useState("");
  const options: Example[] = later ? ["Crescendo", "Decrescendo", "Steady", "Vibrato"] : ["Soft", "Loud"];

  function stop() {
    request.current++;
    active.current?.stop();
    active.current = null;
  }

  useEffect(() => () => {
    stop();
    void context.current?.close();
    context.current = null;
  }, []);

  async function play(name: Example) {
    stop();
    const id = request.current;
    const [start, end, description] = examples[name];
    try {
      const ctx = context.current ??= new AudioContext();
      if (ctx.state !== "running") await ctx.resume();
      if (request.current !== id) return;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const length = later ? 2.4 : 1.4;
      tone.type = "triangle";
      tone.frequency.value = 293.66;
      if (name === "Vibrato") {
        const pitch = ctx.createOscillator();
        const depth = ctx.createGain();
        pitch.frequency.value = 5;
        depth.gain.value = 23;
        pitch.connect(depth).connect(tone.detune);
        pitch.start(now);
        pitch.stop(now + length);
        tone.onended = () => pitch.disconnect();
      }
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(start, now + 0.08);
      gain.gain.linearRampToValueAtTime(end, now + length - 0.12);
      gain.gain.linearRampToValueAtTime(0, now + length);
      tone.connect(gain).connect(ctx.destination);
      active.current = tone;
      tone.start(now);
      tone.stop(now + length);
      setFeedback(description);
    } catch {
      if (request.current === id) setFeedback("Audio unavailable. " + description);
    }
  }

  return (
    <div className="violin-dynamics">
      {later ? (
        <>
          <h3>Listen for two kinds of change</h3>
          <p>Musicians call soft <em>piano</em> and loud <em>forte</em>. A crescendo gets gradually louder. A decrescendo gets gradually softer. Try both on one open string.</p>
          <p>Now compare Steady and Vibrato. Listen for a small movement in pitch. Violinists usually make vibrato with a finger on the string. For now, just listen.</p>
        </>
      ) : (
        <p>Listen to the same D twice. Try Soft first, then Loud. What changed? Musicians call changes in loudness <strong>dynamics</strong>.</p>
      )}
      <small>Synthesized examples · Set a comfortable volume</small>
      <div className="study-picker" role="group" aria-label="Compare sounds">
        {options.map(name => <button key={name} onClick={() => void play(name)}>{name}</button>)}
      </div>
      <p role="status">{feedback}</p>
    </div>
  );
}
