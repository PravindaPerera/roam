import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import countries from "world-countries";
import schema from "../schemas/places.schema.json" with { type: "json" };

const check = addFormats(new Ajv({ allErrors: true })).compile(schema);
const codes = new Set(countries.map((c) => c.cca2));

export function validate(data) {
  if (!check(data))
    throw Error(
      check.errors
        .map((e) => (e.instancePath || "/") + " " + e.message)
        .join("\n"),
    );
  const seen = new Set(),
    ids = new Set();
  function register(id) {
    if (ids.has(id)) throw Error("Duplicate ID " + id);
    ids.add(id);
  }
  for (const { country, locations } of data.countries) {
    if (!codes.has(country) || seen.has(country))
      throw Error("Unknown or duplicate country " + country);
    seen.add(country);
    const cities = new Set();
    for (const city of locations) {
      register(city.id);
      const key = JSON.stringify([
        city.name.trim().toLowerCase(),
        city.coordinates.lat,
        city.coordinates.lng,
      ]);
      if (cities.has(key)) throw Error("Repeated city " + city.id);
      cities.add(key);
      for (const visit of city.visits ?? []) {
        register(visit.id);
        const { startDate: start, endDate: end } = visit;
        if (start && end && end < start)
          throw Error("Reversed dates for " + visit.id);
        for (const memory of visit.memories ?? []) {
          register(memory.id);
          if (
            memory.date &&
            ((start && memory.date < start) || (end && memory.date > end))
          )
            throw Error("Memory outside visit " + memory.id);
        }
      }
    }
  }
  return data;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const data = validate(
      JSON.parse(readFileSync(process.argv[2] || "public/places.json", "utf8")),
    );
    if (!process.argv[2] && data.mode !== "demo")
      throw Error("Public data must use demo mode");
    console.log("Validated " + data.countries.length + " countries.");
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
