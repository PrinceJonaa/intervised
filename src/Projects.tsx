import { Link } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { featuredProjects } from "./portfolio";
export function Projects() {
  return (
    <div className="client-projects">
      {featuredProjects.map((project) => (
        <Link
          key={project.slug}
          to={"/work/" + project.slug}
          className="project-link"
        >
          <div>
            <small>{project.type}</small>
            <h3>{project.title}</h3>
            <p>{project.description}</p>
          </div>
          <ArrowUpRight aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
