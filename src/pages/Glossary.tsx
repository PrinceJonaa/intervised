import { useState } from "react";
import { Link } from "react-router";
import {
  AudioLines,
  SlidersHorizontal,
  Headphones,
  Monitor,
  Server,
  Globe,
  Camera,
  Film,
  Image,
  ArrowRight,
} from "lucide-react";
import type { Division } from "../model";

const terms = {
  Systems: [
    [
      "API",
      "An agreed way for software to ask another system for information or an action.",
      "Website",
      "Ask for songs",
      "Release list",
    ],
    [
      "MCP",
      "A common way for AI apps to discover and use approved tools and data.",
      "AI assistant",
      "Read calendar",
      "Free slots",
    ],
    [
      "Webhook",
      "A message one system sends to another when something happens.",
      "Payment",
      "Notify site",
      "Paid order",
    ],
    [
      "Database",
      "Organized records a program can store, find and update.",
      "Inquiry",
      "Save record",
      "Client list",
    ],
    [
      "Authentication",
      "Checking who is signing in. Permissions decide what they can do next.",
      "Sign-in",
      "Verify identity",
      "Session",
    ],
    [
      "Automation",
      "A rule that runs steps when a chosen event happens.",
      "New order",
      "Send notice",
      "Studio inbox",
    ],
    [
      "Endpoint",
      "One specific place to send an API request. A second action may need a different endpoint.",
      "Website",
      "Get latest",
      "Song title",
    ],
    [
      "Server",
      "A program or computer that answers requests from other devices.",
      "Browser",
      "Request page",
      "Page data",
    ],
  ],
  Web: [
    [
      "Hosting",
      "A service that keeps your website files available online.",
      "Site files",
      "Web host",
      "Live site",
    ],
    [
      "Deployment",
      "Publishing a version of your project to a place people can use it.",
      "Edited site",
      "Publish",
      "New version",
    ],
    [
      "DNS",
      "The system that tells browsers and mail services where a domain points.",
      "Domain",
      "Look up",
      "Address",
    ],
    [
      "Responsive layout",
      "A design that rearranges content to fit the available space.",
      "Wide screen",
      "Resize",
      "Phone view",
    ],
    [
      "SEO",
      "Helping search engines understand a page. Rankings also depend on other factors.",
      "Page title",
      "Index page",
      "Search result",
    ],
  ],
  Audio: [
    [
      "EQ",
      "Changing the level of selected frequencies to shape tone.",
      "Vocal",
      "Cut lows",
      "Less rumble",
    ],
    [
      "Compression",
      "Reducing the difference between loud and quiet moments.",
      "Loud peaks",
      "Reduce gain",
      "Even vocal",
    ],
    [
      "Mastering",
      "The final preparation of a finished mix for release.",
      "Stereo mix",
      "Final checks",
      "Release file",
    ],
    [
      "Stems",
      "Separate exports of groups of sounds. A drum stem can contain several microphones.",
      "Drum tracks",
      "Group",
      "Drum file",
    ],
    [
      "Gain staging",
      "Setting levels at each step so the signal stays clear.",
      "Microphone",
      "Set gain",
      "Clean take",
    ],
    [
      "LUFS",
      "A unit for measuring perceived loudness. Matching loudness helps you judge tone fairly.",
      "Two mixes",
      "Match level",
      "Compare",
    ],
    [
      "Sample rate",
      "How many times per second a digital system measures the sound wave.",
      "Sound",
      "48 kHz",
      "48,000/sec",
    ],
    [
      "Reverb",
      "Reflected sound that gives a recording a sense of space.",
      "Dry vocal",
      "Add room",
      "Depth",
    ],
    [
      "Phase",
      "How wave cycles line up. Misaligned recordings can cancel parts of the sound.",
      "Two mics",
      "Align takes",
      "Fuller tone",
    ],
  ],
  Visuals: [
    [
      "Color grading",
      "Adjusting color and contrast to give footage a consistent mood.",
      "Raw shot",
      "Warm tones",
      "Final look",
    ],
    [
      "LUT",
      "A saved table that maps input colors to output colors. It still needs suitable footage.",
      "Flat colors",
      "Map tones",
      "New colors",
    ],
    [
      "Bitrate",
      "The amount of data used each second of a video or audio file.",
      "Video",
      "Encode",
      "File size",
    ],
    [
      "Frame rate",
      "How many still images appear each second.",
      "Motion",
      "24 fps",
      "24 frames",
    ],
    [
      "Masking",
      "Selecting part of an image so an edit affects only that area.",
      "Portrait",
      "Select sky",
      "Darker sky",
    ],
    [
      "Composition",
      "Arranging subjects and empty space to guide attention.",
      "Scene",
      "Frame shot",
      "Focal point",
    ],
    [
      "Dynamic range",
      "The span of detail captured between shadows and highlights.",
      "Scene",
      "Exposure",
      "Detail",
    ],
    [
      "Rendering",
      "Turning project layers and effects into a finished image or video.",
      "Timeline",
      "Export",
      "Movie",
    ],
    [
      "Color space",
      "A system that defines how image values represent colors.",
      "Source",
      "Convert",
      "Display",
    ],
  ],
};
const icons = {
  Systems: [Monitor, Server, Globe],
  Web: [Monitor, Server, Globe],
  Visuals: [Camera, Film, Image],
  Audio: [AudioLines, SlidersHorizontal, Headphones],
};
const defaults: Record<string, string> = {
  mcp: "MCP",
  database: "Database",
  auth: "Authentication",
  payments: "Webhook",
  automation: "Automation",
  dns: "DNS",
  deploy: "Deployment",
  mobile: "Responsive layout",
  responsive: "Responsive layout",
  seo: "SEO",
  master: "Mastering",
};
export function Glossary({
  division,
  item = "",
}: {
  division: Division;
  item?: string;
}) {
  const list = terms[division];
  const [selected, select] = useState(defaults[item] || list[0][0]);
  const [name, definition, ...steps] =
    list.find((t) => t[0] === selected) || list[0];
  return (
    <details className="dictionary">
      <summary>Visual glossary · {division}</summary>
      <label>
        Choose a term
        <select value={name} onChange={(e) => select(e.target.value)}>
          {list.map(([key]) => (
            <option key={key}>{key}</option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        <p>{definition}</p>
        <div className="term-flow" key={name}>
          {steps.map((word, i) => {
            const Icon = icons[division][i];
            return (
              <span key={word}>
                <Icon aria-hidden="true" />
                {word}
                {i < 2 && <ArrowRight aria-hidden="true" />}
              </span>
            );
          })}
        </div>
      </div>
      {["API", "Endpoint", "Webhook"].includes(name) && (
        <Link className="text-link" to="/academy?lesson=api">
          Explore the API lesson
        </Link>
      )}
    </details>
  );
}
