import test from "node:test";
import assert from "node:assert/strict";
import { validate } from "../scripts/validate.mjs";
import demo from "../public/places.json" with { type: "json" };
test("demo data validates", () => assert.equal(validate(demo), demo));
for (const [name, edit] of Object.entries({
  country: (d) => (d.countries[0].country = "ZZ"),
  duplicate: (d) => d.countries.push(d.countries[0]),
  ids: (d, c) => (c[1].id = c[0].id),
  coordinate: (d, c) => (c[0].coordinates.lat = 92),
  bounds: (d, c) => (c[0].coordinates.lng = -182),
  unsafe: (d, c) => (c[0].coverImage = "../secret.jpg"),
  remote: (d, c) => (c[0].coverImage = "https://example.com/a.jpg"),
  date: (d, c) => (c[0].visits = [{ id: "v", startDate: "2025-02-29" }]),
  chronology: (d, c) =>
    (c[0].visits = [
      { id: "v", startDate: "2025-01-01", endDate: "2024-01-01" },
    ]),
  memory: (d, c) =>
    (c[0].visits = [
      {
        id: "v",
        endDate: "2024-02-01",
        memories: [{ id: "m", title: "Day", date: "2025-01-01" }],
      },
    ]),
}))
  test("reject invalid " + name, () => {
    const d = structuredClone(demo);
    edit(d, d.countries[0].locations);
    assert.throws(() => validate(d));
  });
