import { geoContains } from "d3-geo";
import type { Feature, Geometry } from "geojson";

import type { Place } from "./travel";
export type Point = Place & { country: string };
declare const __REGIONS__: Record<
  string,
  { name: string; flag: string; id: string }
>;
const flags = import.meta.glob<string>(
  "/node_modules/world-countries/data/*.svg",
  { eager: true, query: "?url", import: "default" },
);
const el = (id: string) => document.getElementById(id)!;
const mobile = matchMedia("(max-width: 720px)");
const clean = (text: string) =>
  text.trim().toLocaleLowerCase("en").normalize("NFD").replace(/\p{M}/gu, "");
export function destinations(places: Place[], features: Feature<Geometry>[]) {
  const byId = new Map(
    Object.entries(__REGIONS__)
      .filter(([, r]) => r.id)
      .map(([code, r]) => [r.id, code]),
  );
  const unique = new Map<string, Point>();
  for (const p of places) {
    const code =
      p.country?.toUpperCase() ??
      byId.get(
        String(features.find((f) => geoContains(f, [p.lng, p.lat]))?.id),
      );
    const country = code && Object.hasOwn(__REGIONS__, code) ? code : "";

    const key = JSON.stringify([country, clean(p.name), p.lat, p.lng]);
    if (!unique.has(key)) unique.set(key, { ...p, country });
  }
  return [...unique.values()];
}

export function countryInfo(code: string) {
  const region = __REGIONS__[code];
  return {
    name: region?.name ?? "Unassigned",
    flag: flags["/node_modules/world-countries/data/" + region?.flag + ".svg"],
  };
}
export function sidebar(
  points: Point[],
  focus: (places: Point[], region?: string) => void,
) {
  const buckets = new Map<string, Point[]>();
  for (const p of points) {
    if (!buckets.has(p.country)) buckets.set(p.country, []);
    buckets.get(p.country)!.push(p);
  }
  const entries = [...buckets]
    .map(([code, places]) => ({
      code,
      name: __REGIONS__[code]?.name ?? "Unassigned",
      places: places.sort((a, b) => a.name.localeCompare(b.name, "en")),
    }))
    .sort(
      (a, b) =>
        b.places.length - a.places.length || a.name.localeCompare(b.name, "en"),
    );
  el("totalCountries").textContent = String(
    entries.filter((r) => r.code).length,
  );
  el("totalPlaces").textContent = String(points.length);
  const list = el("destinations"),
    query = el("query") as HTMLInputElement;
  const setOpen = (open: boolean) => {
    document.body.classList.toggle("closed", !open);
    el("expand").setAttribute("aria-expanded", String(open));
  };
  setOpen(!mobile.matches);
  mobile.addEventListener("change", () => setOpen(!mobile.matches));
  el("collapse").onclick = () => {
    setOpen(false);
    el("expand").focus();
  };
  el("expand").onclick = () => {
    setOpen(true);
    el("collapse").focus();
  };
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      !e.defaultPrevented &&
      !document.body.classList.contains("closed")
    )
      el("collapse").click();
  });
  let active: HTMLButtonElement | undefined;
  function activate(btn: HTMLButtonElement) {
    active?.removeAttribute("aria-current");
    active = btn;
    btn.setAttribute("aria-current", "true");
    if (mobile.matches) {
      setOpen(false);
      el("expand").focus();
    }
  }
  function render() {
    list.replaceChildren();
    const term = clean(query.value);
    for (const { code, name, places } of entries) {
      const region = __REGIONS__[code];
      const matches = places.filter(
        (p) => clean(name).includes(term) || clean(p.name).includes(term),
      );
      if (!matches.length) continue;
      const row = document.createElement("div"),
        btn = document.createElement("button"),
        toggle = document.createElement("button"),
        children = document.createElement("div");
      row.className = "row";
      btn.className = "country";
      toggle.className = "toggle";
      children.className = "children";
      const icon = document.createElement("img");
      icon.alt = "";
      const url = countryInfo(code).flag;
      if (url) icon.src = url;
      else icon.hidden = true;
      const count = document.createElement("small");
      count.textContent = String(places.length);
      btn.append(icon, name, count);
      const open = (value: boolean) => {
        children.hidden = !value;
        toggle.setAttribute("aria-expanded", String(value));
        toggle.setAttribute(
          "aria-label",
          (value ? "Collapse " : "Expand ") + name,
        );
      };
      toggle.onclick = () => open(Boolean(children.hidden));
      btn.onclick = () => {
        open(true);
        activate(btn);
        focus(places, region?.id ?? "");
      };
      row.append(btn, toggle);
      list.append(row, children);
      for (const point of matches) {
        const child = document.createElement("button");
        child.dataset.city = point.id;
        child.textContent =
          places.filter((p) => p.name === point.name).length > 1
            ? point.name + " · " + point.id
            : point.name;
        child.onclick = () => {
          activate(child);
          focus([point]);
        };
        children.append(child);
      }
      open(Boolean(term));
    }
    if (!list.childElementCount)
      list.textContent = term ? "No matching places" : "No locations yet";
  }
  query.oninput = render;
  render();
  return {
    clear: () => active?.removeAttribute("aria-current"),
    highlight: (id: string) => {
      const child = Array.from(
        list.querySelectorAll<HTMLButtonElement>("[data-city]"),
      ).find((c) => c.dataset.city === id);
      active?.removeAttribute("aria-current");
      if (!child) return;
      if (child.parentElement?.hidden)
        child.parentElement.previousElementSibling
          ?.querySelector<HTMLButtonElement>(".toggle")
          ?.click();
      activate(child);
      child.scrollIntoView({ block: "nearest" });
    },
  };
}
