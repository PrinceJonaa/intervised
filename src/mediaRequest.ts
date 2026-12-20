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
