import "./style.css";
import { geoGraticule } from "d3-geo";
import { path, project, sphere, width, height } from "./projection.mjs";
import { zoom, zoomIdentity, zoomTransform, type ZoomTransform } from "d3-zoom";
import { select } from "d3-selection";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlasURL from "world-atlas/countries-50m.json?url";
import { groups } from "./groups.mjs";

import { destinations, sidebar, type Point } from "./sidebar";
const el = (id: string) => document.getElementById(id)!;
const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const map = select(el("map"));
const pins = el("pins");
const continents: [string, number, number][] = [
  ["NORTH AMERICA", 54, -102],
  ["SOUTH AMERICA", -9, -56],
  ["AFRICA", 10, 19],
  ["ASIA", 48, 89],
  ["EUROPE", 56, 32],
  ["AUSTRALIA", -25, 134],
];
const oceans: [string, number, number][] = [
  ["Pacific Ocean", 3, -134],
  ["Atlantic Ocean", 18, -39],
  ["Indian Ocean", -16, 78],
  ["Pacific Ocean", 6, 156],
];

async function start() {
  const [atlas, data] = await Promise.all([
    fetch(atlasURL).then((r) => r.json()),
    fetch("./places.json", { cache: "no-store" }).then((r) => r.json()),
  ]);
  const topology = atlas as Topology<{ countries: GeometryCollection }>;
  const outline = new Path2D(path(sphere) ?? "");
  const grid = new Path2D(path(geoGraticule().step([20, 20])()) ?? "");
  const features = feature(topology, topology.objects.countries).features;
  const points = destinations(data.places, features);
  const countries = features.map((f) => ({
    id: String(f.id),
    geometry: f.geometry,
    shape: new Path2D(path(f) ?? ""),
    center: path.centroid(f),
    name: (f.properties as { name: string }).name,
    area: path.area(f),
    bounds: path.bounds(f),
  }));
  const z = zoom<HTMLElement, unknown>()
    .scaleExtent([1, 1024])
    .filter(
      (e) =>
        !e.target.closest("button") &&
        (!e.ctrlKey || e.type === "wheel") &&
        !e.button,
    )
    .on("zoom", (e) => draw(e.transform));
  let w = 0,
    h = 0,
    unit = 0,
    x0 = 0,
    y0 = 0;
  let selected: Point | undefined;
  function center(x: number, y: number, k: number) {
    const t = zoomIdentity
      .translate(w / 2, h / 2)
      .scale(Math.min(1024, Math.max(1, k)))
      .translate(-x0 - x * unit, -y0 - y * unit);
    map.call(z.transform, t);
  }
  const clearSelection = sidebar(points, (places, id) => {
    const country = id ? countries.find((c) => c.id === id) : undefined;
    const first = places[0];
    selected = id === undefined ? first : undefined;
    if (selected) {
      center(first.x, first.y, Math.min(w, h) / (unit * 0.75));
      return;
    }
    // Fit the main landmass plus every visited island, excluding distant unvisited territories.
    let a = first.x,
      b = first.y,
      c = a,
      d = b;
    if (country) {
      const g = country.geometry;
      const parts =
        g.type === "MultiPolygon"
          ? g.coordinates.map((coordinates) => ({
              type: "Polygon" as const,
              coordinates,
            }))
          : [g];
      const largest = parts.reduce((best, next) =>
        path.area(next) > path.area(best) ? next : best,
      );
      [[a, b], [c, d]] = path.bounds(largest);
    }
    for (const p of places) {
      a = Math.min(a, p.x);
      b = Math.min(b, p.y);
      c = Math.max(c, p.x);
      d = Math.max(d, p.y);
    }
    center(
      (a + c) / 2,
      (b + d) / 2,
      (0.78 * Math.min(w / Math.max(0.8, c - a), h / Math.max(0.8, d - b))) /
        unit,
    );
  });
  function reset() {
    selected = undefined;
    clearSelection();
    map.call(z.transform, zoomIdentity);
  }
  function resize() {
    const previous = zoomTransform(el("map"));
    const [cx, cy] = previous.invert([w / 2, h / 2]);
    const oldUnit = unit,
      oldX = x0,
      oldY = y0;
    w = el("map").clientWidth;
    h = el("map").clientHeight;
    if (!w || !h) return;
    const pixelRatio = Math.min(devicePixelRatio, 2);
    canvas.width = w * pixelRatio;
    canvas.height = h * pixelRatio;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    unit = Math.max(0.01, Math.min((w - 24) / width, (h - 40) / height));
    x0 = (w - unit * width) / 2;
    y0 = (h - unit * height) / 2;
    z.extent([
      [0, 0],
      [w, h],
    ]).constrain((t) => {
      // Leave room to drag at world zoom without losing the entire atlas.
      const x = Math.min(
        w * 0.72 - t.k * x0,
        Math.max(w * 0.28 - t.k * (x0 + width * unit), t.x),
      );
      const y = Math.min(
        h * 0.72 - t.k * y0,
        Math.max(h * 0.28 - t.k * (y0 + height * unit), t.y),
      );
      return zoomIdentity.translate(x, y).scale(t.k);
    });
    if (oldUnit)
      center((cx - oldX) / oldUnit, (cy - oldY) / oldUnit, previous.k);
    else reset();
  }
  function draw(t: ZoomTransform) {
    const scale = unit * t.k,
      left = t.applyX(x0),
      top = t.applyY(y0);
    const screen = (lng: number, lat: number): [number, number] => {
      const [x, y] = project(lng, lat);
      return [left + x * scale, top + y * scale];
    };
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(left, top);
    ctx.scale(scale, scale);
    const water = ctx.createLinearGradient(0, 0, 0, height);
    water.addColorStop(0, "#143766");
    water.addColorStop(0.48, "#0c4076");
    water.addColorStop(1, "#071e40");
    ctx.fillStyle = water;
    ctx.fill(outline);
    ctx.strokeStyle = "#85bffa55";
    ctx.lineWidth = 1 / scale;
    ctx.stroke(outline);
    ctx.strokeStyle = "#8dcfff26";
    ctx.lineWidth = 0.7 / scale;
    ctx.stroke(grid);
    ctx.lineWidth = 0.9 / scale;
    // Color high latitudes in geographic coordinates so ice stays fixed when panning.
    const land = ctx.createLinearGradient(0, 0, 0, height);
    land.addColorStop(0, "#f9fcff");
    land.addColorStop(0.1, "#eaf6ff");
    land.addColorStop(0.155, "#ffe39a");
    land.addColorStop(0.48, "#f6c665");
    land.addColorStop(0.82, "#ffe3a1");
    land.addColorStop(0.86, "#f1f9ff");
    land.addColorStop(1, "#d1e9ff");
    ctx.strokeStyle = "#59482680";
    for (const {
      shape,
      name,
      bounds: [[a, b], [c, d]],
    } of countries) {
      if (
        left + c * scale < 0 ||
        top + d * scale < 0 ||
        left + a * scale > w ||
        top + b * scale > h
      )
        continue;
      ctx.fillStyle = name === "Greenland" ? "#eff8ff" : land;
      ctx.fill(shape);
      ctx.stroke(shape);
    }
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = "#392c19";
    function landLabel(label: string, x: number, y: number) {
      ctx.strokeStyle = "#ffe5a5";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3;
      ctx.strokeText(label, x, y);
      ctx.fillText(label, x, y);
    }
    if (t.k < 2) {
      if (w > 850) {
        ctx.font = "500 " + Math.min(14, w / 100) + 'px "DM Sans"';
        ctx.letterSpacing = "2px";
        for (const [label, lat, lng] of continents)
          landLabel(label, ...screen(lng, lat));
        ctx.letterSpacing = "1px";
        ctx.font = "italic 15px Georgia";
        ctx.fillStyle = "#94c6ef";
        for (const [label, lat, lng] of oceans)
          ctx.fillText(label, ...screen(lng, lat));
        ctx.letterSpacing = "0px";
      }
    } else {
      ctx.font = '500 13px "DM Sans"';
      for (const {
        center: [x, y],
        name,
        area,
      } of countries) {
        if (area * scale * scale > (name?.length ?? 1) * 1000)
          landLabel(name, left + x * scale, top + y * scale);
      }
    }
    const nodes = groups(
      points
        .filter((p) => p !== selected)
        .map(({ name, x, y }) => ({
          name,
          x: left + x * scale,
          y: top + y * scale,
        })),
    );
    if (selected)
      nodes.push({
        x: left + selected.x * scale,
        y: top + selected.y * scale,
        names: [selected.name],
      });
    pins.replaceChildren();
    for (const { x, y, names } of nodes) {
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
      const b = document.createElement("button"),
        cluster = names.length > 1;
      b.className = cluster ? "pin cluster" : "pin";
      if (selected && nodes.at(-1)?.names === names)
        b.classList.add("selected");
      b.style.left = x + "px";
      b.style.top = y + "px";
      const dot = document.createElement("span");
      dot.className = "dot";
      if (cluster) dot.textContent = String(names.length);
      b.append(dot);
      b.setAttribute(
        "aria-label",
        cluster && t.k < 1024
          ? names.length + " places · Zoom in"
          : names.join(", "),
      );
      if (cluster && t.k < 1024)
        b.onclick = () => {
          const [a, b] = t.invert([x, y]);
          map.call(
            z.transform,
            zoomIdentity
              .translate(w / 2, h / 2)
              .scale(Math.min(1024, t.k * 3))
              .translate(-a, -b),
          );
        };
      pins.append(b);
    }
  }
  map.call(z);
  el("plus").onclick = () => map.call(z.scaleBy, 1.7);
  el("minus").onclick = () => map.call(z.scaleBy, 1 / 1.7);
  el("reset").onclick = reset;
  new ResizeObserver(resize).observe(el("map"));
  await document.fonts.load('500 13px "DM Sans"');
  resize();
}
start().catch(() => {
  el("notice").hidden = false;
  el("notice").textContent =
    "Could not load the atlas. Check the map and places files, then refresh.";
});
