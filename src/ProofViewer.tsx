import { useState } from "react";
import { Play, Expand } from "lucide-react";
import { Modal } from "./ui";
import type { Proof } from "./proof";

export function ProofViewer({
  proof,
  cover,
}: {
  proof: Proof;
  cover?: string;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="proof-viewer">
      <button
        type="button"
        className="proof-open"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setFailed(false);
        }}
      >
        <img src={cover ?? proof.poster} loading="lazy" alt="" />
        <span className="proof-open-label">
          {proof.video ? <Play size={18} /> : <Expand size={18} />}{" "}
          {proof.title}
        </span>
      </button>
      <p>{proof.description}</p>
      <p className="fine">{proof.source}</p>
      {open && (
        <Modal label={proof.title} onClose={() => setOpen(false)}>
          <h2>{proof.title}</h2>
          {proof.video && !failed ? (
            <video
              aria-label={proof.title}
              src={proof.video}
              poster={proof.poster}
              controls
              muted
              playsInline
              autoPlay
              onError={() => setFailed(true)}
            />
          ) : (
            <img src={cover ?? proof.poster} alt={proof.description} />
          )}
          <p>{proof.description}</p>
          <p className="fine">{proof.source}</p>
        </Modal>
      )}
    </div>
  );
}
