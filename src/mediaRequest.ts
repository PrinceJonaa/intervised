export function post(body: FormData | object, progress: (s: string) => void) {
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
                ? "Choose a smaller file."
                : xhr.status === 415
                  ? "Unsupported file format."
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

// Re-selecting the same file after a connection loss resumes by content hash.
export async function upload(
  body: FormData | object,
  progress: (s: string) => void,
) {
  if (!(body instanceof FormData)) return post(body, progress);
  const field = body.has("clip") ? "clip" : "original",
    file = body.get(field);
  if (!file || typeof file === "string" || file.size <= 1048576)
    return post(body, progress);
  const parts: Blob[] = [],
    keys: string[] = [];
  for (let offset = 0; offset < file.size; offset += 1048576) {
    const part = file.slice(offset, offset + 1048576);
    parts.push(part);
    keys.push(
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await part.arrayBuffer()),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join(""),
    );
  }
  const { have } = JSON.parse(
    await (await post({ action: "parts", keys }, progress)).text(),
  );
  for (const [i, part] of parts.entries()) {
    progress("Saving part " + (i + 1) + " of " + parts.length);
    if (have.includes(keys[i])) continue;
    const data = new FormData();
    data.set("part", part);
    for (let retry = 0; ; retry++) {
      try {
        const res = await post(data, () => {});
        if (JSON.parse(await res.text()).key !== keys[i])
          throw Error("Incorrect part.");
        break;
      } catch (e) {
        if (retry >= 2) throw e;
        await new Promise((r) => setTimeout(r, 500 * (retry + 1)));
      }
    }
  }
  body.delete(field);
  body.set("mime", file.type);
  body.set("manifest", keys.join(","));
  return post(body, progress);
}
