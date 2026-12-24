import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { cityPhotos, mediaURL } from "../src/media.ts";
import demo from "../public/places.json" with { type: "json" };
test("every bundled photo exists and covers count once", () => {
  for (const city of demo.countries.flatMap((c) => c.locations)) {
    const photos = cityPhotos(city);
    if (city.coverImage)
      assert.equal(photos.filter((p) => p.src === city.coverImage).length, 1);
    for (const p of photos)
      assert.ok(existsSync("public/" + mediaURL(p.src, true)), p.src);
  }
});
test("only resolve demo images under the bundled media root", () => {
  assert.equal(mediaURL("us/austin/01.webp", false), null);
  for (const bad of [
    "../photo.png",
    "https://x/y.png",
    "/file.png",
    "a%2Fb.jpg",
  ])
    assert.equal(mediaURL(bad, true), null);
});
