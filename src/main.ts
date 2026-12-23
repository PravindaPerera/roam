import "./style.css";
import { geoEquirectangular, geoPath } from "d3-geo";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { select } from "d3-selection";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlasURL from "world-atlas/countries-50m.json?url";
import { groups } from "./groups.mjs";

type Place = { name: string; lat: number; lng: number };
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
  const places: Place[] = data.places;
  el("caption").textContent =
    places.length +
    " " +
    (data.mode === "local" ? "personal" : "sample") +
    " places";
  const topology = atlas as Topology<{ countries: GeometryCollection }>;
  const path = geoPath(
    geoEquirectangular()
      .scale(180 / Math.PI)
      .precision(0.01)
      .translate([180, 90]),
  );
  const countries = feature(topology, topology.objects.countries).features.map(
    (f) => ({
      shape: new Path2D(path(f) ?? ""),
      center: path.centroid(f),
      name: (f.properties as { name: string }).name,
      area: path.area(f),
      bounds: path.bounds(f),
    }),
  );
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
  function reset() {
    w = innerWidth;
    h = innerHeight;
    const pixelRatio = Math.min(devicePixelRatio, 2);
    canvas.width = w * pixelRatio;
    canvas.height = h * pixelRatio;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    unit = Math.min(w / 365, h / 152);
    x0 = w / 2 - unit * 180;
    y0 = h / 2 - unit * 78;
    z.extent([
      [0, 0],
      [w, h],
    ]).translateExtent([
      [Math.min(0, x0), Math.min(0, y0)],
      [Math.max(w, x0 + 360 * unit), Math.max(h, y0 + 180 * unit)],
    ]);
    map.call(z.transform, zoomIdentity);
  }
  function draw(t: ZoomTransform) {
    const scale = unit * t.k,
      left = t.applyX(x0),
      top = t.applyY(y0);
    const X = (lng: number) => left + (lng + 180) * scale,
      Y = (lat: number) => top + (90 - lat) * scale;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(left, top);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#8dcfff21";
    ctx.lineWidth = 0.7 / scale;
    ctx.beginPath();
    const step = t.k < 4 ? 20 : t.k < 16 ? 5 : t.k < 100 ? 1 : 0.1;
    for (
      let i = Math.max(0, Math.floor(-left / scale / step) * step);
      i <= Math.min(360, (w - left) / scale);
      i += step
    ) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 180);
    }
    for (
      let i = Math.max(0, Math.floor(-top / scale / step) * step);
      i <= Math.min(180, (h - top) / scale);
      i += step
    ) {
      ctx.moveTo(0, i);
      ctx.lineTo(360, i);
    }
    ctx.stroke();
    ctx.lineWidth = 0.9 / scale;
    // Color high latitudes in geographic coordinates so ice stays fixed when panning.
    const land = ctx.createLinearGradient(0, 0, 0, 180);
    land.addColorStop(0, "#f9fcff");
    land.addColorStop(0.10, "#eaf6ff");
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
          landLabel(label, X(lng), Y(lat));
        ctx.letterSpacing = "1px";
        ctx.font = "italic 15px Georgia";
        ctx.fillStyle = "#94c6ef";
        for (const [label, lat, lng] of oceans)
          ctx.fillText(label, X(lng), Y(lat));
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
      places.map((p) => ({ name: p.name, x: X(p.lng), y: Y(p.lat) })),
    );
    pins.replaceChildren();
    for (const { x, y, names } of nodes) {
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
      const b = document.createElement("button"),
        cluster = names.length > 1;
      b.className = cluster ? "pin cluster" : "pin";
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
  window.addEventListener("resize", reset);
  await document.fonts.load('500 13px "DM Sans"');
  reset();
}
start().catch(() => {
  el("notice").hidden = false;
  el("notice").textContent =
    "Could not load the atlas. Check the map and places files, then refresh.";
});
