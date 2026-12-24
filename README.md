# Roam

After a short automatic introduction, explore a satellite globe with 29 sample locations. Drag to rotate, scroll or pinch to zoom, and select a numbered cluster to separate nearby places. Hover over a red pin or focus it with the keyboard to see the place name. The globe button restores the world view.

Open the sidebar to browse countries by location count or search by name. Select a country to frame its main landmass and your visits. The chevron expands or collapses its places without moving the map. Select a place to fly to its marker. The globe shows the surrounding region and zooms closer for nearby pins. Zoom in for country and place names. Enable reduced motion in your device settings for instant navigation. On phones, use the Roam button to open the sidebar.

![Demo map](preview.png)

## City journals

Choose a city from the list or a red pin to open its journal. Close it with × or Escape. On smaller screens the journal sits below the map. The photos are previews in this version.

The demo uses schema version 2. Group cities in countries[].locations[] and put attractions inside visits[].memories[]. Each city has a stable id, a name and coordinates. Visits and memories are optional. A coverImage can reuse an image src. Both are relative to public/demo/images in demo mode. Run npm run validate:data after editing the data and npm test to check the bundled photos.

**Next planned work** — 05, full-screen memory gallery, then 06, end-to-end tests, architecture records and onboarding. Revisit other feature requests after those two steps.

## Run the demo

Use Node.js 24 LTS and npm. In this directory run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The demo reads public/places.json. Only put fictional or public examples there. Fonts, country geometry and places ship with the application. No map keys or third-party tile requests are required.

## Use private places on your computer

1. Create a folder outside your repository, for example ~/RoamPrivate. Private photos are not served yet.
2. Save a places.json file in that folder. Use an optional two-letter ISO country code and decimal degrees with negative values for south and west.

```json
{
  "places": [
    { "name": "Kandy", "country": "LK", "lat": 7.29, "lng": 80.634 },
    { "name": "Galle", "country": "LK", "lat": 6.032, "lng": 80.217 }
  ]
}
```

3. From the project folder on macOS or Linux, run

```sh
ROAM_DATA_DIR="$HOME/RoamPrivate" npm run local
```

Alternatively, copy .env.example to .env.local, set ROAM_DATA_DIR to the full absolute path and run npm run local. Restart after changing the data. Open http://127.0.0.1:4174.

The local command builds the public demo first. A loopback-only preview server substitutes the local places.json response in memory. Legacy files supply just names, country codes and coordinates. Version 2 files can also include private journal text. The server never copies your personal file into dist or exposes the photo directory. The local server has no login. Other users or processes on your computer could access it while running. Use a trusted computer, avoid forwarding the port and stop it with Control+C. Keep private data out of public, src, screenshots and Git history. Never use a public client variable for a personal path.

For legacy files, if a country code is missing, Roam checks the coordinates against its local boundaries. Coastal or unrecognized locations may appear under Unassigned. Provide a country code to correct this. Repeated entries with the same country, normalized name and exact coordinates count once.

## Development

- npm test checks marker grouping and coordinate preservation.
- npm run build type-checks the app and writes the static demo to dist. Only deploy that directory.
- src/surface.ts renders the Earth using WebGL 2. The browser falls back to a vector globe if the texture or WebGL is unavailable. The bundled 8192 × 4096 composite softens at high zoom and provides no live or street-level imagery.
- src/main.ts overlays orthographic borders, labels and markers. src/projection.mjs computes great-circle flights and hides distant markers behind the globe.
- src/groups.mjs groups points by distance on the screen. The simple algorithm is intended for personal collections. Identical coordinates stay grouped.
- local.mjs supplies the optional private preview.

## First Git commit after extracting the ZIP

```sh
git init -b main
git add .
git status --short
git commit -m "Build travel atlas with clustered sample places and local data mode"
```

Review the staged files before committing. Never stage personal data.

## Credits

[Demo photograph credits and licenses](public/demo/credits.txt). The journal entries are fictional examples. Cover photos reuse existing memory images.


[NASA Earth Observatory, Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) supplies the July 2004 composite with topography and bathymetry, resized locally for public/earth.jpg. Credit to Reto Stöckli, NASA Earth Observatory.

[World Atlas](https://github.com/topojson/world-atlas) supplies Natural Earth country geometry at 1:50m and 1:110m. [D3](https://d3js.org/) and [TopoJSON](https://github.com/topojson/topojson-client) handle geography and interaction. DM Sans and Fraunces are distributed through Fontsource. See licenses/ for third-party notices.

Country codes, names and flag assets come from [world-countries](https://github.com/mledoze/countries). See its [database license](https://opendatacommons.org/licenses/odbl/1-0/).
