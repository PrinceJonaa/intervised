import { Reviewer } from "../Reviewer";
import { Link, useLocation } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { Gallery } from "../Photos";
import { beatPack } from "../beat-pack";
import { Button, Kicker } from "../ui";

const catalogItems = [
  {
    slug: "step-dad",
    title: beatPack.name,
    image: beatPack.artwork,
    description: "Five instrumentals · MP3 pack",
  },
];

const systems = [
  {
    name: "Signal Room",
    description: "Build and play an eight-step rhythm using your device.",
    path: "/lab/signal-room",
    action: "Launch instrument",
  },
  {
    name: "Service finder",
    description: "Find the right service and scope for your project.",
    path: "/services",
    action: "Find a service",
  },
];

export default function PublicDestinations() {
  const { pathname, search } = useLocation();
  if (pathname === "/photography")
    return (
      <div className="wrap page">
        <Gallery editorial />
      </div>
    );
  if (pathname === "/catalog" || pathname === "/catalog/beats")
    return (
      <div className="wrap page">
        <Kicker>Intervised catalog</Kicker>
        <h1>{pathname === "/catalog/beats" ? "Beat packs" : "Catalog"}</h1>
        <p className="lead">Explore available music and creative releases.</p>
        {pathname === "/catalog" ? (
          <h2>
            <Link to="/catalog/beats">
              Beat packs <ArrowUpRight size={18} />
            </Link>
          </h2>
        ) : (
          <Link className="text-link" to="/catalog">
            All catalog releases
          </Link>
        )}
        <div className="destination-grid">
          {catalogItems.map((item) => (
            <Link
              className="destination-card"
              key={item.slug}
              to={"/catalog/product/" + item.slug}
            >
              <img loading="lazy" src={item.image} alt="" />
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <span className="text-link">
                  Listen and explore <ArrowUpRight />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  if (pathname === "/systems")
    return (
      <div className="wrap page">
        <Kicker>Functional tools</Kicker>
        <h1>Systems</h1>
        <p className="lead">Explore the applications you can use today.</p>
        <div className="destination-grid">
          {systems.map((tool) => (
            <article className="panel destination-panel" key={tool.path}>
              <h2>{tool.name}</h2>
              <p>{tool.description}</p>
              <Button to={tool.path}>{tool.action}</Button>
            </article>
          ))}
        </div>
      </div>
    );
  if (pathname === "/account" && new URLSearchParams(search).has("reviews"))
    return <Reviewer />;
  if (pathname === "/account")
    return (
      <div className="wrap page">
        <Kicker>Member access</Kicker>
        <h1>Account</h1>
        <p className="lead">
          Online member access is not available yet. If you have an active
          project or need help with your files, contact the studio.
        </p>
        <Button to="/contact?topic=Project%20support">
          Get project support
        </Button>
      </div>
    );
  return (
    <div className="wrap page">
      <Kicker>Intervised</Kicker>
      <h1>Work with us</h1>
      <p className="lead">
        Find the right way to create, collaborate or learn with Intervised.
      </p>
      <div className="destination-grid">
        {[
          [
            "Commission a project",
            "Recording, photography, film, websites and custom systems.",
            "/services",
          ],
          [
            "Collaborate",
            "Tell us about your creative or technical project.",
            "/request/custom",
          ],
          [
            "Learn and contribute",
            "Explore practical projects and learning with the Academy.",
            "/academy",
          ],
          [
            "Independent partnership",
            "Discuss a partnership with the studio.",
            "/contact?topic=Partnership",
          ],
        ].map(([title, description, to]) => (
          <article className="panel destination-panel" key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
            <Button to={to}>{title}</Button>
          </article>
        ))}
      </div>
    </div>
  );
}
