import { ProofViewer } from "./ProofViewer";
import { useNear } from "./useNear";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { featuredProjects } from "./portfolio";
import { projectProof } from "./proof";

export function Projects() {
  const { root: group, ready } = useNear(true, 0);
  const [visible, setVisible] = useState<string[]>([]);
  const [eligible, setEligible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [preferred, setPreferred] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
      }
    ).connection;
    const update = () =>
      setEligible(
        !document.hidden &&
          !preference.matches &&
          !connection?.saveData &&
          !document.querySelector("dialog[open]"),
      );
    update();
    preference.addEventListener("change", update);
    connection?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    const dialogs = new MutationObserver(update);
    dialogs.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    if (!("IntersectionObserver" in window)) {
      dialogs.disconnect();
      preference.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      return;
    }
    const entries = new Map<string, number>();
    const observer = new IntersectionObserver(
      (changes) => {
        for (const entry of changes)
          entries.set(
            (entry.target as HTMLElement).dataset.project!,
            entry.intersectionRatio,
          );
        setVisible(
          [...entries]
            .filter(([, ratio]) => ratio >= 0.6)
            .sort((a, b) => b[1] - a[1])
            .map(([slug]) => slug),
        );
      },
      { threshold: [0, 0.6, 1] },
    );
    group.current
      ?.querySelectorAll("[data-project]")
      .forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      dialogs.disconnect();
      preference.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const candidate =
    eligible && !paused
      ? preferred && visible.includes(preferred)
        ? preferred
        : (visible.find((slug) => projectProof[slug]?.video) ?? null)
      : null;
  useEffect(() => {
    const timer = window.setTimeout(
      () => setActive(candidate),
      candidate ? 700 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [candidate]);
  const preview = active === candidate ? active : null;
  return (
    <div className="client-projects" ref={group}>
      {featuredProjects.map((project) => {
        const proof = projectProof[project.slug];
        const playing = preview === project.slug;
        return (
          <div
            className="project-shell"
            key={project.slug}
            data-project={project.slug}
          >
            <Link
              to={"/work/" + project.slug}
              className={"project-link" + (proof ? " has-proof" : "")}
              onMouseEnter={() => setPreferred(project.slug)}
              onFocus={() => setPreferred(project.slug)}
            >
              {proof && (
                <div aria-hidden="true" className="project-proof-background">
                  <img
                    src={ready ? proof.poster : undefined}
                    alt=""
                    loading="lazy"
                  />
                  {playing && proof.video && (
                    <video
                      src={proof.video}
                      muted
                      autoPlay
                      playsInline
                      loop
                      preload="none"
                      onError={() => setPaused(true)}
                    />
                  )}
                </div>
              )}
              <div>
                <small>{project.type}</small>
                <h3>{project.title}</h3>
                <p>{project.description}</p>
              </div>
              <ArrowUpRight
                aria-hidden="true"
                className={
                  eligible && proof?.video ? "proof-arrow-replaced" : undefined
                }
              />
            </Link>
            {proof && (
              <div className="project-actions">
                <ProofViewer proof={proof} compact={project.title} />
                <Link
                  to={"/work/" + project.slug}
                  aria-label={"Case study for " + project.title}
                >
                  Case study <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}
            {eligible && proof?.video && (
              <button
                type="button"
                className="card-preview-toggle"
                aria-label={
                  (playing ? "Pause" : "Play") +
                  " " +
                  project.title +
                  " preview"
                }
                onClick={() => {
                  if (playing) {
                    setPaused(true);
                    setActive(null);
                  } else {
                    setPaused(false);
                    setPreferred(project.slug);
                  }
                }}
              >
                {playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
