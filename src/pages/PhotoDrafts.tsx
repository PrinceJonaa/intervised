import { useState, type FormEvent } from "react";
type Draft = {
  checksum: string;
  title: string;
  alt: string;
  state: string;
  decision?: string;
  bytes: number;
};
async function encode(image: ImageBitmap, max: number, quality: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject()),
      "image/jpeg",
      quality,
    ),
  );
}
function post(body: FormData | object, progress: (s: string) => void) {
  return new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media");
    xhr.responseType = "blob";
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && body instanceof FormData)
        progress("Uploading " + Math.round((100 * e.loaded) / e.total) + "%");
    };
    xhr.onerror = xhr.ontimeout = () =>
      reject(Error("Connection interrupted. Retry the upload."));
    xhr.onload = () => {
      if (xhr.status === 200) resolve(xhr.response);
      else
        reject(
          Error(
            xhr.status === 403
              ? "Sign in again."
              : xhr.status === 413
                ? "Choose a smaller photo."
                : "Media unavailable. Retry later.",
          ),
        );
    };
    if (body instanceof FormData) xhr.send(body);
    else {
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.send(JSON.stringify(body));
    }
  });
}
export function PhotoDrafts() {
  const [rows, set] = useState<Draft[]>([]),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [preview, show] = useState({ id: "", src: "" });
  async function run(action: string, id?: string, form?: HTMLFormElement) {
    wait(true);
    show({ id: "", src: "" });
    say("Loading…");
    try {
      let body: object = { action, checksum: id };
      if (form) {
        const data = new FormData(form),
          file = data.get("original") as File;
        if (
          !file.size ||
          file.size > 12582912 ||
          !["image/jpeg", "image/png"].includes(file.type)
        )
          throw Error("Choose a JPEG or PNG up to 12 MiB.");
        say("Preparing previews…");
        const image = await createImageBitmap(file);
        try {
          data.set("preview", await encode(image, 1280, 0.78), "preview.jpg");
          data.set("thumbnail", await encode(image, 320, 0.7), "thumbnail.jpg");
        } finally {
          image.close();
        }
        data.set(
          "checksum",
          Array.from(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
            ),
            (b) => b.toString(16).padStart(2, "0"),
          ).join(""),
        );
        body = data;
      }
      const result = await post(body, say);
      if (action === "preview") {
        const reader = new FileReader();
        const src = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(result);
        });
        show({ id: id!, src });
        say("");
        return;
      }
      const data = JSON.parse(await result.text());
      set(data.items);
      form?.reset();
      say(
        form
          ? "Saved privately. Duplicate photos keep their existing details."
          : data.items.length + " private photos.",
      );
    } catch (e) {
      set([]);
      say(
        e instanceof Error
          ? e.message
          : "Unable to prepare photo. Please retry.",
      );
    } finally {
      wait(false);
    }
  }
  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void run("upload", undefined, e.currentTarget);
  }
  return (
    <section>
      <h3>Private photos</h3>
      <p>
        JPEG or PNG up to 12 MiB. Upload only photos you have permission to
        share with the studio. Review requests stay private.
      </p>
      <form onSubmit={upload}>
        <label>
          Photo
          <input
            style={{ maxWidth: "100%", minWidth: 0 }}
            name="original"
            required
            type="file"
            accept="image/jpeg,image/png"
          />
        </label>
        <label>
          Photo title
          <input name="title" required maxLength={120} pattern=".*\S.*" />
        </label>
        <label>
          Image description
          <textarea name="alt" required maxLength={500} />
        </label>
        <button disabled={busy} className="button">
          Save private photo
        </button>
      </form>
      <p role="status">{msg}</p>
      <button className="button" disabled={busy} onClick={() => run("list")}>
        Load my photos
      </button>
      {rows.map((d) => (
        <article key={d.checksum} className="rule">
          <h3>{d.title}</h3>
          <p>
            {d.state === "draft"
              ? "Private draft"
              : "Review · " + (d.decision || "requested")}{" "}
            · {Math.ceil(d.bytes / 1024)} KB
          </p>
          {preview.id === d.checksum && (
            <img className="wide" src={preview.src} alt={d.alt} />
          )}
          <p>
            <button
              className="button"
              disabled={busy}
              onClick={() => run("preview", d.checksum)}
            >
              Preview photo
            </button>
          </p>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              run(d.state === "draft" ? "request" : "withdraw", d.checksum)
            }
          >
            {d.state === "draft"
              ? "Request portfolio review"
              : "Withdraw request"}
          </button>
        </article>
      ))}
    </section>
  );
}
