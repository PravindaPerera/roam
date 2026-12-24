import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groups } from "../src/groups.mjs";
import { geoOrthographic } from "d3-geo";
import { visible, flight } from "../src/projection.mjs";
import { travelIndex } from "../src/travel.ts";
const { places, cities } = travelIndex(JSON.parse(readFileSync("public/places.json", "utf8")));
test("one marker per demo city, with separate journal data", () => {
  assert.equal(places.length, 29);
  assert.equal(new Set(places.map(p => p.country)).size, 22);
  assert.equal(cities.get("us-austin").coordinates.lat, 30.267);
  assert.ok(places.every(p => cities.has(p.id) && !("visits" in p)));
});
test("legacy flat places retain optional country support", () => {
  const old = { name: "City", lat: 1, lng: 2 };
  const index = travelIndex({ places: [old] });
  assert.equal(index.cities.get(index.places[0].id).name, old.name);
});
const center = [80, 7];
const front = places.filter((p) => visible(center, [p.lng, p.lat]));
const at = (radius) => {
  const project = geoOrthographic().scale(radius).rotate([-80, -7]);
  return groups(
    front.map(({ name, lng, lat }) => {
      const [x, y] = project([lng, lat]);
      return { name, x, y };
    }),
  );
};
test("Sri Lanka groups at world view, then separates", () => {
  const world = at(350);
  assert.equal(world.find((c) => c.names.includes("Kandy")).names.length, 5);
  assert.equal(at(20000).length, front.length);
  assert.equal(world.flatMap((c) => c.names).length, front.length);
});
test("a single location keeps its coordinates", () => {
  assert.deepEqual(groups([{ x: 11, y: 33, name: "Test" }]), [
    { x: 11, y: 33, names: ["Test"] },
  ]);
});

test("hide markers on the far hemisphere", () => {
  assert.ok(visible(center, center));
  assert.equal(visible(center, [-100, -7]), false);
});
test("fly across the date line by the short route", () => {
  const frame = flight([179, 0], [-179, 0], 100, 60);
  assert.equal(frame(0).zoom, 100);
  assert.equal(Math.abs(frame(0.5).center[0]), 180);
  assert.ok(frame(0.5).zoom < 60);
  assert.ok(Math.abs(frame(1).zoom - 60) < 1e-6);
});

test("zoom controls move through the entire animation", () => {
  const frame = flight(center, center, 1, 4);
  assert.equal(frame(0.5).zoom, 2);
});
