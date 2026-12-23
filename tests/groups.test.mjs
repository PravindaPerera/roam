import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groups } from "../src/groups.mjs";
import { project } from "../src/projection.mjs";
const { places } = JSON.parse(readFileSync("public/places.json", "utf8"));
const at = (scale) =>
  groups(
    places.map(({ name, lng, lat }) => {
      const [x, y] = project(lng, lat);
      return { name, x: x * scale, y: y * scale };
    }),
  );
test("Sri Lanka groups at world view, then separates", () => {
  const world = at(3.7);
  assert.equal(world.find((c) => c.names.includes("Kandy")).names.length, 5);
  assert.equal(at(300).length, places.length);
  assert.equal(world.flatMap((c) => c.names).length, places.length);
});
test("a single location keeps its coordinates", () => {
  assert.deepEqual(groups([{ x: 11, y: 33, name: "Test" }]), [
    { x: 11, y: 33, names: ["Test"] },
  ]);
});

test("a longitude span narrows near the poles", () => {
  const span = (lat) => project(60, lat)[0] - project(0, lat)[0];
  assert.ok(span(75) < span(0));
  assert.ok(Math.abs(span(75) - span(-75)) < 1e-6);
});
