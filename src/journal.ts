import type { City } from "./travel";
import { cityPhotos, photograph } from "./media";
import { countryInfo } from "./sidebar";
import "./journal.css";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
const date = (value: string) =>
  new Date(value + "T00:00:00Z").toLocaleDateString("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
const count = (n: number, label: string) =>
  n + " " + label + (n === 1 ? "" : "s");

export function journal(demo: boolean, onDismiss: () => void) {
  const panel = document.getElementById("journal")!;
  const close = document.getElementById("dismiss")!;
  const content = document.getElementById("journal-content")!;
  const hide = () => {
    panel.hidden = true;
    content.replaceChildren();
  };
  close.onclick = () => {
    hide();
    onDismiss();
    const target = document.body.classList.contains("closed")
      ? "expand"
      : "query";
    document.getElementById(target)?.focus({ preventScroll: true });
  };
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !panel.hidden) {
        if (
          matchMedia("(max-width:720px)").matches &&
          !document.body.classList.contains("closed")
        )
          return;
        e.preventDefault();
        close.click();
      }
    },
    true,
  );
  function show(city: City, code: string) {
    const country = countryInfo(code);
    const cover = element("div");
    cover.className = "cover";
    const photos = demo ? cityPhotos(city) : [];
    const photo = photos.find((p) => p.src === city.coverImage) ?? photos[0];
    const image = photo && photograph(photo, demo);
    if (image) {
      image.loading = "eager";
      cover.append(image);
    }
    const label = element("div");
    const name = element("h3", city.name);
    name.id = "city-name";
    const location = element("p");
    if (country.flag) {
      const flag = element("img");
      flag.src = country.flag;
      flag.alt = "";
      location.append(flag);
    }
    location.append([city.region, country.name].filter(Boolean).join(", "));
    label.append(name, location);
    cover.append(label);
    const body = element("div");
    body.className = "story";
    if (city.description) body.append(element("p", city.description));
    const visits = city.visits ?? [];
    const summary = element("div");
    summary.className = "summary";
    const memories = visits.flatMap((v) => v.memories ?? []);
    summary.append(
      element("span", count(visits.length, "visit")),
      element(
        "span",
        memories.length + (memories.length === 1 ? " memory" : " memories"),
      ),
    );
    if (demo) summary.append(element("span", count(photos.length, "photo")));
    body.append(summary);
    if (photos.length) {
      const strip = element("div");
      strip.className = "film";
      for (const p of photos) {
        const img = photograph(p, demo);
        if (img) strip.append(img);
      }
      body.append(strip);
    }
    if (visits.length) body.append(element("h2", "Visit history"));
    else body.append(element("p", "No visits recorded yet."));
    for (const v of visits) {
      const entry = element("article");
      const dates = [v.startDate, v.endDate].filter((d): d is string => !!d);
      if (dates.length)
        entry.append(
          element("small", Array.from(new Set(dates)).map(date).join(" – ")),
        );
      entry.append(element("h4", v.title ?? "Visit to " + city.name));
      if (v.description) entry.append(element("p", v.description));
      for (const m of v.memories ?? []) {
        const memory = element("div");
        memory.className = "memory";
        const img = m.images?.[0] && photograph(m.images[0], demo);
        if (img) memory.append(img);
        const copy = element("div");
        copy.append(element("b", m.title));
        if (m.story) copy.append(element("p", m.story));
        memory.append(copy);
        entry.append(memory);
      }
      body.append(entry);
    }
    if (photos.length) {
      const credits = element("a", "Photo credits");
      credits.href = "./demo/credits.txt";
      credits.target = "_blank";
      credits.rel = "noopener";
      body.append(credits);
    }
    content.replaceChildren(cover, body);
    panel.hidden = false;
    content.scrollTop = 0;
    close.focus({ preventScroll: true });
  }
  return { show, hide };
}
