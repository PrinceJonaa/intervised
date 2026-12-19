import test from "node:test";
import assert from "node:assert/strict";
import { publishedCredits } from "../src/publicCredits";
test("Removing a profile, credit or project leaves only independently credited work", () => {
  const a = { person: "a", project: "studio", scope: "Design" };
  const b = { ...a, person: "b", scope: "Photography" };
  const people = [{ id: "a" }, { id: "b" }],
    projects = [{ slug: "studio" }];
  assert.deepEqual(publishedCredits(people.slice(1), projects, [a, b]), [b]);
  assert.deepEqual(publishedCredits(people, projects, [b]), [b]);
  assert.deepEqual(publishedCredits(people, [], [a, b]), []);
  assert.deepEqual(
    publishedCredits(people, projects, [{ ...a, scope: " " }]),
    [],
  );
});
