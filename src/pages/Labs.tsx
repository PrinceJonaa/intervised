import { Capture } from "./Notebook";
import { Link, useSearchParams } from "react-router";
import {
  Cable,
  Workflow,
  Bot,
  PanelsTopLeft,
  AudioLines,
  Aperture,
  BriefcaseBusiness,
} from "lucide-react";
import { labs, allScenes } from "../labs";
import { lessonPath } from "../learningModel";
import { mark, useLibrary } from "../learningStore";
import { Experiment } from "./Experiment";
import { VisualLesson } from "./VisualLesson";
import { LearnNav } from "./MyLearning";

export default function Labs() {
  const [q] = useSearchParams();
  const lab = labs.find((l) => l.id === q.get("lab"));
  const { library, paused, scope } = useLibrary();
  const setting = Number(q.get("setting"));
  return (
    <div className="wrap page learn-page">
      <LearnNav />
      <h1>{lab?.title || "Practice labs"}</h1>
      {lab ? (
        <VisualLesson
          key={lab.id}
          id={lab.id}
          title={lab.title}
          scenes={lab.sections}
        >
          {(step, go) => {
            const scene = allScenes.find(
              (s) => s.id === lab.id && s.index === step,
            )!;
            const tried = !!((library[lab.id]?.tried || 0) & (1 << step));
            return (
              <>
                {" "}
                <label className="lab-jump">
                  Experiment
                  <select
                    value={step}
                    onChange={(event) => go(Number(event.target.value))}
                  >
                    {lab.sections.map((name, i) => (
                      <option value={i} key={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <Experiment
                  key={scene.key}
                  scene={scene}
                  initial={
                    Number(q.get("section")) === step &&
                    [1, 2].includes(setting)
                      ? setting
                      : 0
                  }
                  onTry={() => {
                    if (!paused && !tried) mark(lab.id, step, "tried");
                  }}
                >
                  {(value) => (
                    <>
                      <details>
                        <summary>Try a challenge</summary>
                        <p>
                          Predict what changes between “
                          {scene.info[2].split("|")[0]}” and “
                          {scene.info[4].split("|")[0]}”. Test both. Where would
                          this difference matter in your next project?
                        </p>
                      </details>
                      <Capture
                        lesson={lab.id}
                        section={step}
                        scope={scope}
                        setting={value}
                      />
                    </>
                  )}
                </Experiment>
              </>
            );
          }}
        </VisualLesson>
      ) : (
        <>
          <p>
            Pick an experiment. Move the slider, compare the result and take a
            challenge if you like. Anyone can practice here.
          </p>
          <div className="lab-index">
            {labs.map(({ id, title, sections }, i) => {
              const Icon = [
                Cable,
                Workflow,
                Bot,
                PanelsTopLeft,
                AudioLines,
                Aperture,
                BriefcaseBusiness,
              ][i];
              return (
                <article key={id}>
                  <Link to={lessonPath(id, library[id]?.at)}>
                    <Icon aria-hidden="true" />
                    {title}
                  </Link>
                  <p>{sections.join(" · ")}</p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
