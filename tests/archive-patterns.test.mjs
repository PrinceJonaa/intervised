import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { isPublicSampleLink } from "../src/sample-link.ts";

test("work sample links require HTTPS and reject embedded credentials", () => {
  for (const link of ["https://example.org/song%201", "HTTPS://example.org/?t=30"])
    assert.equal(isPublicSampleLink(link), true);
  for (const link of [
    "http://example.org", "https://", "https:///example.org",
    "https://user@example.org", "https://user:pass@example.org",
    "https://bad host", "javascript:void(0)", "https://example.org:99999",
  ]) assert.equal(isPublicSampleLink(link), false);
});

test("site policy keeps script evaluation and inline scripts disabled", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const policy = config.headers.find(({ source }) => source === "/(.*)")
    .headers.find(({ key }) => key === "Content-Security-Policy").value;
  const scripts = policy.split(";").map(part => part.trim())
    .find(part => part.startsWith("script-src "));
  assert.ok(scripts);
  assert.doesNotMatch(scripts, /'unsafe-eval'|'unsafe-inline'/);
});
