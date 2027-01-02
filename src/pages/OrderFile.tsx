import { useState } from "react";
export function OrderFile({ id, token }: { id: string; token?: string }) {
  const [notice, say] = useState(""),
    [busy, lock] = useState(false);
  async function run(file?: File) {
    if (file && file.size > 4000000) {
      say("Use a share link for files larger than 4 MB.");
      return;
    }
    lock(true);
    try {
      const response = await fetch("/api/media", {
        method: "POST",
        headers: {
          "X-Order": id,
          ...(token ? { "X-Order-Key": token } : { "X-Operation": "download" }),
        },
        body: file || "download",
        cache: "no-store",
      });
      if (!response.ok)
        throw Error(
          response.status === 404
            ? "No file attached."
            : response.status === 409
              ? "This order already has a file."
              : "File unavailable. Try again.",
        );
      if (!token) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(await response.blob());
        link.download = id + ".bin";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      }
      say(
        token
          ? "Source attached."
          : "Downloaded. Verify the file before opening.",
      );
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div>
      {token ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget).get("file");
            if (f instanceof File) void run(f);
          }}
        >
          <label>
            One source file, up to 4 MB. Uploads cannot be replaced.
            <input name="file" type="file" required />
          </label>
          <button className="text-link" disabled={busy}>
            Attach to order
          </button>
        </form>
      ) : (
        <button
          className="text-link"
          disabled={busy}
          onClick={() => void run()}
        >
          Download customer attachment
        </button>
      )}
      <p role="status">{notice}</p>
    </div>
  );
}
