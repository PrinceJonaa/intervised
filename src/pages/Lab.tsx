import { FilterBench } from "./FilterBench";
import { Knowledge } from "./Knowledge";
import { Link, useParams } from "react-router";
import { Back, Kicker, Missing } from "../ui";
export default function Lab() {
  const { slug } = useParams();
  if (slug && slug !== "signal-room") return <Missing />;
  return (
    <div className="wrap page narrow lab-home">
      <Back to="/">Return to studio</Back>
      <Kicker>Intervised Lab</Kicker>
      <h1>From question to experiment</h1>
      <p className="lead">Try the listening experiment or <a className="text-link" href="#methods">browse all eight methods</a>.</p>
      <FilterBench />
      <nav className="division-paths" aria-label="Lab pathways">
        <a href="#methods"><strong>Methods library</strong><span>Find a practical starting point.</span></a>
        <Link to="/academy/workspace?view=Lab"><strong>Project experiments</strong><span>Record comparisons with authorized access.</span></Link>
        <Link to="/systems"><strong>Studio applications</strong><span>Explore SoundCraft and other systems.</span></Link>
      </nav>
      <section id="methods"><Knowledge featured /></section>
      <nav className="division-paths" aria-label="Continue from Lab"><Link to="/academy"><strong>Practice a capability</strong><span>Academy learning tracks</span></Link></nav>
    </div>
  );
}
