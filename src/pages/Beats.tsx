import { TrackWave, useRadio } from "../Radio";
import { Download, Headphones, Pause, Play } from "lucide-react";
import { Link } from "react-router";
import { Kicker } from "../ui";
import { useParams } from "react-router";
import { Missing } from "../ui";
import { packs, type Pack } from "../beat-pack";

export default function Beats() {
  const { slug } = useParams();
  const pack = packs.find((p) => p.slug === slug);
  return pack ? <Release key={slug} beatPack={pack} /> : <Missing />;
}
function Release({ beatPack }: { beatPack: Pack }) {
  const { id, playing, play, open } = useRadio();
  const selected = beatPack.tracks.findIndex(
    (t) => beatPack.slug + "/" + t.slug === id,
  );
  function playTrack(index: number) {
    play(beatPack.slug + "/" + beatPack.tracks[index].slug);
  }
  return (
    <div className="wrap page release-room">
      <Link className="text-link" to="/catalog/beats">
        All beat packs
      </Link>
      <div className="beat-layout">
        <div className="beat-info">
          <Kicker>Instrumentals</Kicker>
          <h1>{beatPack.name}</h1>
          <p className="lead">
            {beatPack.tracks.length} beats to play on the site or download as
            MP3s.
          </p>
          <a
            className="button"
            href={beatPack.zip}
            download={beatPack.name + " - MP3 Pack.zip"}
          >
            Download full pack <Download size={18} />
          </a>
          <p className="fine">
            <Link
              to={
                "/contact?topic=" +
                encodeURIComponent(beatPack.name + " beat licensing")
              }
            >
              Ask about licensing
            </Link>
          </p>
        </div>
        <div className="beat-art">
          <img src={beatPack.artwork} alt="" />
          <div className="beat-art-label">
            <Headphones aria-hidden="true" />
            <strong>{beatPack.name}</strong>
          </div>
        </div>
      </div>
      <section className="beat-tracks" aria-label={beatPack.name + " tracks"}>
        <h2>Tracklist</h2>
        <ol>
          {beatPack.tracks.map((track, index) => {
            const active = selected === index && playing;
            return (
              <li
                key={track.slug}
                className={selected === index ? "active-track" : ""}
              >
                <button
                  className="circle"
                  type="button"
                  aria-label={(active ? "Pause " : "Play ") + track.title}
                  onClick={() => void playTrack(index)}
                >
                  {active ? <Pause size={19} /> : <Play size={19} />}
                </button>
                <div>
                  <h3>{track.title}</h3>
                  <span>
                    {track.bpm} BPM · {track.key}
                  </span>
                </div>
                <a
                  className="track-download"
                  href={"/beats/" + track.slug + ".mp3"}
                  download={track.title + ".mp3"}
                  aria-label={"Download " + track.title + " MP3"}
                >
                  <Download size={19} /> <span>MP3</span>
                </a>
                <div className="track-shape">
                  <TrackWave song={beatPack.slug + "/" + track.slug} />
                </div>
              </li>
            );
          })}
        </ol>
        <button className="text-link" onClick={open}>
          Open radio queue
        </button>
      </section>
    </div>
  );
}
