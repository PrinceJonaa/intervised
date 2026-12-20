import { useEffect, useState } from "react";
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
        <Releases />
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

function Releases() {
  const [feed, set] = useState<{
    images: { id: string; alt: string; title: string }[];
    posts: { slug: string; kind: string; title: string; body: string }[];
  }>();
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/releases", { cache: "no-store", signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.images) && Array.isArray(data?.posts))
          set(data);
      })
      .catch(() => {});
    return () => stop.abort();
  }, []);
  if (!feed) return null;
  return (
    <>
      {feed.posts.map((x) => (
        <article
          key={x.slug}
          className="rule"
          style={{ overflowWrap: "anywhere" }}
        >
          <Kicker>{x.kind}</Kicker>
          <h2>{x.title}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{x.body}</p>
        </article>
      ))}
      {feed.images.map((x) => (
        <figure key={x.id}>
          <img
            className="wide"
            loading="lazy"
            alt={x.alt}
            src={"/api/releases?image=" + encodeURIComponent(x.id)}
          />
          <figcaption>{x.title}</figcaption>
        </figure>
      ))}
    </>
  );
}
