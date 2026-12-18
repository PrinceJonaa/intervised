import { ArrowUpRight } from "lucide-react";
import articles from "../articles.json" with { type: "json" };
import { Link, useParams } from "react-router";
import Markdown from "react-markdown";
import { Back, Kicker, Missing } from "../ui";
export default function Journal() {
  const { slug } = useParams();
  const entries = slug
    ? articles.filter((article) => article.slug === slug)
    : articles;
  if (!entries.length) return <Missing />;
  if (!slug)
    return (
      <div className="wrap page narrow">
        <Kicker>Studio writing</Kicker>
        <h1>Journal</h1>
        <p>Essays on sound, technology and faith.</p>
        {entries.map((post, i) => (
          <Link
            key={post.slug}
            className="stack rule"
            to={"/journal/" + post.slug}
          >
            <img
              alt=""
              className="wide"
              src={
                i % 2
                  ? "/photos/session-detail-small.webp"
                  : "/photos/violin-detail-small.webp"
              }
            />
            <Kicker>
              {post.author_name} / {post.published_at.slice(0, 10)}
            </Kicker>
            <h2>
              {post.title} <ArrowUpRight size="0.88em" />
            </h2>
            <p>{post.excerpt}</p>
          </Link>
        ))}
      </div>
    );
  const post = entries[0];
  return (
    <article className="wrap narrow page prose">
      <Back to="/journal">Journal</Back>
      <Kicker>
        {post.author_name} / {post.published_at.slice(0, 10)}
      </Kicker>
      <h1>{post.title}</h1>
      <Markdown skipHtml disallowedElements={["img"]} components={{ h1: "h2" }}>
        {post.content}
      </Markdown>
      <Back to="/journal">Journal</Back>
    </article>
  );
}
