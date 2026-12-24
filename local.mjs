import { validate } from "./scripts/validate.mjs";
import { preview } from "vite";
import { readFile, realpath } from "node:fs/promises";
import { join, isAbsolute, sep } from "node:path";

const dir = process.env.ROAM_DATA_DIR;
if (!dir || !isAbsolute(dir))
  throw Error(
    "Set ROAM_DATA_DIR to an absolute directory outside the repository.",
  );
const root = await realpath(".");
const file = await realpath(join(dir, "places.json"));
if (file.startsWith(root + sep))
  throw Error("Keep your personal places.json outside the repository.");
const input = JSON.parse(await readFile(file, "utf8"));
const journal = input.schemaVersion !== undefined ? validate(input) : null;
const places = journal ? [] : input.places;
if (!Array.isArray(places)) throw Error("Expected a places array.");
const safe = places.map(({ name, lat, lng, country }, i) => {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  )
    throw Error("Invalid place at index " + i);
  if (
    country !== undefined &&
    (typeof country !== "string" || !/^[a-z]{2}$/i.test(country))
  )
    throw Error("Use a two-letter country code at index " + i);
  return { name, lat, lng, country: country?.toUpperCase() };
});
const host = "127.0.0.1",
  port = 4174;
const server = await preview({
  preview: { host, port, strictPort: true, cors: false },
  plugins: [
    {
      name: "personal-places",
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (
            req.headers.host !== host + ":" + port ||
            !["same-origin", "none"].includes(
              req.headers["sec-fetch-site"] ?? "none",
            )
          ) {
            res.writeHead(403);
            res.end();
            return;
          }
          res.setHeader("Cache-Control", "no-store");
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
          );
          if (req.url !== "/places.json") return next();
          res.setHeader("Content-Type", "application/json");
          res.end(
            JSON.stringify(
              journal
                ? { ...journal, mode: "local" }
                : { mode: "local", places: safe },
            ),
          );
        });
      },
    },
  ],
});
server.printUrls();
