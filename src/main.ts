import { travelIndex } from "./travel";
import {
  geoOrthographic,
  geoPath,
  geoDistance,
  geoCentroid,
  geoArea,
  geoBounds,
} from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlasURL from "world-atlas/countries-50m.json?url";
import simpleURL from "world-atlas/countries-110m.json?url";
import { journal } from "./journal";
import { sidebar, destinations, type Point } from "./sidebar";
import { groups } from "./groups.mjs";
import { flight, visible } from "./projection.mjs";
import { surface } from "./surface";

type Coord = [number, number];
type Atlas = Topology<{ countries: GeometryCollection }>;
const el = (id: string) => document.getElementById(id)!;
const canvas = (id: string) => el(id) as HTMLCanvasElement;
const viewport = el("map"),
  pins = el("pins"),
  overlay = canvas("overlay"),
  earth = canvas("earth");
const ctx = overlay.getContext("2d")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const home: Coord = [39, 20];
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const limit = (value: number) => clamp(value, 1, 220);
const coords = (p: Point): Coord => [p.lng, p.lat];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function json(url: string) {
  const r = await fetch(url, {
    cache: url.includes("places") ? "no-store" : "default",
  });
  if (!r.ok) throw Error("Could not load " + url);
  return r.json();
}

async function start() {
  const [atlas, simple, data, texture] = await Promise.all([
    json(atlasURL) as Promise<Atlas>,
    json(simpleURL) as Promise<Atlas>,
    json("./places.json"),
    surface(earth).catch((e) => {
      console.warn(e);
      return null;
    }),
    document.fonts.ready,
  ]);
  const features = feature(atlas, atlas.objects.countries).features;
  const coarse = feature(simple, simple.objects.countries);
  const borders = mesh(atlas, atlas.objects.countries);
  const index = travelIndex(data);
  const points = destinations(index.places, features);
  const projection = geoOrthographic().clipAngle(90).precision(0.55);
  const path = geoPath(projection, ctx);
  const countries = features
    .map((f) => {
      const g = f.geometry;
      const parts =
        g.type === "MultiPolygon"
          ? g.coordinates.map((coordinates) => ({
              type: "Polygon" as const,
              coordinates,
            }))
          : [g];
      const body = parts.reduce((a, b) => (geoArea(a) > geoArea(b) ? a : b));
      return {
        id: String(f.id),
        name: (f.properties as { name: string }).name,
        center: geoCentroid(body),
        area: geoArea(body),
        bounds: geoBounds(body),
      };
    })
    .sort((a, b) => b.area - a.area);
  let center: Coord = home,
    k = 1,
    w = 0,
    h = 0,
    base = 0,
    ratio = 1,
    selected: Point | undefined;
  let animation = 0,
    redraw = 0,
    settle = 0;
  let satellite = !!texture;
  function fallback() {
    satellite = false;
    earth.hidden = true;
    document.querySelector("footer")!.textContent =
      "Natural Earth · Vector globe";
  }
  if (!texture) fallback();
  earth.addEventListener("webglcontextlost", () => {
    fallback();
    draw();
  });
  function draw(moving = false) {
    const r = base * k;
    projection
      .clipExtent([
        [0, 0],
        [w, h],
      ])
      .scale(r)
      .translate([w / 2, h / 2])
      .rotate([-center[0], -center[1]]);
    ctx.clearRect(0, 0, w, h);
    if (satellite) texture!(...center, r * ratio);
    else {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, 2 * Math.PI);
      ctx.fillStyle = "#103e73";
      ctx.fill();
      ctx.beginPath();
      path(moving ? coarse : { type: "FeatureCollection", features });
      ctx.fillStyle = "#8fa88b";
      ctx.fill();
    }
    // At close zoom blend in coastlines to keep small islands legible.
    if (!moving || !satellite) {
      ctx.beginPath();
      path(moving ? coarse : borders);
      ctx.lineWidth = k > 2 ? 1.1 : 0.65;
      ctx.strokeStyle = k > 2 ? "#e6f4ffc9" : "#d9efff60";
      ctx.stroke();
    }
    const shown = points
      .filter((p) => visible(center, coords(p)))
      .map((p) => {
        const [x, y] = projection(coords(p))!;
        return { p, x, y, name: p.name };
      })
      .filter((p) => p.x > -20 && p.x < w + 20 && p.y > -20 && p.y < h + 20);
    const marked = shown.find((s) => s.p === selected);
    const nodes = groups(shown.filter((s) => s !== marked));
    if (marked) nodes.push({ x: marked.x, y: marked.y, names: [marked.name] });
    const blocks = nodes.map(({ x, y }) => [x - 22, y - 40, x + 22, y + 6]);
    if (marked)
      blocks.push([marked.x - 75, marked.y - 90, marked.x + 75, marked.y]);
    function label(name: string, x: number, y: number, place = false) {
      ctx.font = place ? '500 13px "DM Sans"' : '500 12px "DM Sans"';
      const half = ctx.measureText(name).width / 2 + 6;
      if (
        x - half < 2 ||
        x + half > w - 2 ||
        y < 14 ||
        y > h - 14 ||
        blocks.some(
          ([a, b, c, d]) =>
            x + half > a && x - half < c && y + 10 > b && y - 10 < d,
        )
      )
        return;
      blocks.push([x - half, y - 10, x + half, y + 10]);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#07142dcc";
      ctx.strokeText(name, x, y);
      ctx.fillStyle = place ? "#fff" : "#d8e9fa";
      ctx.fillText(name, x, y);
      return true;
    }
    pins.replaceChildren();
    for (const { x, y, names } of nodes) {
      const cluster = names.length > 1,
        chosen =
          marked &&
          x === marked.x &&
          y === marked.y &&
          names[0] === marked.name;
      const b = document.createElement("button"),
        dot = document.createElement("span");
      b.className =
        "pin" + (cluster ? " cluster" : "") + (chosen ? " selected" : "");
      b.style.left = x + "px";
      b.style.top = y + "px";
      dot.className = "dot";
      if (cluster) dot.textContent = String(names.length);
      b.append(dot);
      b.setAttribute(
        "aria-label",
        cluster && k < 220
          ? names.length + " places · Zoom in"
          : names.join(", "),
      );
      if (cluster)
        b.onclick = () => {
          const dest = projection.invert!([x, y]);
          if (dest) go(dest, k * 3);
        };
      else {
        const match = shown.find((s) => s.x === x && s.y === y);
        if (match) b.onclick = () => focus([match.p]);
        if (!chosen && k > 3) label(names[0], x, y + 21, true);
      }
      pins.append(b);
    }
    if (k > 1.4)
      for (const c of countries) {
        if (c.area * r * r < 7500 || !visible(center, c.center)) continue;
        const [x, y] = projection(c.center)!;
        if (!label(c.name.toUpperCase(), x, y) && c.area * r * r > 30000) {
          for (const offset of [-26, 26, -52, 52, -78, 78]) {
            if (label(c.name.toUpperCase(), x, y + offset)) break;
          }
        }
      }
  }
  function stop() {
    cancelAnimationFrame(animation);
    cancelAnimationFrame(redraw);
    redraw = 0;
    clearTimeout(settle);
  }
  function refresh() {
    if (!redraw)
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        draw(true);
      });
    clearTimeout(settle);
    settle = window.setTimeout(() => draw(), 140);
  }
  function go(target: Coord, end: number) {
    stop();
    end = limit(end);
    const distance = geoDistance(center, target),
      duration = clamp(
        480 + distance * 500 + Math.abs(Math.log(end / k)) * 140,
        500,
        1950,
      );
    const frame = flight(center, target, k, end),
      begin = performance.now();
    function animate(now: number) {
      const t = reduced.matches ? 1 : clamp((now - begin) / duration, 0, 1);
      const state = frame(t);
      center = t === 1 ? target : state.center;
      k = t === 1 ? end : state.zoom;
      draw(t < 1);
      if (t < 1) animation = requestAnimationFrame(animate);
    }
    animation = requestAnimationFrame(animate);
  }
  function focus(list: Point[], id?: string) {
    selected = id === undefined ? list[0] : undefined;
    if (selected) {
      navigation.highlight(selected.id);
      panel.show(index.cities.get(selected.id)!, selected.country);
      // Keep regional context unless nearby pins need room to separate.
      const destination = coords(selected);
      let zoom = 14;
      for (const other of points) {
        const angle = geoDistance(destination, coords(other));
        if (angle > 0 && angle < Math.PI / 2) {
          zoom = Math.max(zoom, 54 / (base * Math.sin(angle)));
        }
      }
      go(destination, Math.min(zoom, 32));
      return;
    }
    panel.hide();
    const country = countries.find((c) => c.id === id);
    const target = country?.center ?? coords(list[0]);
    const corners: Coord[] = country ? country.bounds : [];
    const angle = Math.max(
      0.01,
      ...[...list.map(coords), ...corners].map((p) => geoDistance(target, p)),
    );
    go(target, 0.86 / Math.sin(Math.min(angle, Math.PI / 2)));
  }
  const navigation = sidebar(points, focus);
  const panel = journal(data.mode === "demo", () => {
    selected = undefined;
    navigation.clear();
    draw();
  });
  function resize() {
    w = viewport.clientWidth;
    h = viewport.clientHeight;
    base = Math.min(w, h) * 0.466;
    ratio = Math.min(devicePixelRatio, 2);
    for (const node of [overlay, earth, canvas("stars")]) {
      node.width = Math.round(w * ratio);
      node.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const stars = canvas("stars").getContext("2d")!;
    stars.scale(ratio, ratio);
    let seed = 832;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < (w * h) / 1700; i++) {
      stars.fillStyle = "rgba(188,221,255," + (0.1 + random() * 0.55) + ")";
      stars.beginPath();
      stars.arc(
        w * random(),
        h * random(),
        0.25 + random() ** 4 * 1.0,
        0,
        2 * Math.PI,
      );
      stars.fill();
    }
    draw();
  }
  const fingers = new Map<number, Coord>();
  const span = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  viewport.onpointerdown = (e) => {
    if ((e.target as Element).closest("button") || e.button !== 0) return;
    stop();
    viewport.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  viewport.onpointermove = (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const prev = fingers.size === 2 ? span() : 0;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (prev > 0) k = limit((k * span()) / prev);
    else {
      const factor = 180 / Math.PI / (base * k);
      center = [
        ((center[0] -
          ((e.clientX - old[0]) * factor) /
            Math.max(0.15, Math.cos((center[1] * Math.PI) / 180)) +
          540) %
          360) -
          180,
        clamp(center[1] + (e.clientY - old[1]) * factor, -89.99, 89.99),
      ];
    }
    refresh();
  };
  viewport.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId);
    refresh();
  };
  viewport.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cancelAnimationFrame(animation);
      k = limit(
        k *
          Math.exp(
            -clamp(e.deltaY * (e.deltaMode ? 16 : 1), -240, 240) * 0.0025,
          ),
      );
      refresh();
    },
    { passive: false },
  );
  el("plus").onclick = () => go(center, k * 1.65);
  el("minus").onclick = () => go(center, k / 1.65);
  el("reset").onclick = () => {
    selected = undefined;
    navigation.clear();
    panel.hide();
    go(home, 1);
  };
  resize();
  new ResizeObserver(resize).observe(viewport);
  await sleep(Math.max(0, (reduced.matches ? 0 : 1500) - performance.now()));
  document.querySelector("main")!.inert = false;
  el("intro").classList.add("ready");
}
start().catch((error) => {
  console.error(error);
  el("intro").remove();
  document.querySelector("main")!.inert = false;
  el("notice").hidden = false;
  el("notice").textContent =
    "Could not load the globe. Check the map and places files and refresh.";
});
